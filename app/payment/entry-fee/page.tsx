import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { EntryFeePaymentClient } from "@/components/entry-fee-payment-client";
import {
  calculateBidderEntryFee,
  calculateSecurityDeposit,
  isBidderFullyApproved,
  isEntryFeeApproved,
} from "@/lib/bidder-registration-shared";

export const dynamic = "force-dynamic";

export default async function EntryFeePaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ auctionId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/payment/entry-fee");
  }

  const { auctionId } = await searchParams;

  if (!auctionId) {
    redirect("/buyer");
  }

  const auction = await prisma.auction.findUnique({
    where: { id: auctionId },
    include: {
      listing: {
        include: {
          category: true,
          images: true,
        },
      },
    },
  });

  if (!auction) {
    redirect("/buyer");
  }

  const existingRegistration = await prisma.buyerBidRegistration.findUnique({
    where: {
      auctionId_buyerId: {
        auctionId,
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
      paymentMethod: true,
      paymentProofUrl: true,
      txRef: true,
      note: true,
    },
  });

  if (isBidderFullyApproved(existingRegistration)) {
    redirect(`/auction/${auctionId}`);
  }

  if (isEntryFeeApproved(existingRegistration)) {
    redirect(`/auction/${auctionId}/register`);
  }

  const entryFeeAmount = calculateBidderEntryFee(auction.startingPrice.toString());
  const securityDepositAmount = calculateSecurityDeposit(
    auction.startingPrice.toString(),
  );

  return (
    <EntryFeePaymentClient
      auction={JSON.parse(JSON.stringify(auction))}
      entryFeeAmount={entryFeeAmount}
      securityDepositAmount={securityDepositAmount}
      existingRegistration={
        existingRegistration
          ? JSON.parse(JSON.stringify(existingRegistration))
          : null
      }
    />
  );
}
