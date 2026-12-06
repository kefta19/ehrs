import "server-only";

import { prisma } from "@/lib/prisma";
import type {
  OverviewActivityItem,
  OverviewBidRecord,
  OverviewRegistrationRecord,
  OverviewSettlementTransaction,
  SellerOverviewPayload,
} from "@/lib/seller-overview-types";

function formatAuditTitle(action: string): {
  title: string;
  category: OverviewActivityItem["category"];
  tone: OverviewActivityItem["tone"];
} {
  if (action.includes("BIDDER")) {
    return {
      title: action.replaceAll("_", " "),
      category: "BIDDER",
      tone: action.includes("APPROVED")
        ? "emerald"
        : action.includes("REJECTED") || action.includes("SUSPENDED")
          ? "rose"
          : "blue",
    };
  }
  if (action.includes("BID")) {
    return {
      title: action.replaceAll("_", " "),
      category: "BID",
      tone: "blue",
    };
  }
  if (action.includes("PAYMENT") || action.includes("ENTRY_FEE")) {
    return {
      title: action.replaceAll("_", " "),
      category: "SETTLEMENT",
      tone: action.includes("CONFIRMED") || action.includes("PAID")
        ? "emerald"
        : "amber",
    };
  }
  return {
    title: action.replaceAll("_", " "),
    category: "AUCTION",
    tone: action.includes("APPROVED") || action.includes("COMPLETED")
      ? "emerald"
      : action.includes("CANCELLED") || action.includes("REJECTED")
        ? "rose"
        : "purple",
  };
}

