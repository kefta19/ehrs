"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Gavel,
  IdCard,
  Landmark,
  Loader2,
  Lock,
  ShieldCheck,
  Upload,
  User,
  Wallet,
} from "lucide-react";
import {
  markApprovalDialogSeenAction,
  submitBidderRegistrationAction,
} from "@/app/actions/bid-registration";
import {
  bidderRegistrationSchema,
  getApplicationStatusBadgeClasses,
  getApplicationStatusLabel,
  type BidderRegistrationInput,
} from "@/lib/bidder-registration-shared";
import { BidderStatusDialog } from "@/components/bidder-status-dialog";
import { AuctionNoticeRules } from "@/components/auction-notice-rules";

const ETHIOPIAN_REGIONS = [
  "Addis Ababa",
  "Dire Dawa",
  "Oromia",
  "Amhara",
  "Tigray",
  "Sidama",
  "Somali",
  "Afar",
  "Benishangul-Gumuz",
  "Gambela",
  "Harari",
  "South Ethiopia",
  "Central Ethiopia",
  "South West Ethiopia",
];

const ETHIOPIAN_BANKS = [
  "Commercial Bank of Ethiopia (CBE)",
  "Awash Bank",
  "Dashen Bank",
  "Bank of Abyssinia",
  "Wegagen Bank",
  "Nib International Bank",
  "Hibret Bank",
  "Cooperative Bank of Oromia",
  "Zemen Bank",
  "Telebirr / Ethio Telecom",
];

export type BidderRegistrationInitialData = {
  auction: {
    id: string;
    type: "FORWARD" | "REVERSE";
    status: string;
    startingPrice: number;
    currentHighestBid: number;
    minBidIncrement: number;
    startAt: string;
    endAt: string;
    listing: {
      title: string;
      city: string;
      region: string;
      category: string;
      imageUrl: string | null;
    };
  };
  financials: {
    listingInitialPrice: number;
    entryFeeAmount: number;
    securityDepositRate: number;
    securityDepositAmount: number;
    minimumBidAmount: number;
    minBidIncrement: number;
  };
  user: {
    id: string;
    name: string;
    email: string;
    phone: string;
    address: string;
  };
  registration: {
    id: string;
    status: string;
    entryFeeStatus: string;
    entryFeeNote: string | null;
    feeAmount: number;
    txRef: string | null;
    paymentMethod: string | null;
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
    correctionNote: string | null;
    approvalDialogSeenAt: string | null;
    identityVerified: boolean;
    depositStatus: "PENDING" | "CONFIRMED" | "REJECTED";
    fullLegalName: string;
    gender: string;
    dateOfBirth: string;
    nationality: string;
    email: string;
    phone: string;
    phoneVerified: boolean;
    region: string;
    city: string;
    subCity: string;
    woreda: string;
    specificAddress: string;
    idType: "FAYDA_ID" | "NATIONAL_ID" | "PASSPORT" | "DRIVING_LICENSE";
    nationalIdNumber: string;
    nationalIdFrontUrl: string;
    nationalIdBackUrl: string;
    profilePhotoUrl: string;
    addressProofUrl: string;
    depositMethod: "TELEBIRR" | "CHAPA" | "BANK_TRANSFER";
    depositTxRef: string;
    depositProofUrl: string;
    bidderType: "INDIVIDUAL" | "COMPANY";
    companyName: string;
    companyRegNumber: string;
    authorizedRepName: string;
    authorizedRepPosition: string;
    authorizedRepIdNumber: string;
    authorizedRepPhone: string;
    refundBankName: string;
    refundAccountHolder: string;
    refundAccountNumber: string;
    refundBankBranch: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    emergencyContactRel: string;
    agreedToTerms: boolean;
    declaredAccurate: boolean;
  } | null;
};

type FormStep = 1 | 2 | 3 | 4 | 5;

const STEPS: Array<{ id: FormStep; label: string; shortLabel: string }> = [
  { id: 1, label: "Personal Information", shortLabel: "Personal" },
  { id: 2, label: "Identity Verification", shortLabel: "Identity" },
  { id: 3, label: "Financial & 1.5% Deposit", shortLabel: "Deposit" },
  { id: 4, label: "Company, Bank & Terms", shortLabel: "Details" },
  { id: 5, label: "Review & Submit", shortLabel: "Review" },
];

