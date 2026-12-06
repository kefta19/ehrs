export type OverviewBidRecord = {
  id: string;
  auctionId: string;
  auctionTitle: string;
  auctionCoverUrl: string | null;
  auctionStatus: string;
  auctionType: "FORWARD" | "REVERSE";
  isHighestBidder: boolean;
  bidderId: string;
  bidderName: string;
  amount: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  approvedAt: string | null;
  payment: {
    id: string;
    amount: number;
    currency: string;
    method: string;
    status: string;
    transactionRef: string | null;
    createdAt: string;
    verifiedAt: string | null;
  } | null;
};

export type OverviewRegistrationRecord = {
  id: string;
  auctionId: string;
  auctionTitle: string;
  buyerId: string;
  displayName: string;
  profilePhotoMediaId: string | null;
  profilePhotoUrl: string | null;
  avatarUrl: string | null;
  entryFeeStatus: "PENDING" | "APPROVED" | "REJECTED";
  feeAmount: number;
  currency: string;
  status: string;
  applicationStatus:
    | "INCOMPLETE"
    | "PENDING_REVIEW"
    | "APPROVED"
    | "REJECTED"
    | "REQUIRES_CORRECTION"
    | "SUSPENDED";
  identityVerified: boolean;
  depositStatus: "PENDING" | "CONFIRMED" | "REJECTED";
  registrationDate: string;
  approvedAt: string | null;
  bidsSubmittedCount: number;
};

export type OverviewSettlementTransaction = {
  id: string;
  auctionId: string;
  auctionTitle: string;
  payerName: string;
  kind: "ESCROW_DEPOSIT" | "SELLER_ENTRY_FEE";
  amount: number;
  currency: string;
  method: string;
  status: string;
  transactionRef: string | null;
  timestamp: string;
};

export type OverviewActivityItem = {
  id: string;
  auctionId: string | null;
  auctionTitle: string;
  title: string;
  description: string;
  category: "AUCTION" | "BID" | "BIDDER" | "SETTLEMENT";
  statusLabel: string;
  tone: "blue" | "emerald" | "amber" | "purple" | "rose" | "slate";
  timestamp: string;
};

export type SellerOverviewPayload = {
  bids: OverviewBidRecord[];
  registrations: OverviewRegistrationRecord[];
  transactions: OverviewSettlementTransaction[];
  activities: OverviewActivityItem[];
  totalBidsAllTime: number;
  uniqueBiddersAllTime: number;
};
