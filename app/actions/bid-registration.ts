"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import { notify, notifyAdmins } from "@/lib/notify";
import { logAudit } from "@/lib/security";
import { bidBoundary } from "@/lib/auction-bidding";
import {
  bidderRegistrationSchema,
  calculateBidderEntryFee,
  calculateSecurityDeposit,
  entryFeeSubmissionSchema,
  extractMediaIdFromUrl,
  getBidderWorkflowStage,
  isBidderFullyApproved,
  isEntryFeeApproved,
  type BidderRegistrationInput,
} from "@/lib/bidder-registration-shared";

type Fail = { success: false; error: string };
const fail = (error: string): Fail => ({ success: false, error });

async function attachOwnedMediaIds(
  tx: Prisma.TransactionClient,
  ownerId: string,
  urls: Array<string | undefined | null>,
) {
  const mediaIds = Array.from(
    new Set(
      urls
        .map((u) => extractMediaIdFromUrl(u))
        .filter((id): id is string => Boolean(id)),
    ),
  );
  if (mediaIds.length === 0) return new Map<string, string>();

  const owned = await tx.mediaFile.findMany({
    where: { id: { in: mediaIds }, ownerId },
    select: { id: true },
  });
  const ownedSet = new Set(owned.map((m) => m.id));
  for (const id of mediaIds) {
    if (!ownedSet.has(id)) {
      throw new Error(
        "One or more uploaded documents do not belong to your account.",
      );
    }
  }

  await tx.mediaFile.updateMany({
    where: { id: { in: mediaIds }, ownerId, attachedAt: null },
    data: { attachedAt: new Date() },
  });

  const urlToId = new Map<string, string>();
  for (const url of urls) {
    const id = extractMediaIdFromUrl(url);
    if (url && id) urlToId.set(url.trim(), id);
  }
  return urlToId;
}

// ─── Check buyer registration & verification status for an auction ───────────

export async function getBidRegistrationStatusAction(auctionId: string): Promise<
  | { success: false; notLoggedIn: true }
  | Fail
  | {
      success: true;
      status: "PAID" | "WAIVED" | "PENDING" | "REJECTED" | "NOT_REGISTERED";
      entryFeeStatus: "PENDING" | "APPROVED" | "REJECTED" | "NOT_STARTED";
      applicationStatus: string;
      workflowStage: string;
      isApprovedToBid: boolean;
      registrationId?: string;
      feeAmount?: number;
    }
> {
  const user = await getCurrentUser();
  if (!user) return { success: false, notLoggedIn: true };

  const reg = await prisma.buyerBidRegistration.findUnique({
    where: { auctionId_buyerId: { auctionId, buyerId: user.id } },
  });

  if (!reg) {
    return {
      success: true,
      status: "NOT_REGISTERED",
      entryFeeStatus: "NOT_STARTED",
      applicationStatus: "INCOMPLETE",
      workflowStage: "ENTRY_FEE_REQUIRED",
      isApprovedToBid: false,
    };
  }

  return {
    success: true,
    status: reg.status,
    entryFeeStatus: reg.entryFeeStatus,
    applicationStatus: reg.applicationStatus,
    workflowStage: getBidderWorkflowStage(reg),
    isApprovedToBid: isBidderFullyApproved(reg),
    registrationId: reg.id,
    feeAmount: Number(reg.feeAmount),
  };
}

// ─── Get entrance fee & security deposit preview for an auction ──────────────

export async function getAuctionEntranceFeeAction(auctionId: string): Promise<
  | Fail
  | {
      success: true;
      feeAmount: number;
      securityDepositAmount: number;
      securityDepositRate: number;
      startingPrice: number;
      minBidIncrement: number;
      currency: string;
      auctionTitle: string;
    }
