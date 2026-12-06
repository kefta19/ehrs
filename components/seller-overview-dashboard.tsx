"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Award,
  Bell,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  DollarSign,
  Edit3,
  ExternalLink,
  Eye,
  Filter,
  Gavel,
  Landmark,
  Layers,
  MapPin,
  PackagePlus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { CountdownTimer } from "./countdown-timer";
import type { ManagedAuctionRecord } from "./manage-auctions-panel";
import {
  AuctionStatusBreakdownChart,
  AuctionValueComparisonChart,
  BiddingActivityChart,
  FinancialActivityChart,
  SparklineChart,
  type TimeSeriesBucket,
} from "./seller-overview-charts";
import { updateAuctionAction } from "@/app/actions/seller";
import { markNotificationReadAction } from "@/app/actions/buyer";
import {
  calculateBidderEntryFee,
  getApplicationStatusBadgeClasses,
  getApplicationStatusLabel,
} from "@/lib/bidder-registration-shared";
import type {
  OverviewBidRecord,
  SellerOverviewPayload,
} from "@/lib/seller-overview-types";

type DatePreset = "TODAY" | "7D" | "30D" | "90D" | "ALL" | "CUSTOM";
type ChartGranularity = "DAILY" | "WEEKLY" | "MONTHLY";

type OverviewNotification = {
  id: string;
  type?: string;
  title: string;
  body: string;
  link?: string | null;
  createdAt: string;
  readAt?: string | null;
};

type DashboardTabTarget =
  | "dashboard"
  | "listings"
  | "auctions"
  | "winners"
  | "notifications"
  | "account";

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

function computeDelta(current: number, previous: number): {
  label: string;
  direction: "up" | "down" | "flat";
} {
  if (previous > 0) {
    const pct = Math.round(((current - previous) / previous) * 100);
    if (pct > 0) return { label: `+${pct}% vs prev`, direction: "up" };
    if (pct < 0) return { label: `${pct}% vs prev`, direction: "down" };
    return { label: "0% vs prev", direction: "flat" };
  }
  if (current > 0) {
    return { label: `+${current} in range`, direction: "up" };
  }
  return { label: "No change", direction: "flat" };
}

function formatDurationUntil(targetIso: string, nowMs: number): string {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) return "Starting soon";
  const days = Math.floor(diff / 86_400_000);
  const hours = Math.floor((diff % 86_400_000) / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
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

function OverviewAvatar({
  photoUrls,
  name,
}: {
  photoUrls: Array<string | null | undefined>;
  name: string;
}) {
  const candidates = useMemo(
    () =>
      Array.from(
        new Set(
          photoUrls.map((u) => u?.trim()).filter((u): u is string => Boolean(u)),
        ),
      ),
    [photoUrls],
  );
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const activeUrl = candidates.find((u) => !failedUrls.includes(u)) ?? null;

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
        className="h-9 w-9 shrink-0 rounded-full border border-slate-200 object-cover bg-slate-100"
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
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-blue-200 bg-blue-50 text-xs font-bold text-blue-700"
    >
      {initials}
    </div>
  );
}

