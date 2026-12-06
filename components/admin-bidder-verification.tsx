"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Clock3,
  ExternalLink,
  FileCheck2,
  IdCard,
  Landmark,
  Search,
  ShieldAlert,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";
import {
  adminConfirmBuyerRegistrationAction,
  adminReviewBidderApplicationAction,
} from "@/app/actions/bid-registration";
import {
  BIDDER_APPLICATION_STATUSES,
  calculateSecurityDeposit,
  getApplicationStatusBadgeClasses,
  getApplicationStatusLabel,
} from "@/lib/bidder-registration-shared";
import { Pagination } from "@/components/pagination";

export type AdminBidderRegistrationRecord = {
  id: string;
  buyerId: string;
  auctionId: string;
  feeAmount: number | string;
  currency: string;
  paymentMethod: string | null;
  paymentProofUrl: string | null;
  status: string;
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
  profilePhotoUrl: string | null;
  addressProofUrl: string | null;
  identityVerified: boolean;
  identityVerifiedAt: string | null;

  listingInitialPrice: number | string | null;
  securityDepositRate: number | string;
  securityDepositAmount: number | string | null;
  minimumBidAmount: number | string | null;
  minimumBidIncrement: number | string | null;
  depositMethod: string | null;
  depositTxRef: string | null;
  depositProofUrl: string | null;
  depositStatus: "PENDING" | "CONFIRMED" | "REJECTED";
  depositConfirmedAt: string | null;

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
  auction: {
    id: string;
    startingPrice: number | string;
    minBidIncrement: number | string;
    listing: { title: string };
  };
};

function fmtDate(val?: string | null) {
  return val ? new Date(val).toLocaleString() : "—";
}

