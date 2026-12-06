"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarClock,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  Eye,
  Gavel,
  LayoutGrid,
  ListFilter,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  Table2,
  TrendingUp,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { CountdownTimer } from "./countdown-timer";
import { Pagination } from "./pagination";
import { cancelAuctionAction, updateAuctionAction } from "@/app/actions/seller";
import { calculateBidderEntryFee } from "@/lib/bidder-registration-shared";
import { auctionStatusMeta } from "@/lib/status-labels";

export type ManagedAuctionRecord = {
  id: string;
  type?: "FORWARD" | "REVERSE";
  status?: string;
  startingPrice?: number | string;
  minBidIncrement?: number | string;
  currentHighestBid?: number | string;
  entryFeeStatus?: string;
  requiredBidderEntryFee?: number;
  registeredBiddersCount?: number;
  approvedBiddersCount?: number;
  approvedBidsCount?: number;
  totalBidsCount?: number;
  createdAt?: string;
  startAt?: string;
  endAt?: string;
  entryFees?: Array<{
    status: string;
    amount: number | string;
    currency: string;
  }>;
  bids?: Array<{
    id: string;
    bidderId: string;
    amount: number | string;
    status: string;
    createdAt: string;
  }>;
  listing?: {
    id?: string;
    title?: string;
    description?: string;
    status?: string;
    city?: string;
    region?: string;
    category?: { id?: string; name?: string; slug?: string };
    images?: Array<{ url?: string; isPrimary?: boolean }>;
  };
  result?: {
    winningAmount?: number | string;
    depositDue?: number | string;
    isSettled?: boolean;
    reserveMet?: boolean;
    winnerReviewStatus?: "PENDING" | "APPROVED" | "REJECTED" | "NOT_REQUIRED";
    winningBidder?: { name: string };
  } | null;
};

type SortField =
  | "createdAt"
  | "title"
  | "startingPrice"
  | "currentHighestBid"
  | "bidders"
  | "endAt";
type SortDir = "asc" | "desc";

type StatusFilter =
  | "ALL"
  | "UPCOMING"
  | "ACTIVE"
  | "COMPLETED"
  | "SUSPENDED"
  | "CANCELLED";

function formatEtb(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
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

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

function getStatusBadgeInfo(status?: string): {
  label: string;
  classes: string;
  dot: string;
} {
  switch (status) {
    case "ACTIVE":
      return {
        label: "Active",
        classes:
          "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
        dot: "bg-emerald-500 animate-pulse",
      };
    case "SCHEDULED":
      return {
        label: "Upcoming",
        classes:
          "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800",
        dot: "bg-blue-500",
      };
    case "PENDING_APPROVAL":
      return {
        label: "Upcoming · Pending Review",
        classes:
          "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
        dot: "bg-amber-500",
      };
    case "DRAFT":
      return {
        label: "Draft",
        classes:
          "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
        dot: "bg-slate-400",
      };
    case "COMPLETED":
      return {
        label: "Completed",
        classes:
          "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800",
        dot: "bg-purple-500",
      };
    case "CLOSED":
      return {
        label: "Completed · Closed",
        classes:
          "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
        dot: "bg-indigo-500",
      };
    case "SUSPENDED":
      return {
        label: "Suspended",
        classes:
          "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800",
        dot: "bg-orange-500",
      };
    case "CANCELLED":
      return {
        label: "Cancelled",
        classes:
          "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800",
        dot: "bg-rose-500",
      };
    default:
      return {
        label: auctionStatusMeta(status).label,
        classes:
          "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
        dot: "bg-slate-400",
      };
  }
}

function getBidderCount(auc: ManagedAuctionRecord): number {
  if (typeof auc.registeredBiddersCount === "number") {
    return auc.registeredBiddersCount;
  }
  return new Set((auc.bids ?? []).map((b) => b.bidderId)).size;
}

function getApprovedBidCount(auc: ManagedAuctionRecord): number {
  if (typeof auc.approvedBidsCount === "number") {
    return auc.approvedBidsCount;
  }
  return (auc.bids ?? []).filter((b) => b.status === "APPROVED").length;
}

function getEntryFeeAmount(auc: ManagedAuctionRecord): number {
  if (typeof auc.requiredBidderEntryFee === "number") {
    return auc.requiredBidderEntryFee;
  }
  return calculateBidderEntryFee(Number(auc.startingPrice ?? 0));
}

function useNativeDialog(isOpen: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };
    dialog.addEventListener("close", handleClose);

    // Fallback light-dismiss for browsers without native closedby support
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
      dialog.removeEventListener("close", handleClose);
      cleanupFallback?.();
    };
  }, [onClose]);

  return ref;
}

