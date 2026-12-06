"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Award,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  Gavel,
  IdCard,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { CountdownTimer } from "./countdown-timer";
import { Pagination } from "./pagination";
import {
  adminConfirmBuyerRegistrationAction,
  adminReviewBidderApplicationAction,
} from "@/app/actions/bid-registration";
import {
  getApplicationStatusBadgeClasses,
  getApplicationStatusLabel,
} from "@/lib/bidder-registration-shared";
import type {
  AuctionBidderRecord,
  AuctionMonitoringSummary,
  BidderParticipationStatus,
} from "@/lib/auction-management-types";
import {
  maskAddress,
  maskBankAccount,
  maskNationalId,
  maskPhone,
} from "@/lib/mask-sensitive";

type SortKey = "registrationDate" | "name" | "totalBids" | "latestBid";
type SortDir = "asc" | "desc";

function formatEtb(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined) return "—";
  const num = Number(amount);
  return `${(Number.isFinite(num) ? num : 0).toLocaleString()} ETB`;
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getEntryFeeBadgeClass(status: string): string {
  if (status === "APPROVED" || status === "PAID" || status === "WAIVED") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800";
  }
  if (status === "REJECTED") {
    return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800";
  }
  return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800";
}

function getParticipationMeta(status: BidderParticipationStatus): {
  label: string;
  classes: string;
} {
  switch (status) {
    case "LEADING":
      return {
        label: "Leading Bidder",
        classes:
          "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
      };
    case "ACTIVE_BIDDER":
      return {
        label: "Active Bidder",
        classes:
          "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800",
      };
    case "ELIGIBLE_READY":
      return {
        label: "Approved · Ready",
        classes:
          "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
      };
    case "SUSPENDED":
      return {
        label: "Suspended",
        classes:
          "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800",
      };
    case "REJECTED":
      return {
        label: "Rejected",
        classes:
          "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800",
      };
    case "PENDING_APPROVAL":
    default:
      return {
        label: "Pending Verification",
        classes:
          "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
      };
  }
}

function getAuctionBadgeClass(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800";
    case "SCHEDULED":
      return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800";
    case "PENDING_APPROVAL":
      return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800";
    case "COMPLETED":
    case "CLOSED":
      return "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800";
    case "SUSPENDED":
    case "CANCELLED":
      return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800";
    default:
      return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  }
}

function formatAuctionStatusLabel(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "Active";
    case "SCHEDULED":
      return "Upcoming";
    case "PENDING_APPROVAL":
      return "Upcoming · Pending Review";
    case "COMPLETED":
      return "Completed";
    case "CLOSED":
      return "Completed · Closed";
    case "SUSPENDED":
      return "Suspended";
    case "CANCELLED":
      return "Cancelled";
    default:
      return status;
  }
}

function BidderAvatar({
  photoUrls,
  name,
  size = "md",
}: {
  photoUrls: Array<string | null | undefined>;
  name: string;
  size?: "sm" | "md" | "lg";
}) {
  const candidates = useMemo(
    () =>
      Array.from(
        new Set(
          photoUrls
            .map((u) => u?.trim())
            .filter((u): u is string => Boolean(u)),
        ),
      ),
    [photoUrls],
  );
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const activeUrl = candidates.find((u) => !failedUrls.includes(u)) ?? null;

  const dims =
    size === "lg"
      ? "h-16 w-16 text-lg"
      : size === "sm"
        ? "h-9 w-9 text-xs"
        : "h-11 w-11 text-sm";

  if (activeUrl) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={activeUrl}
        alt={`${name} profile photo`}
        onError={() =>
          setFailedUrls((prev) =>
            prev.includes(activeUrl) ? prev : [...prev, activeUrl],
          )
        }
        className={`${dims} shrink-0 rounded-full border border-slate-200 object-cover bg-slate-100 dark:border-slate-700`}
      />
    );
  }

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "B";

  return (
    <div
      aria-hidden="true"
      className={`${dims} flex shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 font-bold text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300`}
    >
      {initials}
    </div>
  );
}

function DocumentTile({ label, url }: { label: string; url?: string | null }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-800/60">
      <span className="font-medium text-slate-700 dark:text-slate-300">
        {label}
      </span>
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          View Document <ExternalLink size={12} />
        </a>
      ) : (
        <span className="text-slate-400">Not uploaded</span>
      )}
    </div>
  );
}