> {
  const auction = await prisma.auction.findUnique({
    where: { id: auctionId },
    select: {
      id: true,
      startingPrice: true,
      minBidIncrement: true,
      listing: { select: { title: true } },
    },
  });
  if (!auction) return fail("Auction not found.");

  const startingPrice = Number(auction.startingPrice);
  const feeAmount = calculateBidderEntryFee(startingPrice);
  const securityDepositAmount = calculateSecurityDeposit(startingPrice);

  return {
    success: true,
    feeAmount,
    securityDepositAmount,
    securityDepositRate: 1.5,
    startingPrice,
    minBidIncrement: Number(auction.minBidIncrement),
    currency: "ETB",
    auctionTitle: auction.listing.title,
  };
}

// ─── Step 1: Buyer pays platform bidding entry fee ───────────────────────────

export async function payBuyerEntranceFeeAction(formData: FormData): Promise<
  Fail | { success: true; message: string; registrationId: string; feeAmount: number }
> {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in to pay the entry fee.");
  if (user.role !== "BUYER") return fail("Only buyers can register to bid.");

  const parsed = entryFeeSubmissionSchema.safeParse({
    auctionId: formData.get("auctionId"),
    method: formData.get("method"),
    txRef: formData.get("txRef"),
    paymentProofUrl: formData.get("paymentProofUrl"),
  });
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message || "Invalid payment details.");
  }

  const {
    auctionId,
    method: paymentMethod,
    txRef,
    paymentProofUrl,
  } = parsed.data;

  const auction = await prisma.auction.findUnique({
    where: { id: auctionId },
    select: {
      id: true,
      sellerId: true,
      status: true,
      startingPrice: true,
      listing: { select: { title: true, status: true, tenantId: true } },
    },
  });
  if (!auction) return fail("Auction not found.");
  if (auction.sellerId === user.id)
    return fail("You cannot register as a bidder on your own auction.");
  if (
    user.tenantId &&
    auction.listing.tenantId &&
    user.tenantId !== auction.listing.tenantId
  )
    return fail("Auction not found.");
  if (auction.listing.status !== "APPROVED")
    return fail("This auction's listing has not been approved.");
  if (!["ACTIVE", "SCHEDULED"].includes(auction.status))
    return fail("This auction is not currently open for bidder registration.");

  const feeAmount = calculateBidderEntryFee(auction.startingPrice.toString());

  const existing = await prisma.buyerBidRegistration.findUnique({
    where: { auctionId_buyerId: { auctionId, buyerId: user.id } },
  });
  if (existing && isEntryFeeApproved(existing))
    return fail(
      "Your entry fee is already approved. Proceed to complete your bidder registration.",
    );
  if (
    existing &&
    existing.entryFeeStatus === "PENDING" &&
    existing.status === "PENDING"
  )
    return fail(
      "Your entry-fee payment is already awaiting administrator verification.",
    );

  const duplicateTxRef = await prisma.buyerBidRegistration.findUnique({
    where: { txRef },
    select: { id: true },
  });
  if (duplicateTxRef && duplicateTxRef.id !== existing?.id)
    return fail(
      "This transaction reference has already been used. Please provide a unique reference.",
    );

  let reg;
  try {
    reg = await prisma.$transaction(async (tx) => {
      const urlToMedia = await attachOwnedMediaIds(tx, user.id, [
        paymentProofUrl,
      ]);
      const paymentProofMediaId = urlToMedia.get(paymentProofUrl) ?? null;

      return tx.buyerBidRegistration.upsert({
        where: { auctionId_buyerId: { auctionId, buyerId: user.id } },
        create: {
          auctionId,
          buyerId: user.id,
          status: "PENDING",
          entryFeeStatus: "PENDING",
          applicationStatus: "INCOMPLETE",
          feeAmount,
          currency: "ETB",
          txRef,
          paymentMethod,
          paymentProofUrl,
          paymentProofMediaId,
          note: null,
          entryFeeNote: null,
        },
        update: {
          status: "PENDING",
          entryFeeStatus: "PENDING",
          feeAmount,
          txRef,
          paymentMethod,
          paymentProofUrl,
          paymentProofMediaId,
          paidAt: null,
          entryFeeReviewedAt: null,
          entryFeeReviewedById: null,
          note: null,
          entryFeeNote: null,
        },
      });
    });
  } catch (err) {
    return fail(
      err instanceof Error
        ? err.message
        : "Could not save your entry-fee payment.",
    );
  }

  await logAudit({
    actorId: user.id,
    action: "BUYER_ENTRY_FEE_SUBMITTED",
    module: "PAYMENTS",
    entityType: "BuyerBidRegistration",
    entityId: reg.id,
    newValue: { auctionId, feeAmount, txRef, paymentMethod },
  });

  await notifyAdmins({
    type: "BUYER_ENTRY_FEE_SUBMITTED",
    title: "New bidder entry-fee payment requires verification",
    body: `${user.name} submitted ${feeAmount.toLocaleString()} ETB entry fee via ${paymentMethod} for "${auction.listing.title}" (ref: ${txRef}).`,
    link: "/admin?tab=buyers",
  });

  revalidatePath("/customer");
  revalidatePath("/buyer");
  revalidatePath("/admin");
  revalidatePath(`/auction/${auctionId}`);
  revalidatePath(`/auction/${auctionId}/register`);
  revalidatePath("/payment/entry-fee");

  return {
    success: true,
    registrationId: reg.id,
    feeAmount,
    message:
      "Entry-fee payment submitted for admin review. Once approved, your bidder registration form will unlock.",
  };
}

