import "server-only";

import type { Prisma } from "@/app/generated/prisma/client";

export async function deleteAuctionWithHistory(
  transaction: Prisma.TransactionClient,
  auctionId: string,
) {
  const auction = await transaction.auction.findUnique({
    where: { id: auctionId },
    select: {
      id: true,
      listingId: true,
      status: true,
      listing: { select: { title: true } },
    },
  });
  if (!auction) return null;

  const results = await transaction.auctionResult.findMany({
    where: { auctionId },
    select: { id: true },
  });
  const bids = await transaction.bid.findMany({
    where: { auctionId },
    select: { id: true },
  });
  const deletedPayments = await transaction.payment.deleteMany({
    where: { auctionResultId: { in: results.map((result) => result.id) } },
  });
  await transaction.auctionResult.deleteMany({ where: { auctionId } });

  const deletedExtensions = await transaction.auctionExtension.deleteMany({
    where: { auctionId },
  });
  const deletedBidPayments = await transaction.bidPayment.deleteMany({
    where: { bidId: { in: bids.map((bid) => bid.id) } },
  });
  const deletedBids = await transaction.bid.deleteMany({
    where: { auctionId },
  });
  const deletedSellerEntryFees = await transaction.auctionEntryFee.deleteMany({
    where: { auctionId },
  });
  const deletedBuyerRegistrations =
    await transaction.buyerBidRegistration.deleteMany({
      where: { auctionId },
    });
  const deletedBuyerEntryFees =
    await transaction.buyerAuctionEntryFee.deleteMany({
      where: { auctionId },
    });
  const deletedWatchlistItems = await transaction.watchlistItem.deleteMany({
    where: { auctionId },
  });

  await transaction.auction.delete({ where: { id: auctionId } });

  return {
    auction,
    deletedRecords: {
      results: results.length,
      payments: deletedPayments.count,
      bids: deletedBids.count,
      bidPayments: deletedBidPayments.count,
      extensions: deletedExtensions.count,
      sellerEntryFees: deletedSellerEntryFees.count,
      buyerRegistrations: deletedBuyerRegistrations.count,
      buyerEntryFees: deletedBuyerEntryFees.count,
      watchlistItems: deletedWatchlistItems.count,
    },
  };
}
