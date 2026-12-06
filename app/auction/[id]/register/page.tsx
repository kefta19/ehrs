import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { roleHome } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { computeAuctionFinancialSummary } from "@/lib/bidder-registration-shared";
import {
  BidderRegistrationClient,
  type BidderRegistrationInitialData,
} from "@/components/bidder-registration-client";

export const dynamic = "force-dynamic";

export default async function AuctionBidderRegisterPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?redirect=/auction/${encodeURIComponent(id)}/register`);
  }
  if (user.role !== "BUYER") {
    redirect(roleHome(user.role));
  }

  const [auction, userRecord, registration] = await Promise.all([
    prisma.auction.findUnique({
      where: { id },
      select: {
        id: true,
        sellerId: true,
        type: true,
        status: true,
        startingPrice: true,
        currentHighestBid: true,
        minBidIncrement: true,
        startAt: true,
        endAt: true,
        listing: {
          select: {
            title: true,
            status: true,
            city: true,
            region: true,
            tenantId: true,
            category: { select: { name: true } },
            images: { orderBy: { displayOrder: "asc" }, take: 1 },
          },
        },
      },
    }),
    prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        buyerProfile: { select: { address: true } },
      },
    }),
    prisma.buyerBidRegistration.findUnique({
      where: { auctionId_buyerId: { auctionId: id, buyerId: user.id } },
    }),
  ]);

  if (
    !auction ||
    auction.listing.status !== "APPROVED" ||
    auction.sellerId === user.id ||
    (user.tenantId &&
      auction.listing.tenantId &&
      user.tenantId !== auction.listing.tenantId)
  ) {
    redirect("/buyer?tab=browse");
  }

  const financials = computeAuctionFinancialSummary({
    startingPrice: auction.startingPrice.toString(),
    currentHighestBid: auction.currentHighestBid.toString(),
    minBidIncrement: auction.minBidIncrement.toString(),
    type: auction.type,
  });

  const payload: BidderRegistrationInitialData = {
    auction: {
      id: auction.id,
      type: auction.type,
      status: auction.status,
      startingPrice: Number(auction.startingPrice),
      currentHighestBid: Number(auction.currentHighestBid),
      minBidIncrement: Number(auction.minBidIncrement),
      startAt: auction.startAt.toISOString(),
      endAt: auction.endAt.toISOString(),
      listing: {
        title: auction.listing.title,
        city: auction.listing.city,
        region: auction.listing.region,
        category: auction.listing.category.name,
        imageUrl: auction.listing.images[0]?.url ?? null,
      },
    },
    financials,
    user: {
      id: user.id,
      name: userRecord?.name ?? user.name,
      email: userRecord?.email ?? user.email,
      phone: userRecord?.phone ?? "",
      address: userRecord?.buyerProfile?.address ?? "",
    },
    registration: registration
      ? {
          id: registration.id,
          status: registration.status,
          entryFeeStatus: registration.entryFeeStatus,
          entryFeeNote: registration.entryFeeNote,
          feeAmount: Number(registration.feeAmount),
          txRef: registration.txRef,
          paymentMethod: registration.paymentMethod,
          applicationStatus: registration.applicationStatus,
          submittedAt: registration.submittedAt?.toISOString() ?? null,
          reviewedAt: registration.reviewedAt?.toISOString() ?? null,
          approvedAt: registration.approvedAt?.toISOString() ?? null,
          correctionNote: registration.correctionNote ?? registration.note,
          approvalDialogSeenAt:
            registration.approvalDialogSeenAt?.toISOString() ?? null,
          identityVerified: registration.identityVerified,
          depositStatus: registration.depositStatus,
          fullLegalName: registration.fullLegalName ?? "",
          gender: registration.gender ?? "",
          dateOfBirth: registration.dateOfBirth
            ? registration.dateOfBirth.toISOString().slice(0, 10)
            : "",
          nationality: registration.nationality ?? "Ethiopian",
          email: registration.email ?? userRecord?.email ?? user.email,
          phone: registration.phone ?? userRecord?.phone ?? "",
          phoneVerified: registration.phoneVerified,
          region: registration.region ?? "Addis Ababa",
          city: registration.city ?? "Addis Ababa",
          subCity: registration.subCity ?? "",
          woreda: registration.woreda ?? "",
          specificAddress: registration.specificAddress ?? "",
          idType:
            (registration.idType as
              | "FAYDA_ID"
              | "NATIONAL_ID"
              | "PASSPORT"
              | "DRIVING_LICENSE") || "FAYDA_ID",
          nationalIdNumber: registration.nationalIdNumber ?? "",
          nationalIdFrontUrl: registration.nationalIdFrontUrl ?? "",
          nationalIdBackUrl: registration.nationalIdBackUrl ?? "",
          profilePhotoUrl: registration.profilePhotoUrl ?? "",
          addressProofUrl: registration.addressProofUrl ?? "",
          depositMethod:
            (registration.depositMethod as
              | "TELEBIRR"
              | "CHAPA"
              | "BANK_TRANSFER") || "BANK_TRANSFER",
          depositTxRef: registration.depositTxRef ?? "",
          depositProofUrl: registration.depositProofUrl ?? "",
          bidderType: registration.bidderType,
          companyName: registration.companyName ?? "",
          companyRegNumber: registration.companyRegNumber ?? "",
          authorizedRepName: registration.authorizedRepName ?? "",
          authorizedRepPosition: registration.authorizedRepPosition ?? "",
          authorizedRepIdNumber: registration.authorizedRepIdNumber ?? "",
          authorizedRepPhone: registration.authorizedRepPhone ?? "",
          refundBankName:
            registration.refundBankName ??
            "Commercial Bank of Ethiopia (CBE)",
          refundAccountHolder: registration.refundAccountHolder ?? "",
          refundAccountNumber: registration.refundAccountNumber ?? "",
          refundBankBranch: registration.refundBankBranch ?? "",
          emergencyContactName: registration.emergencyContactName ?? "",
          emergencyContactPhone: registration.emergencyContactPhone ?? "",
          emergencyContactRel: registration.emergencyContactRel ?? "",
          agreedToTerms: registration.agreedToTerms,
          declaredAccurate: registration.declaredAccurate,
        }
      : null,
  };

  return <BidderRegistrationClient data={payload} />;
}