// ─── Admin: verify & approve/reject buyer entry-fee payment ──────────────────

export async function adminConfirmBuyerRegistrationAction(
  registrationId: string,
  decision: "PAID" | "WAIVED" | "REJECTED",
  note = "",
): Promise<Fail | { success: true; message: string }> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return fail("Unauthorized.");
  if (!["PAID", "WAIVED", "REJECTED"].includes(decision))
    return fail("Invalid entry-fee verification decision.");
  if (note.trim().length > 500)
    return fail("Review notes cannot exceed 500 characters.");
  if (decision === "REJECTED" && note.trim().length < 4)
    return fail("Please enter a reason when rejecting an entry-fee payment.");

  const reg = await prisma.buyerBidRegistration.findUnique({
    where: { id: registrationId },
    include: {
      buyer: { select: { name: true } },
      auction: { include: { listing: { select: { title: true } } } },
    },
  });
  if (!reg) return fail("Entry-fee registration record not found.");
  if (
    decision === "PAID" &&
    (!reg.paymentMethod ||
      !reg.paymentProofUrl ||
      !reg.txRef ||
      Number(reg.feeAmount) <= 0)
  ) {
    return fail(
      "The buyer must submit a payment method, transaction reference, receipt, and valid fee amount before approval.",
    );
  }
  if (isEntryFeeApproved(reg))
    return fail("This entry-fee payment is already approved.");
  if (reg.entryFeeStatus !== "PENDING" && reg.status !== "PENDING")
    return fail(
      "Only entry-fee payments awaiting review can be approved or rejected.",
    );

  const now = new Date();
  const isApproved = decision === "PAID" || decision === "WAIVED";

  await prisma.buyerBidRegistration.update({
    where: { id: registrationId },
    data: {
      status: decision,
      entryFeeStatus: isApproved ? "APPROVED" : "REJECTED",
      paidAt: isApproved ? now : null,
      entryFeeReviewedById: user.id,
      entryFeeReviewedAt: now,
      entryFeeNote: note.trim() || null,
      note: note.trim() || null,
    },
  });

  await logAudit({
    actorId: user.id,
    action: isApproved ? "BUYER_ENTRY_FEE_APPROVED" : "BUYER_ENTRY_FEE_REJECTED",
    module: "PAYMENTS",
    entityType: "BuyerBidRegistration",
    entityId: reg.id,
    previousValue: { status: reg.status, entryFeeStatus: reg.entryFeeStatus },
    newValue: {
      status: decision,
      entryFeeStatus: isApproved ? "APPROVED" : "REJECTED",
      note: note.trim() || null,
    },
  });

  await notify(reg.buyerId, {
    type: isApproved ? "BUYER_ENTRY_FEE_APPROVED" : "BUYER_ENTRY_FEE_REJECTED",
    title: isApproved
      ? "Entry Fee Approved — Complete Bidder Registration"
      : "Entry Fee Payment Rejected",
    body: isApproved
      ? `Your entry-fee payment for "${reg.auction.listing.title}" has been approved. Complete and submit your bidder registration form to become eligible to bid.`
      : `Your entry-fee payment for "${reg.auction.listing.title}" was rejected.${note.trim() ? ` Reason: ${note.trim()}` : " Please submit a corrected payment proof."}`,
    link: isApproved
      ? `/auction/${reg.auctionId}/register`
      : `/payment/entry-fee?auctionId=${encodeURIComponent(reg.auctionId)}`,
  });

  revalidatePath("/customer");
  revalidatePath("/buyer");
  revalidatePath("/admin");
  revalidatePath(`/auction/${reg.auctionId}`);
  revalidatePath(`/auction/${reg.auctionId}/register`);
  revalidatePath("/payment/entry-fee");

  return {
    success: true,
    message: isApproved
      ? "Entry-fee payment approved. Bidder registration form is now unlocked for this customer."
      : "Entry-fee payment rejected.",
  };
}

