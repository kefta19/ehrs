import { z } from "zod";

export const SECURITY_DEPOSIT_RATE_PERCENT = 1.5;

export const BIDDER_APPLICATION_STATUSES = [
  "INCOMPLETE",
  "PENDING_REVIEW",
  "APPROVED",
  "REJECTED",
  "REQUIRES_CORRECTION",
  "SUSPENDED",
] as const;

export type BidderApplicationStatusType =
  (typeof BIDDER_APPLICATION_STATUSES)[number];

export type BidderWorkflowStage =
  | "ENTRY_FEE_REQUIRED"
  | "ENTRY_FEE_PENDING"
  | "ENTRY_FEE_REJECTED"
  | "REGISTRATION_INCOMPLETE"
  | "REGISTRATION_CORRECTION"
  | "REGISTRATION_PENDING"
  | "REGISTRATION_REJECTED"
  | "REGISTRATION_SUSPENDED"
  | "APPROVED_TO_BID";

export type RegistrationGateSnapshot = {
  id?: string;
  status?: string | null;
  entryFeeStatus?: string | null;
  entryFeeNote?: string | null;
  applicationStatus?: string | null;
  identityVerified?: boolean | null;
  depositStatus?: string | null;
  correctionNote?: string | null;
  note?: string | null;
  submittedAt?: string | Date | null;
  approvedAt?: string | Date | null;
  approvalDialogSeenAt?: string | Date | null;
  paymentProofUrl?: string | null;
  txRef?: string | null;
  paymentMethod?: string | null;
  feeAmount?: number | string | { toString(): string } | null;
} | null | undefined;

function toMinorUnits(value: string | number, label: string): bigint {
  const str = String(value).trim();
  const match = /^(\d+)(?:\.(\d+))?$/.exec(str);
  if (!match) {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
      throw new Error(`${label} is invalid.`);
    }
    const fixed = num.toFixed(2);
    const [whole, frac = ""] = fixed.split(".");
    return BigInt(whole + frac.padEnd(2, "0").slice(0, 2));
  }
  const frac = match[2] ?? "";
  return BigInt(match[1] + frac.slice(0, 2).padEnd(2, "0"));
}

function minorUnitsToNumber(minor: bigint): number {
  const s = minor.toString().padStart(3, "0");
  return Number(`${s.slice(0, -2)}.${s.slice(-2)}`);
}

/**
 * Platform bidding entry fee in ETB: 1% of listing initial price, minimum 100 ETB.
 * Non-refundable platform service fee, kept strictly separate from the 1.5% security deposit.
 */
export function calculateBidderEntryFee(startingPrice: number | string): number {
  const numeric = Number(startingPrice);
  if (!Number.isFinite(numeric) || numeric <= 0) return 100;
  return Math.max(100, Math.round(numeric * 0.01));
}

/**
 * Refundable reserve/security deposit: exact 1.5% of listing's initial price,
 * calculated using integer minor units (rounded half-up to 0.01 ETB).
 */
export function calculateSecurityDeposit(startingPrice: number | string): number {
  const basis = toMinorUnits(startingPrice, "Listing initial price");
  if (basis <= BigInt(0)) return 0;
  // 1.50% => basis * 150 / 10000, rounded half-up (+ 5000)
  const depositMinor = (basis * BigInt(150) + BigInt(5_000)) / BigInt(10_000);
  return minorUnitsToNumber(depositMinor);
}

export function computeAuctionFinancialSummary(input: {
  startingPrice: number | string;
  currentHighestBid?: number | string | null;
  minBidIncrement: number | string;
  type?: "FORWARD" | "REVERSE" | string;
}) {
  const listingInitialPrice = Number(input.startingPrice) || 0;
  const current = Number(input.currentHighestBid || 0) || 0;
  const minBidIncrement = Number(input.minBidIncrement) || 0;
  const minimumBidAmount =
    current > 0
      ? input.type === "REVERSE"
        ? Math.max(0.01, current - minBidIncrement)
        : current + minBidIncrement
      : listingInitialPrice;

  return {
    listingInitialPrice,
    entryFeeAmount: calculateBidderEntryFee(listingInitialPrice),
    securityDepositRate: SECURITY_DEPOSIT_RATE_PERCENT,
    securityDepositAmount: calculateSecurityDeposit(listingInitialPrice),
    minimumBidAmount,
    minBidIncrement,
    currency: "ETB" as const,
  };
}

export function isEntryFeeApproved(reg: RegistrationGateSnapshot): boolean {
  if (!reg) return false;
  return (
    reg.entryFeeStatus === "APPROVED" ||
    reg.status === "PAID" ||
    reg.status === "WAIVED"
  );
}