export function BidderRegistrationClient({
  data,
}: {
  data: BidderRegistrationInitialData;
}) {
  const router = useRouter();
  const { auction, financials, user, registration } = data;

  const entryFeeApproved =
    registration?.entryFeeStatus === "APPROVED" ||
    registration?.status === "PAID" ||
    registration?.status === "WAIVED";

  const isEditable =
    entryFeeApproved &&
    (registration?.applicationStatus === "INCOMPLETE" ||
      registration?.applicationStatus === "REQUIRES_CORRECTION");

  const isFullyApproved =
    entryFeeApproved &&
    registration?.applicationStatus === "APPROVED" &&
    registration.identityVerified &&
    registration.depositStatus === "CONFIRMED";

  const [step, setStep] = useState<FormStep>(1);
  const [form, setForm] = useState<BidderRegistrationInput>(() => ({
    auctionId: auction.id,
    fullLegalName: registration?.fullLegalName || user.name || "",
    gender:
      (registration?.gender as "MALE" | "FEMALE" | "OTHER" | "") || "",
    dateOfBirth: registration?.dateOfBirth || "",
    nationality: registration?.nationality || "Ethiopian",
    email: registration?.email || user.email || "",
    phone: registration?.phone || user.phone || "",
    phoneVerified: registration?.phoneVerified ?? Boolean(user.phone),
    region: registration?.region || "Addis Ababa",
    city: registration?.city || "Addis Ababa",
    subCity: registration?.subCity || "",
    woreda: registration?.woreda || "",
    specificAddress: registration?.specificAddress || user.address || "",
    idType: registration?.idType || "FAYDA_ID",
    nationalIdNumber: registration?.nationalIdNumber || "",
    nationalIdFrontUrl: registration?.nationalIdFrontUrl || "",
    nationalIdBackUrl: registration?.nationalIdBackUrl || "",
    profilePhotoUrl: registration?.profilePhotoUrl || "",
    addressProofUrl: registration?.addressProofUrl || "",
    depositMethod: registration?.depositMethod || "BANK_TRANSFER",
    depositTxRef: registration?.depositTxRef || "",
    depositProofUrl: registration?.depositProofUrl || "",
    bidderType: registration?.bidderType || "INDIVIDUAL",
    companyName: registration?.companyName || "",
    companyRegNumber: registration?.companyRegNumber || "",
    authorizedRepName: registration?.authorizedRepName || "",
    authorizedRepPosition: registration?.authorizedRepPosition || "",
    authorizedRepIdNumber: registration?.authorizedRepIdNumber || "",
    authorizedRepPhone: registration?.authorizedRepPhone || "",
    refundBankName:
      registration?.refundBankName || "Commercial Bank of Ethiopia (CBE)",
    refundAccountHolder:
      registration?.refundAccountHolder || registration?.fullLegalName || user.name || "",
    refundAccountNumber: registration?.refundAccountNumber || "",
    refundBankBranch: registration?.refundBankBranch || "",
    emergencyContactName: registration?.emergencyContactName || "",
    emergencyContactPhone: registration?.emergencyContactPhone || "",
    emergencyContactRel: registration?.emergencyContactRel || "",
    agreedToTerms: registration?.agreedToTerms ?? false,
    declaredAccurate: registration?.declaredAccurate ?? false,
  }));

  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [uploadNames, setUploadNames] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSubmittedDialog, setShowSubmittedDialog] = useState(false);
  const [showApprovedDialog, setShowApprovedDialog] = useState(
    Boolean(isFullyApproved && !registration?.approvalDialogSeenAt),
  );

  const updateField = <K extends keyof BidderRegistrationInput>(
    key: K,
    value: BidderRegistrationInput[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError(null);
  };

  const handleUpload = async (
    field:
      | "nationalIdFrontUrl"
      | "nationalIdBackUrl"
      | "profilePhotoUrl"
      | "addressProofUrl"
      | "depositProofUrl",
    kind: "id" | "bidder_photo" | "address_proof" | "proof",
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingField(field);
    setError(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/upload/${kind}`, {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as {
        success?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !json.success || !json.url) {
        throw new Error(json.error || "Document upload failed.");
      }
      updateField(field, json.url);
      setUploadNames((prev) => ({ ...prev, [field]: file.name }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingField(null);
    }
  };

  const validateStep = (targetStep: FormStep): boolean => {
    setError(null);
    const stepFields: Record<FormStep, Array<keyof BidderRegistrationInput>> = {
      1: [
        "fullLegalName",
        "dateOfBirth",
        "nationality",
        "email",
        "phone",
        "phoneVerified",
        "region",
        "city",
        "subCity",
        "woreda",
        "specificAddress",
      ],
      2: [
        "idType",
        "nationalIdNumber",
        "nationalIdFrontUrl",
        "nationalIdBackUrl",
        "profilePhotoUrl",
        "addressProofUrl",
      ],
      3: ["depositMethod", "depositTxRef", "depositProofUrl"],
      4: [
        "bidderType",
        "companyName",
        "companyRegNumber",
        "authorizedRepName",
        "authorizedRepPosition",
        "authorizedRepIdNumber",
        "authorizedRepPhone",
        "refundBankName",
        "refundAccountHolder",
        "refundAccountNumber",
        "emergencyContactName",
        "emergencyContactPhone",
        "agreedToTerms",
        "declaredAccurate",
      ],
      5: [],
    };

    const result = bidderRegistrationSchema.safeParse(form);
    if (result.success) return true;

    const relevantPaths = new Set<string>(stepFields[targetStep] as string[]);
    const issue =
      targetStep === 5
        ? result.error.issues[0]
        : result.error.issues.find((i) =>
            relevantPaths.has(String(i.path[0] ?? "")),
          );

    if (issue) {
      setError(issue.message);
      return false;
    }
    return true;
  };

  const goToStep = (next: FormStep) => {
    if (next > step && !validateStep(step)) return;
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async () => {
    const parsed = bidderRegistrationSchema.safeParse(form);
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ||
          "Please complete all required registration fields.",
      );
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const result = await submitBidderRegistrationAction(parsed.data);
      if (result.success) {
        setShowSubmittedDialog(true);
        router.refresh();
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not submit your bidder registration.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const dismissApprovedDialog = async () => {
    setShowApprovedDialog(false);
    if (registration?.id) {
      await markApprovalDialogSeenAction(registration.id).catch(() => undefined);
    }
  };

  // Gate 1: Entry fee not yet approved
  if (!entryFeeApproved) {
    return (
      <main className="min-h-screen bg-background px-4 py-10">
        <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
            <Lock size={26} />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Bidder Registration Locked
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {registration?.entryFeeStatus === "PENDING"
              ? "Your platform entry-fee payment is currently PENDING administrator verification. Bidder registration will unlock as soon as an admin confirms your payment as APPROVED."
              : registration?.entryFeeStatus === "REJECTED"
                ? `Your entry-fee payment was rejected${registration.entryFeeNote ? `: ${registration.entryFeeNote}` : "."} Please resubmit a valid payment proof.`
                : "You must pay the platform entry fee and wait for administrator approval before completing the Professional Bidder Registration form."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/payment/entry-fee?auctionId=${encodeURIComponent(auction.id)}`}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {registration?.entryFeeStatus === "PENDING"
                ? "View Entry Fee Status"
                : "Pay Entry Fee to Bid"}
            </Link>
            <Link
              href={`/auction/${auction.id}`}
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Back to Auction
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // Gate 2: Already submitted / approved / rejected / suspended (read-only status view)
  if (!isEditable && registration) {
    return (
      <main className="min-h-screen bg-background px-4 py-8">
        <div className="mx-auto max-w-3xl space-y-6">
          <Link
            href={`/auction/${auction.id}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600 dark:text-slate-300"
          >
            <ArrowLeft size={16} /> Back to Auction Listing
          </Link>

          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="border-b border-slate-100 bg-slate-50/80 px-6 py-5 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    ETauction Bidder Application
                  </p>
                  <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                    {auction.listing.title}
                  </h1>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-bold ${getApplicationStatusBadgeClasses(
                    registration.applicationStatus,
                  )}`}
                >
                  {getApplicationStatusLabel(registration.applicationStatus)}
                </span>
              </div>
            </div>

            <div className="space-y-5 p-6 text-sm">
              {registration.applicationStatus === "PENDING_REVIEW" && (
                <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                  <Clock3 size={20} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-bold">
                      Registration Submitted Successfully!
                    </p>
                    <p className="mt-1 text-xs leading-relaxed">
                      Your bidder registration has been submitted successfully.
                      Our administration team will review your information and
                      documents. You will receive a notification once your
                      application is approved.
                    </p>
                  </div>
                </div>
              )}

              {isFullyApproved && (
                <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
                  <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <p className="font-bold">
                      Congratulations! You Are Approved to Bid!
                    </p>
                    <p className="mt-1 text-xs leading-relaxed">
                      You have successfully completed the bidder registration
                      process. Your account is now authorized to participate in
                      this auction. Good luck with your bidding!
                    </p>
                    <Link
                      href={`/auction/${auction.id}`}
                      className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <Gavel size={14} /> Go to Auction & Place Bid
                    </Link>
                  </div>
                </div>
              )}

              {(registration.applicationStatus === "REJECTED" ||
                registration.applicationStatus === "SUSPENDED") && (
                <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-900 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
                  <AlertCircle size={20} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="font-bold">
                      Application{" "}
                      {getApplicationStatusLabel(registration.applicationStatus)}
                    </p>
                    {registration.correctionNote && (
                      <p className="mt-1 text-xs">
                        Reason: {registration.correctionNote}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-700">
                  <h3 className="font-bold text-slate-900 dark:text-white">
                    Verification Checklist
                  </h3>
                  <ul className="mt-2.5 space-y-2 text-slate-700 dark:text-slate-300">
                    <li className="flex items-center justify-between">
                      <span>Platform Entry Fee</span>
                      <strong className="text-emerald-600">APPROVED</strong>
                    </li>
                    <li className="flex items-center justify-between">
                      <span>Identity Verification</span>
                      <strong
                        className={
                          registration.identityVerified
                            ? "text-emerald-600"
                            : "text-amber-600"
                        }
                      >
                        {registration.identityVerified ? "APPROVED" : "PENDING"}
                      </strong>
                    </li>
                    <li className="flex items-center justify-between">
                      <span>1.5% Security Deposit</span>
                      <strong
                        className={
                          registration.depositStatus === "CONFIRMED"
                            ? "text-emerald-600"
                            : registration.depositStatus === "REJECTED"
                              ? "text-rose-600"
                              : "text-amber-600"
                        }
                      >
                        {registration.depositStatus}
                      </strong>
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-700">
                  <h3 className="font-bold text-slate-900 dark:text-white">
                    Submitted Summary
                  </h3>
                  <dl className="mt-2.5 space-y-1.5 text-slate-700 dark:text-slate-300">
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Full Legal Name</dt>
                      <dd className="font-semibold">
                        {registration.fullLegalName}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Bidder Type</dt>
                      <dd className="font-semibold">
                        {registration.bidderType}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Security Deposit (1.5%)</dt>
                      <dd className="font-semibold">
                        {financials.securityDepositAmount.toLocaleString()} ETB
                      </dd>
                    </div>
                    {registration.submittedAt && (
                      <div className="flex justify-between">
                        <dt className="text-slate-500">Submitted</dt>
                        <dd>
                          {new Date(registration.submittedAt).toLocaleString()}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>
            </div>
          </div>
        </div>

        <BidderStatusDialog
          isOpen={showApprovedDialog}
          variant="approved"
          auctionTitle={auction.listing.title}
          onClose={dismissApprovedDialog}
          onAction={() => {
            void dismissApprovedDialog();
            router.push(`/auction/${auction.id}`);
          }}
          actionLabel="Proceed to Bid"
        />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-background px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/auction/${auction.id}`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeft size={14} /> Back to Auction
          </Link>
          <div className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            <CheckCircle2 size={14} /> Entry Fee Approved (ETB{" "}
            {financials.entryFeeAmount.toLocaleString()})
          </div>
        </div>

        {/* Listing Context Header */}
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 px-6 py-5 text-white">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                {auction.listing.imageUrl && (
                  <img
                    src={auction.listing.imageUrl}
                    alt={auction.listing.title}
                    className="h-14 w-14 rounded-xl object-cover ring-2 ring-white/20"
                  />
                )}
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
                    ETauction Professional Bidder Registration
                  </span>
                  <h1 className="text-lg font-bold sm:text-xl">
                    {auction.listing.title}
                  </h1>
                  <p className="text-xs text-slate-300">
                    {auction.listing.category} · {auction.listing.city},{" "}
                    {auction.listing.region}
                  </p>
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 px-4 py-2.5 text-right backdrop-blur">
                <span className="block text-[10px] uppercase tracking-wider text-blue-200">
                  Required Security Deposit (1.5%)
                </span>
                <strong className="text-lg font-extrabold text-white">
                  {financials.securityDepositAmount.toLocaleString()} ETB
                </strong>
              </div>
            </div>
          </div>

          {registration?.applicationStatus === "REQUIRES_CORRECTION" && (
            <div className="border-b border-orange-200 bg-orange-50 px-6 py-4 text-xs text-orange-900 dark:border-orange-900/50 dark:bg-orange-950/40 dark:text-orange-200">
              <strong className="block text-sm">
                Administrator Requested Corrections:
              </strong>
              <p className="mt-1">
                {registration.correctionNote ||
                  "Please review and update your registration details and documents, then resubmit."}
              </p>
            </div>
          )}

          {/* Step Navigation */}
          <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40 sm:px-6">
            <div className="grid grid-cols-5 gap-2">
              {STEPS.map((s) => {
                const isActive = step === s.id;
                const isDone = step > s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      if (s.id < step) setStep(s.id);
                      else if (s.id === step + 1) goToStep(s.id);
                    }}
                    className={`flex flex-col items-center rounded-xl px-2 py-2 text-center transition ${
                      isActive
                        ? "bg-blue-600 text-white shadow-sm"
                        : isDone
                          ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "bg-white text-slate-500 dark:bg-slate-900 dark:text-slate-400"
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase">
                      Step {s.id}
                    </span>
                    <span className="mt-0.5 line-clamp-1 text-xs font-semibold">
                      {s.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-5 sm:p-7">
            {/* STEP 1: PERSONAL INFORMATION */}
            {step === 1 && (
              <section className="space-y-5">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <User className="text-blue-600" size={20} />
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      A. Personal Information
                    </h2>
                    <p className="text-xs text-slate-500">
                      Enter your legal details exactly as they appear on your
                      National ID.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Full Legal Name (as shown on National ID) *
                    </label>
                    <input
                      value={form.fullLegalName}
                      onChange={(e) =>
                        updateField("fullLegalName", e.target.value)
                      }
                      placeholder="e.g. Abebe Kebede Tesfaye"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Gender (Optional)
                    </label>
                    <select
                      value={form.gender ?? ""}
                      onChange={(e) =>
                        updateField(
                          "gender",
                          e.target.value as "MALE" | "FEMALE" | "OTHER" | "",
                        )
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="">Prefer not to specify</option>
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Date of Birth (Must be 18+) *
                    </label>
                    <input
                      type="date"
                      value={form.dateOfBirth}
                      onChange={(e) =>
                        updateField("dateOfBirth", e.target.value)
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Nationality *
                    </label>
                    <input
                      value={form.nationality}
                      onChange={(e) =>
                        updateField("nationality", e.target.value)
                      }
                      placeholder="Ethiopian"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      placeholder="you@example.com"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Verified Mobile Phone Number *
                    </label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => updateField("phone", e.target.value)}
                      placeholder="+251911223344"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div className="flex items-end pb-1">
                    <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={form.phoneVerified}
                        onChange={(e) =>
                          updateField("phoneVerified", e.target.checked)
                        }
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                      />
                      <span>
                        I confirm this mobile number is active, belongs to me,
                        and can receive SMS verification & auction alerts. *
                      </span>
                    </label>
                  </div>
                </div>

                <div className="pt-2">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    Residential Address
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Region *
                      </label>
                      <select
                        value={
                          ETHIOPIAN_REGIONS.includes(form.region)
                            ? form.region
                            : "Other"
                        }
                        onChange={(e) =>
                          updateField(
                            "region",
                            e.target.value === "Other" ? "" : e.target.value,
                          )
                        }
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      >
                        {ETHIOPIAN_REGIONS.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                        <option value="Other">Other / Custom</option>
                      </select>
                      {!ETHIOPIAN_REGIONS.includes(form.region) && (
                        <input
                          value={form.region}
                          onChange={(e) =>
                            updateField("region", e.target.value)
                          }
                          placeholder="Enter region"
                          className="mt-2 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        City *
                      </label>
                      <input
                        value={form.city}
                        onChange={(e) => updateField("city", e.target.value)}
                        placeholder="e.g. Addis Ababa"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Sub-City / Zone *
                      </label>
                      <input
                        value={form.subCity}
                        onChange={(e) => updateField("subCity", e.target.value)}
                        placeholder="e.g. Bole"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Woreda *
                      </label>
                      <input
                        value={form.woreda}
                        onChange={(e) => updateField("woreda", e.target.value)}
                        placeholder="e.g. Woreda 03"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                        Specific Street / House Address *
                      </label>
                      <input
                        value={form.specificAddress}
                        onChange={(e) =>
                          updateField("specificAddress", e.target.value)
                        }
                        placeholder="House No., Kebele, or nearby landmark"
                        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* STEP 2: IDENTITY VERIFICATION */}
            {step === 2 && (
              <section className="space-y-5">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <IdCard className="text-blue-600" size={20} />
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      B. Identity Verification
                    </h2>
                    <p className="text-xs text-slate-500">
                      Documents are stored privately and visible only to
                      authorized ETauction administrators.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Accepted Identification Type *
                    </label>
                    <select
                      value={form.idType}
                      onChange={(e) =>
                        updateField(
                          "idType",
                          e.target.value as
                            | "FAYDA_ID"
                            | "NATIONAL_ID"
                            | "PASSPORT"
                            | "DRIVING_LICENSE",
                        )
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="FAYDA_ID">Fayda National ID</option>
                      <option value="NATIONAL_ID">Kebele / National ID</option>
                      <option value="PASSPORT">Ethiopian / Foreign Passport</option>
                      <option value="DRIVING_LICENSE">Driving License</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Identification / Fayda ID Number *
                    </label>
                    <input
                      value={form.nationalIdNumber}
                      onChange={(e) =>
                        updateField("nationalIdNumber", e.target.value)
                      }
                      placeholder="e.g. FIN-1234-5678-9012"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {/* National ID Front */}
                  <DocumentUploadCard
                    label="National ID Front Image *"
                    hint="JPG, PNG, WEBP, or PDF (max 10MB)"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    value={form.nationalIdFrontUrl}
                    fileName={uploadNames.nationalIdFrontUrl}
                    isUploading={uploadingField === "nationalIdFrontUrl"}
                    onFileSelect={(e) =>
                      handleUpload("nationalIdFrontUrl", "id", e)
                    }
                    onManualUrl={(v) => updateField("nationalIdFrontUrl", v)}
                  />

                  {/* National ID Back */}
                  <DocumentUploadCard
                    label={
                      form.idType === "PASSPORT"
                        ? "National ID Back Image (Optional for Passport)"
                        : "National ID Back Image *"
                    }
                    hint="JPG, PNG, WEBP, or PDF (max 10MB)"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    value={form.nationalIdBackUrl ?? ""}
                    fileName={uploadNames.nationalIdBackUrl}
                    isUploading={uploadingField === "nationalIdBackUrl"}
                    onFileSelect={(e) =>
                      handleUpload("nationalIdBackUrl", "id", e)
                    }
                    onManualUrl={(v) => updateField("nationalIdBackUrl", v)}
                  />

                  {/* Recent Profile Photograph */}
                  <DocumentUploadCard
                    label="Recent Profile Photograph *"
                    hint="Clear portrait photo: JPG, PNG, or WEBP (max 5MB)"
                    accept="image/jpeg,image/png,image/webp"
                    value={form.profilePhotoUrl}
                    fileName={uploadNames.profilePhotoUrl}
                    isUploading={uploadingField === "profilePhotoUrl"}
                    onFileSelect={(e) =>
                      handleUpload("profilePhotoUrl", "bidder_photo", e)
                    }
                    onManualUrl={(v) => updateField("profilePhotoUrl", v)}
                  />

                  {/* Proof of Residential Address */}
                  <DocumentUploadCard
                    label="Proof of Residential Address (Recommended)"
                    hint="Utility bill, lease, or Kebele letter (JPG, PNG, WEBP, PDF)"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    value={form.addressProofUrl ?? ""}
                    fileName={uploadNames.addressProofUrl}
                    isUploading={uploadingField === "addressProofUrl"}
                    onFileSelect={(e) =>
                      handleUpload("addressProofUrl", "address_proof", e)
                    }
                    onManualUrl={(v) => updateField("addressProofUrl", v)}
                  />
                </div>
              </section>
            )}

            {/* STEP 3: AUCTION FINANCIAL INFORMATION & 1.5% SECURITY DEPOSIT */}
            {step === 3 && (
              <section className="space-y-5">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <Wallet className="text-blue-600" size={20} />
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      C. Auction Financial Information &amp; Security Deposit
                    </h2>
                    <p className="text-xs text-slate-500">
                      Financial calculations are retrieved directly from the
                      auction listing and cannot be altered.
                    </p>
                  </div>
                </div>

                {/* Read-only server-computed numbers */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Listing Initial Price
                    </span>
                    <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                      {financials.listingInitialPrice.toLocaleString()} ETB
                    </p>
                  </div>

                  <div className="rounded-2xl border border-blue-200 bg-blue-50/80 p-4 dark:border-blue-900/60 dark:bg-blue-950/30">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                      Security Deposit ({financials.securityDepositRate}%)
                    </span>
                    <p className="mt-1 text-lg font-extrabold text-blue-900 dark:text-white">
                      {financials.securityDepositAmount.toLocaleString()} ETB
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      {auction.type === "REVERSE"
                        ? "Maximum Valid Opening Bid"
                        : "Minimum Bid Amount"}
                    </span>
                    <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                      {financials.minimumBidAmount.toLocaleString()} ETB
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Minimum Bid Increment
                    </span>
                    <p className="mt-1 text-lg font-extrabold text-slate-900 dark:text-white">
                      {financials.minBidIncrement.toLocaleString()} ETB
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                  <strong>Important Separation Policy:</strong> Your platform
                  entry fee of{" "}
                  <strong>
                    {financials.entryFeeAmount.toLocaleString()} ETB
                  </strong>{" "}
                  (already approved) is a non-refundable service fee. The{" "}
                  <strong>
                    1.5% reserve/security deposit (
                    {financials.securityDepositAmount.toLocaleString()} ETB)
                  </strong>{" "}
                  is collected separately and is refundable to unsuccessful
                  bidders in accordance with ETauction terms.
                </div>

                <div className="grid gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-700 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Security Deposit Payment Confirmation (ETB{" "}
                      {financials.securityDepositAmount.toLocaleString()})
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Transfer {financials.securityDepositAmount.toLocaleString()}{" "}
                      ETB to ETauction Escrow (CBE: 1000123456789 · Telebirr:
                      +251 948 841 228) and attach your deposit reference and
                      receipt.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Deposit Payment Method *
                    </label>
                    <select
                      value={form.depositMethod}
                      onChange={(e) =>
                        updateField(
                          "depositMethod",
                          e.target.value as
                            | "TELEBIRR"
                            | "CHAPA"
                            | "BANK_TRANSFER",
                        )
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    >
                      <option value="BANK_TRANSFER">Bank Transfer (CBE / Awash / Dashen)</option>
                      <option value="TELEBIRR">Telebirr</option>
                      <option value="CHAPA">Chapa</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Deposit Transaction / Reference No. *
                    </label>
                    <input
                      value={form.depositTxRef}
                      onChange={(e) =>
                        updateField("depositTxRef", e.target.value)
                      }
                      placeholder="e.g. DEP-CBE-984122"
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <DocumentUploadCard
                      label="Security Deposit Payment Receipt / Proof *"
                      hint="Upload deposit slip or receipt (JPG, PNG, WEBP, PDF)"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      value={form.depositProofUrl}
                      fileName={uploadNames.depositProofUrl}
                      isUploading={uploadingField === "depositProofUrl"}
                      onFileSelect={(e) =>
                        handleUpload("depositProofUrl", "proof", e)
                      }
                      onManualUrl={(v) => updateField("depositProofUrl", v)}
                    />
                  </div>
                </div>
              </section>
            )}

            {/* STEP 4: ADDITIONAL PROFESSIONAL REQUIREMENTS */}
            {step === 4 && (
              <section className="space-y-6">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <Building2 className="text-blue-600" size={20} />
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      D. Bidder Type, Refund Bank &amp; Declarations
                    </h2>
                    <p className="text-xs text-slate-500">
                      Provide entity classification, refund account, emergency
                      contact, and accept ETauction rules.
                    </p>
                  </div>
                </div>

                {/* Bidder Type */}
                <div>
                  <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Bidder Type *
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {(
                      [
                        {
                          id: "INDIVIDUAL",
                          title: "Individual Bidder",
                          desc: "Registering on your own personal behalf",
                        },
                        {
                          id: "COMPANY",
                          title: "Company / Organization",
                          desc: "Registering on behalf of a legal entity",
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateField("bidderType", opt.id)}
                        className={`rounded-2xl border p-3.5 text-left transition ${
                          form.bidderType === opt.id
                            ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-100 dark:bg-blue-950/30 dark:ring-blue-900/40"
                            : "border-slate-200 hover:border-slate-300 dark:border-slate-700"
                        }`}
                      >
                        <span className="block text-sm font-bold text-slate-900 dark:text-white">
                          {opt.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {opt.desc}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Company & Authorized Representative */}
                {form.bidderType === "COMPANY" && (
                  <div className="grid gap-4 rounded-2xl border border-blue-200 bg-blue-50/40 p-4 dark:border-blue-900/50 dark:bg-blue-950/20 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
                        Company &amp; Authorized Representative Information
                      </h3>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold">
                        Company Legal Name *
                      </label>
                      <input
                        value={form.companyName ?? ""}
                        onChange={(e) =>
                          updateField("companyName", e.target.value)
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold">
                        Business Registration / TIN Number *
                      </label>
                      <input
                        value={form.companyRegNumber ?? ""}
                        onChange={(e) =>
                          updateField("companyRegNumber", e.target.value)
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold">
                        Authorized Representative Full Name *
                      </label>
                      <input
                        value={form.authorizedRepName ?? ""}
                        onChange={(e) =>
                          updateField("authorizedRepName", e.target.value)
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold">
                        Representative Title / Position *
                      </label>
                      <input
                        value={form.authorizedRepPosition ?? ""}
                        onChange={(e) =>
                          updateField("authorizedRepPosition", e.target.value)
                        }
                        placeholder="e.g. Managing Director"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold">
                        Representative ID Number *
                      </label>
                      <input
                        value={form.authorizedRepIdNumber ?? ""}
                        onChange={(e) =>
                          updateField("authorizedRepIdNumber", e.target.value)
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold">
                        Representative Mobile Phone *
                      </label>
                      <input
                        value={form.authorizedRepPhone ?? ""}
                        onChange={(e) =>
                          updateField("authorizedRepPhone", e.target.value)
                        }
                        placeholder="+251911223344"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                      />
                    </div>
                  </div>
                )}

                {/* Refund Bank Account */}
                <div className="grid gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-700 sm:grid-cols-2">
                  <div className="flex items-center gap-2 sm:col-span-2">
                    <Landmark size={16} className="text-blue-600" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Bank Account for Refundable Security Deposit
                    </h3>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold">
                      Bank Name *
                    </label>
                    <select
                      value={
                        ETHIOPIAN_BANKS.includes(form.refundBankName)
                          ? form.refundBankName
                          : "Other"
                      }
                      onChange={(e) =>
                        updateField(
                          "refundBankName",
                          e.target.value === "Other" ? "" : e.target.value,
                        )
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    >
                      {ETHIOPIAN_BANKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                      <option value="Other">Other Bank</option>
                    </select>
                    {!ETHIOPIAN_BANKS.includes(form.refundBankName) && (
                      <input
                        value={form.refundBankName}
                        onChange={(e) =>
                          updateField("refundBankName", e.target.value)
                        }
                        placeholder="Enter bank name"
                        className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold">
                      Account Holder Name *
                    </label>
                    <input
                      value={form.refundAccountHolder}
                      onChange={(e) =>
                        updateField("refundAccountHolder", e.target.value)
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold">
                      Bank Account Number *
                    </label>
                    <input
                      value={form.refundAccountNumber}
                      onChange={(e) =>
                        updateField("refundAccountNumber", e.target.value)
                      }
                      placeholder="1000..."
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold">
                      Bank Branch (Optional)
                    </label>
                    <input
                      value={form.refundBankBranch ?? ""}
                      onChange={(e) =>
                        updateField("refundBankBranch", e.target.value)
                      }
                      placeholder="e.g. Bole Branch"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                {/* Emergency Contact */}
                <div className="grid gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-700 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Emergency / Secondary Contact Person
                    </h3>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold">
                      Contact Full Name *
                    </label>
                    <input
                      value={form.emergencyContactName}
                      onChange={(e) =>
                        updateField("emergencyContactName", e.target.value)
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold">
                      Contact Phone *
                    </label>
                    <input
                      value={form.emergencyContactPhone}
                      onChange={(e) =>
                        updateField("emergencyContactPhone", e.target.value)
                      }
                      placeholder="+251911223344"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold">
                      Relationship (Optional)
                    </label>
                    <input
                      value={form.emergencyContactRel ?? ""}
                      onChange={(e) =>
                        updateField("emergencyContactRel", e.target.value)
                      }
                      placeholder="e.g. Spouse / Colleague"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                    />
                  </div>
                </div>

                {/* Bidding Rules & Declarations */}
                <AuctionNoticeRules headingLevel="h3" />

                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                  <label className="flex items-start gap-3 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={form.agreedToTerms}
                      onChange={(e) =>
                        updateField("agreedToTerms", e.target.checked)
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>
                      <strong>
                        Agreement to Bidding Rules &amp; Terms: *
                      </strong>{" "}
                      I agree to ETauction&apos;s bidding rules, bid security
                      forfeiture clauses, settlement deadlines, and terms and
                      conditions.
                    </span>
                  </label>

                  <label className="flex items-start gap-3 text-xs leading-relaxed text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={form.declaredAccurate}
                      onChange={(e) =>
                        updateField("declaredAccurate", e.target.checked)
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    <span>
                      <strong>Declaration of Authenticity: *</strong> I confirm
                      that all submitted personal, financial, and identification
                      information and uploaded documents are genuine, accurate,
                      and belong to me or my authorized organization.
                    </span>
                  </label>
                </div>
              </section>
            )}

            {/* STEP 5: FINAL REGISTRATION SUMMARY & SUBMIT */}
            {step === 5 && (
              <section className="space-y-5">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                  <ShieldCheck className="text-emerald-600" size={20} />
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Final Registration Summary
                    </h2>
                    <p className="text-xs text-slate-500">
                      Review all details carefully before submitting your
                      bidder application for administrator verification.
                    </p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <SummaryBox
                    title="Personal & Address"
                    onEdit={() => setStep(1)}
                    rows={[
                      ["Full Legal Name", form.fullLegalName],
                      ["Date of Birth", form.dateOfBirth],
                      ["Nationality", form.nationality],
                      ["Email", form.email],
                      ["Verified Phone", form.phone],
                      [
                        "Residential Address",
                        `${form.specificAddress}, ${form.woreda}, ${form.subCity}, ${form.city}, ${form.region}`,
                      ],
                    ]}
                  />

                  <SummaryBox
                    title="Identity & Documents"
                    onEdit={() => setStep(2)}
                    rows={[
                      ["ID Type", form.idType.replaceAll("_", " ")],
                      ["National ID No.", form.nationalIdNumber],
                      [
                        "ID Front Image",
                        form.nationalIdFrontUrl ? "Uploaded ✓" : "Missing",
                      ],
                      [
                        "ID Back Image",
                        form.nationalIdBackUrl
                          ? "Uploaded ✓"
                          : form.idType === "PASSPORT"
                            ? "Not required"
                            : "Missing",
                      ],
                      [
                        "Profile Photo",
                        form.profilePhotoUrl ? "Uploaded ✓" : "Missing",
                      ],
                      [
                        "Address Proof",
                        form.addressProofUrl ? "Uploaded ✓" : "Optional",
                      ],
                    ]}
                  />

                  <SummaryBox
                    title="Auction Financials & 1.5% Deposit"
                    onEdit={() => setStep(3)}
                    rows={[
                      [
                        "Listing Initial Price",
                        `${financials.listingInitialPrice.toLocaleString()} ETB`,
                      ],
                      [
                        "1.5% Security Deposit",
                        `${financials.securityDepositAmount.toLocaleString()} ETB`,
                      ],
                      [
                        "Min Bid / Increment",
                        `${financials.minimumBidAmount.toLocaleString()} / +${financials.minBidIncrement.toLocaleString()} ETB`,
                      ],
                      ["Deposit Method", form.depositMethod],
                      ["Deposit Reference", form.depositTxRef],
                      [
                        "Deposit Receipt",
                        form.depositProofUrl ? "Uploaded ✓" : "Missing",
                      ],
                    ]}
                  />

                  <SummaryBox
                    title="Entity, Refund Bank & Declarations"
                    onEdit={() => setStep(4)}
                    rows={[
                      ["Bidder Type", form.bidderType],
                      ...(form.bidderType === "COMPANY"
                        ? ([
                            ["Company", form.companyName || "—"],
                            ["Reg / TIN No.", form.companyRegNumber || "—"],
                            ["Authorized Rep", form.authorizedRepName || "—"],
                          ] as Array<[string, string]>)
                        : []),
                      ["Refund Bank", form.refundBankName],
                      [
                        "Account / Holder",
                        `${form.refundAccountNumber} (${form.refundAccountHolder})`,
                      ],
                      [
                        "Emergency Contact",
                        `${form.emergencyContactName} (${form.emergencyContactPhone})`,
                      ],
                      [
                        "Terms & Declaration",
                        form.agreedToTerms && form.declaredAccurate
                          ? "Accepted ✓"
                          : "Incomplete",
                      ],
                    ]}
                  />
                </div>
              </section>
            )}

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
              >
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Navigation Footer */}
            <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 dark:border-slate-800 sm:flex-row sm:justify-between">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => goToStep((step - 1) as FormStep)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <ArrowLeft size={16} /> Previous Step
                </button>
              ) : (
                <div />
              )}

              {step < 5 ? (
                <button
                  type="button"
                  onClick={() => goToStep((step + 1) as FormStep)}
                  disabled={Boolean(uploadingField)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700 disabled:opacity-50"
                >
                  Continue <ArrowRight size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting || Boolean(uploadingField)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-7 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Submitting Application...
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={17} />
                      Submit Bidder Registration
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <BidderStatusDialog
        isOpen={showSubmittedDialog}
        variant="submitted"
        auctionTitle={auction.listing.title}
        onClose={() => {
          setShowSubmittedDialog(false);
          router.push(`/auction/${auction.id}`);
        }}
        onAction={() => {
          setShowSubmittedDialog(false);
          router.push(`/auction/${auction.id}`);
        }}
        actionLabel="Return to Auction"
      />
    </main>
  );
}

function DocumentUploadCard({
  label,
  hint,
  accept,
  value,
  fileName,
  isUploading,
  onFileSelect,
  onManualUrl,
}: {
  label: string;
  hint: string;
  accept: string;
  value: string;
  fileName?: string;
  isUploading: boolean;
  onFileSelect: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onManualUrl: (value: string) => void;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
      <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
        {label}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500">{hint}</p>

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-blue-400 bg-white px-3.5 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 dark:border-blue-700 dark:bg-slate-900 dark:text-blue-300">
          {isUploading ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Upload size={14} />
          )}
          <span>
            {isUploading
              ? "Uploading..."
              : value
                ? "Replace File"
                : "Upload File"}
          </span>
          <input
            type="file"
            accept={accept}
            onChange={onFileSelect}
            className="sr-only"
          />
        </label>

        {value && (
          <a
            href={value}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 underline dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <FileCheck2 size={13} />
            <span>{fileName || "View uploaded file"}</span>
          </a>
        )}
      </div>

      <input
        type="text"
        value={value}
        onChange={(e) => onManualUrl(e.target.value)}
        placeholder="Uploaded path (/api/media/...) or https://..."
        className="mt-2.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
      />
    </div>
  );
}

function SummaryBox({
  title,
  onEdit,
  rows,
}: {
  title: string;
  onEdit: () => void;
  rows: Array<[string, string]>;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-700 dark:bg-slate-800/40">
      <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-700">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
          {title}
        </h3>
        <button
          type="button"
          onClick={onEdit}
          className="text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          Edit
        </button>
      </div>
      <dl className="space-y-1.5 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-slate-500">{k}</dt>
            <dd className="text-right font-semibold text-slate-900 dark:text-white">
              {v || "—"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