// ─── Step 2 & 3: Submit / Resubmit Professional Bidder Registration ──────────

export async function submitBidderRegistrationAction(
  rawInput: BidderRegistrationInput,
): Promise<
  | Fail
  | {
      success: true;
      registrationId: string;
      applicationStatus: "PENDING_REVIEW";
      message: string;
    }
> {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in to submit bidder registration.");
  if (user.role !== "BUYER")
    return fail("Only buyer accounts can register to bid.");
  if (user.status !== "ACTIVE" || user.deletedAt)
    return fail("Your account is not active.");

  const parsed = bidderRegistrationSchema.safeParse(rawInput);
  if (!parsed.success) {
    return fail(
      parsed.error.issues[0]?.message ||
        "Please review all required bidder registration fields.",
    );
  }
  const data = parsed.data;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const auction = await tx.auction.findUnique({
        where: { id: data.auctionId },
        select: {
          id: true,
          sellerId: true,
          type: true,
          status: true,
          startingPrice: true,
          currentHighestBid: true,
          minBidIncrement: true,
          listing: { select: { title: true, status: true, tenantId: true } },
        },
      });
      if (!auction) throw new Error("Auction not found.");
      if (auction.sellerId === user.id)
        throw new Error("You cannot register to bid on your own auction.");
      if (
        user.tenantId &&
        auction.listing.tenantId &&
        user.tenantId !== auction.listing.tenantId
      )
        throw new Error("Auction not found.");
      if (auction.listing.status !== "APPROVED")
        throw new Error("This listing is not approved for bidding.");
      if (!["ACTIVE", "SCHEDULED"].includes(auction.status))
        throw new Error(
          "This auction is not currently open for bidder registration.",
        );

      const existing = await tx.buyerBidRegistration.findUnique({
        where: {
          auctionId_buyerId: { auctionId: data.auctionId, buyerId: user.id },
        },
      });

      if (!existing || !isEntryFeeApproved(existing)) {
        throw new Error(
          "Your platform entry-fee payment must be approved by an administrator before you can submit bidder registration.",
        );
      }

      if (existing.applicationStatus === "APPROVED") {
        throw new Error(
          "You already have an approved bidder registration for this auction.",
        );
      }
      if (existing.applicationStatus === "PENDING_REVIEW") {
        throw new Error(
          "Your bidder registration has already been submitted and is currently under administrator review.",
        );
      }
      if (existing.applicationStatus === "REJECTED") {
        throw new Error(
          "This registration was rejected and cannot be resubmitted directly. Please contact support.",
        );
      }
      if (existing.applicationStatus === "SUSPENDED") {
        throw new Error("Your bidder registration for this auction is suspended.");
      }

      // Prevent duplicate deposit transaction reference across other registrations
      const duplicateDepositRef = await tx.buyerBidRegistration.findFirst({
        where: {
          depositTxRef: data.depositTxRef,
          id: { not: existing.id },
        },
        select: { id: true },
      });
      if (duplicateDepositRef) {
        throw new Error(
          "This security deposit payment reference has already been used. Please provide a unique deposit reference.",
        );
      }

      // Attach & verify ownership of uploaded private KYC & deposit documents
      const urlToMedia = await attachOwnedMediaIds(tx, user.id, [
        data.nationalIdFrontUrl,
        data.nationalIdBackUrl,
        data.profilePhotoUrl,
        data.addressProofUrl,
        data.depositProofUrl,
      ]);

      // Server-side authoritative financial calculation (never trust frontend numbers)
      const startingPriceStr = auction.startingPrice.toString();
      const securityDepositAmount = new Prisma.Decimal(
        calculateSecurityDeposit(startingPriceStr).toFixed(2),
      );
      const minimumBidAmount = bidBoundary({
        type: auction.type,
        current: auction.currentHighestBid,
        startingPrice: auction.startingPrice,
        increment: auction.minBidIncrement,
      });
      const now = new Date();
      const wasCorrection =
        existing.applicationStatus === "REQUIRES_CORRECTION";

      const updated = await tx.buyerBidRegistration.update({
        where: { id: existing.id },
        data: {
          applicationStatus: "PENDING_REVIEW",
          submittedAt: now,
          correctionNote: null,

          // Reset verification flags on new/corrected submission
          identityVerified: false,
          identityVerifiedAt: null,
          identityVerifiedById: null,
          depositStatus: "PENDING",
          depositConfirmedAt: null,
          depositConfirmedById: null,

          // A. Personal Information
          fullLegalName: data.fullLegalName,
          gender: data.gender || null,
          dateOfBirth: new Date(data.dateOfBirth),
          nationality: data.nationality,
          email: data.email,
          phone: data.phone,
          phoneVerified: data.phoneVerified,
          region: data.region,
          city: data.city,
          subCity: data.subCity,
          woreda: data.woreda,
          specificAddress: data.specificAddress,

          // B. Identity Verification
          idType: data.idType,
          nationalIdNumber: data.nationalIdNumber,
          nationalIdFrontUrl: data.nationalIdFrontUrl,
          nationalIdFrontMediaId:
            urlToMedia.get(data.nationalIdFrontUrl) ??
            existing.nationalIdFrontMediaId,
          nationalIdBackUrl: data.nationalIdBackUrl ?? null,
          nationalIdBackMediaId: data.nationalIdBackUrl
            ? (urlToMedia.get(data.nationalIdBackUrl) ??
              existing.nationalIdBackMediaId)
            : null,
          profilePhotoUrl: data.profilePhotoUrl,
          profilePhotoMediaId:
            urlToMedia.get(data.profilePhotoUrl) ??
            existing.profilePhotoMediaId,
          addressProofUrl: data.addressProofUrl ?? null,
          addressProofMediaId: data.addressProofUrl
            ? (urlToMedia.get(data.addressProofUrl) ??
              existing.addressProofMediaId)
            : null,

          // C. Auction Financial Information (server-computed)
          listingInitialPrice: auction.startingPrice,
          securityDepositRate: new Prisma.Decimal("1.50"),
          securityDepositAmount,
          minimumBidAmount,
          minimumBidIncrement: auction.minBidIncrement,
          depositMethod: data.depositMethod,
          depositTxRef: data.depositTxRef,
          depositProofUrl: data.depositProofUrl,
          depositProofMediaId:
            urlToMedia.get(data.depositProofUrl) ??
            existing.depositProofMediaId,

          // D. Additional Professional Requirements
          bidderType: data.bidderType,
          companyName:
            data.bidderType === "COMPANY" ? (data.companyName ?? null) : null,
          companyRegNumber:
            data.bidderType === "COMPANY"
              ? (data.companyRegNumber ?? null)
              : null,
          authorizedRepName:
            data.bidderType === "COMPANY"
              ? (data.authorizedRepName ?? null)
              : null,
          authorizedRepPosition:
            data.bidderType === "COMPANY"
              ? (data.authorizedRepPosition ?? null)
              : null,
          authorizedRepIdNumber:
            data.bidderType === "COMPANY"
              ? (data.authorizedRepIdNumber ?? null)
              : null,
          authorizedRepPhone:
            data.bidderType === "COMPANY"
              ? (data.authorizedRepPhone ?? null)
              : null,
          refundBankName: data.refundBankName,
          refundAccountHolder: data.refundAccountHolder,
          refundAccountNumber: data.refundAccountNumber,
          refundBankBranch: data.refundBankBranch ?? null,
          emergencyContactName: data.emergencyContactName,
          emergencyContactPhone: data.emergencyContactPhone,
          emergencyContactRel: data.emergencyContactRel ?? null,
          agreedToTerms: true,
          agreedToTermsAt: now,
          declaredAccurate: true,
          declaredAccurateAt: now,
        },
        select: { id: true },
      });

      await tx.user.update({
        where: { id: user.id },
        data: { phone: user.phone || data.phone },
      });

      return {
        registrationId: updated.id,
        auctionTitle: auction.listing.title,
        securityDepositAmount: Number(securityDepositAmount),
        wasCorrection,
        previousStatus: existing.applicationStatus,
      };
    });

    await logAudit({
      actorId: user.id,
      action: outcome.wasCorrection
        ? "BIDDER_REGISTRATION_RESUBMITTED"
        : "BIDDER_REGISTRATION_SUBMITTED",
      module: "KYC",
      entityType: "BuyerBidRegistration",
      entityId: outcome.registrationId,
      previousValue: { applicationStatus: outcome.previousStatus },
      newValue: {
        applicationStatus: "PENDING_REVIEW",
        auctionId: data.auctionId,
        bidderType: data.bidderType,
        securityDepositAmount: outcome.securityDepositAmount,
      },
    });

    await notifyAdmins({
      type: "BIDDER_REGISTRATION_SUBMITTED",
      title: outcome.wasCorrection
        ? "Updated bidder registration awaits review"
        : "New bidder registration requires verification",
      body: `${data.fullLegalName} submitted complete bidder registration & ${outcome.securityDepositAmount.toLocaleString()} ETB security deposit proof for "${outcome.auctionTitle}".`,
      link: "/admin?tab=buyers",
    });

    await notify(user.id, {
      type: "BIDDER_REGISTRATION_SUBMITTED",
      title: "Registration Submitted Successfully!",
      body: `Your bidder registration for "${outcome.auctionTitle}" has been submitted for administration review.`,
      link: `/auction/${data.auctionId}/register`,
    });

    revalidatePath("/customer");
    revalidatePath("/buyer");
    revalidatePath("/admin");
    revalidatePath(`/auction/${data.auctionId}`);
    revalidatePath(`/auction/${data.auctionId}/register`);

    return {
      success: true,
      registrationId: outcome.registrationId,
      applicationStatus: "PENDING_REVIEW",
      message:
        "Your bidder registration has been submitted successfully. Our administration team will review your information and documents. You will receive a notification once your application is approved.",
    };
  } catch (err) {
    return fail(
      err instanceof Error
        ? err.message
        : "Failed to submit bidder registration. Please try again.",
    );
  }
}

