import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AuctionDetailClient } from "@/components/auction-detail-client";
import { syncAuctionStatuses } from "@/lib/auction-lifecycle";
import {
  calculateBidderEntryFee,
  calculateSecurityDeposit,
  getBidderWorkflowStage,
  isBidderFullyApproved,
  isEntryFeeApproved,
} from "@/lib/bidder-registration-shared";

export const dynamic = "force-dynamic";

function anonymizeAuctionBids(
  bids: {
    id: string;
    amount: unknown;
    createdAt: Date;
    bidder: { id: string };
  }[],
  currentUserId?: string,
) {
  const bidderLabels = new Map<string, string>();
  let nextBidderNumber = 1;
  return bids.map((bid) => {
    if (bid.bidder.id !== currentUserId && !bidderLabels.has(bid.bidder.id)) {
      bidderLabels.set(bid.bidder.id, `Bidder ${nextBidderNumber}`);
      nextBidderNumber += 1;
    }
    return {
      id: bid.id,
      amount: bid.amount,
      createdAt: bid.createdAt,
      bidder: {
        name:
          bid.bidder.id === currentUserId
            ? "You"
            : bidderLabels.get(bid.bidder.id) ?? "Bidder",
      },
    };
  });
}

export default async function AuctionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  await syncAuctionStatuses().catch((error) =>
    console.error("Auction sync error:", error),
  );

  const auction = await prisma.auction.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      type: true,
      createdAt: true,
      startAt: true,
      endAt: true,
      startingPrice: true,
      currentHighestBid: true,
      minBidIncrement: true,
      result: {
        select: {
          winningAmount: true,
          reserveMet: true,
          winnerReviewStatus: true,
          winningBidderId: true,
        },
      },
      listing: {
        select: {
          id: true,
          title: true,
          status: true,
          description: true,
          condition: true,
          address: true,
          city: true,
          region: true,
          country: true,
          features: true,
          attributes: true,
          videoUrl: true,
          images: { orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }] },
          category: { select: { name: true } },
          seller: {
            select: {
              id: true,
              name: true,
              sellerProfile: {
                select: {
                  businessName: true,
                  status: true,
                },
              },
            },
          },
        },
      },
      bids: {
        where: { status: "APPROVED" },
        orderBy: [{ amount: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        take: 10,
        select: {
          id: true,
          amount: true,
          createdAt: true,
          bidder: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
    },
  });

  if (!auction) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground transition-colors">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Auction Not Found</h1>
          <p className="text-slate-600 dark:text-slate-400">This auction does not exist.</p>
        </div>
      </div>
    );
  }

  const isOwnerOrAdmin =
    user?.role === "ADMIN" || user?.id === auction.listing.seller.id;

  // Only show approved auctions to public (owners and admins may inspect their own pre-approval auctions)
  if (
    !isOwnerOrAdmin &&
    auction.listing.status !== "APPROVED" &&
    !(auction.listing.status === "AUCTIONED" && auction.result?.reserveMet)
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground transition-colors">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Auction Not Available</h1>
          <p className="text-slate-600 dark:text-slate-400">This auction is not yet approved for public viewing.</p>
        </div>
      </div>
    );
  }

  const [totalApprovedBidsCount, registeredBiddersCount] = await Promise.all([
    prisma.bid.count({ where: { auctionId: id, status: "APPROVED" } }),
    isOwnerOrAdmin
      ? prisma.buyerBidRegistration.count({ where: { auctionId: id } })
      : Promise.resolve(null),
  ]);

  // Check user's bidder entry-fee & registration verification state
  let isApprovedToBid = false;
  let hasEntryFeeApproved = false;
  let entranceFee: {
    id: string;
    status: string;
    entryFeeStatus: string;
    entryFeeNote: string | null;
    applicationStatus: string;
    identityVerified: boolean;
    depositStatus: string;
    correctionNote: string | null;
    paymentProofUrl: string | null;
    note: string | null;
    workflowStage: string;
    showApprovalPopup: boolean;
    entryFeeAmount: number;
    securityDepositAmount: number;
  } | null = null;

  const entryFeeAmount = calculateBidderEntryFee(
    auction.startingPrice.toString(),
  );
  const securityDepositAmount = calculateSecurityDeposit(
    auction.startingPrice.toString(),
  );

  if (user) {
    const registration = await prisma.buyerBidRegistration.findUnique({
      where: {
        auctionId_buyerId: {
          auctionId: id,
          buyerId: user.id,
        },
      },
      select: {
        id: true,
        status: true,
        entryFeeStatus: true,
        entryFeeNote: true,
        applicationStatus: true,
        identityVerified: true,
        depositStatus: true,
        correctionNote: true,
        paymentProofUrl: true,
        note: true,
        approvalDialogSeenAt: true,
      },
    });

    hasEntryFeeApproved = isEntryFeeApproved(registration);
    isApprovedToBid = isBidderFullyApproved(registration);

    if (registration) {
      entranceFee = {
        id: registration.id,
        status: registration.status,
        entryFeeStatus: registration.entryFeeStatus,
        entryFeeNote: registration.entryFeeNote,
        applicationStatus: registration.applicationStatus,
        identityVerified: registration.identityVerified,
        depositStatus: registration.depositStatus,
        correctionNote: registration.correctionNote,
        paymentProofUrl: registration.paymentProofUrl,
        note: registration.note,
        workflowStage: getBidderWorkflowStage(registration),
        showApprovalPopup:
          isApprovedToBid && !registration.approvalDialogSeenAt,
        entryFeeAmount,
        securityDepositAmount,
      };
    }
  }

  const sellerContact =
    user?.role === "BUYER" && hasEntryFeeApproved
      ? await prisma.user.findUnique({
          where: { id: auction.listing.seller.id },
          select: { email: true, phone: true },
        })
      : null;
  const canSeeWinnerIdentity =
    auction.result?.winnerReviewStatus === "APPROVED" &&
    (user?.role === "ADMIN" ||
      user?.id === auction.listing.seller.id ||
      user?.id === auction.result.winningBidderId);
  const winnerIdentity = auction.result && canSeeWinnerIdentity
    ? await prisma.user.findUnique({
        where: { id: auction.result.winningBidderId },
        select: { name: true },
      })
    : null;
  const auctionForClient = {
    ...auction,
    result: auction.result
      ? {
          winningAmount: auction.result.winningAmount,
          reserveMet: auction.result.reserveMet,
          winnerReviewStatus: auction.result.winnerReviewStatus,
          isCurrentUserWinner:
            auction.result.winnerReviewStatus === "APPROVED" &&
            user?.id === auction.result.winningBidderId,
          winningBidderName: winnerIdentity?.name ?? null,
        }
      : null,
    bids: anonymizeAuctionBids(auction.bids, user?.id),
    listing: {
      ...auction.listing,
      seller: {
        ...auction.listing.seller,
        email: sellerContact?.email ?? null,
        phone: sellerContact?.phone ?? null,
      },
    },
  };

  return (
    <AuctionDetailClient
      auction={JSON.parse(JSON.stringify(auctionForClient))}
      user={user ? { id: user.id, role: user.role, email: user.email } : null}
      hasPaidEntranceFee={isApprovedToBid}
      hasEntryFeeApproved={hasEntryFeeApproved}
      entryFeeAmount={entryFeeAmount}
      securityDepositAmount={securityDepositAmount}
      entranceFee={entranceFee ? JSON.parse(JSON.stringify(entranceFee)) : null}
      ownerMonitoring={
        isOwnerOrAdmin
          ? {
              createdAt: auction.createdAt.toISOString(),
              registeredBiddersCount: registeredBiddersCount ?? 0,
              totalApprovedBidsCount,
            }
          : null
      }
    />
  );
}
