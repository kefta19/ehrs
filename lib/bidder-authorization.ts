import "server-only";

import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { bidEligibility } from "@/lib/auction-eligibility";
import {
  calculateSecurityDeposit,
  isEntryFeeApproved,
} from "@/lib/bidder-registration-shared";

type DbClient = Prisma.TransactionClient | typeof prisma;

export type BidderAuthUser = {
  id: string;
  role: string;
  status?: string;
  deletedAt?: Date | null;
  tenantId?: string | null;
};

export type BidderAuthorizationResult =
  | {
      ok: true;
      registrationId: string;
    }
  | {
      ok: false;
      code:
        | "UNAUTHENTICATED"
        | "WRONG_ROLE"
        | "ACCOUNT_INACTIVE"
        | "TENANT_MISMATCH"
        | "OWN_AUCTION"
        | "AUCTION_INELIGIBLE"
        | "ENTRY_FEE_REQUIRED"
        | "ENTRY_FEE_PENDING"
        | "ENTRY_FEE_REJECTED"
        | "REGISTRATION_INCOMPLETE"
        | "REGISTRATION_PENDING_REVIEW"
        | "REGISTRATION_REQUIRES_CORRECTION"
        | "REGISTRATION_REJECTED"
        | "REGISTRATION_SUSPENDED"
        | "IDENTITY_NOT_VERIFIED"
        | "DEPOSIT_NOT_CONFIRMED";
      error: string;
      nextActionUrl?: string;
    };

/**
 * Single authoritative server-side verification for bidder participation.
 * Verifies authentication, auction eligibility, approved entry fee, complete registration,
 * verified identity, confirmed 1.5% security deposit, and APPROVED registration status.
 */