function getEntryFeeBadge(status: string) {
  if (status === "APPROVED" || status === "PAID" || status === "WAIVED") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (status === "REJECTED") {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  return "bg-amber-50 text-amber-700 border-amber-200";
}

export function AdminBidderVerificationPanel({
  registrations,
  onActionResult,
}: {
  registrations: AdminBidderRegistrationRecord[];
  onActionResult: (res: {
    success: boolean;
    message?: string;
    error?: string;
  }) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [appStatusFilter, setAppStatusFilter] = useState<string>("ALL");
  const [feeStatusFilter, setFeeStatusFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => registrations.find((r) => r.id === selectedId) ?? null,
    [registrations, selectedId],
  );

  // Review state for the selected record
  const [entryFeeNote, setEntryFeeNote] = useState("");
  const [identityVerified, setIdentityVerified] = useState(false);
  const [depositStatus, setDepositStatus] = useState<
    "PENDING" | "CONFIRMED" | "REJECTED"
  >("PENDING");
  const [correctionNote, setCorrectionNote] = useState("");
  const [internalReviewNote, setInternalReviewNote] = useState("");

  const openReview = (reg: AdminBidderRegistrationRecord) => {
    setSelectedId(reg.id);
    setEntryFeeNote(reg.entryFeeNote ?? "");
    setIdentityVerified(reg.identityVerified);
    setDepositStatus(reg.depositStatus);
    setCorrectionNote(reg.correctionNote ?? "");
    setInternalReviewNote(reg.internalReviewNote ?? "");
  };

  const stats = useMemo(
    () => ({
      total: registrations.length,
      pendingEntryFees: registrations.filter(
        (r) => r.entryFeeStatus === "PENDING",
      ).length,
      pendingApplications: registrations.filter(
        (r) => r.applicationStatus === "PENDING_REVIEW",
      ).length,
      requiresCorrection: registrations.filter(
        (r) => r.applicationStatus === "REQUIRES_CORRECTION",
      ).length,
      approved: registrations.filter(
        (r) => r.applicationStatus === "APPROVED",
      ).length,
    }),
    [registrations],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return registrations.filter((r) => {
      if (appStatusFilter !== "ALL" && r.applicationStatus !== appStatusFilter)
        return false;
      if (feeStatusFilter !== "ALL" && r.entryFeeStatus !== feeStatusFilter)
        return false;
      if (!q) return true;
      return (
        r.buyer.name.toLowerCase().includes(q) ||
        r.buyer.email.toLowerCase().includes(q) ||
        (r.fullLegalName ?? "").toLowerCase().includes(q) ||
        (r.nationalIdNumber ?? "").toLowerCase().includes(q) ||
        (r.txRef ?? "").toLowerCase().includes(q) ||
        (r.depositTxRef ?? "").toLowerCase().includes(q) ||
        r.auction.listing.title.toLowerCase().includes(q)
      );
    });
  }, [registrations, search, appStatusFilter, feeStatusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const handleEntryFeeDecision = (decision: "PAID" | "REJECTED") => {
    if (!selected) return;
    startTransition(async () => {
      const res = await adminConfirmBuyerRegistrationAction(
        selected.id,
        decision,
        entryFeeNote,
      );
      onActionResult(res);
      if (res.success) {
        router.refresh();
      }
    });
  };

  const handleApplicationDecision = (
    decision: "APPROVED" | "REJECTED" | "REQUIRES_CORRECTION" | "SUSPENDED",
  ) => {
    if (!selected) return;
    startTransition(async () => {
      const res = await adminReviewBidderApplicationAction({
        registrationId: selected.id,
        decision,
        identityVerified,
        depositStatus,
        correctionNote,
        internalReviewNote,
      });
      onActionResult(res);
      if (res.success) {
        setSelectedId(null);
        router.refresh();
      }
    });
  };

  if (selected) {
    const expectedDeposit = calculateSecurityDeposit(
      selected.auction.startingPrice,
    );
    const isEntryApproved =
      selected.entryFeeStatus === "APPROVED" ||
      selected.status === "PAID" ||
      selected.status === "WAIVED";

    return (
      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getApplicationStatusBadgeClasses(
                  selected.applicationStatus,
                )}`}
              >
                Application: {selected.applicationStatus}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getEntryFeeBadge(
                  selected.entryFeeStatus,
                )}`}
              >
                Entry Fee: {selected.entryFeeStatus}
              </span>
            </div>
            <h2 className="mt-2 text-lg font-bold text-slate-900">
              {selected.fullLegalName || selected.buyer.name} —{" "}
              {selected.auction.listing.title}
            </h2>
            <p className="text-xs text-slate-500">
              Applicant Account: {selected.buyer.email} · Registration ID:{" "}
              <span className="font-mono">{selected.id}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to Bidder Applications
          </button>
        </div>

        {/* Timestamps Bar */}
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <span className="block text-slate-500">Entry Fee Submitted</span>
            <strong className="text-slate-900">
              {fmtDate(selected.createdAt)}
            </strong>
          </div>
          <div>
            <span className="block text-slate-500">Entry Fee Reviewed</span>
            <strong className="text-slate-900">
              {fmtDate(selected.entryFeeReviewedAt ?? selected.paidAt)}
            </strong>
          </div>
          <div>
            <span className="block text-slate-500">Application Submitted</span>
            <strong className="text-slate-900">
              {fmtDate(selected.submittedAt)}
            </strong>
          </div>
          <div>
            <span className="block text-slate-500">Last Reviewed</span>
            <strong className="text-slate-900">
              {fmtDate(selected.reviewedAt)}
            </strong>
          </div>
          <div>
            <span className="block text-slate-500">Approved Timestamp</span>
            <strong className="text-emerald-700">
              {fmtDate(selected.approvedAt)}
            </strong>
          </div>
        </div>

        {/* Panel 1: Platform Entry Fee Verification */}
        <section className="rounded-xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Wallet size={16} className="text-blue-600" />
              1. Platform Entry Fee Payment Verification
            </h3>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getEntryFeeBadge(
                selected.entryFeeStatus,
              )}`}
            >
              {selected.entryFeeStatus}
            </span>
          </div>

          <dl className="grid gap-3 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-slate-500">Platform Entry Fee</dt>
              <dd className="font-bold text-slate-900">
                {Number(selected.feeAmount).toLocaleString()} {selected.currency}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Payment Method</dt>
              <dd className="font-semibold text-slate-900">
                {selected.paymentMethod || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Transaction Reference</dt>
              <dd className="break-all font-mono font-semibold text-slate-900">
                {selected.txRef || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Payment Proof</dt>
              <dd>
                {selected.paymentProofUrl ? (
                  <a
                    href={selected.paymentProofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-blue-600 underline"
                  >
                    Inspect Entry Fee Receipt <ExternalLink size={12} />
                  </a>
                ) : (
                  <span className="text-rose-600">No proof uploaded</span>
                )}
              </dd>
            </div>
          </dl>

          {selected.entryFeeStatus === "PENDING" && (
            <div className="space-y-3 border-t border-slate-100 pt-3">
              <label className="block text-xs font-medium text-slate-700">
                Entry-Fee Verification Note (required if rejecting)
                <input
                  value={entryFeeNote}
                  onChange={(e) => setEntryFeeNote(e.target.value)}
                  placeholder="Optional approval note, or reason for rejection"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleEntryFeeDecision("REJECTED")}
                  className="rounded-lg border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  Reject Entry Fee
                </button>
                <button
                  type="button"
                  disabled={
                    isPending ||
                    !selected.paymentMethod ||
                    !selected.paymentProofUrl ||
                    !selected.txRef
                  }
                  onClick={() => handleEntryFeeDecision("PAID")}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  Approve Entry Fee (Unlock Registration)
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Panel 2 & 3: Personal Info + Identity Documents */}
        {selected.submittedAt ? (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Personal Info */}
              <section className="rounded-xl border border-slate-200 p-4 space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <User size={16} className="text-blue-600" />
                  2. Personal &amp; Residential Information
                </h3>
                <dl className="grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">Full Legal Name</dt>
                    <dd className="font-semibold text-slate-900">
                      {selected.fullLegalName || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Gender</dt>
                    <dd className="text-slate-900">{selected.gender || "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Date of Birth</dt>
                    <dd className="text-slate-900">
                      {selected.dateOfBirth
                        ? new Date(selected.dateOfBirth).toLocaleDateString()
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Nationality</dt>
                    <dd className="text-slate-900">
                      {selected.nationality || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Email</dt>
                    <dd className="text-slate-900">
                      {selected.email || selected.buyer.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Verified Phone</dt>
                    <dd className="font-semibold text-slate-900">
                      {selected.phone || "—"}{" "}
                      {selected.phoneVerified ? "(Confirmed)" : ""}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500">Residential Address</dt>
                    <dd className="text-slate-900">
                      {[
                        selected.specificAddress,
                        selected.woreda,
                        selected.subCity,
                        selected.city,
                        selected.region,
                      ]
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Identity Verification */}
              <section className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <IdCard size={16} className="text-blue-600" />
                    3. Identity Documents (Restricted Admin Access)
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      identityVerified
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {identityVerified ? "ID VERIFIED" : "UNVERIFIED"}
                  </span>
                </div>

                <dl className="grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">Identification Type</dt>
                    <dd className="font-semibold text-slate-900">
                      {selected.idType?.replaceAll("_", " ") || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">National / Fayda ID No.</dt>
                    <dd className="font-mono font-bold text-slate-900">
                      {selected.nationalIdNumber || "—"}
                    </dd>
                  </div>
                </dl>

                <div className="grid gap-2 sm:grid-cols-2 text-xs">
                  <DocLink
                    label="National ID Front"
                    url={selected.nationalIdFrontUrl}
                  />
                  <DocLink
                    label="National ID Back"
                    url={selected.nationalIdBackUrl}
                  />
                  <DocLink
                    label="Profile Photograph"
                    url={selected.profilePhotoUrl}
                  />
                  <DocLink
                    label="Proof of Address"
                    url={selected.addressProofUrl}
                  />
                </div>

                <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={identityVerified}
                    onChange={(e) => setIdentityVerified(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                  />
                  <span>
                    Confirm identity information matches uploaded National ID &amp;
                    profile photo
                  </span>
                </label>
              </section>
            </div>

            {/* Financial & 1.5% Deposit + Company/Bank */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-xl border border-slate-200 p-4 space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <ShieldCheck size={16} className="text-blue-600" />
                  4. Auction Financials &amp; 1.5% Security Deposit
                </h3>
                <dl className="grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">Listing Initial Price</dt>
                    <dd className="font-semibold text-slate-900">
                      {Number(
                        selected.listingInitialPrice ??
                          selected.auction.startingPrice,
                      ).toLocaleString()}{" "}
                      ETB
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">
                      Required 1.5% Security Deposit
                    </dt>
                    <dd className="font-bold text-blue-700">
                      {Number(
                        selected.securityDepositAmount ?? expectedDeposit,
                      ).toLocaleString()}{" "}
                      ETB
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Deposit Method</dt>
                    <dd className="text-slate-900">
                      {selected.depositMethod || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Deposit Reference</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {selected.depositTxRef || "—"}
                    </dd>
                  </div>
                </dl>

                <DocLink
                  label="1.5% Security Deposit Receipt / Proof"
                  url={selected.depositProofUrl}
                />

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Security Deposit Confirmation Status
                    <select
                      value={depositStatus}
                      onChange={(e) =>
                        setDepositStatus(
                          e.target.value as "PENDING" | "CONFIRMED" | "REJECTED",
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500"
                    >
                      <option value="PENDING">PENDING</option>
                      <option value="CONFIRMED">
                        CONFIRMED (Deposit Verified in Escrow)
                      </option>
                      <option value="REJECTED">REJECTED</option>
                    </select>
                  </label>
                </div>
              </section>

              <section className="rounded-xl border border-slate-200 p-4 space-y-3">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Landmark size={16} className="text-blue-600" />
                  5. Entity, Refund Bank &amp; Declarations
                </h3>
                <dl className="grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">Bidder Type</dt>
                    <dd className="font-bold text-slate-900">
                      {selected.bidderType}
                    </dd>
                  </div>
                  {selected.bidderType === "COMPANY" && (
                    <>
                      <div>
                        <dt className="text-slate-500">Company Name</dt>
                        <dd className="font-semibold text-slate-900">
                          {selected.companyName || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Reg / TIN Number</dt>
                        <dd className="font-mono text-slate-900">
                          {selected.companyRegNumber || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Authorized Rep</dt>
                        <dd className="text-slate-900">
                          {selected.authorizedRepName} (
                          {selected.authorizedRepPosition}) ·{" "}
                          {selected.authorizedRepPhone}
                        </dd>
                      </div>
                    </>
                  )}
                  <div>
                    <dt className="text-slate-500">Refund Bank</dt>
                    <dd className="text-slate-900">
                      {selected.refundBankName || "—"}
                      {selected.refundBankBranch
                        ? ` (${selected.refundBankBranch})`
                        : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Refund Account</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {selected.refundAccountNumber || "—"} —{" "}
                      {selected.refundAccountHolder || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Emergency Contact</dt>
                    <dd className="text-slate-900">
                      {selected.emergencyContactName || "—"} (
                      {selected.emergencyContactPhone || "—"})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Terms &amp; Declaration</dt>
                    <dd className="font-semibold text-emerald-700">
                      {selected.agreedToTerms && selected.declaredAccurate
                        ? "Agreed & Declared ✓"
                        : "Incomplete"}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>

            {/* Admin Decision & Notes */}
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
              <h3 className="text-sm font-bold text-slate-900">
                6. Administrator Decision &amp; Review Notes
              </h3>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Applicant Feedback / Correction or Rejection Reason
                  <textarea
                    value={correctionNote}
                    onChange={(e) => setCorrectionNote(e.target.value)}
                    rows={3}
                    maxLength={1000}
                    placeholder="Visible to the bidder when requesting corrections, rejecting, or suspending..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                  />
                </label>

                <label className="block text-xs font-semibold text-slate-700">
                  Internal Review Note (Admin Only)
                  <textarea
                    value={internalReviewNote}
                    onChange={(e) => setInternalReviewNote(e.target.value)}
                    rows={3}
                    maxLength={1000}
                    placeholder="Private compliance note for administration audit trail..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal outline-none focus:border-blue-500"
                  />
                </label>
              </div>

              {(!identityVerified || depositStatus !== "CONFIRMED") && (
                <p className="flex items-center gap-1.5 text-xs text-amber-700">
                  <AlertCircle size={14} />
                  To approve this bidder, check{" "}
                  <strong>Identity Documents Verified</strong> and set Security
                  Deposit Status to <strong>CONFIRMED</strong>.
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2.5 border-t border-slate-200 pt-3">
                <button
                  type="button"
                  disabled={isPending || !isEntryApproved}
                  onClick={() => handleApplicationDecision("SUSPENDED")}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  Suspend Bidder
                </button>
                <button
                  type="button"
                  disabled={isPending || !isEntryApproved}
                  onClick={() => handleApplicationDecision("REJECTED")}
                  className="rounded-lg border border-rose-200 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  Reject Application
                </button>
                <button
                  type="button"
                  disabled={isPending || !isEntryApproved}
                  onClick={() =>
                    handleApplicationDecision("REQUIRES_CORRECTION")
                  }
                  className="rounded-lg border border-orange-300 bg-orange-50 px-4 py-2 text-xs font-semibold text-orange-800 hover:bg-orange-100 disabled:opacity-50"
                >
                  Request Corrections / Info
                </button>
                <button
                  type="button"
                  disabled={
                    isPending ||
                    !isEntryApproved ||
                    !identityVerified ||
                    depositStatus !== "CONFIRMED"
                  }
                  onClick={() => handleApplicationDecision("APPROVED")}
                  className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white shadow hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Approve Bidder for Auction
                </button>
              </div>
            </section>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-600">
            <Clock3 size={22} className="mx-auto mb-2 text-slate-400" />
            <p className="font-semibold text-slate-800">
              {isEntryApproved
                ? "Entry fee is approved — waiting for the customer to complete and submit the Professional Bidder Registration form."
                : "Approve the customer's entry-fee payment above to unlock their bidder registration form."}
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">
          Bidder Verification &amp; Registration Applications
        </h2>
        <p className="text-xs text-slate-500">
          Verify platform entry fees, inspect National ID documents, confirm
          1.5% security deposits, and approve eligible bidders.
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Total Applications", value: stats.total, tone: "text-slate-900" },
          {
            label: "Pending Entry Fees",
            value: stats.pendingEntryFees,
            tone: "text-amber-700",
          },
          {
            label: "Pending App Reviews",
            value: stats.pendingApplications,
            tone: "text-blue-700",
          },
          {
            label: "Needs Correction",
            value: stats.requiresCorrection,
            tone: "text-orange-700",
          },
          {
            label: "Approved Bidders",
            value: stats.approved,
            tone: "text-emerald-700",
          },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs font-medium text-slate-500">{s.label}</p>
            <p className={`mt-1 text-2xl font-bold ${s.tone}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <div className="relative">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search bidder, email, ID, ref, or auction..."
            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs outline-none focus:border-blue-500"
          />
        </div>

        <select
          value={appStatusFilter}
          onChange={(e) => {
            setAppStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500"
        >
          <option value="ALL">All Application Statuses</option>
          {BIDDER_APPLICATION_STATUSES.map((st) => (
            <option key={st} value={st}>
              {getApplicationStatusLabel(st)} ({st})
            </option>
          ))}
        </select>

        <select
          value={feeStatusFilter}
          onChange={(e) => {
            setFeeStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500"
        >
          <option value="ALL">All Entry Fee Statuses</option>
          <option value="PENDING">Entry Fee: PENDING</option>
          <option value="APPROVED">Entry Fee: APPROVED</option>
          <option value="REJECTED">Entry Fee: REJECTED</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          <ShieldAlert size={24} className="mx-auto mb-2 text-slate-400" />
          No bidder registrations match your current filters.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400">
                <th className="p-4 font-semibold">Bidder</th>
                <th className="p-4 font-semibold">Auction Listing</th>
                <th className="p-4 font-semibold">Entry Fee</th>
                <th className="p-4 font-semibold">1.5% Deposit</th>
                <th className="p-4 font-semibold">Application Status</th>
                <th className="p-4 font-semibold">Submitted / Updated</th>
                <th className="p-4 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.map((reg) => (
                <tr key={reg.id} className="hover:bg-slate-50">
                  <td className="p-4">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {reg.fullLegalName || reg.buyer.name}
                      </span>
                      <span className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                        {reg.bidderType === "COMPANY" ? (
                          <Building2 size={10} />
                        ) : (
                          <User size={10} />
                        )}
                        {reg.bidderType}
                      </span>
                    </div>
                    <div className="text-slate-500">{reg.buyer.email}</div>
                    {reg.nationalIdNumber && (
                      <div className="font-mono text-[10px] text-slate-400">
                        ID: {reg.nationalIdNumber}
                      </div>
                    )}
                  </td>

                  <td className="p-4 text-slate-700">
                    {reg.auction.listing.title}
                  </td>

                  <td className="p-4">
                    <div className="font-semibold text-slate-900">
                      {Number(reg.feeAmount).toLocaleString()} {reg.currency}
                    </div>
                    <span
                      className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${getEntryFeeBadge(
                        reg.entryFeeStatus,
                      )}`}
                    >
                      {reg.entryFeeStatus}
                    </span>
                  </td>

                  <td className="p-4">
                    <div className="font-semibold text-slate-900">
                      {Number(
                        reg.securityDepositAmount ??
                          calculateSecurityDeposit(reg.auction.startingPrice),
                      ).toLocaleString()}{" "}
                      ETB
                    </div>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        reg.depositStatus === "CONFIRMED"
                          ? "bg-emerald-50 text-emerald-700"
                          : reg.depositStatus === "REJECTED"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {reg.submittedAt ? reg.depositStatus : "Awaiting Form"}
                    </span>
                  </td>

                  <td className="p-4">
                    <span
                      className={`inline-block rounded-full border px-2.5 py-1 text-[10px] font-bold ${getApplicationStatusBadgeClasses(
                        reg.applicationStatus,
                      )}`}
                    >
                      {reg.applicationStatus}
                    </span>
                  </td>

                  <td className="p-4 text-slate-600">
                    <div>
                      {new Date(
                        reg.submittedAt ?? reg.createdAt,
                      ).toLocaleDateString()}
                    </div>
                    {reg.approvedAt && (
                      <div className="text-[10px] text-emerald-600">
                        Approved: {new Date(reg.approvedAt).toLocaleDateString()}
                      </div>
                    )}
                  </td>

                  <td className="p-4 text-right">
                    <button
                      type="button"
                      onClick={() => openReview(reg)}
                      className="rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700"
                    >
                      {reg.entryFeeStatus === "PENDING"
                        ? "Verify Entry Fee"
                        : reg.applicationStatus === "PENDING_REVIEW"
                          ? "Review Application"
                          : "Inspect Details"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination
        currentPage={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        pageSizeOptions={[10, 20, 50]}
        itemName="bidder applications"
        className="border-t border-slate-100 pt-2"
      />
    </div>
  );
}

function DocLink({ label, url }: { label: string; url: string | null }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
      <span className="font-medium text-slate-700">{label}</span>
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-blue-600 underline"
        >
          <FileCheck2 size={12} /> View <ExternalLink size={11} />
        </a>
      ) : (
        <span className="text-slate-400">Not uploaded</span>
      )}
    </div>
  );
}
