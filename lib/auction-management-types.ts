export type BidderParticipationStatus =
  | "LEADING"
  | "ACTIVE_BIDDER"
  | "ELIGIBLE_READY"
  | "PENDING_APPROVAL"
  | "REJECTED"
  | "SUSPENDED";

export type AuctionMonitoringSummary = {
  id: string;
  sellerId: string;
  type: "FORWARD" | "REVERSE";
  status: string;
  startingPrice: number;
  minBidIncrement: number;
  currentHighestBid: number;
  highestBidderId: string | null;
  requiredBidderEntryFee: number;
  securityDepositAmount: number;
  sellerEntryFeeStatus: string;
  sellerEntryFeeAmount: number | null;
  createdAt: string;
  startAt: string;
  endAt: string;
  totalParticipatingBidders: number;
  totalApprovedBids: number;
  totalBids: number;
  listing: {
    id: string;
    title: string;
    description: string;
    status: string;
    city: string;
    region: string;
    categoryName: string;
    coverImageUrl: string | null;
  };
};

export type BidderBidHistoryItem = {
  id: string;
  amount: number;
  status: string;
  createdAt: string;
  approvedAt: string | null;
  payment: {
    id: string;
    amount: number;
    currency: string;
    method: string;
    status: string;
    transactionRef: string | null;
    receiptUrl: string | null;
  } | null;
};

export type AuctionBidderRecord = {
  id: string;
  auctionId: string;
  buyerId: string;
  status: string;
  feeAmount: number;
  currency: string;
  paymentMethod: string | null;
  paymentProofUrl: string | null;
  txRef: string | null;
  paidAt: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;

  entryFeeStatus: "PENDING" | "APPROVED" | "REJECTED";
  entryFeeReviewedAt: string | null;
  entryFeeNote: string | null;

  applicationStatus:
    | "INCOMPLETE"
    | "PENDING_REVIEW"
    | "APPROVED"
    | "REJECTED"
    | "REQUIRES_CORRECTION"
    | "SUSPENDED";
  submittedAt: string | null;
  reviewedAt: string | null;
  approvedAt: string | null;
  internalReviewNote: string | null;
  correctionNote: string | null;

  fullLegalName: string | null;
  gender: string | null;
  dateOfBirth: string | null;
  nationality: string | null;
  email: string | null;
  phone: string | null;
  phoneVerified: boolean;
  region: string | null;
  city: string | null;
  subCity: string | null;
  woreda: string | null;
  specificAddress: string | null;

  idType: string | null;
  nationalIdNumber: string | null;
  nationalIdFrontUrl: string | null;
  nationalIdBackUrl: string | null;
  profilePhotoMediaId: string | null;
  profilePhotoUrl: string | null;
  addressProofUrl: string | null;
  identityVerified: boolean;
  identityVerifiedAt: string | null;

  listingInitialPrice: number | null;
  securityDepositRate: number;
  securityDepositAmount: number | null;
  minimumBidAmount: number | null;
  minimumBidIncrement: number | null;
  depositMethod: string | null;
  depositTxRef: string | null;
  depositProofUrl: string | null;
  depositStatus: "PENDING" | "CONFIRMED" | "REJECTED";
  depositConfirmedAt: string | null;
  depositNote: string | null;

  bidderType: "INDIVIDUAL" | "COMPANY";
  companyName: string | null;
  companyRegNumber: string | null;
  authorizedRepName: string | null;
  authorizedRepPosition: string | null;
  authorizedRepIdNumber: string | null;
  authorizedRepPhone: string | null;
  refundBankName: string | null;
  refundAccountHolder: string | null;
  refundAccountNumber: string | null;
  refundBankBranch: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRel: string | null;
  agreedToTerms: boolean;
  agreedToTermsAt: string | null;
  declaredAccurate: boolean;
  declaredAccurateAt: string | null;

  buyer: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    avatarUrl: string | null;
    status: string;
    createdAt: string;
    emailVerifiedAt: string | null;
    buyerProfile: {
      address: string | null;
      preferredLocation: string | null;
      idDocumentUrl: string | null;
      isVerified: boolean;
    } | null;
  };

  participationStatus: BidderParticipationStatus;
  isApprovedToBid: boolean;
  totalBidsSubmitted: number;
  approvedBidsCount: number;
  latestBidAmount: number | null;
  latestBidAt: string | null;
  highestBidAmount: number | null;
  bidHistory: BidderBidHistoryItem[];
};