export function AuctionBiddersClient({
  auction,
  bidders,
  viewerRole,
}: {
  auction: AuctionMonitoringSummary;
  bidders: AuctionBidderRecord[];
  viewerRole: "SELLER" | "ADMIN";
}) {
  const router = useRouter();
  const pathname = usePathname();
  const basePath = pathname?.startsWith("/provider") ? "/provider" : "/seller";
  const backAuctionsHref =
    viewerRole === "ADMIN" ? "/admin?tab=auctions" : `${basePath}?tab=auctions`;

  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [verificationFilter, setVerificationFilter] = useState<string>("ALL");
  const [paymentFilter, setPaymentFilter] = useState<string>("ALL");
  const [participationFilter, setParticipationFilter] = useState<string>("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("registrationDate");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Sensitive PII is masked by default
  const [revealSensitive, setRevealSensitive] = useState(false);

  // Selected bidder for Full Profile Modal
  const [selectedBidderId, setSelectedBidderId] = useState<string | null>(null);
  const selectedBidder = useMemo(
    () => bidders.find((b) => b.id === selectedBidderId) ?? null,
    [bidders, selectedBidderId],
  );
  const profileDialogRef = useRef<HTMLDialogElement | null>(null);

  // Admin review state when viewerRole === "ADMIN"
  const [entryFeeNote, setEntryFeeNote] = useState("");
  const [identityVerified, setIdentityVerified] = useState(false);
  const [depositStatus, setDepositStatus] = useState<
    "PENDING" | "CONFIRMED" | "REJECTED"
  >("PENDING");
  const [correctionNote, setCorrectionNote] = useState("");
  const [internalReviewNote, setInternalReviewNote] = useState("");
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const openProfile = (bidder: AuctionBidderRecord) => {
    setSelectedBidderId(bidder.id);
    setEntryFeeNote(bidder.entryFeeNote ?? "");
    setIdentityVerified(bidder.identityVerified);
    setDepositStatus(bidder.depositStatus);
    setCorrectionNote(bidder.correctionNote ?? "");
    setInternalReviewNote(bidder.internalReviewNote ?? "");
    setActionFeedback(null);
  };

  useEffect(() => {
    const dialog = profileDialogRef.current;
    if (!dialog) return;
    if (selectedBidder && !dialog.open) {
      dialog.showModal();
    } else if (!selectedBidder && dialog.open) {
      dialog.close();
    }
  }, [selectedBidder]);

  useEffect(() => {
    const dialog = profileDialogRef.current;
    if (!dialog) return;
    const onClose = () => {
      dialog.returnValue = "";
      setSelectedBidderId(null);
    };
    dialog.addEventListener("close", onClose);

    let cleanupFallback: (() => void) | undefined;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) dialog.close();
        pressedOutside = false;
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", onClose);
      cleanupFallback?.();
    };
  }, []);

  const stats = useMemo(
    () => ({
      total: bidders.length,
      approved: bidders.filter((b) => b.isApprovedToBid).length,
      pendingReview: bidders.filter(
        (b) =>
          b.applicationStatus === "PENDING_REVIEW" ||
          b.entryFeeStatus === "PENDING",
      ).length,
      paidFees: bidders.filter(
        (b) =>
          b.entryFeeStatus === "APPROVED" ||
          b.status === "PAID" ||
          b.status === "WAIVED",
      ).length,
      totalBidsSubmitted: bidders.reduce(
        (sum, b) => sum + b.totalBidsSubmitted,
        0,
      ),
    }),
    [bidders],
  );

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const collator = new Intl.Collator(undefined, {
      numeric: true,
      sensitivity: "base",
    });

    const filtered = bidders.filter((b) => {
      if (
        verificationFilter !== "ALL" &&
        b.applicationStatus !== verificationFilter
      ) {
        return false;
      }
      if (paymentFilter !== "ALL" && b.entryFeeStatus !== paymentFilter) {
        return false;
      }
      if (
        participationFilter !== "ALL" &&
        b.participationStatus !== participationFilter
      ) {
        return false;
      }
      if (q) {
        const name = (b.fullLegalName || b.buyer.name).toLowerCase();
        const email = (b.email || b.buyer.email).toLowerCase();
        const phone = (b.phone || b.buyer.phone || "").toLowerCase();
        const company = (b.companyName || "").toLowerCase();
        if (
          !name.includes(q) &&
          !email.includes(q) &&
          !phone.includes(q) &&
          !company.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    const factor = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case "name":
          return (
            factor *
            collator.compare(
              a.fullLegalName || a.buyer.name,
              b.fullLegalName || b.buyer.name,
            )
          );
        case "totalBids":
          return factor * (a.totalBidsSubmitted - b.totalBidsSubmitted);
        case "latestBid":
          return (
            factor * ((a.latestBidAmount ?? 0) - (b.latestBidAmount ?? 0))
          );
        case "registrationDate":
        default: {
          const da = new Date(a.submittedAt || a.createdAt).getTime();
          const db = new Date(b.submittedAt || b.createdAt).getTime();
          return factor * (da - db);
        }
      }
    });
  }, [
    bidders,
    search,
    verificationFilter,
    paymentFilter,
    participationFilter,
    sortKey,
    sortDir,
  ]);

  const totalItems = filteredAndSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filteredAndSorted.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
    setPage(1);
  };

  const exportUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (verificationFilter !== "ALL")
      params.set("verification", verificationFilter);
    if (paymentFilter !== "ALL") params.set("payment", paymentFilter);
    if (participationFilter !== "ALL")
      params.set("participation", participationFilter);
    if (revealSensitive) params.set("unmasked", "true");
    return `/api/auctions/${encodeURIComponent(auction.id)}/bidders/export?${params.toString()}`;
  }, [
    auction.id,
    search,
    verificationFilter,
    paymentFilter,
    participationFilter,
    revealSensitive,
  ]);

  const handleAdminEntryFeeDecision = (decision: "PAID" | "REJECTED") => {
    if (!selectedBidder) return;
    startTransition(async () => {
      const res = await adminConfirmBuyerRegistrationAction(
        selectedBidder.id,
        decision,
        entryFeeNote,
      );
      setActionFeedback({
        type: res.success ? "success" : "error",
        text: res.success ? res.message : res.error,
      });
      if (res.success) router.refresh();
    });
  };

  const handleAdminAppDecision = (
    decision: "APPROVED" | "REJECTED" | "REQUIRES_CORRECTION" | "SUSPENDED",
  ) => {
    if (!selectedBidder) return;
    startTransition(async () => {
      const res = await adminReviewBidderApplicationAction({
        registrationId: selectedBidder.id,
        decision,
        identityVerified,
        depositStatus,
        correctionNote,
        internalReviewNote,
      });
      setActionFeedback({
        type: res.success ? "success" : "error",
        text: res.success ? res.message : res.error,
      });
      if (res.success) {
        router.refresh();
      }
    });
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return (
        <ArrowUpDown size={12} className="text-slate-400" aria-hidden="true" />
      );
    }
    return sortDir === "asc" ? (
      <ArrowUp size={12} className="text-blue-600" aria-hidden="true" />
    ) : (
      <ArrowDown size={12} className="text-blue-600" aria-hidden="true" />
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-[#0c1220]/95">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400"
          >
            <Link
              href={backAuctionsHref}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft size={14} />
              Manage Auctions
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href={`/auction/${auction.id}`}
              className="max-w-[220px] truncate font-medium text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
            >
              {auction.listing.title}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-bold text-slate-900 dark:text-white">
              Bidder Management
            </span>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRevealSensitive((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                revealSensitive
                  ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              }`}
            >
              {revealSensitive ? <EyeOff size={14} /> : <Eye size={14} />}
              {revealSensitive
                ? "Mask Sensitive Info"
                : "Reveal Sensitive Info"}
            </button>

            <a
              href={exportUrl}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Download size={14} />
              Export Bidders CSV
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-6 lg:p-8">
        {/* Privacy Notice */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-blue-900 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
          <div className="flex items-center gap-2.5">
            <Lock size={15} className="shrink-0 text-blue-600 dark:text-blue-400" />
            <span>
              <strong>Authorized Owner &amp; Admin Access:</strong> National IDs,
              phone numbers, residential addresses, and bank details are masked
              by default to protect bidder privacy.
            </span>
          </div>
          <Link
            href={`/auction/${auction.id}`}
            className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline dark:text-blue-300"
          >
            View Auction Page <ExternalLink size={12} />
          </Link>
        </div>

        {/* ── Section 4: Auction Information & Monitoring Overview ── */}
        <section
          aria-labelledby="auction-monitoring-heading"
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <Link
                href={`/auction/${auction.id}`}
                className="relative h-28 w-full shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 sm:w-44 dark:border-slate-700 dark:bg-slate-800"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={auction.listing.coverImageUrl || "/auction-fallback.jpg"}
                  alt={auction.listing.title}
                  onError={(e) => {
                    e.currentTarget.src = "/auction-fallback.jpg";
                  }}
                  className="h-full w-full object-cover"
                />
              </Link>
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getAuctionBadgeClass(
                      auction.status,
                    )}`}
                  >
                    {formatAuctionStatusLabel(auction.status)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {auction.listing.categoryName}
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">
                    EA-{auction.id.slice(-6).toUpperCase()}
                  </span>
                </div>

                <h1
                  id="auction-monitoring-heading"
                  className="text-xl font-bold text-slate-900 dark:text-white"
                >
                  <Link
                    href={`/auction/${auction.id}`}
                    className="hover:text-blue-600 dark:hover:text-blue-400"
                  >
                    {auction.listing.title}
                  </Link>
                </h1>

                <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {auction.listing.description}
                </p>

                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} />
                    {auction.listing.city}, {auction.listing.region}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock size={12} />
                    Created: {formatDateTime(auction.createdAt)}
                  </span>
                </div>
              </div>
            </div>

            {/* Live Countdown Box */}
            <div className="shrink-0 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-700 dark:bg-slate-800/80 lg:min-w-[230px]">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Remaining Time
              </span>
              <div className="mt-1">
                {auction.status === "ACTIVE" ? (
                  <CountdownTimer
                    endTime={new Date(auction.endAt)}
                    expiredLabel="Ended"
                    className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300"
                  />
                ) : (
                  <span className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    {formatAuctionStatusLabel(auction.status)}
                  </span>
                )}
              </div>
              <div className="mt-2 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                <div>Starts: {formatDateTime(auction.startAt)}</div>
                <div>Ends: {formatDateTime(auction.endAt)}</div>
              </div>
            </div>
          </div>

          <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 text-xs sm:grid-cols-3 lg:grid-cols-6 dark:border-slate-800">
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <dt className="text-slate-500 dark:text-slate-400">
                Starting Price
              </dt>
              <dd className="mt-1 font-bold text-slate-900 dark:text-white tabular-nums">
                {formatEtb(auction.startingPrice)}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <dt className="text-slate-500 dark:text-slate-400">
                Min Bid Increment
              </dt>
              <dd className="mt-1 font-bold text-slate-900 dark:text-white tabular-nums">
                +{formatEtb(auction.minBidIncrement)}
              </dd>
            </div>
            <div className="rounded-xl bg-blue-50/70 p-3 dark:bg-blue-950/40">
              <dt className="text-slate-500 dark:text-slate-400">
                Current Highest Bid
              </dt>
              <dd className="mt-1 font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                {auction.currentHighestBid > 0
                  ? formatEtb(auction.currentHighestBid)
                  : "No bids yet"}
              </dd>
            </div>
            <div className="rounded-xl bg-indigo-50/70 p-3 dark:bg-indigo-950/40">
              <dt className="text-slate-500 dark:text-slate-400">
                Participating Bidders
              </dt>
              <dd className="mt-1 font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                {auction.totalParticipatingBidders} unique
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <dt className="text-slate-500 dark:text-slate-400">
                Approved Bids
              </dt>
              <dd className="mt-1 font-bold text-slate-900 dark:text-white tabular-nums">
                {auction.totalApprovedBids} / {auction.totalBids}
              </dd>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
              <dt className="text-slate-500 dark:text-slate-400">
                Bidder Entry Fee
              </dt>
              <dd className="mt-1 font-bold text-slate-900 dark:text-white tabular-nums">
                {formatEtb(auction.requiredBidderEntryFee)}
              </dd>
            </div>
          </dl>
        </section>

        {/* ── Bidder Summary Strip ── */}
        <section
          aria-label="Bidder registration statistics"
          className="grid grid-cols-2 gap-4 sm:grid-cols-5"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Registered Bidders
            </span>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.total}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Verified &amp; Approved
            </span>
            <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {stats.approved}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Pending Review
            </span>
            <p className="mt-1 text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums">
              {stats.pendingReview}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Entry Fees Confirmed
            </span>
            <p className="mt-1 text-2xl font-bold text-blue-600 dark:text-blue-400 tabular-nums">
              {stats.paidFees}
            </p>
          </div>
          <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:col-span-1 dark:border-slate-800 dark:bg-slate-900">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Bids Submitted
            </span>
            <p className="mt-1 text-2xl font-bold text-purple-600 dark:text-purple-400 tabular-nums">
              {stats.totalBidsSubmitted}
            </p>
          </div>
        </section>

        {/* ── Registered Bidders Table Card ── */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Registered Bidders ({totalItems})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Complete list of unique registered bidders for this auction.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative min-w-[220px] flex-1 sm:flex-none">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name, email, or phone..."
                  aria-label="Search bidders by name, email, or phone"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <select
                value={verificationFilter}
                onChange={(e) => {
                  setVerificationFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by verification status"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Verification: All</option>
                <option value="APPROVED">Approved</option>
                <option value="PENDING_REVIEW">Pending Review</option>
                <option value="REQUIRES_CORRECTION">Requires Correction</option>
                <option value="INCOMPLETE">Incomplete</option>
                <option value="REJECTED">Rejected</option>
                <option value="SUSPENDED">Suspended</option>
              </select>

              <select
                value={paymentFilter}
                onChange={(e) => {
                  setPaymentFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by entry fee payment status"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Entry Fee: All</option>
                <option value="APPROVED">Approved / Paid</option>
                <option value="PENDING">Pending</option>
                <option value="REJECTED">Rejected</option>
              </select>

              <select
                value={participationFilter}
                onChange={(e) => {
                  setParticipationFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by participation status"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ALL">Participation: All</option>
                <option value="LEADING">Leading Bidder</option>
                <option value="ACTIVE_BIDDER">Active Bidder</option>
                <option value="ELIGIBLE_READY">Approved (No Bids Yet)</option>
                <option value="PENDING_APPROVAL">Pending Verification</option>
                <option value="REJECTED">Rejected</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
          </div>

          <div role="status" className="sr-only">
            Showing {paginated.length} of {totalItems} registered bidders.
          </div>

          {totalItems === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-10 text-center dark:border-slate-700 dark:bg-slate-800/40">
              <Users
                size={28}
                className="mx-auto mb-3 text-slate-400"
                aria-hidden="true"
              />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {bidders.length === 0
                  ? "No bidders have registered for this auction yet."
                  : "No bidders match your current search or filters."}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {bidders.length === 0
                  ? "Registered bidders will appear here as soon as buyers pay the entry fee and submit their registration."
                  : "Try resetting one or more filters."}
              </p>
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="bidders-table-caption"
              className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <table className="min-w-[1260px] w-full border-collapse text-left text-xs">
                <caption id="bidders-table-caption" className="sr-only">
                  Registered bidders for {auction.listing.title}
                </caption>
                <thead className="bg-slate-50/90 text-slate-500 dark:bg-slate-800/90 dark:text-slate-400">
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "name"
                          ? sortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                      className="p-0 font-semibold"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort("name")}
                        aria-description="Sortable"
                        className="flex w-full items-center gap-1.5 px-4 py-3 text-left font-semibold hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>Bidder</span>
                        {renderSortIcon("name")}
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Contact (Email &amp; Phone)
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      National ID &amp; Address
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Qualification
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "registrationDate"
                          ? sortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                      className="p-0 font-semibold"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort("registrationDate")}
                        aria-description="Sortable"
                        className="flex w-full items-center gap-1.5 px-3 py-3 text-left font-semibold hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>Registered</span>
                        {renderSortIcon("registrationDate")}
                      </button>
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Entry Fee
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Verification
                    </th>
                    <th scope="col" className="px-3 py-3 font-semibold">
                      Participation
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "totalBids"
                          ? sortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                      className="p-0 font-semibold"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort("totalBids")}
                        aria-description="Sortable"
                        className="flex w-full items-center gap-1.5 px-3 py-3 text-left font-semibold hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>Bids</span>
                        {renderSortIcon("totalBids")}
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortKey === "latestBid"
                          ? sortDir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                      className="p-0 font-semibold"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort("latestBid")}
                        aria-description="Sortable"
                        className="flex w-full items-center gap-1.5 px-3 py-3 text-left font-semibold hover:text-slate-900 dark:hover:text-white"
                      >
                        <span>Latest Bid</span>
                        {renderSortIcon("latestBid")}
                      </button>
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right font-semibold"
                    >
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginated.map((b) => {
                    const displayName = b.fullLegalName || b.buyer.name;
                    const displayEmail = b.email || b.buyer.email;
                    const rawPhone = b.phone || b.buyer.phone || "";
                    const fullAddress = [
                      b.specificAddress,
                      b.woreda,
                      b.subCity,
                      b.city,
                      b.region,
                    ]
                      .filter(Boolean)
                      .join(", ");
                    const participationMeta = getParticipationMeta(
                      b.participationStatus,
                    );

                    return (
                      <tr
                        key={b.id}
                        className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      >
                        {/* Photo & Full Name */}
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3 min-w-[200px]">
                            <BidderAvatar
                              photoUrls={[
                                b.profilePhotoMediaId
                                  ? `/api/media/${b.profilePhotoMediaId}`
                                  : null,
                                b.profilePhotoUrl,
                                b.buyer.avatarUrl,
                              ]}
                              name={displayName}
                              size="md"
                            />
                            <div className="min-w-0">
                              <span className="block truncate font-bold text-slate-900 dark:text-white">
                                {displayName}
                              </span>
                              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  {b.bidderType}
                                </span>
                                {b.companyName && (
                                  <span className="truncate max-w-[120px]">
                                    {b.companyName}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Email & Phone */}
                        <td className="px-3 py-3.5">
                          <div className="space-y-0.5">
                            <span className="block font-medium text-slate-800 dark:text-slate-200">
                              {displayEmail}
                            </span>
                            <span className="block font-mono text-[11px] text-slate-500 dark:text-slate-400">
                              {revealSensitive
                                ? rawPhone || "—"
                                : maskPhone(rawPhone)}
                            </span>
                          </div>
                        </td>

                        {/* National ID & Residential Address */}
                        <td className="px-3 py-3.5 max-w-[230px]">
                          <div className="space-y-0.5">
                            <span className="block font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                              {b.idType?.replaceAll("_", " ") || "ID"}:{" "}
                              {revealSensitive
                                ? b.nationalIdNumber || "—"
                                : maskNationalId(b.nationalIdNumber)}
                            </span>
                            <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {revealSensitive
                                ? fullAddress ||
                                  b.buyer.buyerProfile?.address ||
                                  "—"
                                : maskAddress({
                                    specificAddress: b.specificAddress,
                                    woreda: b.woreda,
                                    subCity: b.subCity,
                                    city: b.city,
                                    region: b.region,
                                  })}
                            </span>
                          </div>
                        </td>

                        {/* Qualification Summary */}
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <div className="space-y-1 text-[11px]">
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                b.identityVerified
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-slate-500 dark:text-slate-400"
                              }`}
                            >
                              <ShieldCheck size={12} />
                              {b.identityVerified ? "ID Verified" : "ID Pending"}
                            </span>
                            <span
                              className={`block text-[10px] font-semibold ${
                                b.depositStatus === "CONFIRMED"
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : b.depositStatus === "REJECTED"
                                    ? "text-rose-600 dark:text-rose-400"
                                    : "text-amber-600 dark:text-amber-400"
                              }`}
                            >
                              1.5% Deposit: {b.depositStatus}
                            </span>
                          </div>
                        </td>

                        {/* Registration Date */}
                        <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatDate(b.submittedAt || b.createdAt)}
                        </td>

                        {/* Entry Fee Status */}
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getEntryFeeBadgeClass(
                              b.entryFeeStatus,
                            )}`}
                          >
                            {b.entryFeeStatus}
                          </span>
                          <span className="mt-0.5 block text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatEtb(b.feeAmount)}
                          </span>
                        </td>

                        {/* Approval / Verification Status */}
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getApplicationStatusBadgeClasses(
                              b.applicationStatus,
                            )}`}
                          >
                            {getApplicationStatusLabel(b.applicationStatus)}
                          </span>
                        </td>

                        {/* Participation Status */}
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${participationMeta.classes}`}
                          >
                            {b.participationStatus === "LEADING" && (
                              <Award size={11} />
                            )}
                            {participationMeta.label}
                          </span>
                        </td>

                        {/* Total Bids */}
                        <td className="px-3 py-3.5 font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                          {b.totalBidsSubmitted}
                        </td>

                        {/* Latest Bid Amount */}
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          {b.latestBidAmount !== null ? (
                            <div>
                              <span className="font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                                {formatEtb(b.latestBidAmount)}
                              </span>
                              <span className="block text-[10px] text-slate-400">
                                {formatDateTime(b.latestBidAt)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        {/* View Full Profile */}
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openProfile(b)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-700 transition hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                          >
                            <User size={13} />
                            View Full Profile
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 20, 50]}
            itemName="bidders"
            className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800"
          />
        </section>
      </main>

      {/* ── FULL BIDDER PROFILE MODAL ── */}
      <dialog
        ref={profileDialogRef}
        closedby="any"
        aria-labelledby="bidder-profile-modal-title"
        className="m-auto w-full max-w-4xl rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      >
        {selectedBidder && (
          <div className="max-h-[90vh] overflow-y-auto p-6 space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-4">
                <BidderAvatar
                  photoUrls={[
                    selectedBidder.profilePhotoMediaId
                      ? `/api/media/${selectedBidder.profilePhotoMediaId}`
                      : null,
                    selectedBidder.profilePhotoUrl,
                    selectedBidder.buyer.avatarUrl,
                  ]}
                  name={selectedBidder.fullLegalName || selectedBidder.buyer.name}
                  size="lg"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getApplicationStatusBadgeClasses(
                        selectedBidder.applicationStatus,
                      )}`}
                    >
                      {getApplicationStatusLabel(
                        selectedBidder.applicationStatus,
                      )}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${getEntryFeeBadgeClass(
                        selectedBidder.entryFeeStatus,
                      )}`}
                    >
                      Entry Fee: {selectedBidder.entryFeeStatus}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        getParticipationMeta(selectedBidder.participationStatus)
                          .classes
                      }`}
                    >
                      {
                        getParticipationMeta(selectedBidder.participationStatus)
                          .label
                      }
                    </span>
                  </div>
                  <h1
                    id="bidder-profile-modal-title"
                    className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white"
                  >
                    {selectedBidder.fullLegalName || selectedBidder.buyer.name}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedBidder.email || selectedBidder.buyer.email} ·
                    Registration ID:{" "}
                    <span className="font-mono">{selectedBidder.id}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRevealSensitive((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {revealSensitive ? <EyeOff size={13} /> : <Eye size={13} />}
                  {revealSensitive ? "Mask PII" : "Reveal PII"}
                </button>
                <form method="dialog">
                  <button
                    type="submit"
                    aria-label="Close bidder full profile"
                    className="rounded-full bg-slate-100 p-2 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <X size={18} />
                  </button>
                </form>
              </div>
            </div>

            {actionFeedback && (
              <div
                role="alert"
                className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
                  actionFeedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
                    : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
                }`}
              >
                {actionFeedback.type === "success" ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <AlertCircle size={15} />
                )}
                {actionFeedback.text}
              </div>
            )}

            {/* Personal & Residential Info + Identity Documents */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 p-4 space-y-3 dark:border-slate-800">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <User size={15} className="text-blue-600" />
                  Personal &amp; Residential Information
                </h2>
                <dl className="grid gap-2.5 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Full Legal Name
                    </dt>
                    <dd className="font-semibold text-slate-900 dark:text-white">
                      {selectedBidder.fullLegalName ||
                        selectedBidder.buyer.name}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Gender
                    </dt>
                    <dd className="text-slate-900 dark:text-slate-200">
                      {selectedBidder.gender || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Date of Birth
                    </dt>
                    <dd className="text-slate-900 dark:text-slate-200">
                      {formatDate(selectedBidder.dateOfBirth)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Nationality
                    </dt>
                    <dd className="text-slate-900 dark:text-slate-200">
                      {selectedBidder.nationality || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Email Address
                    </dt>
                    <dd className="inline-flex items-center gap-1 break-all text-slate-900 dark:text-slate-200">
                      <Mail size={11} className="text-slate-400 shrink-0" />
                      {selectedBidder.email || selectedBidder.buyer.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Phone Number
                    </dt>
                    <dd className="inline-flex items-center gap-1 font-mono font-semibold text-slate-900 dark:text-slate-200">
                      <Phone size={11} className="text-slate-400 shrink-0" />
                      {revealSensitive
                        ? selectedBidder.phone ||
                          selectedBidder.buyer.phone ||
                          "—"
                        : maskPhone(
                            selectedBidder.phone || selectedBidder.buyer.phone,
                          )}
                      {selectedBidder.phoneVerified && (
                        <span className="ml-1 rounded bg-emerald-50 px-1.5 py-0.5 font-sans text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          Verified
                        </span>
                      )}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500 dark:text-slate-400">
                      Full Residential Address
                    </dt>
                    <dd className="text-slate-900 dark:text-slate-200">
                      {revealSensitive
                        ? [
                            selectedBidder.specificAddress,
                            selectedBidder.woreda &&
                              `Woreda ${selectedBidder.woreda}`,
                            selectedBidder.subCity,
                            selectedBidder.city,
                            selectedBidder.region,
                          ]
                            .filter(Boolean)
                            .join(", ") ||
                          selectedBidder.buyer.buyerProfile?.address ||
                          "—"
                        : maskAddress({
                            specificAddress: selectedBidder.specificAddress,
                            woreda: selectedBidder.woreda,
                            subCity: selectedBidder.subCity,
                            city: selectedBidder.city,
                            region: selectedBidder.region,
                          })}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500 dark:text-slate-400">
                      Emergency Contact
                    </dt>
                    <dd className="text-slate-900 dark:text-slate-200">
                      {selectedBidder.emergencyContactName || "—"}
                      {selectedBidder.emergencyContactRel
                        ? ` (${selectedBidder.emergencyContactRel})`
                        : ""}{" "}
                      ·{" "}
                      <span className="font-mono">
                        {revealSensitive
                          ? selectedBidder.emergencyContactPhone || "—"
                          : maskPhone(selectedBidder.emergencyContactPhone)}
                      </span>
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4 space-y-3 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                    <IdCard size={15} className="text-blue-600" />
                    Identity &amp; Submitted Documents
                  </h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      selectedBidder.identityVerified
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                    }`}
                  >
                    {selectedBidder.identityVerified
                      ? "ID VERIFIED"
                      : "PENDING ID CHECK"}
                  </span>
                </div>

                <dl className="grid gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      ID Type
                    </dt>
                    <dd className="font-semibold text-slate-900 dark:text-white">
                      {selectedBidder.idType?.replaceAll("_", " ") || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      National ID Number
                    </dt>
                    <dd className="font-mono font-bold text-slate-900 dark:text-white">
                      {revealSensitive
                        ? selectedBidder.nationalIdNumber || "—"
                        : maskNationalId(selectedBidder.nationalIdNumber)}
                    </dd>
                  </div>
                </dl>

                <div className="grid gap-2 sm:grid-cols-2">
                  <DocumentTile
                    label="Profile Photo"
                    url={selectedBidder.profilePhotoUrl}
                  />
                  <DocumentTile
                    label="National ID Front"
                    url={selectedBidder.nationalIdFrontUrl}
                  />
                  <DocumentTile
                    label="National ID Back"
                    url={selectedBidder.nationalIdBackUrl}
                  />
                  <DocumentTile
                    label="Proof of Address"
                    url={selectedBidder.addressProofUrl}
                  />
                </div>
              </section>
            </div>

            {/* Payments & Qualification / Company Details */}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200 p-4 space-y-3 dark:border-slate-800">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Wallet size={15} className="text-blue-600" />
                  Entry Fee &amp; 1.5% Security Deposit
                </h2>
                <dl className="grid gap-2.5 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Entry Fee Amount
                    </dt>
                    <dd className="font-bold text-slate-900 dark:text-white">
                      {formatEtb(selectedBidder.feeAmount)} (
                      {selectedBidder.entryFeeStatus})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Entry Fee Method / Ref
                    </dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-200">
                      {selectedBidder.paymentMethod || "—"} ·{" "}
                      {selectedBidder.txRef || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      1.5% Security Deposit
                    </dt>
                    <dd className="font-bold text-blue-700 dark:text-blue-300">
                      {formatEtb(
                        selectedBidder.securityDepositAmount ??
                          auction.securityDepositAmount,
                      )}{" "}
                      ({selectedBidder.depositStatus})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Deposit Method / Ref
                    </dt>
                    <dd className="font-mono text-slate-900 dark:text-slate-200">
                      {selectedBidder.depositMethod || "—"} ·{" "}
                      {selectedBidder.depositTxRef || "—"}
                    </dd>
                  </div>
                </dl>
                <div className="grid gap-2 sm:grid-cols-2">
                  <DocumentTile
                    label="Entry Fee Receipt"
                    url={selectedBidder.paymentProofUrl}
                  />
                  <DocumentTile
                    label="Security Deposit Proof"
                    url={selectedBidder.depositProofUrl}
                  />
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4 space-y-3 dark:border-slate-800">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  {selectedBidder.bidderType === "COMPANY" ? (
                    <Building2 size={15} className="text-blue-600" />
                  ) : (
                    <Landmark size={15} className="text-blue-600" />
                  )}
                  Qualification, Entity &amp; Refund Bank
                </h2>
                <dl className="grid gap-2.5 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Bidder Classification
                    </dt>
                    <dd className="font-bold text-slate-900 dark:text-white">
                      {selectedBidder.bidderType}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Declarations
                    </dt>
                    <dd className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {selectedBidder.agreedToTerms &&
                      selectedBidder.declaredAccurate
                        ? "Rules & Accuracy Signed"
                        : "Pending Declaration"}
                    </dd>
                  </div>
                  {selectedBidder.bidderType === "COMPANY" && (
                    <>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">
                          Company Name &amp; TIN
                        </dt>
                        <dd className="font-semibold text-slate-900 dark:text-white">
                          {selectedBidder.companyName || "—"} (
                          {selectedBidder.companyRegNumber || "—"})
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">
                          Authorized Rep
                        </dt>
                        <dd className="text-slate-900 dark:text-slate-200">
                          {selectedBidder.authorizedRepName || "—"} (
                          {selectedBidder.authorizedRepPosition || "—"})
                        </dd>
                      </div>
                    </>
                  )}
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Refund Bank
                    </dt>
                    <dd className="text-slate-900 dark:text-slate-200">
                      {selectedBidder.refundBankName || "—"}
                      {selectedBidder.refundBankBranch
                        ? ` (${selectedBidder.refundBankBranch})`
                        : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Refund Account
                    </dt>
                    <dd className="font-mono font-semibold text-slate-900 dark:text-slate-200">
                      {revealSensitive
                        ? selectedBidder.refundAccountNumber || "—"
                        : maskBankAccount(selectedBidder.refundAccountNumber)}
                      {selectedBidder.refundAccountHolder
                        ? ` · ${selectedBidder.refundAccountHolder}`
                        : ""}
                    </dd>
                  </div>
                </dl>
              </section>
            </div>

            {/* Individual Bidding History */}
            <section className="rounded-2xl border border-slate-200 p-4 space-y-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Gavel size={15} className="text-blue-600" />
                  Bidding &amp; Participation History (
                  {selectedBidder.totalBidsSubmitted} bids)
                </h2>
                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Approved:{" "}
                    <strong className="text-slate-900 dark:text-white">
                      {selectedBidder.approvedBidsCount}
                    </strong>
                  </span>
                  <span>
                    Best Bid:{" "}
                    <strong className="text-blue-600 dark:text-blue-400">
                      {formatEtb(selectedBidder.highestBidAmount)}
                    </strong>
                  </span>
                </div>
              </div>

              {selectedBidder.bidHistory.length === 0 ? (
                <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  This bidder has not submitted any bids on this auction yet.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Amount</th>
                        <th className="px-3 py-2 font-semibold">Bid Status</th>
                        <th className="px-3 py-2 font-semibold">
                          Payment Status
                        </th>
                        <th className="px-3 py-2 font-semibold">Submitted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectedBidder.bidHistory.map((bid) => (
                        <tr key={bid.id}>
                          <td className="px-3 py-2.5 font-bold text-slate-900 dark:text-white tabular-nums">
                            {formatEtb(bid.amount)}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {bid.status}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                            {bid.payment ? (
                              <span>
                                {bid.payment.status} · {bid.payment.method}
                                {bid.payment.transactionRef
                                  ? ` (${bid.payment.transactionRef})`
                                  : ""}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-slate-500 dark:text-slate-400">
                            {formatDateTime(bid.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Verification / Approval Controls (Admin only per platform business rules) */}
            {viewerRole === "ADMIN" ? (
              <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4 dark:border-slate-800 dark:bg-slate-800/40">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <FileCheck2 size={15} className="text-blue-600" />
                  Administrator Bidder Verification Actions
                </h2>

                {selectedBidder.entryFeeStatus === "PENDING" && (
                  <div className="rounded-xl border border-amber-200 bg-white p-3.5 space-y-3 dark:border-amber-800 dark:bg-slate-900">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Step 1: Verify Platform Entry Fee Payment
                    </p>
                    <input
                      type="text"
                      value={entryFeeNote}
                      onChange={(e) => setEntryFeeNote(e.target.value)}
                      placeholder="Optional note (required if rejecting entry fee)"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800"
                    />
                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleAdminEntryFeeDecision("REJECTED")}
                        className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        Reject Entry Fee
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleAdminEntryFeeDecision("PAID")}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        Approve Entry Fee
                      </button>
                    </div>
                  </div>
                )}

                {selectedBidder.entryFeeStatus === "APPROVED" &&
                  selectedBidder.submittedAt && (
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                          <input
                            type="checkbox"
                            checked={identityVerified}
                            onChange={(e) =>
                              setIdentityVerified(e.target.checked)
                            }
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                          />
                          Identity Verified
                        </label>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                          1.5% Deposit Status
                          <select
                            value={depositStatus}
                            onChange={(e) =>
                              setDepositStatus(
                                e.target.value as
                                  | "PENDING"
                                  | "CONFIRMED"
                                  | "REJECTED",
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                          >
                            <option value="PENDING">PENDING</option>
                            <option value="CONFIRMED">CONFIRMED</option>
                            <option value="REJECTED">REJECTED</option>
                          </select>
                        </label>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <textarea
                          value={correctionNote}
                          onChange={(e) => setCorrectionNote(e.target.value)}
                          rows={2}
                          placeholder="Feedback / reason (required for reject, correction, suspend)"
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-900"
                        />
                        <textarea
                          value={internalReviewNote}
                          onChange={(e) =>
                            setInternalReviewNote(e.target.value)
                          }
                          rows={2}
                          placeholder="Internal admin review note"
                          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-900"
                        />
                      </div>

                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleAdminAppDecision("REJECTED")}
                          className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                        >
                          Reject Bidder
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handleAdminAppDecision("REQUIRES_CORRECTION")
                          }
                          className="rounded-lg border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                        >
                          Request Correction
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleAdminAppDecision("SUSPENDED")}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200"
                        >
                          Suspend
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleAdminAppDecision("APPROVED")}
                          className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          Approve Bidder
                        </button>
                      </div>
                    </div>
                  )}
              </section>
            ) : (
              <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                <Clock size={15} className="mt-0.5 shrink-0 text-slate-400" />
                <span>
                  Bidder identity verification, platform entry fee confirmation,
                  and 1.5% escrow security deposit approval are managed by
                  ETauction platform administrators.
                </span>
              </div>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}