export async function getSellerOverviewData(
  sellerId: string,
  auctionIds: string[],
  listingIds: string[],
): Promise<SellerOverviewPayload> {
  if (auctionIds.length === 0) {
    return {
      bids: [],
      registrations: [],
      transactions: [],
      activities: [],
      totalBidsAllTime: 0,
      uniqueBiddersAllTime: 0,
    };
  }

  const [
    rawBids,
    rawRegistrations,
    rawResults,
    rawSellerEntryFees,
    rawAuditLogs,
    totalBidsAllTime,
    distinctRegistrants,
  ] = await Promise.all([
    prisma.bid.findMany({
      where: { auction: { sellerId } },
      orderBy: { createdAt: "desc" },
      take: 300,
      select: {
        id: true,
        auctionId: true,
        bidderId: true,
        amount: true,
        status: true,
        createdAt: true,
        approvedAt: true,
        bidder: {
          select: { id: true, name: true },
        },
        auction: {
          select: {
            id: true,
            type: true,
            status: true,
            highestBidderId: true,
            listing: {
              select: {
                title: true,
                images: {
                  orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }],
                  take: 1,
                  select: { url: true },
                },
              },
            },
          },
        },
        payment: {
          select: {
            id: true,
            amount: true,
            currency: true,
            method: true,
            status: true,
            transactionRef: true,
            createdAt: true,
            verifiedAt: true,
          },
        },
      },
    }),
    prisma.buyerBidRegistration.findMany({
      where: { auction: { sellerId } },
      orderBy: [{ submittedAt: "desc" }, { createdAt: "desc" }],
      take: 300,
      select: {
        id: true,
        auctionId: true,
        buyerId: true,
        status: true,
        feeAmount: true,
        currency: true,
        entryFeeStatus: true,
        applicationStatus: true,
        identityVerified: true,
        depositStatus: true,
        fullLegalName: true,
        profilePhotoMediaId: true,
        profilePhotoUrl: true,
        submittedAt: true,
        createdAt: true,
        approvedAt: true,
        buyer: {
          select: { id: true, name: true, avatarUrl: true },
        },
        auction: {
          select: {
            id: true,
            listing: { select: { title: true } },
          },
        },
      },
    }),
    prisma.auctionResult.findMany({
      where: { auction: { sellerId } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        auctionId: true,
        winningBidderId: true,
        winningAmount: true,
        depositDue: true,
        reserveMet: true,
        winnerReviewStatus: true,
        isSettled: true,
        createdAt: true,
        winningBidder: { select: { name: true } },
        auction: {
          select: {
            listing: { select: { title: true } },
          },
        },
        payments: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            amount: true,
            currency: true,
            method: true,
            status: true,
            transactionRef: true,
            paidAt: true,
            createdAt: true,
          },
        },
      },
    }),
    prisma.auctionEntryFee.findMany({
      where: { auction: { sellerId } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        auctionId: true,
        amount: true,
        currency: true,
        method: true,
        status: true,
        txRef: true,
        confirmedAt: true,
        createdAt: true,
        listing: { select: { title: true } },
      },
    }),
    prisma.auditLog.findMany({
      where: {
        OR: [
          { actorId: sellerId },
          { entityType: "Auction", entityId: { in: auctionIds } },
          ...(listingIds.length > 0
            ? [{ entityType: "Listing", entityId: { in: listingIds } }]
            : []),
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        action: true,
        module: true,
        entityType: true,
        entityId: true,
        createdAt: true,
      },
    }),
    prisma.bid.count({ where: { auction: { sellerId } } }),
    prisma.buyerBidRegistration.findMany({
      where: { auction: { sellerId } },
      distinct: ["buyerId"],
      select: { buyerId: true },
    }),
  ]);

  // Compute bid counts per (auctionId, bidderId) for registration list
  const bidsPerReg = new Map<string, number>();
  for (const b of rawBids) {
    const key = `${b.auctionId}:${b.bidderId}`;
    bidsPerReg.set(key, (bidsPerReg.get(key) ?? 0) + 1);
  }

  // Track latest winning/highest approved bid id per auction
  const topBidIdByAuction = new Map<string, string>();
  for (const b of rawBids) {
    if (
      b.status === "APPROVED" &&
      b.auction.highestBidderId === b.bidderId &&
      !topBidIdByAuction.has(b.auctionId)
    ) {
      topBidIdByAuction.set(b.auctionId, b.id);
    }
  }

  const bids: OverviewBidRecord[] = rawBids.map((b) => ({
    id: b.id,
    auctionId: b.auctionId,
    auctionTitle: b.auction.listing.title,
    auctionCoverUrl: b.auction.listing.images[0]?.url ?? null,
    auctionStatus: b.auction.status,
    auctionType: b.auction.type,
    isHighestBidder: topBidIdByAuction.get(b.auctionId) === b.id,
    bidderId: b.bidderId,
    bidderName: b.bidder.name,
    amount: Number(b.amount),
    status: b.status,
    createdAt: b.createdAt.toISOString(),
    approvedAt: b.approvedAt ? b.approvedAt.toISOString() : null,
    payment: b.payment
      ? {
          id: b.payment.id,
          amount: Number(b.payment.amount),
          currency: b.payment.currency,
          method: b.payment.method,
          status: b.payment.status,
          transactionRef: b.payment.transactionRef,
          createdAt: b.payment.createdAt.toISOString(),
          verifiedAt: b.payment.verifiedAt
            ? b.payment.verifiedAt.toISOString()
            : null,
        }
      : null,
  }));

  const registrations: OverviewRegistrationRecord[] = rawRegistrations.map(
    (r) => ({
      id: r.id,
      auctionId: r.auctionId,
      auctionTitle: r.auction.listing.title,
      buyerId: r.buyerId,
      displayName: r.fullLegalName || r.buyer.name,
      profilePhotoMediaId: r.profilePhotoMediaId,
      profilePhotoUrl: r.profilePhotoUrl,
      avatarUrl: r.buyer.avatarUrl,
      entryFeeStatus: r.entryFeeStatus,
      feeAmount: Number(r.feeAmount),
      currency: r.currency,
      status: r.status,
      applicationStatus: r.applicationStatus,
      identityVerified: r.identityVerified,
      depositStatus: r.depositStatus,
      registrationDate: (r.submittedAt ?? r.createdAt).toISOString(),
      approvedAt: r.approvedAt ? r.approvedAt.toISOString() : null,
      bidsSubmittedCount: bidsPerReg.get(`${r.auctionId}:${r.buyerId}`) ?? 0,
    }),
  );

  const transactions: OverviewSettlementTransaction[] = [
    ...rawResults.flatMap((res) =>
      res.payments.map((p) => ({
        id: p.id,
        auctionId: res.auctionId,
        auctionTitle: res.auction.listing.title,
        payerName: res.winningBidder.name,
        kind: "ESCROW_DEPOSIT" as const,
        amount: Number(p.amount),
        currency: p.currency,
        method: p.method,
        status: p.status,
        transactionRef: p.transactionRef,
        timestamp: (p.paidAt ?? p.createdAt).toISOString(),
      })),
    ),
    ...rawSellerEntryFees.map((f) => ({
      id: f.id,
      auctionId: f.auctionId,
      auctionTitle: f.listing.title,
      payerName: "Auction Owner",
      kind: "SELLER_ENTRY_FEE" as const,
      amount: Number(f.amount),
      currency: f.currency,
      method: f.method ?? "UNSPECIFIED",
      status: f.status,
      transactionRef: f.txRef,
      timestamp: (f.confirmedAt ?? f.createdAt).toISOString(),
    })),
  ].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  );

  const auctionTitleMap = new Map<string, string>();
  for (const b of bids) auctionTitleMap.set(b.auctionId, b.auctionTitle);
  for (const r of registrations) auctionTitleMap.set(r.auctionId, r.auctionTitle);
  for (const res of rawResults) {
    auctionTitleMap.set(res.auctionId, res.auction.listing.title);
  }

  const timelineItems: OverviewActivityItem[] = [
    ...bids.slice(0, 10).map((b) => ({
      id: `bid-${b.id}`,
      auctionId: b.auctionId,
      auctionTitle: b.auctionTitle,
      title: `New bid placed (${b.amount.toLocaleString()} ETB)`,
      description: `${b.bidderName} submitted a ${b.status.toLowerCase()} bid.`,
      category: "BID" as const,
      statusLabel: b.status,
      tone:
        b.status === "APPROVED"
          ? ("emerald" as const)
          : b.status === "REJECTED"
            ? ("rose" as const)
            : ("amber" as const),
      timestamp: b.createdAt,
    })),
    ...registrations.slice(0, 10).map((r) => ({
      id: `reg-${r.id}`,
      auctionId: r.auctionId,
      auctionTitle: r.auctionTitle,
      title: `Bidder registered: ${r.displayName}`,
      description: `Entry fee: ${r.entryFeeStatus} · Verification: ${r.applicationStatus.replaceAll("_", " ")}`,
      category: "BIDDER" as const,
      statusLabel: r.applicationStatus.replaceAll("_", " "),
      tone:
        r.applicationStatus === "APPROVED"
          ? ("emerald" as const)
          : r.applicationStatus === "REJECTED"
            ? ("rose" as const)
            : ("blue" as const),
      timestamp: r.registrationDate,
    })),
    ...rawResults.slice(0, 8).map((res) => ({
      id: `res-${res.id}`,
      auctionId: res.auctionId,
      auctionTitle: res.auction.listing.title,
      title: res.reserveMet
        ? `Winner determined: ${res.winningBidder.name}`
        : "Auction ended (Reserve not met)",
      description: `Winning bid: ${Number(res.winningAmount).toLocaleString()} ETB · Review: ${res.winnerReviewStatus}`,
      category: "SETTLEMENT" as const,
      statusLabel: res.isSettled ? "SETTLED" : res.winnerReviewStatus,
      tone: res.isSettled ? ("emerald" as const) : ("purple" as const),
      timestamp: res.createdAt.toISOString(),
    })),
    ...rawAuditLogs.slice(0, 12).map((log) => {
      const meta = formatAuditTitle(log.action);
      const auctionId =
        log.entityType === "Auction" ? (log.entityId ?? null) : null;
      return {
        id: `audit-${log.id}`,
        auctionId,
        auctionTitle:
          (auctionId && auctionTitleMap.get(auctionId)) ||
          log.module ||
          "Auction Activity",
        title: meta.title,
        description: `${log.module} event recorded in audit log`,
        category: meta.category,
        statusLabel: log.module,
        tone: meta.tone,
        timestamp: log.createdAt.toISOString(),
      };
    }),
  ]
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    )
    .slice(0, 20);

  return {
    bids,
    registrations,
    transactions,
    activities: timelineItems,
    totalBidsAllTime,
    uniqueBiddersAllTime: distinctRegistrants.length,
  };
}
