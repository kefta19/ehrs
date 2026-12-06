"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  Smartphone,
  Building2,
  CheckCircle,
  AlertCircle,
  Upload,
  Loader2,
  ShieldCheck,
  Info,
  FileCheck2,
  Lock,
} from "lucide-react";
import { payBuyerEntranceFeeAction } from "@/app/actions/bid-registration";
import { calculateSecurityDeposit } from "@/lib/bidder-registration-shared";

type Auction = {
  id: string;
  listing: {
    title: string;
    category: { name: string };
    city: string;
    images?: Array<{ url?: string | null }>;
  };
  startingPrice: number | string;
};

export type ExistingRegistration = {
  id: string;
  status: string;
  entryFeeStatus?: string | null;
  entryFeeNote?: string | null;
  applicationStatus?: string | null;
  identityVerified?: boolean | null;
  depositStatus?: string | null;
  correctionNote?: string | null;
  paymentMethod?: string | null;
  paymentProofUrl?: string | null;
  txRef?: string | null;
  note?: string | null;
  feeAmount?: number | string | null;
  securityDepositAmount?: number | string | null;
  submittedAt?: string | null;
  approvedAt?: string | null;
  approvalDialogSeenAt?: string | null;
};

export function EntryFeePaymentClient({
  auction,
  entryFeeAmount,
  securityDepositAmount,
  existingRegistration,
  embedded = false,
  onCancel,
}: {
  auction: Auction;
  entryFeeAmount: number;
  securityDepositAmount?: number;
  existingRegistration: ExistingRegistration | null;
  embedded?: boolean;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const [selectedMethod, setSelectedMethod] = useState<
    "TELEBIRR" | "CHAPA" | "BANK_TRANSFER"
  >(
    (existingRegistration?.paymentMethod as
      | "TELEBIRR"
      | "CHAPA"
      | "BANK_TRANSFER") || "BANK_TRANSFER",
  );
  const [txRef, setTxRef] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const computedDeposit =
    securityDepositAmount ?? calculateSecurityDeposit(auction.startingPrice);

  const returnToDashboard = () => {
    if (onCancel) {
      onCancel();
      return;
    }
    router.push(`/auction/${auction.id}`);
  };

  const handleProofFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload/proof", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as {
        success?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.success || !data.url) {
        throw new Error(data.error || "Could not upload payment proof.");
      }
      setProofUrl(data.url);
      setUploadedFileName(file.name);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to upload payment proof.",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handlePayment = async () => {
    if (!selectedMethod) {
      setError("Please select a payment method.");
      return;
    }
    if (txRef.trim().length < 4) {
      setError(
        "Enter a valid transaction reference (minimum 4 characters).",
      );
      return;
    }
    if (!proofUrl.trim()) {
      setError(
        "Please upload your payment receipt/proof or paste a valid HTTPS receipt link.",
      );
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("auctionId", auction.id);
      formData.append("method", selectedMethod);
      formData.append("txRef", txRef.trim());
      formData.append("paymentProofUrl", proofUrl.trim());

      const result = await payBuyerEntranceFeeAction(formData);

      if (result.success) {
        setSuccess(true);
        router.refresh();
      } else {
        setError(result.error || "Payment submission failed. Please try again.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to submit payment proof.",
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const isPendingReview =
    existingRegistration?.entryFeeStatus === "PENDING" &&
    existingRegistration?.status === "PENDING";
  const isRejected =
    existingRegistration?.entryFeeStatus === "REJECTED" ||
    existingRegistration?.status === "REJECTED";

  if (success) {
    return (
      <div
        className={
          embedded
            ? "w-full"
            : "flex min-h-screen items-center justify-center bg-background p-4"
        }
      >
        <div className="mx-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-lg dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-4 flex justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/30">
              <CheckCircle className="h-10 w-10 text-emerald-600 dark:text-emerald-400" />
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
            Payment Status: PENDING
          </span>
          <h2 className="mt-3 text-2xl font-bold text-slate-900 dark:text-white">
            Entry Fee Submitted for Admin Review
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Your ETB {entryFeeAmount.toLocaleString()} platform entry-fee payment
            has been recorded with status <strong>PENDING</strong> and sent to
            the administration team for verification.
          </p>
          <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-left text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
            <strong>Next step:</strong> Once an administrator confirms your
            entry-fee payment as <strong>APPROVED</strong>, your Professional
            Bidder Registration form will unlock automatically.
          </div>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={returnToDashboard}
              className="rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Return to Auction
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isPendingReview) {
    return (
      <div
        className={
          embedded
            ? "w-full"
            : "flex min-h-screen items-center justify-center bg-background p-4"
        }
      >
        <div className="mx-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-md dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-4 flex justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30">
              <AlertCircle className="h-9 w-9 text-amber-600 dark:text-amber-400" />
            </div>
          </div>
          <h1 className="text-center text-xl font-bold text-slate-900 dark:text-white">
            Entry-Fee Payment Under Review
          </h1>
          <p className="mt-2 text-center text-sm text-slate-600 dark:text-slate-300">
            Bidder registration remains locked until an administrator confirms
            your entry-fee payment as <strong>APPROVED</strong>.
          </p>
          <div className="mt-5 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-500">Payment status</span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-800">
                PENDING
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Platform service fee</span>
              <strong>ETB {entryFeeAmount.toLocaleString()}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Transaction reference</span>
              <span className="font-mono font-semibold">
                {existingRegistration?.txRef || "—"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Payment method</span>
              <span>{existingRegistration?.paymentMethod || "—"}</span>
            </div>
            {existingRegistration?.paymentProofUrl && (
              <div className="pt-1">
                <a
                  href={existingRegistration.paymentProofUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-blue-600 underline dark:text-blue-400"
                >
                  View submitted payment proof
                </a>
              </div>
            )}
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
            <Lock size={14} className="shrink-0 text-slate-500" />
            <span>
              Bidder Registration Form: Locked pending admin approval of entry
              fee
            </span>
          </div>
          <button
            type="button"
            onClick={returnToDashboard}
            className="mt-5 w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Back to Auction
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        embedded ? "w-full" : "min-h-screen bg-background px-4 py-4 sm:py-8"
      }
    >
      <div className="mx-auto w-full max-w-5xl">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          {/* Header */}
          <div className="flex items-center justify-between gap-4 bg-gradient-to-r from-blue-700 to-indigo-700 px-5 py-4 text-white">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider">
                Step 1 of 2 · Platform Service Fee
              </span>
              <h1 className="mt-1 text-xl font-bold">Pay Entry Fee to Bid</h1>
              <p className="mt-0.5 text-xs text-blue-100">
                Pay the ETauction platform service fee to unlock bidder
                registration for this listing.
              </p>
            </div>
            {embedded && (
              <button
                type="button"
                onClick={returnToDashboard}
                className="rounded-lg border border-white/30 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                Back
              </button>
            )}
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            {/* Auction Summary */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/60">
              <div className="flex items-center gap-3.5">
                <img
                  src={auction.listing.images?.[0]?.url || "/placeholder.jpg"}
                  alt={auction.listing.title}
                  className="h-16 w-16 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {auction.listing.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {auction.listing.category.name} · {auction.listing.city}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                    Initial listing price:{" "}
                    <strong>
                      {Number(auction.startingPrice).toLocaleString()} ETB
                    </strong>
                  </p>
                </div>
              </div>
            </div>

            {/* Fee Amount & Clear Platform Service Fee Explanation */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900/60 dark:bg-blue-950/30">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                  Platform Bidding Entry Fee
                </p>
                <p className="mt-1 text-3xl font-extrabold text-slate-900 dark:text-white">
                  {entryFeeAmount.toLocaleString()}{" "}
                  <span className="text-base font-bold text-blue-700 dark:text-blue-300">
                    ETB
                  </span>
                </p>
                <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  <Info size={14} className="mt-0.5 shrink-0 text-blue-600" />
                  <span>
                    This is the <strong>platform service fee</strong> for
                    participating in this ETauction listing. It is separate from
                    and does <strong>not</strong> count toward the refundable
                    1.5% security deposit ({computedDeposit.toLocaleString()} ETB)
                    collected during bidder registration.
                  </span>
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-700 dark:bg-slate-800/50">
                <p className="font-bold text-slate-900 dark:text-white">
                  Manual Payment Account Details
                </p>
                <dl className="mt-2.5 space-y-1.5 text-slate-700 dark:text-slate-300">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Account Name:</dt>
                    <dd className="font-semibold">ETauction Platform Escrow</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">CBE Account:</dt>
                    <dd className="font-mono font-semibold">1000123456789</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Telebirr Merchant:</dt>
                    <dd className="font-mono font-semibold">+251 948 841 228</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">Currency:</dt>
                    <dd className="font-semibold">Ethiopian Birr (ETB)</dd>
                  </div>
                </dl>
              </div>
            </div>

            {isRejected && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                <strong>Previous payment rejected:</strong>{" "}
                {existingRegistration?.entryFeeNote ||
                  existingRegistration?.note ||
                  "Please submit a new transaction reference and valid payment proof."}
              </div>
            )}

            {/* Payment Methods */}
            <div>
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Select Payment Method
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    {
                      id: "TELEBIRR",
                      label: "Telebirr",
                      sub: "Mobile money transfer",
                      Icon: Smartphone,
                      tone: "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400",
                    },
                    {
                      id: "CHAPA",
                      label: "Chapa",
                      sub: "Chapa payment receipt",
                      Icon: CreditCard,
                      tone: "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400",
                    },
                    {
                      id: "BANK_TRANSFER",
                      label: "Bank Transfer",
                      sub: "CBE / Awash / Dashen",
                      Icon: Building2,
                      tone: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
                    },
                  ] as const
                ).map(({ id, label, sub, Icon, tone }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selectedMethod === id}
                    onClick={() => setSelectedMethod(id)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                      selectedMethod === id
                        ? "border-blue-600 bg-blue-50/80 ring-2 ring-blue-100 dark:bg-blue-900/25 dark:ring-blue-900/40"
                        : "border-slate-200 hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600"
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-slate-900 dark:text-white">
                        {label}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {sub}
                      </span>
                    </div>
                    {selectedMethod === id && (
                      <CheckCircle className="h-4 w-4 shrink-0 text-blue-600" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Transaction Reference & Upload Proof */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Transaction Reference *
                </label>
                <input
                  value={txRef}
                  onChange={(event) => setTxRef(event.target.value)}
                  minLength={4}
                  required
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  placeholder="e.g. FT2634190283 or Telebirr Ref"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Upload Payment Proof (JPG, PNG, WEBP, PDF) *
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-blue-400 bg-blue-50/50 px-3.5 py-2.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 dark:border-blue-700 dark:bg-blue-950/30 dark:text-blue-300">
                    {isUploading ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Upload size={15} />
                    )}
                    <span>
                      {isUploading
                        ? "Uploading..."
                        : uploadedFileName
                          ? "Replace Receipt File"
                          : "Choose Receipt File"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={handleProofFileUpload}
                      className="sr-only"
                    />
                  </label>
                  {uploadedFileName && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      <FileCheck2 size={14} />
                      <span className="max-w-36 truncate">
                        {uploadedFileName}
                      </span>
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  value={proofUrl}
                  onChange={(event) => setProofUrl(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 outline-none transition focus:border-blue-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                  placeholder="Or paste secure HTTPS receipt link (https://...)"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 dark:border-rose-800 dark:bg-rose-900/20">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <p className="text-xs text-rose-800 dark:text-rose-300">
                  {error}
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row">
              <button
                type="button"
                onClick={returnToDashboard}
                className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePayment}
                disabled={isProcessing || isUploading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <ShieldCheck size={16} />
                    Submit Entry Fee Payment (ETB{" "}
                    {entryFeeAmount.toLocaleString()})
                  </>
                )}
              </button>
            </div>

            <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
              After the administrator approves this entry fee, the Professional
              Bidder Registration form will unlock.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
