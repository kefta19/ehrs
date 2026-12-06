-- AlterEnum MediaKind
DO $$ BEGIN
  ALTER TYPE "MediaKind" ADD VALUE IF NOT EXISTS 'BIDDER_PHOTO';
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE "MediaKind" ADD VALUE IF NOT EXISTS 'ADDRESS_PROOF';
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum BidderEntryFeeStatus
DO $$ BEGIN
  CREATE TYPE "BidderEntryFeeStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum BidderApplicationStatus
DO $$ BEGIN
  CREATE TYPE "BidderApplicationStatus" AS ENUM ('INCOMPLETE', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'REQUIRES_CORRECTION', 'SUSPENDED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum BidderType
DO $$ BEGIN
  CREATE TYPE "BidderType" AS ENUM ('INDIVIDUAL', 'COMPANY');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum DepositConfirmationStatus
DO $$ BEGIN
  CREATE TYPE "DepositConfirmationStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable BuyerBidRegistration
ALTER TABLE "BuyerBidRegistration"
  ADD COLUMN IF NOT EXISTS "entryFeeStatus" "BidderEntryFeeStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "paymentProofMediaId" TEXT,
  ADD COLUMN IF NOT EXISTS "entryFeeReviewedById" TEXT,
  ADD COLUMN IF NOT EXISTS "entryFeeReviewedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "entryFeeNote" TEXT,
  ADD COLUMN IF NOT EXISTS "applicationStatus" "BidderApplicationStatus" NOT NULL DEFAULT 'INCOMPLETE',
  ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reviewedById" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "internalReviewNote" TEXT,
  ADD COLUMN IF NOT EXISTS "correctionNote" TEXT,
  ADD COLUMN IF NOT EXISTS "approvalDialogSeenAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "fullLegalName" TEXT,
  ADD COLUMN IF NOT EXISTS "gender" TEXT,
  ADD COLUMN IF NOT EXISTS "dateOfBirth" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "nationality" TEXT,
  ADD COLUMN IF NOT EXISTS "email" TEXT,
  ADD COLUMN IF NOT EXISTS "phone" TEXT,
  ADD COLUMN IF NOT EXISTS "phoneVerified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "region" TEXT,
  ADD COLUMN IF NOT EXISTS "city" TEXT,
  ADD COLUMN IF NOT EXISTS "subCity" TEXT,
  ADD COLUMN IF NOT EXISTS "woreda" TEXT,
  ADD COLUMN IF NOT EXISTS "specificAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "idType" TEXT DEFAULT 'FAYDA_ID',
  ADD COLUMN IF NOT EXISTS "nationalIdNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "nationalIdFrontMediaId" TEXT,
  ADD COLUMN IF NOT EXISTS "nationalIdFrontUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "nationalIdBackMediaId" TEXT,
  ADD COLUMN IF NOT EXISTS "nationalIdBackUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "profilePhotoMediaId" TEXT,
  ADD COLUMN IF NOT EXISTS "profilePhotoUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "addressProofMediaId" TEXT,
  ADD COLUMN IF NOT EXISTS "addressProofUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "identityVerified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "identityVerifiedById" TEXT,
  ADD COLUMN IF NOT EXISTS "identityVerifiedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "listingInitialPrice" DECIMAL(14,2),
  ADD COLUMN IF NOT EXISTS "securityDepositRate" DECIMAL(5,2) NOT NULL DEFAULT 1.50,
  ADD COLUMN IF NOT EXISTS "securityDepositAmount" DECIMAL(14,2),
  ADD COLUMN IF NOT EXISTS "minimumBidAmount" DECIMAL(14,2),
  ADD COLUMN IF NOT EXISTS "minimumBidIncrement" DECIMAL(14,2),
  ADD COLUMN IF NOT EXISTS "depositMethod" TEXT,
  ADD COLUMN IF NOT EXISTS "depositTxRef" TEXT,
  ADD COLUMN IF NOT EXISTS "depositProofMediaId" TEXT,
  ADD COLUMN IF NOT EXISTS "depositProofUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "depositStatus" "DepositConfirmationStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "depositConfirmedById" TEXT,
  ADD COLUMN IF NOT EXISTS "depositConfirmedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "depositNote" TEXT,
  ADD COLUMN IF NOT EXISTS "bidderType" "BidderType" NOT NULL DEFAULT 'INDIVIDUAL',
  ADD COLUMN IF NOT EXISTS "companyName" TEXT,
  ADD COLUMN IF NOT EXISTS "companyRegNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "authorizedRepName" TEXT,
  ADD COLUMN IF NOT EXISTS "authorizedRepPosition" TEXT,
  ADD COLUMN IF NOT EXISTS "authorizedRepIdNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "authorizedRepPhone" TEXT,
  ADD COLUMN IF NOT EXISTS "refundBankName" TEXT,
  ADD COLUMN IF NOT EXISTS "refundAccountHolder" TEXT,
  ADD COLUMN IF NOT EXISTS "refundAccountNumber" TEXT,
  ADD COLUMN IF NOT EXISTS "refundBankBranch" TEXT,
  ADD COLUMN IF NOT EXISTS "emergencyContactName" TEXT,
  ADD COLUMN IF NOT EXISTS "emergencyContactPhone" TEXT,
  ADD COLUMN IF NOT EXISTS "emergencyContactRel" TEXT,
  ADD COLUMN IF NOT EXISTS "agreedToTerms" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "agreedToTermsAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "declaredAccurate" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "declaredAccurateAt" TIMESTAMP(3);

-- Sync entryFeeStatus for existing rows based on legacy status
UPDATE "BuyerBidRegistration"
SET "entryFeeStatus" = CASE
  WHEN "status" IN ('PAID', 'WAIVED') THEN 'APPROVED'::"BidderEntryFeeStatus"
  WHEN "status" = 'REJECTED' THEN 'REJECTED'::"BidderEntryFeeStatus"
  ELSE 'PENDING'::"BidderEntryFeeStatus"
END;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "BuyerBidRegistration_auctionId_applicationStatus_idx"
  ON "BuyerBidRegistration"("auctionId", "applicationStatus");
CREATE INDEX IF NOT EXISTS "BuyerBidRegistration_buyerId_applicationStatus_idx"
  ON "BuyerBidRegistration"("buyerId", "applicationStatus");
CREATE INDEX IF NOT EXISTS "BuyerBidRegistration_entryFeeStatus_idx"
  ON "BuyerBidRegistration"("entryFeeStatus");
