import "server-only";

import { prisma } from "@/lib/prisma";
import { crossTenant } from "@/lib/tenant";
import {
  calculateBidderEntryFee,
  calculateSecurityDeposit,
  isBidderFullyApproved,
} from "@/lib/bidder-registration-shared";
import type {
  AuctionBidderRecord,
  AuctionMonitoringSummary,
  BidderBidHistoryItem,
  BidderParticipationStatus,
} from "@/lib/auction-management-types";

export async function getAuthorizedAuctionBiddersData(
  auctionId: string,
  actor: { id: string; role: string; tenantId?: string | null },
): Promise<
  | { ok: false; reason: "NOT_FOUND" | "FORBIDDEN" }
  | {
      ok: true;
      auction: AuctionMonitoringSummary;
      bidders: AuctionBidderRecord[];
    }
> {
  if (actor.role !== "SELLER" && actor.role !== "ADMIN") {
    return { ok: false, reason: "FORBIDDEN" };
  }

  const auction = await prisma.auction.findUnique({
    where: { id: auctionId },
    include: {
      listing: {
        include: {
          category: { select: { name: true } },
          images: {
            orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }],
            take: 1,
          },
        },
      },
      entryFees: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      buyerRegistrations: {
        orderBy: [{ submittedAt: "desc" }, { createdAt: "desc" }],
        include: {
          buyer: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              avatarUrl: true,
              status: true,
              createdAt: true,
              emailVerifiedAt: true,
              buyerProfile: {
                select: {
                  address: true,
                  preferredLocation: true,
                  idDocumentUrl: true,
                  isVerified: true,
                },
              },
            },
          },
        },
      },
      bids: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          payment: {
            select: {
              id: true,
              amount: true,
              currency: true,
              method: true,
              status: true,
              transactionRef: true,
              receiptUrl: true,
            },
          },
        },
      },
    },
  });

  if (!auction) return { ok: false, reason: "NOT_FOUND" };

  if (actor.role === "SELLER" && auction.sellerId !== actor.id) {
    return { ok: false, reason: "FORBIDDEN" };
  }
  if (
    actor.role !== "ADMIN" &&
    crossTenant(actor.tenantId ?? null, auction.listing.tenantId ?? null)
  ) {
    return { ok: false, reason: "FORBIDDEN" };
  }

  const bidsByBidder = new Map<string, BidderBidHistoryItem[]>();
  let totalApprovedBids = 0;

  for (const bid of auction.bids) {
    if (bid.status === "APPROVED") {
      totalApprovedBids += 1;
    }
    const item: BidderBidHistoryItem = {
      id: bid.id,
      amount: Number(bid.amount),
      status: bid.status,
      createdAt: bid.createdAt.toISOString(),
      approvedAt: bid.approvedAt ? bid.approvedAt.toISOString() : null,
      payment: bid.payment
        ? {
            id: bid.payment.id,
            amount: Number(bid.payment.amount),
            currency: bid.payment.currency,
            method: bid.payment.method,
            status: bid.payment.status,
            transactionRef: bid.payment.transactionRef,
            receiptUrl: bid.payment.receiptUrl,
          }
        : null,
    };
    const existing = bidsByBidder.get(bid.bidderId);
    if (existing) {
      existing.push(item);
    } else {
      bidsByBidder.set(bid.bidderId, [item]);
    }
  }

  const currentHighestBidNum = Number(auction.currentHighestBid || 0);
  const startingPriceNum = Number(auction.startingPrice);

  const bidders: AuctionBidderRecord[] = auction.buyerRegistrations.map(
    (reg) => {
      const history = bidsByBidder.get(reg.buyerId) ?? [];
      const approvedHistory = history.filter((b) => b.status === "APPROVED");
      const latestBid = history[0] ?? null;
      const highestApproved =
        approvedHistory.length > 0
          ? auction.type === "REVERSE"
            ? Math.min(...approvedHistory.map((b) => b.amount))
            : Math.max(...approvedHistory.map((b) => b.amount))
          : null;

      const approvedToBid = isBidderFullyApproved(reg);
      let participationStatus: BidderParticipationStatus;

      if (reg.applicationStatus === "SUSPENDED") {
        participationStatus = "SUSPENDED";
      } else if (
        reg.applicationStatus === "REJECTED" ||
        reg.entryFeeStatus === "REJECTED" ||
        reg.status === "REJECTED"
      ) {
        participationStatus = "REJECTED";
      } else if (
        auction.highestBidderId === reg.buyerId &&
        currentHighestBidNum > 0
      ) {
        participationStatus = "LEADING";
      } else if (history.length > 0 && approvedToBid) {
        participationStatus = "ACTIVE_BIDDER";
      } else if (approvedToBid) {
        participationStatus = "ELIGIBLE_READY";
      } else {
        participationStatus = "PENDING_APPROVAL";
      }

      return {
        id: reg.id,
        auctionId: reg.auctionId,
        buyerId: reg.buyerId,
        status: reg.status,
        feeAmount: Number(reg.feeAmount),
        currency: reg.currency,
        paymentMethod: reg.paymentMethod,
        paymentProofUrl: reg.paymentProofUrl,
        txRef: reg.txRef,
        paidAt: reg.paidAt ? reg.paidAt.toISOString() : null,
        note: reg.note,
        createdAt: reg.createdAt.toISOString(),
        updatedAt: reg.updatedAt.toISOString(),

        entryFeeStatus: reg.entryFeeStatus,
        entryFeeReviewedAt: reg.entryFeeReviewedAt
          ? reg.entryFeeReviewedAt.toISOString()
          : null,
        entryFeeNote: reg.entryFeeNote,

        applicationStatus: reg.applicationStatus,
        submittedAt: reg.submittedAt ? reg.submittedAt.toISOString() : null,
        reviewedAt: reg.reviewedAt ? reg.reviewedAt.toISOString() : null,
        approvedAt: reg.approvedAt ? reg.approvedAt.toISOString() : null,
        internalReviewNote:
          actor.role === "ADMIN" ? reg.internalReviewNote : null,
        correctionNote: reg.correctionNote,

        fullLegalName: reg.fullLegalName,
        gender: reg.gender,
        dateOfBirth: reg.dateOfBirth ? reg.dateOfBirth.toISOString() : null,
        nationality: reg.nationality,
        email: reg.email,
        phone: reg.phone,
        phoneVerified: reg.phoneVerified,
        region: reg.region,
        city: reg.city,
        subCity: reg.subCity,
        woreda: reg.woreda,
        specificAddress: reg.specificAddress,

        idType: reg.idType,
        nationalIdNumber: reg.nationalIdNumber,
        nationalIdFrontUrl: reg.nationalIdFrontUrl,
        nationalIdBackUrl: reg.nationalIdBackUrl,
        profilePhotoMediaId: reg.profilePhotoMediaId,
        profilePhotoUrl: reg.profilePhotoUrl,
        addressProofUrl: reg.addressProofUrl,
        identityVerified: reg.identityVerified,
        identityVerifiedAt: reg.identityVerifiedAt
          ? reg.identityVerifiedAt.toISOString()
          : null,

        listingInitialPrice: reg.listingInitialPrice
          ? Number(reg.listingInitialPrice)
          : null,
        securityDepositRate: Number(reg.securityDepositRate),
        securityDepositAmount: reg.securityDepositAmount
          ? Number(reg.securityDepositAmount)
          : null,
        minimumBidAmount: reg.minimumBidAmount
          ? Number(reg.minimumBidAmount)
          : null,
        minimumBidIncrement: reg.minimumBidIncrement
          ? Number(reg.minimumBidIncrement)
          : null,
        depositMethod: reg.depositMethod,
        depositTxRef: reg.depositTxRef,
        depositProofUrl: reg.depositProofUrl,
        depositStatus: reg.depositStatus,
        depositConfirmedAt: reg.depositConfirmedAt
          ? reg.depositConfirmedAt.toISOString()
          : null,
        depositNote: reg.depositNote,

        bidderType: reg.bidderType,
        companyName: reg.companyName,
        companyRegNumber: reg.companyRegNumber,
        authorizedRepName: reg.authorizedRepName,
        authorizedRepPosition: reg.authorizedRepPosition,
        authorizedRepIdNumber: reg.authorizedRepIdNumber,
        authorizedRepPhone: reg.authorizedRepPhone,
        refundBankName: reg.refundBankName,
        refundAccountHolder: reg.refundAccountHolder,
        refundAccountNumber: reg.refundAccountNumber,
        refundBankBranch: reg.refundBankBranch,
        emergencyContactName: reg.emergencyContactName,
        emergencyContactPhone: reg.emergencyContactPhone,
        emergencyContactRel: reg.emergencyContactRel,
        agreedToTerms: reg.agreedToTerms,
        agreedToTermsAt: reg.agreedToTermsAt
          ? reg.agreedToTermsAt.toISOString()
          : null,
        declaredAccurate: reg.declaredAccurate,
        declaredAccurateAt: reg.declaredAccurateAt
          ? reg.declaredAccurateAt.toISOString()
          : null,

        buyer: {
          id: reg.buyer.id,
          name: reg.buyer.name,
          email: reg.buyer.email,
          phone: reg.buyer.phone,
          avatarUrl: reg.buyer.avatarUrl,
          status: reg.buyer.status,
          createdAt: reg.buyer.createdAt.toISOString(),
          emailVerifiedAt: reg.buyer.emailVerifiedAt
            ? reg.buyer.emailVerifiedAt.toISOString()
            : null,
          buyerProfile: reg.buyer.buyerProfile,
        },

        participationStatus,
        isApprovedToBid: approvedToBid,
        totalBidsSubmitted: history.length,
        approvedBidsCount: approvedHistory.length,
        latestBidAmount: latestBid ? latestBid.amount : null,
        latestBidAt: latestBid ? latestBid.createdAt : null,
        highestBidAmount: highestApproved,
        bidHistory: history,
      };
    },
  );

  const summary: AuctionMonitoringSummary = {
    id: auction.id,
    sellerId: auction.sellerId,
    type: auction.type,
    status: auction.status,
    startingPrice: startingPriceNum,
    minBidIncrement: Number(auction.minBidIncrement),
    currentHighestBid: currentHighestBidNum,
    highestBidderId: auction.highestBidderId,
    requiredBidderEntryFee: calculateBidderEntryFee(startingPriceNum),
    securityDepositAmount: calculateSecurityDeposit(startingPriceNum),
    sellerEntryFeeStatus:
      auction.entryFees[0]?.status ?? auction.listing.entryFeeStatus ?? "UNPAID",
    sellerEntryFeeAmount: auction.entryFees[0]
      ? Number(auction.entryFees[0].amount)
      : null,
    createdAt: auction.createdAt.toISOString(),
    startAt: auction.startAt.toISOString(),
    endAt: auction.endAt.toISOString(),
    totalParticipatingBidders: bidders.length,
    totalApprovedBids,
    totalBids: auction.bids.length,
    listing: {
      id: auction.listing.id,
      title: auction.listing.title,
      description: auction.listing.description,
      status: auction.listing.status,
      city: auction.listing.city,
      region: auction.listing.region,
      categoryName: auction.listing.category.name,
      coverImageUrl: auction.listing.images[0]?.url ?? null,
    },
  };

  return { ok: true, auction: summary, bidders };
}
