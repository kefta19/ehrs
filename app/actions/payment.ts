"use server";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getBidderWorkflowStage,
  isBidderFullyApproved,
  isEntryFeeApproved,
} from "@/lib/bidder-registration-shared";

export async function checkEntranceFeeStatusAction(auctionId: string) {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: "Please sign in to continue." };
  }

  const buyerReg = await prisma.buyerBidRegistration.findUnique({
    where: {
      auctionId_buyerId: {
        auctionId,
        buyerId: user.id,
      },
    },
  });

  const isFeePaid = isEntryFeeApproved(buyerReg);
  const isApprovedToBid = isBidderFullyApproved(buyerReg);
  const stage = getBidderWorkflowStage(buyerReg);

  const redirectUrl = isApprovedToBid
    ? null
    : isFeePaid
      ? `/auction/${auctionId}/register`
      : `/payment/entry-fee?auctionId=${auctionId}`;

  return {
    success: true,
    isFeePaid,
    isApprovedToBid,
    workflowStage: stage,
    redirectUrl,
  };
}