export async function verifyBidderAuthorization(
  db: DbClient,
  input: {
    user: BidderAuthUser | null | undefined;
    auction: {
      id: string;
      sellerId: string;
      status: string;
      startAt: Date;
      endAt: Date;
      startingPrice: Prisma.Decimal | number | string;
      listing: {
        status: string;
        entryFeeStatus: string;
        tenantId?: string | null;
      };
    };
    now?: Date;
  },
): Promise<BidderAuthorizationResult> {
  const { user, auction } = input;
  const now = input.now ?? new Date();

  // 1. Authenticated customer check
  if (!user) {
    return {
      ok: false,
      code: "UNAUTHENTICATED",
      error: "Please sign in as a registered buyer to participate in bidding.",
      nextActionUrl: `/login?redirect=/auction/${auction.id}`,
    };
  }
  if (user.role !== "BUYER") {
    return {
      ok: false,
      code: "WRONG_ROLE",
      error: "Only buyer accounts are permitted to place bids.",
    };
  }
  if ((user.status && user.status !== "ACTIVE") || user.deletedAt) {
    return {
      ok: false,
      code: "ACCOUNT_INACTIVE",
      error: "Your account is not active. Please contact ETauction support.",
    };
  }
  if (
    user.tenantId &&
    auction.listing.tenantId &&
    user.tenantId !== auction.listing.tenantId
  ) {
    return {
      ok: false,
      code: "TENANT_MISMATCH",
      error: "Auction not found in your marketplace organization.",
    };
  }
  if (auction.sellerId === user.id) {
    return {
      ok: false,
      code: "OWN_AUCTION",
      error: "You cannot bid on your own auction.",
    };
  }

  // 7. Auction is active and accepting bids
  const eligibility = bidEligibility(
    {
      auctionStatus: auction.status,
      listingStatus: auction.listing.status,
      entryFeeStatus: auction.listing.entryFeeStatus,
      startAt: auction.startAt,
      endAt: auction.endAt,
    },
    now,
  );
  if (!eligibility.ok) {
    return {
      ok: false,
      code: "AUCTION_INELIGIBLE",
      error: eligibility.message,
    };
  }

  // Fetch bidder registration for this specific auction
  const registration = await db.buyerBidRegistration.findUnique({
    where: {
      auctionId_buyerId: {
        auctionId: auction.id,
        buyerId: user.id,
      },
    },
    select: {
      id: true,
      status: true,
      entryFeeStatus: true,
      entryFeeNote: true,
      applicationStatus: true,
      submittedAt: true,
      identityVerified: true,
      depositStatus: true,
      securityDepositAmount: true,
      agreedToTerms: true,
      declaredAccurate: true,
      fullLegalName: true,
      nationalIdNumber: true,
      correctionNote: true,
      note: true,
    },
  });

  // 2. Entry fee is approved
  if (!registration) {
    return {
      ok: false,
      code: "ENTRY_FEE_REQUIRED",
      error:
        "You must pay the platform entry fee and complete bidder registration before bidding on this auction.",
      nextActionUrl: `/payment/entry-fee?auctionId=${encodeURIComponent(auction.id)}`,
    };
  }

  if (!isEntryFeeApproved(registration)) {
    if (
      registration.entryFeeStatus === "REJECTED" ||
      registration.status === "REJECTED"
    ) {
      const reason = registration.entryFeeNote || registration.note;
      return {
        ok: false,
        code: "ENTRY_FEE_REJECTED",
        error: `Your entry-fee payment was rejected${reason ? ` (${reason})` : ""}. Please resubmit your entry-fee payment proof to continue.`,
        nextActionUrl: `/payment/entry-fee?auctionId=${encodeURIComponent(auction.id)}`,
      };
    }
    return {
      ok: false,
      code: "ENTRY_FEE_PENDING",
      error:
        "Your entry-fee payment is pending admin verification. Bidder registration will unlock once your payment is approved.",
      nextActionUrl: `/payment/entry-fee?auctionId=${encodeURIComponent(auction.id)}`,
    };
  }

  // 6. Check application status for this specific auction
  if (registration.applicationStatus === "SUSPENDED") {
    return {
      ok: false,
      code: "REGISTRATION_SUSPENDED",
      error:
        "Your bidder registration for this auction has been suspended by administration. Contact support for details.",
    };
  }
  if (registration.applicationStatus === "REJECTED") {
    const reason = registration.correctionNote || registration.note;
    return {
      ok: false,
      code: "REGISTRATION_REJECTED",
      error: `Your bidder registration for this auction was rejected${reason ? `: ${reason}` : "."}`,
    };
  }
  if (registration.applicationStatus === "REQUIRES_CORRECTION") {
    const reason = registration.correctionNote || registration.note;
    return {
      ok: false,
      code: "REGISTRATION_REQUIRES_CORRECTION",
      error: `Your bidder registration requires correction${reason ? `: ${reason}` : "."} Update and resubmit your registration form to continue.`,
      nextActionUrl: `/auction/${encodeURIComponent(auction.id)}/register`,
    };
  }

  // 3. Bidder registration is complete
  if (
    registration.applicationStatus === "INCOMPLETE" ||
    !registration.submittedAt ||
    !registration.agreedToTerms ||
    !registration.declaredAccurate ||
    !registration.fullLegalName ||
    !registration.nationalIdNumber
  ) {
    return {
      ok: false,
      code: "REGISTRATION_INCOMPLETE",
      error:
        "Your entry fee is approved, but you must complete and submit the bidder registration form before placing a bid.",
      nextActionUrl: `/auction/${encodeURIComponent(auction.id)}/register`,
    };
  }

  if (registration.applicationStatus === "PENDING_REVIEW") {
    return {
      ok: false,
      code: "REGISTRATION_PENDING_REVIEW",
      error:
        "Your bidder registration has been submitted and is awaiting administrator review and approval.",
      nextActionUrl: `/auction/${encodeURIComponent(auction.id)}/register`,
    };
  }

  if (registration.applicationStatus !== "APPROVED") {
    return {
      ok: false,
      code: "REGISTRATION_INCOMPLETE",
      error: "Your bidder registration is not approved for this auction.",
      nextActionUrl: `/auction/${encodeURIComponent(auction.id)}/register`,
    };
  }

  // 4. Identity verification is approved
  if (!registration.identityVerified) {
    return {
      ok: false,
      code: "IDENTITY_NOT_VERIFIED",
      error:
        "Your identity documents have not yet been verified by an administrator.",
    };
  }

  // 5. Security deposit (1.5%) is confirmed
  const requiredDeposit = calculateSecurityDeposit(
    typeof auction.startingPrice === "number" ||
      typeof auction.startingPrice === "string"
      ? auction.startingPrice
      : auction.startingPrice.toString(),
  );
  const recordedDeposit = Number(registration.securityDepositAmount ?? 0);
  if (
    registration.depositStatus !== "CONFIRMED" ||
    recordedDeposit + 0.01 < requiredDeposit
  ) {
    return {
      ok: false,
      code: "DEPOSIT_NOT_CONFIRMED",
      error: `Your 1.5% refundable security deposit (${requiredDeposit.toLocaleString()} ETB) has not yet been confirmed by administration.`,
    };
  }

  return {
    ok: true,
    registrationId: registration.id,
  };
}