export function SellerOverviewDashboard({
  user,
  auctions,
  notifications,
  overview,
  onSelectTab,
  onCreateListing,
  onScheduleNew,
}: {
  user: { id: string; name: string; email: string };
  auctions: ManagedAuctionRecord[];
  notifications: OverviewNotification[];
  overview: SellerOverviewPayload;
  onSelectTab: (tab: DashboardTabTarget) => void;
  onCreateListing: () => void;
  onScheduleNew: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const basePath = pathname?.startsWith("/provider") ? "/provider" : "/seller";
  const [isPending, startTransition] = useTransition();

  // Client clock (avoid SSR hydration mismatch)
  const [nowMs, setNowMs] = useState<number | null>(null);
  useEffect(() => {
    const init = window.setTimeout(() => setNowMs(Date.now()), 0);
    const interval = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      window.clearTimeout(init);
      window.clearInterval(interval);
    };
  }, []);

  // Periodic live refresh for active auctions
  const hasActiveAuctions = auctions.some((a) => a.status === "ACTIVE");
  useEffect(() => {
    if (!hasActiveAuctions) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [hasActiveAuctions, router]);

  // Date-range & Analytics Filters
  const [datePreset, setDatePreset] = useState<DatePreset>("30D");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [chartGranularity, setChartGranularity] =
    useState<ChartGranularity>("DAILY");
  const [chartAuctionFilter, setChartAuctionFilter] = useState<string>("ALL");
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);

  // Live Bids Feed Controls
  const [bidAuctionFilter, setBidAuctionFilter] = useState<string>("ALL");
  const [bidStatusFilter, setBidStatusFilter] = useState<string>("ALL");
  const [bidSort, setBidSort] = useState<"NEWEST" | "HIGHEST">("NEWEST");

  // Modals
  const [selectedBid, setSelectedBid] = useState<OverviewBidRecord | null>(null);
  const [paymentInfoAuction, setPaymentInfoAuction] =
    useState<ManagedAuctionRecord | null>(null);
  const [editAuction, setEditAuction] = useState<ManagedAuctionRecord | null>(
    null,
  );
  const [editForm, setEditForm] = useState({
    startingPrice: "",
    minBidIncrement: "",
    startAt: "",
    endAt: "",
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const bidDialogRef = useNativeDialog(Boolean(selectedBid), () =>
    setSelectedBid(null),
  );
  const paymentDialogRef = useNativeDialog(Boolean(paymentInfoAuction), () =>
    setPaymentInfoAuction(null),
  );
  const editDialogRef = useNativeDialog(Boolean(editAuction), () => {
    setEditAuction(null);
    setEditError(null);
  });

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

  // Compute current & previous date windows from real timestamps
  const rangeBounds = useMemo(() => {
    const refNow = nowMs ?? new Date(overview.bids[0]?.createdAt ?? 0).getTime();
    const effectiveNow = refNow > 0 ? refNow : 0;

    if (datePreset === "ALL" || effectiveNow === 0) {
      return {
        startMs: null as number | null,
        endMs: null as number | null,
        prevStartMs: null as number | null,
        prevEndMs: null as number | null,
        label: "All Time",
      };
    }

    if (datePreset === "CUSTOM") {
      const s = customStart ? new Date(`${customStart}T00:00:00`).getTime() : null;
      const e = customEnd ? new Date(`${customEnd}T23:59:59`).getTime() : null;
      if (s && e && e >= s) {
        const span = e - s + 1;
        return {
          startMs: s,
          endMs: e,
          prevStartMs: s - span,
          prevEndMs: s - 1,
          label: `${customStart} – ${customEnd}`,
        };
      }
      return {
        startMs: s,
        endMs: e,
        prevStartMs: null,
        prevEndMs: null,
        label: "Custom Range",
      };
    }

    if (datePreset === "TODAY") {
      const d = new Date(effectiveNow);
      d.setHours(0, 0, 0, 0);
      const startMs = d.getTime();
      const span = 86_400_000;
      return {
        startMs,
        endMs: effectiveNow,
        prevStartMs: startMs - span,
        prevEndMs: startMs - 1,
        label: "Today",
      };
    }

    const days = datePreset === "7D" ? 7 : datePreset === "30D" ? 30 : 90;
    const span = days * 86_400_000;
    const startMs = effectiveNow - span;
    return {
      startMs,
      endMs: effectiveNow,
      prevStartMs: startMs - span,
      prevEndMs: startMs - 1,
      label: `Last ${days} Days`,
    };
  }, [datePreset, customStart, customEnd, nowMs, overview.bids]);

  const inCurrentRange = (iso?: string | null) => {
    if (!iso) return false;
    if (rangeBounds.startMs === null && rangeBounds.endMs === null) return true;
    const t = new Date(iso).getTime();
    if (rangeBounds.startMs !== null && t < rangeBounds.startMs) return false;
    if (rangeBounds.endMs !== null && t > rangeBounds.endMs) return false;
    return true;
  };

  const inPreviousRange = (iso?: string | null) => {
    if (!iso) return false;
    if (rangeBounds.prevStartMs === null || rangeBounds.prevEndMs === null)
      return false;
    const t = new Date(iso).getTime();
    return t >= rangeBounds.prevStartMs && t <= rangeBounds.prevEndMs;
  };

  // Core Auction Partitions
  const activeAuctions = useMemo(
    () => auctions.filter((a) => a.status === "ACTIVE"),
    [auctions],
  );
  const upcomingAuctions = useMemo(
    () =>
      auctions.filter((a) =>
        ["SCHEDULED", "PENDING_APPROVAL", "DRAFT"].includes(a.status ?? ""),
      ),
    [auctions],
  );
  const completedAuctions = useMemo(
    () =>
      auctions.filter((a) =>
        ["COMPLETED", "CLOSED"].includes(a.status ?? ""),
      ),
    [auctions],
  );
  const cancelledAuctions = useMemo(
    () =>
      auctions.filter((a) =>
        ["CANCELLED", "SUSPENDED"].includes(a.status ?? ""),
      ),
    [auctions],
  );

  // Portfolio & Period Metrics (Real DB data)
  const kpiData = useMemo(() => {
    const bidsInPeriod = overview.bids.filter((b) => inCurrentRange(b.createdAt));
    const bidsPrevPeriod = overview.bids.filter((b) =>
      inPreviousRange(b.createdAt),
    );

    const regsInPeriod = overview.registrations.filter((r) =>
      inCurrentRange(r.registrationDate),
    );
    const regsPrevPeriod = overview.registrations.filter((r) =>
      inPreviousRange(r.registrationDate),
    );

    const auctionsInPeriod = auctions.filter((a) => inCurrentRange(a.createdAt));
    const auctionsPrevPeriod = auctions.filter((a) =>
      inPreviousRange(a.createdAt),
    );

    const grossVolumeTotal = auctions.reduce((sum, a) => {
      if (
        a.result?.reserveMet &&
        a.result.winnerReviewStatus !== "REJECTED"
      ) {
        return sum + Number(a.result.winningAmount ?? 0);
      }
      return sum;
    }, 0);

    const pendingSettlementsTotal = auctions.reduce((sum, a) => {
      if (
        a.result?.reserveMet &&
        a.result.winnerReviewStatus === "APPROVED" &&
        !a.result.isSettled
      ) {
        return sum + Number(a.result.depositDue ?? 0);
      }
      return sum;
    }, 0);

    const completedSettlementsTotal = overview.transactions
      .filter((t) => t.kind === "ESCROW_DEPOSIT" && t.status === "PAID")
      .reduce((sum, t) => sum + t.amount, 0);

    const pendingSettlementCount = auctions.filter(
      (a) =>
        a.result?.reserveMet &&
        a.result.winnerReviewStatus === "APPROVED" &&
        !a.result.isSettled,
    ).length;

    const rangeUniqueBidders = new Set(regsInPeriod.map((r) => r.buyerId)).size;
    const prevUniqueBidders = new Set(regsPrevPeriod.map((r) => r.buyerId)).size;

    const totalCompletedInRange = completedAuctions.filter((a) =>
      inCurrentRange(a.endAt ?? a.createdAt),
    ).length;
    const totalCompletedPrev = completedAuctions.filter((a) =>
      inPreviousRange(a.endAt ?? a.createdAt),
    ).length;

    return {
      totalAuctions: auctions.length,
      auctionsDelta: computeDelta(
        auctionsInPeriod.length,
        auctionsPrevPeriod.length,
      ),
      activeCount: activeAuctions.length,
      upcomingCount: upcomingAuctions.length,
      completedCount: completedAuctions.length,
      completedDelta: computeDelta(totalCompletedInRange, totalCompletedPrev),
      totalBids:
        datePreset === "ALL"
          ? overview.totalBidsAllTime
          : bidsInPeriod.length,
      bidsDelta: computeDelta(bidsInPeriod.length, bidsPrevPeriod.length),
      totalBidders:
        datePreset === "ALL"
          ? overview.uniqueBiddersAllTime
          : rangeUniqueBidders,
      biddersDelta: computeDelta(rangeUniqueBidders, prevUniqueBidders),
      grossVolumeTotal,
      pendingSettlementsTotal,
      pendingSettlementCount,
      completedSettlementsTotal,
      bidsInPeriod,
      regsInPeriod,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    auctions,
    activeAuctions.length,
    upcomingAuctions.length,
    completedAuctions,
    overview,
    datePreset,
    rangeBounds,
  ]);

  // Sparkline time series (last 7 buckets from real bids & registrations)
  const sparklines = useMemo(() => {
    const buildDailySeries = (dates: string[]) => {
      const counts = new Map<string, number>();
      for (const iso of dates) {
        const key = iso.slice(0, 10);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      const sortedKeys = Array.from(counts.keys()).sort().slice(-7);
      return sortedKeys.map((k) => counts.get(k) ?? 0);
    };
    return {
      bids: buildDailySeries(overview.bids.map((b) => b.createdAt)),
      bidders: buildDailySeries(
        overview.registrations.map((r) => r.registrationDate),
      ),
      auctions: buildDailySeries(
        auctions.map((a) => a.createdAt).filter((x): x is string => Boolean(x)),
      ),
    };
  }, [overview.bids, overview.registrations, auctions]);

  // Bidding Activity Time-Series Chart
  const biddingChartBuckets = useMemo<TimeSeriesBucket[]>(() => {
    const relevantBids = overview.bids.filter((b) => {
      if (!inCurrentRange(b.createdAt)) return false;
      if (chartAuctionFilter !== "ALL" && b.auctionId !== chartAuctionFilter)
        return false;
      return true;
    });

    const grouped = new Map<string, { label: string; count: number }>();
    for (const b of relevantBids) {
      const d = new Date(b.createdAt);
      let key: string;
      let label: string;

      if (chartGranularity === "MONTHLY") {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        label = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      } else if (chartGranularity === "WEEKLY") {
        const weekStart = new Date(d);
        weekStart.setDate(d.getDate() - d.getDay());
        key = weekStart.toISOString().slice(0, 10);
        label = weekStart.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        });
      } else {
        key = d.toISOString().slice(0, 10);
        label = d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        });
      }

      const prev = grouped.get(key);
      if (prev) prev.count += 1;
      else grouped.set(key, { label, count: 1 });
    }

    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([, v]) => v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overview.bids, chartGranularity, chartAuctionFilter, rangeBounds]);

  // Financial Activity Time-Series Chart
  const financialChartBuckets = useMemo<TimeSeriesBucket[]>(() => {
    const relevantTx = overview.transactions.filter((t) =>
      inCurrentRange(t.timestamp),
    );
    const grouped = new Map<string, { label: string; amount: number }>();
    for (const tx of relevantTx) {
      const d = new Date(tx.timestamp);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      const prev = grouped.get(key);
      if (prev) prev.amount += tx.amount;
      else grouped.set(key, { label, amount: tx.amount });
    }
    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-10)
      .map(([, v]) => ({ label: v.label, count: 1, amount: v.amount }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overview.transactions, rangeBounds]);

  // Analytics Value & Bidder Engagement
  const analyticsStats = useMemo(() => {
    const scopedAuctions = auctions.filter((a) =>
      datePreset === "ALL" ? true : inCurrentRange(a.createdAt),
    );
    const valueItems = (scopedAuctions.length > 0 ? scopedAuctions : auctions)
      .slice(0, 5)
      .map((a) => ({
        id: a.id,
        title: a.listing?.title ?? "Auction",
        startingPrice: Number(a.startingPrice ?? 0),
        currentOrWinningPrice: Number(
          a.result?.winningAmount ?? a.currentHighestBid ?? 0,
        ),
      }));

    const totalApprovedBids = overview.bids.filter(
      (b) =>
        b.status === "APPROVED" &&
        (datePreset === "ALL" || inCurrentRange(b.createdAt)),
    ).length;

    const auctionsByBuyer = new Map<string, Set<string>>();
    for (const r of overview.registrations) {
      const set = auctionsByBuyer.get(r.buyerId) ?? new Set<string>();
      set.add(r.auctionId);
      auctionsByBuyer.set(r.buyerId, set);
    }
    const returningBidders = Array.from(auctionsByBuyer.values()).filter(
      (s) => s.size >= 2,
    ).length;

    const avgBidsPerAuction =
      auctions.length > 0
        ? (overview.totalBidsAllTime / auctions.length).toFixed(1)
        : "0.0";

    return {
      valueItems,
      totalApprovedBids,
      returningBidders,
      avgBidsPerAuction,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auctions, overview, datePreset, rangeBounds]);

  // Filtered Latest Bids Feed
  const filteredBidsFeed = useMemo(() => {
    const list = overview.bids.filter((b) => {
      if (bidAuctionFilter !== "ALL" && b.auctionId !== bidAuctionFilter)
        return false;
      if (bidStatusFilter !== "ALL" && b.status !== bidStatusFilter)
        return false;
      return true;
    });
    if (bidSort === "HIGHEST") {
      return [...list].sort((a, b) => b.amount - a.amount);
    }
    return list;
  }, [overview.bids, bidAuctionFilter, bidStatusFilter, bidSort]);

  // Bidder Overview stats
  const bidderStats = useMemo(() => {
    const total = overview.registrations.length;
    const approved = overview.registrations.filter(
      (r) =>
        r.applicationStatus === "APPROVED" &&
        r.identityVerified &&
        r.depositStatus === "CONFIRMED",
    ).length;
    const pending = overview.registrations.filter(
      (r) =>
        r.applicationStatus === "PENDING_REVIEW" ||
        r.applicationStatus === "INCOMPLETE" ||
        r.applicationStatus === "REQUIRES_CORRECTION",
    ).length;
    const rejected = overview.registrations.filter(
      (r) =>
        r.applicationStatus === "REJECTED" ||
        r.applicationStatus === "SUSPENDED",
    ).length;
    const feeConfirmed = overview.registrations.filter(
      (r) => r.entryFeeStatus === "APPROVED" || r.status === "PAID",
    ).length;
    return {
      total,
      newInPeriod: kpiData.regsInPeriod.length,
      approved,
      pending,
      rejected,
      feeConfirmed,
    };
  }, [overview.registrations, kpiData.regsInPeriod.length]);

  const unreadNotificationsCount = notifications.filter((n) => !n.readAt).length;
  const primaryBiddersTargetAuction = activeAuctions[0] ?? auctions[0] ?? null;
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  const currentClockStr = nowMs
    ? new Date(nowMs).toLocaleString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "Loading time...";

  return (
    <div className="space-y-8">
      {/* Feedback Toast / Banner */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 size={15} />
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ══════════════════ 1. MODERN COMMAND CENTER HEADER ══════════════════ */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">
                <Sparkles size={12} /> Seller Command Center
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock size={12} /> {currentClockStr}
              </span>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Welcome back, {firstName}
            </h2>
            <p className="text-xs text-slate-600">
              {activeAuctions.length} live auction
              {activeAuctions.length === 1 ? "" : "s"} ·{" "}
              {upcomingAuctions.length} upcoming ·{" "}
              {kpiData.bidsInPeriod.length} bid
              {kpiData.bidsInPeriod.length === 1 ? "" : "s"} in{" "}
              <strong className="text-slate-800">{rangeBounds.label}</strong>
              {kpiData.pendingSettlementCount > 0
                ? ` · ${kpiData.pendingSettlementCount} settlement${kpiData.pendingSettlementCount === 1 ? "" : "s"} awaiting buyer payment`
                : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectTab("notifications")}
              className="relative inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Bell size={14} />
              <span>Alerts</span>
              {unreadNotificationsCount > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSelectTab("account")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <UserRound size={14} />
              <span>Profile</span>
            </button>

            <div className="relative">
              <button
                type="button"
                aria-expanded={quickMenuOpen}
                onClick={() => setQuickMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <span>Quick Actions</span>
                <ChevronDown size={14} />
              </button>
              {quickMenuOpen && (
                <div className="absolute right-0 top-full z-30 mt-2 w-52 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      onCreateListing();
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <PackagePlus size={14} className="text-blue-600" />
                    Add Auction Item
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      onSelectTab("auctions");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Gavel size={14} className="text-blue-600" />
                    Manage Auctions
                  </button>
                  {primaryBiddersTargetAuction && (
                    <Link
                      href={`${basePath}/auctions/${primaryBiddersTargetAuction.id}/bidders`}
                      onClick={() => setQuickMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Users size={14} className="text-blue-600" />
                      Manage Bidders
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setQuickMenuOpen(false);
                      onSelectTab("winners");
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Award size={14} className="text-blue-600" />
                    Winning Bidders
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onScheduleNew}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-blue-600/25 transition hover:bg-blue-700"
            >
              <Plus size={15} />
              Create New Auction
            </button>
          </div>
        </div>

        {/* Date-Range Selector Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
              <Calendar size={13} /> Performance Range:
            </span>
            {(
              [
                { id: "TODAY", label: "Today" },
                { id: "7D", label: "Last 7 Days" },
                { id: "30D", label: "Last 30 Days" },
                { id: "90D", label: "Last 90 Days" },
                { id: "ALL", label: "All Time" },
                { id: "CUSTOM", label: "Custom Range" },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setDatePreset(preset.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  datePreset === preset.id
                    ? "bg-blue-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {datePreset === "CUSTOM" && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1.5 text-slate-600">
                <span>From</span>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs outline-none focus:border-blue-600"
                />
              </label>
              <label className="flex items-center gap-1.5 text-slate-600">
                <span>To</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs outline-none focus:border-blue-600"
                />
              </label>
            </div>
          )}
        </div>
      </section>

      {/* ══════════════════ 2. 8 ENTERPRISE KPI CARDS ══════════════════ */}
      <section aria-label="Business Overview KPIs">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              title: "Total Auctions",
              value: kpiData.totalAuctions.toLocaleString(),
              subtitle: "All auctions hosted",
              delta: kpiData.auctionsDelta,
              spark: sparklines.auctions,
              icon: Layers,
              iconBg: "bg-blue-50 text-blue-600",
              sparkColor: "text-blue-600",
              onClick: () => onSelectTab("auctions"),
            },
            {
              title: "Active Auctions",
              value: kpiData.activeCount.toLocaleString(),
              subtitle: "Currently accepting bids",
              delta: {
                label: kpiData.activeCount > 0 ? "Live now" : "None active",
                direction: kpiData.activeCount > 0 ? ("up" as const) : ("flat" as const),
              },
              spark: sparklines.bids,
              icon: Activity,
              iconBg: "bg-emerald-50 text-emerald-600",
              sparkColor: "text-emerald-600",
              onClick: () => onSelectTab("auctions"),
            },
            {
              title: "Upcoming Auctions",
              value: kpiData.upcomingCount.toLocaleString(),
              subtitle: "Scheduled or awaiting review",
              delta: {
                label: `${auctions.filter((a) => a.status === "PENDING_APPROVAL").length} pending review`,
                direction: "flat" as const,
              },
              spark: sparklines.auctions,
              icon: CalendarClock,
              iconBg: "bg-indigo-50 text-indigo-600",
              sparkColor: "text-indigo-600",
              onClick: () => onSelectTab("auctions"),
            },
            {
              title: "Completed Auctions",
              value: kpiData.completedCount.toLocaleString(),
              subtitle: "Ended or settled",
              delta: kpiData.completedDelta,
              spark: sparklines.auctions,
              icon: CheckCircle2,
              iconBg: "bg-purple-50 text-purple-600",
              sparkColor: "text-purple-600",
              onClick: () => onSelectTab("winners"),
            },
            {
              title: "Total Bids Received",
              value: kpiData.totalBids.toLocaleString(),
              subtitle:
                datePreset === "ALL"
                  ? "Across all auctions"
                  : `In ${rangeBounds.label}`,
              delta: kpiData.bidsDelta,
              spark: sparklines.bids,
              icon: TrendingUp,
              iconBg: "bg-blue-50 text-blue-600",
              sparkColor: "text-blue-600",
              onClick: () =>
                document
                  .getElementById("overview-live-bids")
                  ?.scrollIntoView({ behavior: "smooth" }),
            },
            {
              title: "Registered Bidders",
              value: kpiData.totalBidders.toLocaleString(),
              subtitle:
                datePreset === "ALL"
                  ? "Unique registered buyers"
                  : `Unique in ${rangeBounds.label}`,
              delta: kpiData.biddersDelta,
              spark: sparklines.bidders,
              icon: Users,
              iconBg: "bg-cyan-50 text-cyan-700",
              sparkColor: "text-cyan-600",
              onClick: () => {
                if (primaryBiddersTargetAuction) {
                  router.push(
                    `${basePath}/auctions/${primaryBiddersTargetAuction.id}/bidders`,
                  );
                } else {
                  onSelectTab("auctions");
                }
              },
            },
            {
              title: "Gross Auction Volume",
              value: formatEtb(kpiData.grossVolumeTotal),
              subtitle: "Winning bids (reserve met)",
              delta: {
                label: `${kpiData.completedCount} concluded`,
                direction: kpiData.grossVolumeTotal > 0 ? ("up" as const) : ("flat" as const),
              },
              spark: sparklines.bids,
              icon: DollarSign,
              iconBg: "bg-emerald-50 text-emerald-700",
              sparkColor: "text-emerald-600",
              onClick: () => onSelectTab("winners"),
            },
            {
              title: "Pending Settlements",
              value: formatEtb(kpiData.pendingSettlementsTotal),
              subtitle: `${kpiData.pendingSettlementCount} approved winner${kpiData.pendingSettlementCount === 1 ? "" : "s"}`,
              delta: {
                label:
                  kpiData.pendingSettlementCount > 0
                    ? "Awaiting buyer deposit"
                    : "All settled",
                direction: "flat" as const,
              },
              spark: sparklines.bidders,
              icon: Wallet,
              iconBg: "bg-amber-50 text-amber-700",
              sparkColor: "text-amber-600",
              onClick: () => onSelectTab("winners"),
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.title}
                type="button"
                onClick={card.onClick}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.iconBg}`}
                  >
                    <Icon size={19} />
                  </div>
                  <SparklineChart
                    values={card.spark}
                    colorClass={card.sparkColor}
                  />
                </div>

                <div className="mt-3 w-full">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">
                      {card.title}
                    </span>
                    <ArrowRight
                      size={13}
                      className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600"
                    />
                  </div>
                  <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                    {card.value}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-500">{card.subtitle}</span>
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold ${
                        card.delta.direction === "up"
                          ? "bg-emerald-50 text-emerald-700"
                          : card.delta.direction === "down"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {card.delta.direction === "up" && (
                        <ArrowUpRight size={11} />
                      )}
                      {card.delta.direction === "down" && (
                        <ArrowDownRight size={11} />
                      )}
                      {card.delta.label}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ══════════════════ 3. QUICK ACTIONS PANEL ══════════════════ */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Quick Actions</h3>
          <span className="text-xs text-slate-500">
            Jump directly to core seller workflows
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          <button
            type="button"
            onClick={onScheduleNew}
            className="flex flex-col items-start gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-left text-xs font-semibold text-blue-800 transition hover:bg-blue-100"
          >
            <Plus size={16} className="text-blue-600" />
            <span>Create Auction</span>
          </button>
          <button
            type="button"
            onClick={onCreateListing}
            className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50/40"
          >
            <PackagePlus size={16} className="text-blue-600" />
            <span>Add Listing</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab("auctions")}
            className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50/40"
          >
            <Gavel size={16} className="text-blue-600" />
            <span>Manage Auctions</span>
          </button>
          <button
            type="button"
            onClick={() =>
              document
                .getElementById("overview-live-bids")
                ?.scrollIntoView({ behavior: "smooth" })
            }
            className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50/40"
          >
            <TrendingUp size={16} className="text-blue-600" />
            <span>Live Bids Feed</span>
          </button>
          {primaryBiddersTargetAuction ? (
            <Link
              href={`${basePath}/auctions/${primaryBiddersTargetAuction.id}/bidders`}
              className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50/40"
            >
              <Users size={16} className="text-blue-600" />
              <span>Manage Bidders</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => onSelectTab("auctions")}
              className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50/40"
            >
              <Users size={16} className="text-blue-600" />
              <span>Manage Bidders</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onSelectTab("winners")}
            className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50/40"
          >
            <Award size={16} className="text-blue-600" />
            <span>Winning Bidders</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab("notifications")}
            className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50/40"
          >
            <Bell size={16} className="text-blue-600" />
            <span>Notifications</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab("account")}
            className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-left text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50/40"
          >
            <UserRound size={16} className="text-blue-600" />
            <span>Manage Account</span>
          </button>
        </div>
      </section>

      {/* ══════════════════ 4. LIVE ACTIVE AUCTIONS ══════════════════ */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Live Active Auctions ({activeAuctions.length})
            </h3>
            <p className="text-xs text-slate-500">
              Real-time monitoring for auctions currently open to verified bidders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab("auctions")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            View All Active Auctions <ArrowRight size={13} />
          </button>
        </div>

        {activeAuctions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
            <Gavel size={24} className="mx-auto mb-2 text-slate-400" />
            <p className="text-sm font-semibold text-slate-700">
              No live auctions running right now
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Schedule an auction from an approved listing or review your upcoming queue below.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {activeAuctions.map((auc) => {
              const coverUrl =
                auc.listing?.images?.[0]?.url || "/auction-fallback.jpg";
              const entryFeeAmt =
                auc.requiredBidderEntryFee ??
                calculateBidderEntryFee(Number(auc.startingPrice ?? 0));
              const totalBidders = auc.registeredBiddersCount ?? 0;
              const totalBids = auc.totalBidsCount ?? auc.bids?.length ?? 0;
              const startMs = auc.startAt ? new Date(auc.startAt).getTime() : 0;
              const endMs = auc.endAt ? new Date(auc.endAt).getTime() : 0;
              const totalSpan = Math.max(1, endMs - startMs);
              const remainingPct =
                nowMs && endMs > startMs
                  ? Math.max(
                      0,
                      Math.min(100, Math.round(((endMs - nowMs) / totalSpan) * 100)),
                    )
                  : 100;

              return (
                <article
                  key={auc.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
                >
                  <div>
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100">
                      <Link href={`/auction/${auc.id}`} className="block h-full w-full">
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
                      <div className="absolute left-3 top-3 flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow">
                          <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                          Active
                        </span>
                        <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-800 shadow-xs">
                          {auc.listing?.category?.name || "Asset"}
                        </span>
                      </div>
                      <span className="absolute right-3 top-3 rounded-lg bg-slate-900/75 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                        EA-{auc.id.slice(-6).toUpperCase()}
                      </span>
                    </div>

                    <div className="p-4 space-y-3.5">
                      <div>
                        <Link
                          href={`/auction/${auc.id}`}
                          className="line-clamp-1 text-base font-bold text-slate-900 hover:text-blue-600"
                        >
                          {auc.listing?.title || "Untitled Auction"}
                        </Link>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                          <MapPin size={11} />
                          {auc.listing?.city || "Ethiopia"}
                          {auc.listing?.region ? `, ${auc.listing.region}` : ""}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                        <div className="rounded-xl bg-blue-50/70 p-2.5">
                          <span className="block text-[10px] text-slate-500">
                            Current Highest Bid
                          </span>
                          <span className="font-bold text-blue-700 tabular-nums">
                            {Number(auc.currentHighestBid || 0) > 0
                              ? formatEtb(auc.currentHighestBid)
                              : "No bids yet"}
                          </span>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-2.5">
                          <span className="block text-[10px] text-slate-500">
                            Starting Price
                          </span>
                          <span className="font-bold text-slate-800 tabular-nums">
                            {formatEtb(auc.startingPrice)}
                          </span>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-2.5">
                          <span className="block text-[10px] text-slate-500">
                            Min Increment
                          </span>
                          <span className="font-semibold text-slate-800 tabular-nums">
                            +{formatEtb(auc.minBidIncrement)}
                          </span>
                        </div>
                        <div className="rounded-xl bg-indigo-50/70 p-2.5">
                          <span className="block text-[10px] text-slate-500">
                            Participating Bidders
                          </span>
                          <Link
                            href={`${basePath}/auctions/${auc.id}/bidders`}
                            className="font-bold text-indigo-700 underline hover:text-indigo-900 tabular-nums"
                          >
                            {totalBidders} registered
                          </Link>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-2.5">
                          <span className="block text-[10px] text-slate-500">
                            Bids Received
                          </span>
                          <span className="font-bold text-slate-800 tabular-nums">
                            {totalBids}
                          </span>
                        </div>
                        <div className="rounded-xl bg-slate-50 p-2.5">
                          <span className="block text-[10px] text-slate-500">
                            Entry Fee
                          </span>
                          <span className="font-semibold text-slate-800 tabular-nums">
                            {formatEtb(entryFeeAmt)}
                          </span>
                        </div>
                      </div>

                      {/* Time Remaining & Progress Indicator */}
                      <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-slate-600">
                            Remaining Time ({remainingPct}% left)
                          </span>
                          {auc.endAt ? (
                            <CountdownTimer
                              endTime={new Date(auc.endAt)}
                              expiredLabel="Ended"
                              className="text-xs font-extrabold text-emerald-700"
                            />
                          ) : (
                            <span>—</span>
                          )}
                        </div>
                        <div
                          role="progressbar"
                          aria-label="Time remaining"
                          aria-valuenow={remainingPct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
                        >
                          <div
                            style={{ width: `${remainingPct}%` }}
                            className={`h-full rounded-full transition-all ${
                              remainingPct < 20 ? "bg-amber-500" : "bg-emerald-500"
                            }`}
                          />
                        </div>
                        <div className="flex flex-wrap justify-between gap-2 text-[11px] text-slate-500">
                          <span>Start: {formatDateTime(auc.startAt)}</span>
                          <span>End: {formatDateTime(auc.endAt)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Actions */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3">
                    <Link
                      href={`/auction/${auc.id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye size={12} /> Details
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setBidAuctionFilter(auc.id);
                        document
                          .getElementById("overview-live-bids")
                          ?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Activity size={12} /> Monitor Bids
                    </button>
                    <Link
                      href={`${basePath}/auctions/${auc.id}/bidders`}
                      className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      <Users size={12} /> Manage Bidders
                    </Link>
                    <button
                      type="button"
                      onClick={() => openEditModal(auc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentInfoAuction(auc)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <CreditCard size={12} /> Payment Info
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ══════════════════ 5. UPCOMING AUCTIONS SECTION ══════════════════ */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Upcoming Auctions ({upcomingAuctions.length})
            </h3>
            <p className="text-xs text-slate-500">
              Scheduled and pending-approval auctions requiring review or preparation before launch.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab("auctions")}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            Manage All Upcoming &rarr;
          </button>
        </div>

        {upcomingAuctions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
            No upcoming or pending-approval auctions scheduled.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {upcomingAuctions.map((auc) => {
              const coverUrl =
                auc.listing?.images?.[0]?.url || "/auction-fallback.jpg";
              const entryFeeAmt =
                auc.requiredBidderEntryFee ??
                calculateBidderEntryFee(Number(auc.startingPrice ?? 0));
              const needsAttention =
                auc.status === "PENDING_APPROVAL" ||
                auc.status === "DRAFT" ||
                auc.entryFees?.[0]?.status === "UNPAID";

              return (
                <article
                  key={auc.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <Link
                      href={`/auction/${auc.id}`}
                      className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={coverUrl}
                        alt={auc.listing?.title || "Upcoming auction"}
                        onError={(e) => {
                          e.currentTarget.src = "/auction-fallback.jpg";
                        }}
                        className="h-full w-full object-cover"
                      />
                    </Link>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            auc.status === "SCHEDULED"
                              ? "bg-blue-50 text-blue-700"
                              : auc.status === "PENDING_APPROVAL"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {auc.status === "SCHEDULED"
                            ? "Approved · Scheduled"
                            : auc.status === "PENDING_APPROVAL"
                              ? "Awaiting Admin Approval"
                              : "Draft"}
                        </span>
                        {needsAttention && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            <AlertTriangle size={10} /> Attention
                          </span>
                        )}
                      </div>

                      <Link
                        href={`/auction/${auc.id}`}
                        className="block truncate text-sm font-bold text-slate-900 hover:text-blue-600"
                      >
                        {auc.listing?.title || "Untitled Auction"}
                      </Link>

                      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[11px] text-slate-600">
                        <span>Start: {formatEtb(auc.startingPrice)}</span>
                        <span>Entry Fee: {formatEtb(entryFeeAmt)}</span>
                        <span>
                          Starts: {formatDateTime(auc.startAt)}
                        </span>
                        <span>Ends: {formatDateTime(auc.endAt)}</span>
                        <span>
                          Bidders: <strong>{auc.registeredBiddersCount ?? 0}</strong>
                        </span>
                        <span>
                          Starts in:{" "}
                          <strong className="text-blue-700">
                            {auc.startAt && nowMs
                              ? formatDurationUntil(auc.startAt, nowMs)
                              : "Scheduled"}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 sm:flex-col sm:items-end shrink-0">
                    <Link
                      href={`/auction/${auc.id}`}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Preview / Details
                    </Link>
                    <button
                      type="button"
                      onClick={() => openEditModal(auc)}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Edit Settings
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* ══════════════════ 6. AUCTION PERFORMANCE ANALYTICS ══════════════════ */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Auction Performance Analytics
            </h3>
            <p className="text-xs text-slate-500">
              Real-time metrics computed from your PostgreSQL auction, bid, and registration records ({rangeBounds.label}).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={chartAuctionFilter}
              onChange={(e) => setChartAuctionFilter(e.target.value)}
              aria-label="Filter analytics chart by auction"
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-blue-600"
            >
              <option value="ALL">All Auctions</option>
              {auctions.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.listing?.title || a.id}
                </option>
              ))}
            </select>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {(["DAILY", "WEEKLY", "MONTHLY"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setChartGranularity(g)}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    chartGranularity === g
                      ? "bg-white text-blue-600 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {g.charAt(0) + g.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* A. Bidding Activity Chart */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
            <h4 className="text-sm font-bold text-slate-900">
              A. Bidding Activity Over Time
            </h4>
            <BiddingActivityChart
              buckets={biddingChartBuckets}
              granularityLabel={
                chartGranularity.charAt(0) +
                chartGranularity.slice(1).toLowerCase()
              }
            />
          </div>

          {/* B. Auction Performance Breakdown */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-4">
            <h4 className="text-sm font-bold text-slate-900">
              B. Auction Status &amp; Completion Performance
            </h4>
            <AuctionStatusBreakdownChart
              active={activeAuctions.length}
              upcoming={upcomingAuctions.length}
              completed={completedAuctions.length}
              cancelled={cancelledAuctions.length}
            />
          </div>

          {/* C. Auction Value Analytics */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">
                C. Starting Price vs. Current / Winning Value
              </h4>
              <span className="text-[11px] font-semibold text-blue-700">
                {analyticsStats.totalApprovedBids} approved bids
              </span>
            </div>
            <AuctionValueComparisonChart items={analyticsStats.valueItems} />
          </div>

          {/* D. Bidder Engagement */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-4">
            <h4 className="text-sm font-bold text-slate-900">
              D. Bidder Engagement &amp; Retention
            </h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <span className="text-slate-500">Unique Bidders (All Time)</span>
                <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
                  {overview.uniqueBiddersAllTime}
                </p>
              </div>
              <div className="rounded-xl bg-blue-50/70 p-3">
                <span className="text-slate-500">New Registrations ({rangeBounds.label})</span>
                <p className="mt-1 text-xl font-extrabold text-blue-700 tabular-nums">
                  {kpiData.regsInPeriod.length}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50/70 p-3">
                <span className="text-slate-500">Returning Bidders (2+ Auctions)</span>
                <p className="mt-1 text-xl font-extrabold text-emerald-700 tabular-nums">
                  {analyticsStats.returningBidders}
                </p>
              </div>
              <div className="rounded-xl bg-purple-50/70 p-3">
                <span className="text-slate-500">Avg. Bids per Auction</span>
                <p className="mt-1 text-xl font-extrabold text-purple-700 tabular-nums">
                  {analyticsStats.avgBidsPerAuction}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════ 7. LATEST BIDS ACTIVITY FEED ══════════════════ */}
      <section
        id="overview-live-bids"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Latest Bids Activity Feed
            </h3>
            <p className="text-xs text-slate-500">
              Auto-refreshes every 15s during active auctions. Forward auctions rank highest bid; reverse auctions rank lowest bid.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => router.refresh()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw size={12} /> Refresh
            </button>
            <button
              type="button"
              onClick={() => onSelectTab("auctions")}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Manage Auctions &rarr;
            </button>
          </div>
        </div>

        {/* Feed Filters */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <Filter size={13} className="text-slate-400" />
          <select
            value={bidAuctionFilter}
            onChange={(e) => setBidAuctionFilter(e.target.value)}
            aria-label="Filter bids by auction"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 outline-none focus:border-blue-600"
          >
            <option value="ALL">All Auctions</option>
            {auctions.map((a) => (
              <option key={a.id} value={a.id}>
                {a.listing?.title || a.id}
              </option>
            ))}
          </select>

          <select
            value={bidStatusFilter}
            onChange={(e) => setBidStatusFilter(e.target.value)}
            aria-label="Filter bids by status"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 outline-none focus:border-blue-600"
          >
            <option value="ALL">Status: All</option>
            <option value="APPROVED">Approved</option>
            <option value="PENDING">Pending</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <select
            value={bidSort}
            onChange={(e) =>
              setBidSort(e.target.value as "NEWEST" | "HIGHEST")
            }
            aria-label="Sort bids"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 outline-none focus:border-blue-600"
          >
            <option value="NEWEST">Sort: Newest First</option>
            <option value="HIGHEST">Sort: Highest Amount</option>
          </select>
        </div>

        {filteredBidsFeed.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-xs text-slate-500">
            No bids match the selected filters yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredBidsFeed.slice(0, 10).map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Link
                    href={`/auction/${b.auctionId}`}
                    className="h-11 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={b.auctionCoverUrl || "/auction-fallback.jpg"}
                      alt={b.auctionTitle}
                      onError={(e) => {
                        e.currentTarget.src = "/auction-fallback.jpg";
                      }}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        href={`/auction/${b.auctionId}`}
                        className="truncate font-bold text-slate-900 hover:text-blue-600"
                      >
                        {b.auctionTitle}
                      </Link>
                      {b.isHighestBidder && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          <Award size={10} />
                          {b.auctionType === "REVERSE"
                            ? "Lowest Bid"
                            : "Highest Bidder"}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Bidder: <strong className="text-slate-700">{b.bidderName}</strong> ·{" "}
                      {formatDateTime(b.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span className="block text-sm font-extrabold text-slate-900 tabular-nums">
                      {formatEtb(b.amount)}
                    </span>
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        b.status === "APPROVED"
                          ? "bg-emerald-50 text-emerald-700"
                          : b.status === "REJECTED"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {b.status}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBid(b)}
                    className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-100"
                  >
                    View Bid Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ══════════════════ 8. BIDDER OVERVIEW ══════════════════ */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Bidder Overview
            </h3>
            <p className="text-xs text-slate-500">
              Registration and verification health across your auctions. Sensitive contact &amp; KYC records remain protected.
            </p>
          </div>
          {primaryBiddersTargetAuction && (
            <Link
              href={`${basePath}/auctions/${primaryBiddersTargetAuction.id}/bidders`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              View All Bidders <ArrowRight size={13} />
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 text-xs">
          <div className="rounded-xl bg-slate-50 p-3">
            <span className="text-slate-500">Total Registered</span>
            <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
              {bidderStats.total}
            </p>
          </div>
          <div className="rounded-xl bg-blue-50/70 p-3">
            <span className="text-slate-500">New ({rangeBounds.label})</span>
            <p className="mt-1 text-lg font-bold text-blue-700 tabular-nums">
              {bidderStats.newInPeriod}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-3">
            <span className="text-slate-500">Approved Bidders</span>
            <p className="mt-1 text-lg font-bold text-emerald-700 tabular-nums">
              {bidderStats.approved}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50/70 p-3">
            <span className="text-slate-500">Pending Applications</span>
            <p className="mt-1 text-lg font-bold text-amber-700 tabular-nums">
              {bidderStats.pending}
            </p>
          </div>
          <div className="rounded-xl bg-rose-50/70 p-3">
            <span className="text-slate-500">Rejected / Suspended</span>
            <p className="mt-1 text-lg font-bold text-rose-700 tabular-nums">
              {bidderStats.rejected}
            </p>
          </div>
          <div className="rounded-xl bg-indigo-50/70 p-3">
            <span className="text-slate-500">Entry Fees Paid</span>
            <p className="mt-1 text-lg font-bold text-indigo-700 tabular-nums">
              {bidderStats.feeConfirmed} / {bidderStats.total}
            </p>
          </div>
        </div>

        {overview.registrations.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
            No bidders have registered for your auctions yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-[820px] w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr className="border-b border-slate-200">
                  <th className="px-4 py-2.5 font-semibold">Bidder</th>
                  <th className="px-3 py-2.5 font-semibold">Participating Auction</th>
                  <th className="px-3 py-2.5 font-semibold">Registered</th>
                  <th className="px-3 py-2.5 font-semibold">Verification</th>
                  <th className="px-3 py-2.5 font-semibold">Entry Fee</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Bids</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.registrations.slice(0, 6).map((reg) => (
                  <tr key={reg.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <OverviewAvatar
                          photoUrls={[
                            reg.profilePhotoMediaId
                              ? `/api/media/${reg.profilePhotoMediaId}`
                              : null,
                            reg.profilePhotoUrl,
                            reg.avatarUrl,
                          ]}
                          name={reg.displayName}
                        />
                        <span className="font-bold text-slate-900">
                          {reg.displayName}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <Link
                        href={`${basePath}/auctions/${reg.auctionId}/bidders`}
                        className="font-medium text-blue-600 hover:underline"
                      >
                        {reg.auctionTitle}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-slate-600">
                      {formatDateTime(reg.registrationDate)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getApplicationStatusBadgeClasses(
                          reg.applicationStatus,
                        )}`}
                      >
                        {getApplicationStatusLabel(reg.applicationStatus)}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          reg.entryFeeStatus === "APPROVED"
                            ? "bg-emerald-50 text-emerald-700"
                            : reg.entryFeeStatus === "REJECTED"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {reg.entryFeeStatus} ({formatEtb(reg.feeAmount)})
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                      {reg.bidsSubmittedCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ══════════════════ 9. FINANCIAL OVERVIEW & SETTLEMENTS ══════════════════ */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Financial Overview &amp; Settlements
            </h3>
            <p className="text-xs text-slate-500">
              Auction volume and buyer escrow deposit status based on verified platform settlement rules.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab("winners")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            Review Winning Settlements <ArrowRight size={13} />
          </button>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-900 flex items-start gap-2">
          <Landmark size={15} className="mt-0.5 shrink-0 text-blue-600" />
          <span>
            <strong>Escrow Accounting Note:</strong> Gross auction volume reflects winning bid amounts where reserve was met. Settlement figures track buyer escrow deposit payments recorded in the system and are distinct from external seller payout disbursements.
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-xl bg-slate-50 p-4">
            <span className="text-slate-500">Gross Auction Volume</span>
            <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
              {formatEtb(kpiData.grossVolumeTotal)}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-4">
            <span className="text-slate-500">Verified Escrow Settlements</span>
            <p className="mt-1 text-xl font-extrabold text-emerald-700 tabular-nums">
              {formatEtb(kpiData.completedSettlementsTotal)}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50/70 p-4">
            <span className="text-slate-500">Pending Buyer Deposits</span>
            <p className="mt-1 text-xl font-extrabold text-amber-700 tabular-nums">
              {formatEtb(kpiData.pendingSettlementsTotal)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <span className="text-slate-500">Recorded Transactions</span>
            <p className="mt-1 text-xl font-extrabold text-slate-900 tabular-nums">
              {overview.transactions.length}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
            <h4 className="text-sm font-bold text-slate-900">
              Financial &amp; Escrow Activity
            </h4>
            <FinancialActivityChart buckets={financialChartBuckets} />
          </div>

          <div className="rounded-2xl border border-slate-200 p-4 space-y-3">
            <h4 className="text-sm font-bold text-slate-900">
              Recent Settlement &amp; Fee Transactions
            </h4>
            {overview.transactions.length === 0 ? (
              <p className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-500">
                No payment or settlement transactions recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {overview.transactions.slice(0, 5).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {tx.auctionTitle}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {tx.kind === "ESCROW_DEPOSIT"
                          ? `Escrow Deposit (${tx.payerName})`
                          : "Owner Listing Fee"}{" "}
                        · {tx.method}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="block font-bold text-slate-900 tabular-nums">
                        {tx.amount.toLocaleString()} {tx.currency}
                      </span>
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          tx.status === "PAID" || tx.status === "CONFIRMED"
                            ? "bg-emerald-50 text-emerald-700"
                            : tx.status === "FAILED"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {tx.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ══════════════════ 10. ALERTS & RECENT ACTIVITY TIMELINE ══════════════════ */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Notifications & Important Alerts */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Notifications &amp; Alerts
              </h3>
              <p className="text-xs text-slate-500">
                {unreadNotificationsCount} unread alert
                {unreadNotificationsCount === 1 ? "" : "s"} requiring attention.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab("notifications")}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              View All &rarr;
            </button>
          </div>

          {notifications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              You have no notifications yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {notifications.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-3 rounded-xl border p-3 text-xs ${
                    n.readAt
                      ? "border-slate-100 bg-slate-50/60"
                      : "border-blue-200 bg-blue-50/50"
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white ${
                        n.readAt ? "bg-slate-400" : "bg-blue-600"
                      }`}
                    >
                      <Bell size={12} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600">
                        {n.body}
                      </p>
                      <div className="mt-1 flex items-center gap-3 text-[10px] text-slate-400">
                        <span>{formatDateTime(n.createdAt)}</span>
                        {n.link && (
                          <Link
                            href={n.link}
                            className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline"
                          >
                            Open <ExternalLink size={10} />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                  {!n.readAt && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          await markNotificationReadAction(n.id);
                          router.refresh();
                        })
                      }
                      className="shrink-0 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Auction Activity Timeline */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Recent Auction Activity
              </h3>
              <p className="text-xs text-slate-500">
                Chronological feed from bids, bidder registrations, and audit logs.
              </p>
            </div>
            <ShieldCheck size={16} className="text-slate-400" />
          </div>

          {overview.activities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
              No auction activity recorded yet.
            </div>
          ) : (
            <ol className="space-y-3">
              {overview.activities.slice(0, 7).map((act) => (
                <li
                  key={act.id}
                  className="flex items-start justify-between gap-3 border-l-2 border-slate-200 pl-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-slate-900">
                        {act.title}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {act.statusLabel}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {act.auctionId ? (
                        <Link
                          href={`/auction/${act.auctionId}`}
                          className="font-semibold text-blue-600 hover:underline"
                        >
                          {act.auctionTitle}
                        </Link>
                      ) : (
                        <span className="font-semibold text-slate-700">
                          {act.auctionTitle}
                        </span>
                      )}{" "}
                      · {act.description}
                    </p>
                  </div>
                  <time
                    dateTime={act.timestamp}
                    className="shrink-0 text-[10px] text-slate-400"
                  >
                    {formatDateTime(act.timestamp)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {/* ══════════════════ MODALS ══════════════════ */}
      {/* 1. Bid Details Modal */}
      <dialog
        ref={bidDialogRef}
        closedby="any"
        aria-labelledby="overview-bid-details-title"
        className="m-auto w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
      >
        {selectedBid && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  Bid Details
                </span>
                <h1
                  id="overview-bid-details-title"
                  className="text-lg font-bold text-slate-900"
                >
                  {selectedBid.auctionTitle}
                </h1>
              </div>
              <form method="dialog">
                <button
                  type="submit"
                  aria-label="Close bid details"
                  className="rounded-full bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
                >
                  <X size={16} />
                </button>
              </form>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">Bid Amount</dt>
                <dd className="mt-1 text-base font-extrabold text-slate-900">
                  {formatEtb(selectedBid.amount)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">Status</dt>
                <dd className="mt-1 font-bold text-slate-900">
                  {selectedBid.status}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">Bidder</dt>
                <dd className="mt-1 font-semibold text-slate-900">
                  {selectedBid.bidderName}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">Submitted At</dt>
                <dd className="mt-1 font-medium text-slate-700">
                  {formatDateTime(selectedBid.createdAt)}
                </dd>
              </div>
            </dl>

            {selectedBid.payment && (
              <div className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                <p className="font-bold text-slate-800">Bid Payment Record</p>
                <p className="text-slate-600">
                  {formatEtb(selectedBid.payment.amount)} ·{" "}
                  {selectedBid.payment.method} · Status:{" "}
                  <strong>{selectedBid.payment.status}</strong>
                  {selectedBid.payment.transactionRef
                    ? ` · Ref: ${selectedBid.payment.transactionRef}`
                    : ""}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Link
                href={`${basePath}/auctions/${selectedBid.auctionId}/bidders`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <UserCheck size={14} /> Open Auction Bidders
              </Link>
            </div>
          </div>
        )}
      </dialog>

      {/* 2. Payment Information Modal */}
      <dialog
        ref={paymentDialogRef}
        closedby="any"
        aria-labelledby="overview-payment-info-title"
        className="m-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
      >
        {paymentInfoAuction && (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <h1
                  id="overview-payment-info-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Payment &amp; Fee Summary
                </h1>
                <p className="text-xs text-slate-500">
                  {paymentInfoAuction.listing?.title}
                </p>
              </div>
              <form method="dialog">
                <button
                  type="submit"
                  aria-label="Close payment info"
                  className="rounded-full bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
                >
                  <X size={16} />
                </button>
              </form>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">Bidder Entry Fee (1%)</dt>
                <dd className="mt-1 font-bold text-slate-900">
                  {formatEtb(
                    paymentInfoAuction.requiredBidderEntryFee ??
                      calculateBidderEntryFee(
                        Number(paymentInfoAuction.startingPrice ?? 0),
                      ),
                  )}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">Owner Listing Fee Status</dt>
                <dd className="mt-1 font-bold text-slate-900">
                  {paymentInfoAuction.entryFees?.[0]?.status ??
                    paymentInfoAuction.entryFeeStatus ??
                    "CONFIRMED"}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">Current Highest Bid</dt>
                <dd className="mt-1 font-bold text-blue-700">
                  {formatEtb(paymentInfoAuction.currentHighestBid)}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <dt className="text-slate-500">Registered Bidders</dt>
                <dd className="mt-1 font-bold text-slate-900">
                  {paymentInfoAuction.registeredBiddersCount ?? 0}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </dialog>

      {/* 3. Edit Auction Modal */}
      <dialog
        ref={editDialogRef}
        closedby="any"
        aria-labelledby="overview-edit-auction-title"
        className="m-auto w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
      >
        {editAuction && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <h1
                  id="overview-edit-auction-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Edit Auction Settings
                </h1>
                <p className="text-xs text-slate-500">
                  {editAuction.listing?.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditAuction(null)}
                aria-label="Close edit auction modal"
                className="rounded-full bg-slate-100 p-2 text-slate-600 hover:bg-slate-200"
              >
                <X size={16} />
              </button>
            </div>

            {editAuction.status === "ACTIVE" && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Active auctions can only extend the closing date/time forward.
              </div>
            )}

            {editError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700"
              >
                {editError}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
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
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-600 disabled:bg-slate-100"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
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
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-600 disabled:bg-slate-100"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Start Date &amp; Time
                <input
                  type="datetime-local"
                  required
                  disabled={editAuction.status === "ACTIVE"}
                  value={editForm.startAt}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, startAt: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-600 disabled:bg-slate-100"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                End Date &amp; Time
                <input
                  type="datetime-local"
                  required
                  value={editForm.endAt}
                  onChange={(e) =>
                    setEditForm((f) => ({ ...f, endAt: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-600"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setEditAuction(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
    </div>
  );
}