function SortIcon({
  field,
  activeField,
  dir,
}: {
  field: SortField;
  activeField: SortField;
  dir: SortDir;
}) {
  if (field !== activeField) {
    return <ArrowUpDown size={13} className="text-slate-400" aria-hidden="true" />;
  }
  return dir === "asc" ? (
    <ArrowUp size={13} className="text-blue-600" aria-hidden="true" />
  ) : (
    <ArrowDown size={13} className="text-blue-600" aria-hidden="true" />
  );
}

export function ManageAuctionsPanel({
  auctions,
  onScheduleNew,
  onPaySellerFee,
}: {
  auctions: ManagedAuctionRecord[];
  onScheduleNew: () => void;
  onPaySellerFee: (auction: ManagedAuctionRecord) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const basePath = pathname?.startsWith("/provider") ? "/provider" : "/seller";
  const [isPending, startTransition] = useTransition();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [sortField, setSortField] = useState<SortField>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Modals
  const [monitorAuction, setMonitorAuction] =
    useState<ManagedAuctionRecord | null>(null);
  const [editAuction, setEditAuction] =
    useState<ManagedAuctionRecord | null>(null);
  const [cancelTarget, setCancelTarget] =
    useState<ManagedAuctionRecord | null>(null);

  const [editForm, setEditForm] = useState({
    startingPrice: "",
    minBidIncrement: "",
    startAt: "",
    endAt: "",
  });
  const [editError, setEditError] = useState<string | null>(null);

  const monitorDialogRef = useNativeDialog(Boolean(monitorAuction), () =>
    setMonitorAuction(null),
  );
  const editDialogRef = useNativeDialog(Boolean(editAuction), () => {
    setEditAuction(null);
    setEditError(null);
  });
  const cancelDialogRef = useNativeDialog(Boolean(cancelTarget), () =>
    setCancelTarget(null),
  );

  const openEditModal = (auc: ManagedAuctionRecord) => {
    setEditAuction(auc);
    setEditError(null);
    setEditForm({
      startingPrice: String(Number(auc.startingPrice ?? 0)),
      minBidIncrement: String(Number(auc.minBidIncrement ?? 0)),
      startAt: toDatetimeLocalValue(auc.startAt),
      endAt: toDatetimeLocalValue(auc.endAt),
    });
  };

  // Summary statistics
  const stats = useMemo(() => {
    const active = auctions.filter((a) => a.status === "ACTIVE");
    const upcoming = auctions.filter((a) =>
      ["SCHEDULED", "PENDING_APPROVAL", "DRAFT"].includes(a.status ?? ""),
    );
    const totalBidders = auctions.reduce(
      (sum, a) => sum + getBidderCount(a),
      0,
    );
    const totalApprovedBidders = auctions.reduce(
      (sum, a) => sum + (a.approvedBiddersCount ?? 0),
      0,
    );
    const peakBid = auctions.reduce(
      (max, a) => Math.max(max, Number(a.currentHighestBid ?? 0)),
      0,
    );
    return {
      total: auctions.length,
      activeCount: active.length,
      upcomingCount: upcoming.length,
      totalBidders,
      totalApprovedBidders,
      peakBid,
    };
  }, [auctions]);

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();
    const collator = new Intl.Collator(undefined, {
      numeric: true,
      sensitivity: "base",
    });

    const filtered = auctions.filter((a) => {
      if (statusFilter === "UPCOMING") {
        if (!["SCHEDULED", "PENDING_APPROVAL", "DRAFT"].includes(a.status ?? ""))
          return false;
      } else if (statusFilter === "COMPLETED") {
        if (!["COMPLETED", "CLOSED"].includes(a.status ?? "")) return false;
      } else if (statusFilter !== "ALL" && a.status !== statusFilter) {
        return false;
      }

      if (!q) return true;
      const title = (a.listing?.title ?? "").toLowerCase();
      const city = (a.listing?.city ?? "").toLowerCase();
      const region = (a.listing?.region ?? "").toLowerCase();
      const code = `ea-${a.id.slice(-6)}`.toLowerCase();
      return (
        title.includes(q) ||
        city.includes(q) ||
        region.includes(q) ||
        code.includes(q) ||
        a.id.toLowerCase().includes(q)
      );
    });

    const factor = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortField) {
        case "title":
          return (
            factor *
            collator.compare(a.listing?.title ?? "", b.listing?.title ?? "")
          );
        case "startingPrice":
          return (
            factor *
            (Number(a.startingPrice ?? 0) - Number(b.startingPrice ?? 0))
          );
        case "currentHighestBid":
          return (
            factor *
            (Number(a.currentHighestBid ?? 0) -
              Number(b.currentHighestBid ?? 0))
          );
        case "bidders":
          return factor * (getBidderCount(a) - getBidderCount(b));
        case "endAt":
          return (
            factor *
            ((a.endAt ? new Date(a.endAt).getTime() : 0) -
              (b.endAt ? new Date(b.endAt).getTime() : 0))
          );
        case "createdAt":
        default:
          return (
            factor *
            ((a.createdAt ? new Date(a.createdAt).getTime() : 0) -
              (b.createdAt ? new Date(b.createdAt).getTime() : 0))
          );
      }
    });
  }, [auctions, search, statusFilter, sortField, sortDir]);

  const totalItems = filteredAndSorted.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filteredAndSorted.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir(field === "title" || field === "endAt" ? "asc" : "desc");
    }
    setPage(1);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editAuction) return;
    setEditError(null);
    startTransition(async () => {
      const res = await updateAuctionAction({
        auctionId: editAuction.id,
        startingPrice: Number(editForm.startingPrice),
        minBidIncrement: Number(editForm.minBidIncrement),
        startAt: new Date(editForm.startAt).toISOString(),
        endAt: new Date(editForm.endAt).toISOString(),
      });
      if (!res.success) {
        setEditError(res.error);
        return;
      }
      setFeedback({ type: "success", text: res.message });
      setEditAuction(null);
      router.refresh();
    });
  };

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    const id = cancelTarget.id;
    startTransition(async () => {
      const res = await cancelAuctionAction(id);
      setCancelTarget(null);
      if (res.success) {
        setFeedback({ type: "success", text: res.message });
        router.refresh();
      } else {
        setFeedback({ type: "error", text: res.error });
      }
    });
  };

  const canEditAuction = (auc: ManagedAuctionRecord) =>
    ["DRAFT", "PENDING_APPROVAL", "SCHEDULED", "ACTIVE"].includes(
      auc.status ?? "",
    );

  const canCancelAuction = (auc: ManagedAuctionRecord) => {
    const bidsCount = auc.totalBidsCount ?? auc.bids?.length ?? 0;
    return (
      ["DRAFT", "PENDING_APPROVAL", "SCHEDULED"].includes(auc.status ?? "") ||
      (auc.status === "ACTIVE" && bidsCount === 0)
    );
  };

  return (
    <div className="space-y-6">
      {/* ── Top Dashboard Header & CTA ── */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Manage Auctions
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Monitor live bidding, track reserve thresholds, manage participating
            bidders, and configure auction schedules.
          </p>
        </div>
        <button
          type="button"
          onClick={onScheduleNew}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700"
        >
          <Plus size={15} />
          Schedule New Auction
        </button>
      </div>

      {/* ── KPI Summary Cards ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <Gavel size={19} />
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {stats.upcomingCount} upcoming
            </span>
          </div>
          <div className="mt-3">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Auctions
            </p>
            <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.total}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <Activity size={19} />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Now
            </span>
          </div>
          <div className="mt-3">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Active Auctions
            </p>
            <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.activeCount}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Users size={19} />
            </div>
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
              {stats.totalApprovedBidders} verified
            </span>
          </div>
          <div className="mt-3">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Registered Bidders
            </p>
            <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.totalBidders}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <TrendingUp size={19} />
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
              Highest Approved
            </span>
          </div>
          <div className="mt-3">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Peak Current Bid
            </p>
            <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
              {stats.peakBid > 0 ? formatEtb(stats.peakBid) : "—"}
            </p>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
              : "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
          }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 size={16} />
            ) : (
              <ShieldAlert size={16} />
            )}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── Main Surface: Search, Filter, Sort, Table/Cards ── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5 dark:border-slate-800 dark:bg-slate-900">
        {/* Controls Toolbar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search title, city, or ID (EA-...)"
                aria-label="Search auctions"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="flex items-center gap-2">
              <ListFilter size={14} className="text-slate-400" aria-hidden="true" />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as StatusFilter);
                  setPage(1);
                }}
                aria-label="Filter by auction status"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="UPCOMING">Upcoming (Scheduled / Pending)</option>
                <option value="COMPLETED">Completed / Closed</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <ArrowUpDown size={14} className="text-slate-400" aria-hidden="true" />
              <select
                value={`${sortField}:${sortDir}`}
                onChange={(e) => {
                  const [f, d] = e.target.value.split(":") as [SortField, SortDir];
                  setSortField(f);
                  setSortDir(d);
                  setPage(1);
                }}
                aria-label="Sort auctions"
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="createdAt:desc">Newest Created</option>
                <option value="endAt:asc">Ending Soonest</option>
                <option value="currentHighestBid:desc">Highest Bid</option>
                <option value="bidders:desc">Most Bidders</option>
                <option value="startingPrice:desc">Starting Price (High–Low)</option>
                <option value="title:asc">Title (A–Z)</option>
              </select>
            </div>
          </div>

          {/* View Switcher */}
          <div
            role="group"
            aria-label="Layout view"
            className="inline-flex self-start rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
          >
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "table"
                  ? "bg-white text-blue-600 shadow-sm dark:bg-slate-900 dark:text-blue-400"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <Table2 size={14} />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "cards"
                  ? "bg-white text-blue-600 shadow-sm dark:bg-slate-900 dark:text-blue-400"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <LayoutGrid size={14} />
              Cards
            </button>
          </div>
        </div>

        {/* Accessible screen-reader status announcement */}
        <div role="status" className="sr-only">
          Showing {paginated.length} of {totalItems} auctions, sorted by {sortField}{" "}
          {sortDir}.
        </div>

        {totalItems === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-10 text-center dark:border-slate-700 dark:bg-slate-800/40">
            <Gavel
              size={28}
              className="mx-auto mb-3 text-slate-400"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {auctions.length === 0
                ? "You have not created any auctions yet."
                : "No auctions match your search or filters."}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {auctions.length === 0
                ? "Add a listing and schedule your first auction to get started."
                : "Try clearing the search query or switching the status filter."}
            </p>
          </div>
        ) : viewMode === "table" ? (
          /* ── TABLE VIEW ── */
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="manage-auctions-table-caption"
            className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <table className="min-w-[1120px] w-full border-collapse text-left text-xs">
              <caption id="manage-auctions-table-caption" className="sr-only">
                Owner auctions overview with prices, participating bidders, live
                countdowns, and management actions
              </caption>
              <thead className="bg-slate-50/90 text-slate-500 dark:bg-slate-800/90 dark:text-slate-400">
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th
                    scope="col"
                    aria-sort={
                      sortField === "title"
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className="p-0 font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("title")}
                      aria-description="Sortable"
                      className="flex w-full items-center gap-1.5 px-4 py-3 text-left font-semibold hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Auction Title</span>
                      <SortIcon
                        field="title"
                        activeField={sortField}
                        dir={sortDir}
                      />
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={
                      sortField === "startingPrice"
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className="p-0 font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("startingPrice")}
                      aria-description="Sortable"
                      className="flex w-full items-center gap-1.5 px-3 py-3 text-left font-semibold hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Starting Price</span>
                      <SortIcon
                        field="startingPrice"
                        activeField={sortField}
                        dir={sortDir}
                      />
                    </button>
                  </th>
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Min Increment
                  </th>
                  <th
                    scope="col"
                    aria-sort={
                      sortField === "currentHighestBid"
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className="p-0 font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("currentHighestBid")}
                      aria-description="Sortable"
                      className="flex w-full items-center gap-1.5 px-3 py-3 text-left font-semibold hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Current High Bid</span>
                      <SortIcon
                        field="currentHighestBid"
                        activeField={sortField}
                        dir={sortDir}
                      />
                    </button>
                  </th>
                  <th
                    scope="col"
                    aria-sort={
                      sortField === "bidders"
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className="p-0 font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("bidders")}
                      aria-description="Sortable"
                      className="flex w-full items-center gap-1.5 px-3 py-3 text-left font-semibold hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Bidders</span>
                      <SortIcon
                        field="bidders"
                        activeField={sortField}
                        dir={sortDir}
                      />
                    </button>
                  </th>
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Entry Fee
                  </th>
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Remaining Time
                  </th>
                  <th
                    scope="col"
                    aria-sort={
                      sortField === "endAt"
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className="p-0 font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort("endAt")}
                      aria-description="Sortable"
                      className="flex w-full items-center gap-1.5 px-3 py-3 text-left font-semibold hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>End Date</span>
                      <SortIcon
                        field="endAt"
                        activeField={sortField}
                        dir={sortDir}
                      />
                    </button>
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginated.map((auc) => {
                  const coverUrl =
                    auc.listing?.images?.[0]?.url || "/auction-fallback.jpg";
                  const bidderCount = getBidderCount(auc);
                  const approvedBids = getApprovedBidCount(auc);
                  const entryFeeAmount = getEntryFeeAmount(auc);
                  const badge = getStatusBadgeInfo(auc.status);
                  const highBid = Number(auc.currentHighestBid || 0);
                  const biddersHref = `${basePath}/auctions/${auc.id}/bidders`;

                  return (
                    <tr
                      key={auc.id}
                      className="group transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    >
                      {/* 1. Auction Title + Cover Image */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3 min-w-[230px]">
                          <Link
                            href={`/auction/${auc.id}`}
                            className="relative h-12 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={coverUrl}
                              alt={auc.listing?.title || "Auction cover"}
                              onError={(e) => {
                                e.currentTarget.src = "/auction-fallback.jpg";
                              }}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </Link>
                          <div className="min-w-0">
                            <Link
                              href={`/auction/${auc.id}`}
                              className="block truncate font-bold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                            >
                              {auc.listing?.title || "Untitled Auction"}
                            </Link>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-mono text-[10px] text-slate-400">
                                EA-{auc.id.slice(-6).toUpperCase()}
                              </span>
                              {auc.listing?.city && (
                                <span className="inline-flex items-center gap-0.5">
                                  <MapPin size={10} />
                                  {auc.listing.city}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Starting Price */}
                      <td className="px-3 py-3.5 font-semibold text-slate-700 dark:text-slate-200 tabular-nums whitespace-nowrap">
                        {formatEtb(auc.startingPrice)}
                      </td>

                      {/* 3. Minimum Bid Increment */}
                      <td className="px-3 py-3.5 font-medium text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        +{formatEtb(auc.minBidIncrement)}
                      </td>

                      {/* 4. Current Highest Bid */}
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        {highBid > 0 ? (
                          <div>
                            <span className="font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                              {formatEtb(highBid)}
                            </span>
                            <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                              {approvedBids} approved bid
                              {approvedBids === 1 ? "" : "s"}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">No bids yet</span>
                        )}
                      </td>

                      {/* 5. Total Participating Bidders (clickable link) */}
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <Link
                          href={biddersHref}
                          title="Open complete bidder management for this auction"
                          className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                        >
                          <Users size={13} />
                          <span className="tabular-nums">{bidderCount}</span>
                          <span>
                            {bidderCount === 1 ? "Bidder" : "Bidders"}
                          </span>
                        </Link>
                      </td>

                      {/* 6. Auction Status */}
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${badge.classes}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${badge.dot}`}
                          />
                          {badge.label}
                        </span>
                      </td>

                      {/* 7. Entry Fee */}
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                          {formatEtb(entryFeeAmount)}
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          Bidder fee (1%)
                        </span>
                      </td>

                      {/* 8. Remaining Time */}
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        {auc.status === "ACTIVE" && auc.endAt ? (
                          <CountdownTimer
                            endTime={new Date(auc.endAt)}
                            expiredLabel="Ended"
                            className="text-xs font-bold text-emerald-700 dark:text-emerald-300"
                          />
                        ) : auc.status === "SCHEDULED" && auc.startAt ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                            <Clock size={12} />
                            Starts{" "}
                            {new Date(auc.startAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                        ) : auc.status === "PENDING_APPROVAL" ? (
                          <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                            Awaiting approval
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            {auc.status === "SUSPENDED" ? "Paused" : "Ended"}
                          </span>
                        )}
                      </td>

                      {/* 9. End Date */}
                      <td className="px-3 py-3.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDateTime(auc.endAt)}
                      </td>

                      {/* 10. Actions */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Link
                            href={`/auction/${auc.id}`}
                            title="View Auction Details"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <Eye size={13} />
                            Details
                          </Link>

                          <button
                            type="button"
                            onClick={() => setMonitorAuction(auc)}
                            title="Quick Auction Overview"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <Activity size={13} />
                            Monitor
                          </button>

                          <Link
                            href={biddersHref}
                            title="Manage Registered Bidders"
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 transition hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                          >
                            <Users size={13} />
                            Bidders
                          </Link>

                          {canEditAuction(auc) && (
                            <button
                              type="button"
                              onClick={() => openEditModal(auc)}
                              title="Edit Auction"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                              <Edit3 size={13} />
                              Edit
                            </button>
                          )}

                          {auc.status === "PENDING_APPROVAL" &&
                            auc.listing?.status === "APPROVED" &&
                            (auc.entryFees?.[0]?.status === "UNPAID" ||
                              auc.entryFees?.[0]?.status === "PENDING") && (
                              <button
                                type="button"
                                onClick={() => onPaySellerFee(auc)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-700"
                              >
                                <CreditCard size={13} />
                                Pay Fee
                              </button>
                            )}

                          {canCancelAuction(auc) && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(auc)}
                              disabled={isPending}
                              title="Cancel Auction"
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                            >
                              <XCircle size={13} />
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          /* ── CARDS VIEW ── */
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {paginated.map((auc) => {
              const coverUrl =
                auc.listing?.images?.[0]?.url || "/auction-fallback.jpg";
              const bidderCount = getBidderCount(auc);
              const approvedBids = getApprovedBidCount(auc);
              const entryFeeAmount = getEntryFeeAmount(auc);
              const badge = getStatusBadgeInfo(auc.status);
              const highBid = Number(auc.currentHighestBid || 0);
              const biddersHref = `${basePath}/auctions/${auc.id}/bidders`;

              return (
                <article
                  key={auc.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <Link
                      href={`/auction/${auc.id}`}
                      className="relative block aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={coverUrl}
                        alt={auc.listing?.title || "Auction cover"}
                        onError={(e) => {
                          e.currentTarget.src = "/auction-fallback.jpg";
                        }}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute left-3 top-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-sm backdrop-blur-sm ${badge.classes}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${badge.dot}`}
                          />
                          {badge.label}
                        </span>
                      </div>
                      <div className="absolute right-3 top-3 rounded-lg bg-slate-950/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-white backdrop-blur-sm">
                        EA-{auc.id.slice(-6).toUpperCase()}
                      </div>
                    </Link>

                    <div className="p-4 space-y-3">
                      <div>
                        <Link
                          href={`/auction/${auc.id}`}
                          className="line-clamp-1 text-sm font-bold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                        >
                          {auc.listing?.title || "Untitled Auction"}
                        </Link>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={11} />
                            {auc.listing?.city || "Ethiopia"}
                            {auc.listing?.region
                              ? `, ${auc.listing.region}`
                              : ""}
                          </span>
                          <span>{auc.listing?.category?.name || "Asset"}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                            Starting Price
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {formatEtb(auc.startingPrice)}
                          </span>
                        </div>
                        <div className="rounded-xl bg-blue-50/70 p-2.5 dark:bg-blue-950/40">
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                            Current High Bid
                          </span>
                          <span className="font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                            {highBid > 0 ? formatEtb(highBid) : "No bids yet"}
                          </span>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                            Min Increment
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            +{formatEtb(auc.minBidIncrement)}
                          </span>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/70">
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                            Bidder Entry Fee
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                            {formatEtb(entryFeeAmount)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/40">
                        <span className="text-slate-500 dark:text-slate-400">
                          Remaining Time
                        </span>
                        {auc.status === "ACTIVE" && auc.endAt ? (
                          <CountdownTimer
                            endTime={new Date(auc.endAt)}
                            expiredLabel="Ended"
                            className="text-xs font-bold text-emerald-700 dark:text-emerald-300"
                          />
                        ) : (
                          <span className="font-semibold text-slate-600 dark:text-slate-300">
                            {auc.status === "SCHEDULED"
                              ? `Starts ${formatDateTime(auc.startAt)}`
                              : formatDateTime(auc.endAt)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock size={12} />
                          Ends: {formatDateTime(auc.endAt)}
                        </span>
                        <span>{approvedBids} approved bids</span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-2">
                    <Link
                      href={biddersHref}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      <Users size={13} />
                      <span>
                        {bidderCount}{" "}
                        {bidderCount === 1 ? "Bidder" : "Bidders"}
                      </span>
                    </Link>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/auction/${auc.id}`}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        View
                      </Link>
                      <button
                        type="button"
                        onClick={() => setMonitorAuction(auc)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        Monitor
                      </button>
                      {canEditAuction(auc) && (
                        <button
                          type="button"
                          onClick={() => openEditModal(auc)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Edit
                        </button>
                      )}
                      {canCancelAuction(auc) && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(auc)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[6, 10, 20]}
          itemName="auctions"
          className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800"
        />
      </div>

      {/* ── MODAL 1: Auction Information & Monitoring Overview ── */}
      <dialog
        ref={monitorDialogRef}
        closedby="any"
        aria-labelledby="monitor-auction-dialog-title"
        className="m-auto w-full max-w-3xl rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      >
        {monitorAuction && (
          <div className="max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={
                      monitorAuction.listing?.images?.[0]?.url ||
                      "/auction-fallback.jpg"
                    }
                    alt={monitorAuction.listing?.title || "Auction cover"}
                    onError={(e) => {
                      e.currentTarget.src = "/auction-fallback.jpg";
                    }}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      getStatusBadgeInfo(monitorAuction.status).classes
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        getStatusBadgeInfo(monitorAuction.status).dot
                      }`}
                    />
                    {getStatusBadgeInfo(monitorAuction.status).label}
                  </span>
                  <h1
                    id="monitor-auction-dialog-title"
                    className="mt-1 truncate text-lg font-bold text-slate-900 dark:text-white"
                  >
                    {monitorAuction.listing?.title || "Auction Overview"}
                  </h1>
                </div>
              </div>
              <form method="dialog">
                <button
                  type="submit"
                  aria-label="Close auction overview"
                  className="rounded-full bg-slate-100 p-2 text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                >
                  <X size={18} />
                </button>
              </form>
            </div>

            {monitorAuction.listing?.description && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Auction Description
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {monitorAuction.listing.description}
                </p>
              </div>
            )}

            <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">
                  Starting Price
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {formatEtb(monitorAuction.startingPrice)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">
                  Minimum Bid Increment
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  +{formatEtb(monitorAuction.minBidIncrement)}
                </dd>
              </div>
              <div className="rounded-xl bg-blue-50/70 p-3 dark:bg-blue-950/40">
                <dt className="text-slate-500 dark:text-slate-400">
                  Current Highest Bid
                </dt>
                <dd className="mt-1 text-sm font-bold text-blue-700 dark:text-blue-300">
                  {Number(monitorAuction.currentHighestBid || 0) > 0
                    ? formatEtb(monitorAuction.currentHighestBid)
                    : "No approved bids"}
                </dd>
              </div>
              <div className="rounded-xl bg-indigo-50/70 p-3 dark:bg-indigo-950/40">
                <dt className="text-slate-500 dark:text-slate-400">
                  Total Participating Bidders
                </dt>
                <dd className="mt-1 text-sm font-bold text-indigo-700 dark:text-indigo-300">
                  <Link
                    href={`${basePath}/auctions/${monitorAuction.id}/bidders`}
                    className="underline hover:text-indigo-900 dark:hover:text-indigo-200"
                  >
                    {getBidderCount(monitorAuction)} registered
                  </Link>
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">
                  Total Approved Bids
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {getApprovedBidCount(monitorAuction)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">
                  Required Entry Fee
                </dt>
                <dd className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                  {formatEtb(getEntryFeeAmount(monitorAuction))}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">
                  Created Date
                </dt>
                <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                  {formatDateTime(monitorAuction.createdAt)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">
                  Start Date &amp; Time
                </dt>
                <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                  {formatDateTime(monitorAuction.startAt)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                <dt className="text-slate-500 dark:text-slate-400">
                  End Date &amp; Time
                </dt>
                <dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">
                  {formatDateTime(monitorAuction.endAt)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs dark:border-slate-800 dark:bg-slate-800">
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                Live Remaining Time
              </span>
              {monitorAuction.status === "ACTIVE" && monitorAuction.endAt ? (
                <CountdownTimer
                  endTime={new Date(monitorAuction.endAt)}
                  expiredLabel="Ended"
                  className="text-sm font-bold text-emerald-700 dark:text-emerald-300"
                />
              ) : (
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {getStatusBadgeInfo(monitorAuction.status).label}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <Link
                href={`/auction/${monitorAuction.id}`}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Open Full Auction Details
              </Link>
              <Link
                href={`${basePath}/auctions/${monitorAuction.id}/bidders`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Users size={14} />
                Manage Bidders ({getBidderCount(monitorAuction)})
              </Link>
            </div>
          </div>
        )}
      </dialog>

      {/* ── MODAL 2: Edit Auction Parameters ── */}
      <dialog
        ref={editDialogRef}
        closedby="any"
        aria-labelledby="edit-auction-dialog-title"
        className="m-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      >
        {editAuction && (
          <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <h1
                  id="edit-auction-dialog-title"
                  className="text-lg font-bold text-slate-900 dark:text-white"
                >
                  Edit Auction
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {editAuction.listing?.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditAuction(null)}
                aria-label="Close edit auction modal"
                className="rounded-full bg-slate-100 p-2 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
              >
                <X size={16} />
              </button>
            </div>

            {editAuction.status === "ACTIVE" && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                This auction is currently live. Only the closing date/time can be
                extended forward; price and start time are locked.
              </div>
            )}

            {editError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
              >
                {editError}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Starting Price (ETB)
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  required
                  disabled={
                    editAuction.status === "ACTIVE" ||
                    editAuction.entryFees?.[0]?.status === "CONFIRMED" ||
                    (editAuction.totalBidsCount ?? 0) > 0
                  }
                  value={editForm.startingPrice}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, startingPrice: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Min Bid Increment (ETB)
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  required
                  disabled={editAuction.status === "ACTIVE"}
                  value={editForm.minBidIncrement}
                  onChange={(e) =>
                    setEditForm((f) => ({
                      ...f,
                      minBidIncrement: e.target.value,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Start Date &amp; Time
                <input
                  type="datetime-local"
                  required
                  disabled={editAuction.status === "ACTIVE"}
                  value={editForm.startAt}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, startAt: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                End Date &amp; Time
                <input
                  type="datetime-local"
                  required
                  autoFocus={editAuction.status === "ACTIVE"}
                  value={editForm.endAt}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, endAt: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditAuction(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </dialog>

      {/* ── MODAL 3: Confirm Cancel Auction ── */}
      <dialog
        ref={cancelDialogRef}
        closedby="any"
        aria-labelledby="cancel-auction-dialog-title"
        className="m-auto w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-white"
      >
        {cancelTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <ShieldAlert size={20} />
              </div>
              <div>
                <h1
                  id="cancel-auction-dialog-title"
                  className="text-base font-bold text-slate-900 dark:text-white"
                >
                  Cancel this auction?
                </h1>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Are you sure you want to cancel{" "}
                  <strong>{cancelTarget.listing?.title}</strong>? This action
                  cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                autoFocus
                onClick={() => setCancelTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Keep Auction
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmCancel}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {isPending ? "Cancelling..." : "Confirm Cancel"}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