// ─── Step 4: Admin Bidder Application Verification & Status Decision ─────────

export async function adminReviewBidderApplicationAction(input: {
  registrationId: string;
  decision: "APPROVED" | "REJECTED" | "REQUIRES_CORRECTION" | "SUSPENDED";
  identityVerified: boolean;
  depositStatus: "PENDING" | "CONFIRMED" | "REJECTED";
  correctionNote?: string;
  internalReviewNote?: string;
}): Promise<Fail | { success: true; message: string }> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return fail("Unauthorized.");

  const {
    registrationId,
    decision,
    identityVerified,
    depositStatus,
    correctionNote = "",
    internalReviewNote = "",
  } = input;

  if (
    !["APPROVED", "REJECTED", "REQUIRES_CORRECTION", "SUSPENDED"].includes(
      decision,
    )
  ) {
    return fail("Invalid application review decision.");
  }
  if (!["PENDING", "CONFIRMED", "REJECTED"].includes(depositStatus)) {
    return fail("Invalid security deposit status.");
  }
  if (correctionNote.trim().length > 1000) {
    return fail("Applicant feedback note cannot exceed 1,000 characters.");
  }
  if (internalReviewNote.trim().length > 1000) {
    return fail("Internal review note cannot exceed 1,000 characters.");
  }
  if (
    (decision === "REJECTED" ||
      decision === "REQUIRES_CORRECTION" ||
      decision === "SUSPENDED") &&
    correctionNote.trim().length < 5
  ) {
    return fail(
      "Please provide a clear explanation (at least 5 characters) for the bidder.",
    );
  }

  const reg = await prisma.buyerBidRegistration.findUnique({
    where: { id: registrationId },
    include: {
      buyer: { select: { id: true, name: true, email: true } },
      auction: { include: { listing: { select: { title: true } } } },
    },
  });
  if (!reg) return fail("Bidder application not found.");
  if (!isEntryFeeApproved(reg)) {
    return fail(
      "Cannot review bidder application until the platform entry-fee payment is approved.",
    );
  }

  if (decision === "APPROVED") {
    if (
      !reg.submittedAt ||
      !reg.fullLegalName ||
      !reg.nationalIdNumber ||
      !reg.nationalIdFrontUrl ||
      !reg.profilePhotoUrl ||
      !reg.depositTxRef ||
      !reg.depositProofUrl ||
      !reg.refundAccountNumber ||
      !reg.agreedToTerms ||
      !reg.declaredAccurate
    ) {
      return fail(
        "The bidder has not submitted all required registration information and documents.",
      );
    }
    if (!identityVerified) {
      return fail(
        "You must verify and mark Identity Verification as approved before approving the bidder.",
      );
    }
    if (depositStatus !== "CONFIRMED") {
      return fail(
        "You must confirm the 1.5% security deposit before approving the bidder to participate.",
      );
    }
  }

  const now = new Date();
  const cleanFeedback = correctionNote.trim() || null;
  const cleanInternal = internalReviewNote.trim() || null;

  await prisma.$transaction(async (tx) => {
    await tx.buyerBidRegistration.update({
      where: { id: registrationId },
      data: {
        applicationStatus: decision,
        identityVerified,
        identityVerifiedById: identityVerified ? user.id : null,
        identityVerifiedAt: identityVerified
          ? (reg.identityVerifiedAt ?? now)
          : null,
        depositStatus,
        depositConfirmedById: depositStatus === "CONFIRMED" ? user.id : null,
        depositConfirmedAt:
          depositStatus === "CONFIRMED"
            ? (reg.depositConfirmedAt ?? now)
            : null,
        depositNote: depositStatus === "REJECTED" ? cleanFeedback : null,
        reviewedById: user.id,
        reviewedAt: now,
        approvedAt: decision === "APPROVED" ? now : reg.approvedAt,
        correctionNote: cleanFeedback,
        internalReviewNote: cleanInternal,
        ...(decision === "APPROVED" ? { approvalDialogSeenAt: null } : {}),
      },
    });

    if (decision === "APPROVED" && identityVerified) {
      await tx.buyerProfile.upsert({
        where: { userId: reg.buyerId },
        create: {
          userId: reg.buyerId,
          address: [reg.specificAddress, reg.subCity, reg.city, reg.region]
            .filter(Boolean)
            .join(", "),
          preferredLocation: reg.city ?? undefined,
          idDocumentUrl: reg.nationalIdFrontUrl,
          isVerified: true,
        },
        update: {
          isVerified: true,
        },
      });
    }
  });

  await logAudit({
    actorId: user.id,
    action: `BIDDER_APPLICATION_${decision}`,
    module: "KYC",
    entityType: "BuyerBidRegistration",
    entityId: reg.id,
    previousValue: {
      applicationStatus: reg.applicationStatus,
      identityVerified: reg.identityVerified,
      depositStatus: reg.depositStatus,
    },
    newValue: {
      applicationStatus: decision,
      identityVerified,
      depositStatus,
      correctionNote: cleanFeedback,
      internalReviewNote: cleanInternal,
    },
  });

  const notifCopy: Record<
    typeof decision,
    { title: string; body: string; link: string }
  > = {
    APPROVED: {
      title: "Congratulations! You Are Approved to Bid!",
      body: `You have successfully completed the bidder registration process for "${reg.auction.listing.title}". Your account is now authorized to participate in this auction.`,
      link: `/auction/${reg.auctionId}`,
    },
    REQUIRES_CORRECTION: {
      title: "Bidder Registration Requires Correction",
      body: `Please update your registration for "${reg.auction.listing.title}": ${cleanFeedback}`,
      link: `/auction/${reg.auctionId}/register`,
    },
    REJECTED: {
      title: "Bidder Registration Rejected",
      body: `Your bidder registration for "${reg.auction.listing.title}" was rejected. Reason: ${cleanFeedback}`,
      link: `/auction/${reg.auctionId}/register`,
    },
    SUSPENDED: {
      title: "Bidder Registration Suspended",
      body: `Your bidder eligibility for "${reg.auction.listing.title}" has been suspended. Reason: ${cleanFeedback}`,
      link: `/auction/${reg.auctionId}`,
    },
  };

  await notify(reg.buyerId, {
    type: `BIDDER_APPLICATION_${decision}`,
    ...notifCopy[decision],
  });

  revalidatePath("/admin");
  revalidatePath("/customer");
  revalidatePath("/buyer");
  revalidatePath(`/auction/${reg.auctionId}`);
  revalidatePath(`/auction/${reg.auctionId}/register`);

  return {
    success: true,
    message: `Bidder application marked as ${decision.replaceAll("_", " ")}.`,
  };
}