export function isBidderFullyApproved(reg: RegistrationGateSnapshot): boolean {
  if (!reg) return false;
  return (
    isEntryFeeApproved(reg) &&
    reg.applicationStatus === "APPROVED" &&
    Boolean(reg.identityVerified) &&
    reg.depositStatus === "CONFIRMED"
  );
}

export function getBidderWorkflowStage(
  reg: RegistrationGateSnapshot,
): BidderWorkflowStage {
  if (!reg) return "ENTRY_FEE_REQUIRED";

  if (!isEntryFeeApproved(reg)) {
    if (reg.entryFeeStatus === "REJECTED" || reg.status === "REJECTED") {
      return "ENTRY_FEE_REJECTED";
    }
    return "ENTRY_FEE_PENDING";
  }

  switch (reg.applicationStatus) {
    case "APPROVED":
      return reg.identityVerified && reg.depositStatus === "CONFIRMED"
        ? "APPROVED_TO_BID"
        : "REGISTRATION_PENDING";
    case "PENDING_REVIEW":
      return "REGISTRATION_PENDING";
    case "REQUIRES_CORRECTION":
      return "REGISTRATION_CORRECTION";
    case "REJECTED":
      return "REGISTRATION_REJECTED";
    case "SUSPENDED":
      return "REGISTRATION_SUSPENDED";
    case "INCOMPLETE":
    default:
      return "REGISTRATION_INCOMPLETE";
  }
}

export function getApplicationStatusLabel(status?: string | null): string {
  switch (status) {
    case "INCOMPLETE":
      return "Incomplete";
    case "PENDING_REVIEW":
      return "Pending Review";
    case "APPROVED":
      return "Approved";
    case "REJECTED":
      return "Rejected";
    case "REQUIRES_CORRECTION":
      return "Requires Correction";
    case "SUSPENDED":
      return "Suspended";
    default:
      return "Not Started";
  }
}

export function getApplicationStatusBadgeClasses(status?: string | null): string {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800";
    case "PENDING_REVIEW":
      return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800";
    case "REQUIRES_CORRECTION":
      return "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800";
    case "REJECTED":
    case "SUSPENDED":
      return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
}

export const isMediaOrHttpsUrl = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^\/api\/media\/[A-Za-z0-9_-]+$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
};

export function extractMediaIdFromUrl(url?: string | null): string | null {
  if (!url) return null;
  const match = url.trim().match(/^\/api\/media\/([A-Za-z0-9_-]+)$/);
  return match ? match[1] : null;
}

export const ETHIOPIAN_OR_E164_PHONE_REGEX =
  /^(\+251[79]\d{8}|0[79]\d{8}|\+[1-9]\d{7,14})$/;

export function normalizePhone(phone: string): string {
  return phone.replace(/[\s()-]/g, "").trim();
}

export const entryFeeSubmissionSchema = z.object({
  auctionId: z.string().min(1, "Auction ID is required."),
  method: z.enum(["TELEBIRR", "CHAPA", "BANK_TRANSFER"], {
    message: "Please select a valid payment method.",
  }),
  txRef: z
    .string()
    .trim()
    .min(4, "Transaction reference must be at least 4 characters.")
    .max(100, "Transaction reference is too long."),
  paymentProofUrl: z
    .string()
    .trim()
    .refine(
      isMediaOrHttpsUrl,
      "Please upload a payment receipt or provide a valid HTTPS URL.",
    ),
});

export const bidderRegistrationSchema = z
  .object({
    auctionId: z.string().min(1, "Auction ID is required."),

    // A. Personal Information
    fullLegalName: z
      .string()
      .trim()
      .min(3, "Full legal name must be at least 3 characters.")
      .max(160, "Full legal name is too long."),
    gender: z
      .enum(["MALE", "FEMALE", "OTHER", ""])
      .optional(),
    dateOfBirth: z
      .string()
      .trim()
      .min(1, "Date of birth is required.")
      .refine((val) => {
        const d = new Date(val);
        if (Number.isNaN(d.getTime())) return false;
        const now = new Date();
        let age = now.getFullYear() - d.getFullYear();
        const m = now.getMonth() - d.getMonth();
        if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
        return age >= 18 && age <= 120;
      }, "Bidder must be at least 18 years old."),
    nationality: z
      .string()
      .trim()
      .min(2, "Nationality is required.")
      .max(80, "Nationality is too long."),
    email: z.string().trim().email("Enter a valid email address."),
    phone: z
      .string()
      .trim()
      .transform(normalizePhone)
      .refine(
        (val) => ETHIOPIAN_OR_E164_PHONE_REGEX.test(val),
        "Enter a valid mobile phone number (e.g. +251911223344 or 0911223344).",
      ),
    phoneVerified: z.boolean().refine((v) => v === true, {
      message: "Please confirm your mobile phone number is active and verified.",
    }),
    region: z.string().trim().min(2, "Region is required.").max(100),
    city: z.string().trim().min(2, "City is required.").max(100),
    subCity: z.string().trim().min(1, "Sub-city is required.").max(100),
    woreda: z.string().trim().min(1, "Woreda is required.").max(100),
    specificAddress: z
      .string()
      .trim()
      .min(3, "Specific residential address is required.")
      .max(250),

    // B. Identity Verification
    idType: z.enum(["FAYDA_ID", "NATIONAL_ID", "PASSPORT", "DRIVING_LICENSE"]),
    nationalIdNumber: z
      .string()
      .trim()
      .min(5, "National ID / identification number must be at least 5 characters.")
      .max(60, "Identification number is too long."),
    nationalIdFrontUrl: z
      .string()
      .trim()
      .refine(isMediaOrHttpsUrl, "Please upload your National ID front image."),
    nationalIdBackUrl: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || undefined),
    profilePhotoUrl: z
      .string()
      .trim()
      .refine(isMediaOrHttpsUrl, "Please upload a recent profile photograph."),
    addressProofUrl: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || undefined),

    // C. Financial / Security Deposit Confirmation
    depositMethod: z.enum(["TELEBIRR", "CHAPA", "BANK_TRANSFER"], {
      message: "Select a payment method for the security deposit.",
    }),
    depositTxRef: z
      .string()
      .trim()
      .min(4, "Security deposit payment reference must be at least 4 characters.")
      .max(100),
    depositProofUrl: z
      .string()
      .trim()
      .refine(
        isMediaOrHttpsUrl,
        "Please upload your 1.5% security deposit payment confirmation/receipt.",
      ),

    // D. Additional Professional Requirements
    bidderType: z.enum(["INDIVIDUAL", "COMPANY"]),
    companyName: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || undefined),
    companyRegNumber: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || undefined),
    authorizedRepName: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || undefined),
    authorizedRepPosition: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || undefined),
    authorizedRepIdNumber: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || undefined),
    authorizedRepPhone: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? normalizePhone(v) : undefined)),
    refundBankName: z
      .string()
      .trim()
      .min(2, "Refund bank name is required.")
      .max(120),
    refundAccountHolder: z
      .string()
      .trim()
      .min(2, "Refund bank account holder name is required.")
      .max(160),
    refundAccountNumber: z
      .string()
      .trim()
      .min(6, "Refund bank account number must be at least 6 characters.")
      .max(50),
    refundBankBranch: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || undefined),
    emergencyContactName: z
      .string()
      .trim()
      .min(2, "Emergency contact person name is required.")
      .max(160),
    emergencyContactPhone: z
      .string()
      .trim()
      .transform(normalizePhone)
      .refine(
        (val) => ETHIOPIAN_OR_E164_PHONE_REGEX.test(val),
        "Enter a valid emergency contact phone number.",
      ),
    emergencyContactRel: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || undefined),
    agreedToTerms: z.boolean().refine((v) => v === true, {
      message: "You must agree to ETauction's bidding rules and terms and conditions.",
    }),
    declaredAccurate: z.boolean().refine((v) => v === true, {
      message:
        "You must declare that all submitted information and documents are genuine and accurate.",
    }),
  })
  .superRefine((data, ctx) => {
    if (data.idType !== "PASSPORT") {
      if (!data.nationalIdBackUrl || !isMediaOrHttpsUrl(data.nationalIdBackUrl)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["nationalIdBackUrl"],
          message: "National ID back image is required for this ID type.",
        });
      }
    }
    if (data.addressProofUrl && !isMediaOrHttpsUrl(data.addressProofUrl)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["addressProofUrl"],
        message: "Address proof must be a valid uploaded document or HTTPS URL.",
      });
    }
    if (data.bidderType === "COMPANY") {
      if (!data.companyName || data.companyName.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["companyName"],
          message: "Company name is required for company bidders.",
        });
      }
      if (!data.companyRegNumber || data.companyRegNumber.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["companyRegNumber"],
          message: "Company registration / TIN number is required.",
        });
      }
      if (!data.authorizedRepName || data.authorizedRepName.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["authorizedRepName"],
          message: "Authorized representative name is required.",
        });
      }
      if (!data.authorizedRepPosition || data.authorizedRepPosition.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["authorizedRepPosition"],
          message: "Authorized representative position is required.",
        });
      }
      if (!data.authorizedRepIdNumber || data.authorizedRepIdNumber.length < 4) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["authorizedRepIdNumber"],
          message: "Authorized representative ID number is required.",
        });
      }
      if (
        !data.authorizedRepPhone ||
        !ETHIOPIAN_OR_E164_PHONE_REGEX.test(data.authorizedRepPhone)
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["authorizedRepPhone"],
          message: "Valid authorized representative phone is required.",
        });
      }
    }
  });

export type BidderRegistrationInput = z.infer<typeof bidderRegistrationSchema>;