// ─── Mark approval dialog seen so it only auto-pops once ────────────────────

export async function markApprovalDialogSeenAction(registrationId: string) {
  const user = await getCurrentUser();
  if (!user) return { success: false };

  await prisma.buyerBidRegistration.updateMany({
    where: {
      id: registrationId,
      buyerId: user.id,
      applicationStatus: "APPROVED",
      approvalDialogSeenAt: null,
    },
    data: { approvalDialogSeenAt: new Date() },
  });

  return { success: true };
}

// ─── Get full seller information for a listing (only for logged-in users) ────

export async function getSellerInfoAction(listingId: string): Promise<
  | { success: false; notLoggedIn: true }
  | Fail
  | {
      success: true;
      seller: {
        name: string;
        email: string;
        phone?: string | null;
        businessName?: string | null;
        address?: string | null;
        nationalIdNumber?: string | null;
        kycStatus: string;
      };
    }
> {
  const user = await getCurrentUser();
  if (!user) return { success: false, notLoggedIn: true };

  const listing = await prisma.listing.findUnique({
    where: { id: listingId },
    include: {
      seller: {
        select: {
          name: true,
          email: true,
          phone: true,
          sellerProfile: {
            select: {
              businessName: true,
              address: true,
              nationalIdNumber: true,
              status: true,
            },
          },
        },
      },
    },
  });

  if (!listing) return fail("Listing not found.");

  return {
    success: true,
    seller: {
      name: listing.seller.name,
      email: listing.seller.email,
      phone: listing.seller.phone,
      businessName: listing.seller.sellerProfile?.businessName ?? null,
      address: listing.seller.sellerProfile?.address ?? null,
      nationalIdNumber: listing.seller.sellerProfile
        ? "***-****-" + listing.seller.sellerProfile.nationalIdNumber.slice(-4)
        : null,
      kycStatus: listing.seller.sellerProfile?.status ?? "UNKNOWN",
    },
  };
}
