"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard,
  Compass,
  Gavel,
  Bookmark,
  Bell,
  CreditCard,
  MessageSquareWarning,
  User,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  MapPin,
  Award,
  DollarSign,
  ChevronRight,
  X,
  ShieldCheck,
  HelpCircle,
  Check,
  Menu,
  Trash2,
  ArrowLeft,
  CalendarDays,
  ExternalLink,
  FileText,
} from "lucide-react";
import { ETHomeLogo } from "./ethome-brand";
import { LogoutButton } from "./logout-button";
import {
  toggleWatchlistAction,
  submitPaymentAction,
  submitComplaintTicketAction,
  updateBuyerProfileAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  deleteNotificationAction,
  placeBuyerBidAction,
} from "@/app/actions/buyer";
import { AccountManagement } from "@/components/account-management";
import {
  EntryFeePaymentClient,
  type ExistingRegistration,
} from "./entry-fee-payment-client";
import { BidderStatusDialog } from "./bidder-status-dialog";
import { markApprovalDialogSeenAction } from "@/app/actions/bid-registration";
import {
  calculateBidderEntryFee,
  calculateSecurityDeposit,
  getBidderWorkflowStage,
} from "@/lib/bidder-registration-shared";
import { Pagination } from "./pagination";
import { CountdownTimer } from "./countdown-timer";
import { AuctionNoticeRules } from "./auction-notice-rules";
import { ExpandableDescription } from "./expandable-description";

type DashboardUser = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatarUrl?: string | null;
  buyerProfile?: {
    address?: string;
    preferredLocation?: string;
  } | null;
};

type DashboardCategory = {
  id: string;
  slug: string;
  name: string;
  icon?: string;
};

type DashboardListing = {
  id: string;
  title: string;
  description?: string;
  condition?: string;
  city: string;
  region?: string | null;
  address?: string | null;
  country?: string;
  videoUrl?: string | null;
  attributes?: Record<string, unknown> | null;
  category: {
    id?: string;
    slug?: string;
    name: string;
    icon?: string | null;
  };
  images?: Array<{ id?: string; url?: string | null; isPrimary?: boolean }>;
  features?: string[];
  status: string;
  seller?: {
    name: string;
    sellerProfile?: {
      businessName?: string | null;
      status?: string;
    } | null;
  };
};

type DashboardAuction = {
  id: string;
  status: string;
  type: "FORWARD" | "REVERSE";
  startAt: string;
  endAt: string;
  startingPrice: number | string;
  currentHighestBid?: number | string | null;
  minBidIncrement: number | string;
  entryFeeStatus?: string;
  highestBidderId?: string | null;
  listing: DashboardListing;
  bids?: Array<{
    id: string;
    amount: number | string;
    createdAt: string;
  }>;
};

type DashboardBid = {
  auction?: DashboardAuction;
};

type DashboardWatchlistItem = {
  auctionId: string;
};

type DashboardNotification = {
  id: string;
  title: string;
  body: string;
  readAt?: string | null;
  createdAt: string;
};

type DashboardPayment = {
  id: string;
  amount: number | string;
  status: string;
  method?: string;
  createdAt?: string;
  transactionRef?: string | null;
  auctionResult?: {
    auction?: {
      listing?: {
        title?: string;
      };
    };
  };
};

type DashboardTicket = {
  id: string;
  number: string;
  type: string;
  subject: string;
  description: string;
  status: string;
  resolution?: string | null;
};

type WonAuctionResult = {
  id: string;
  winningAmount: number | string;
  depositDue: number | string;
  isSettled: boolean;
  auction: {
    listing: DashboardListing;
  };
};

export function CustomerDashboardClient({
  user,
  isGoogleOnlyAccount,
  initialTab,
  paidEntranceFeeAuctionIds = [],
  entranceFeeRegistrations = [],
  auctions,
  myBids,
  wonAuctions,
  watchlist,
  payments,
  tickets,
  notifications,
  categories,
}: {
  user: DashboardUser;
  isGoogleOnlyAccount: boolean;
  initialTab?: string;
  paidEntranceFeeAuctionIds?: string[];
  entranceFeeRegistrations?: Array<{
    auctionId: string;
    registration: ExistingRegistration;
  }>;
  auctions: DashboardAuction[];
  myBids: DashboardBid[];
  wonAuctions: WonAuctionResult[];
  watchlist: DashboardWatchlistItem[];
  payments: DashboardPayment[];
  tickets: DashboardTicket[];
  notifications: DashboardNotification[];
  categories: DashboardCategory[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<
    | "dashboard"
    | "browse"
    | "bids"
    | "won"
    | "watchlist"
    | "payments"
    | "tickets"
    | "profile"
    | "account"
    | "notifications"
    | "entry-fee"
    | "preview"
  >(() => {
    const validTabs = [
      "dashboard",
      "browse",
      "bids",
      "won",
      "watchlist",
      "payments",
      "tickets",
      "profile",
      "account",
      "notifications",
      "entry-fee",
    ] as const;
    if (initialTab && (validTabs as readonly string[]).includes(initialTab)) {
      return initialTab as (typeof validTabs)[number];
    }
    return "dashboard";
  });

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const selectTab = (tab: typeof activeTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };
  const [entryFeeAuction, setEntryFeeAuction] =
    useState<DashboardAuction | null>(null);
  const [previewAuction, setPreviewAuction] =
    useState<DashboardAuction | null>(null);
  const [selectedPreviewImageUrl, setSelectedPreviewImageUrl] = useState<
    string | null
  >(null);
  const [previewReturnTab, setPreviewReturnTab] =
    useState<typeof activeTab>("browse");
  const [previewBidAmount, setPreviewBidAmount] = useState("");
  const [previewBidError, setPreviewBidError] = useState("");
  const [previewBidSuccess, setPreviewBidSuccess] = useState("");
  const [entryFeeReturnTab, setEntryFeeReturnTab] =
    useState<typeof activeTab>("browse");
  const [isPending, startTransition] = useTransition();
  const [now, setNow] = useState<number>(() => Date.now());

  // Search & Filters for Browse
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedLocation, setSelectedLocation] = useState("ALL");
  const [selectedStatus, setSelectedStatus] = useState("ALL");

  // Entrance Fee & Bidding Access State
  const paidFeeAuctionIds = new Set(paidEntranceFeeAuctionIds);
  const [approvedPopupAuction, setApprovedPopupAuction] = useState<{
    registrationId: string;
    auctionId: string;
    title: string;
  } | null>(null);
  const [bidPlacedPopup, setBidPlacedPopup] = useState<{
    amount: number;
    title: string;
    message: string;
  } | null>(null);
  const getRegistrationForAuction = (auctionId: string) =>
    entranceFeeRegistrations.find((e) => e.auctionId === auctionId)
      ?.registration ?? null;
  const openEntryFee = (auctionId: string) => {
    const auction = auctions.find((item) => item.id === auctionId);
    if (!auction) {
      router.push(`/payment/entry-fee?auctionId=${auctionId}`);
      return;
    }
    const reg = getRegistrationForAuction(auctionId);
    const stage = getBidderWorkflowStage(reg);
    if (
      stage === "REGISTRATION_INCOMPLETE" ||
      stage === "REGISTRATION_CORRECTION" ||
      stage === "REGISTRATION_PENDING" ||
      stage === "REGISTRATION_REJECTED" ||
      stage === "REGISTRATION_SUSPENDED"
    ) {
      router.push(`/auction/${auctionId}/register`);
      return;
    }
    setEntryFeeReturnTab(activeTab === "entry-fee" ? "browse" : activeTab);
    setEntryFeeAuction(auction);
    selectTab("entry-fee");
  };

  // Payment Modal
  const [payingResult, setPayingResult] = useState<WonAuctionResult | null>(
    null,
  );
  const [paymentMsg, setPaymentMsg] = useState<{
    error?: string;
    success?: string;
  } | null>(null);

  const [ticketMsg, setTicketMsg] = useState<{
    error?: string;
    success?: string;
  } | null>(null);

  // Profile Edit
  const [profileMsg, setProfileMsg] = useState<{
    error?: string;
    success?: string;
  } | null>(null);

  // Watchlist set
  const [watchedIds, setWatchedIds] = useState<Set<string>>(
    new Set(watchlist.map((w) => w.auctionId)),
  );

  const handleBidNowClick = (auctionId: string) => {
    const auction = auctions.find((item) => item.id === auctionId);
    if (!auction) {
      router.push(`/auction/${auctionId}`);
      return;
    }
    const reg = getRegistrationForAuction(auctionId);
    if (
      reg &&
      getBidderWorkflowStage(reg) === "APPROVED_TO_BID" &&
      !reg.approvalDialogSeenAt
    ) {
      setApprovedPopupAuction({
        registrationId: reg.id,
        auctionId: auction.id,
        title: auction.listing.title,
      });
    }
    setPreviewReturnTab(activeTab === "preview" ? "browse" : activeTab);
    setPreviewAuction(auction);
    setSelectedPreviewImageUrl(null);
    setPreviewBidError("");
    setPreviewBidSuccess("");
    const currentBid = Number(auction.currentHighestBid || 0);
    setPreviewBidAmount(
      (
        currentBid > 0
          ? currentBid +
            (auction.type === "REVERSE"
              ? -Number(auction.minBidIncrement)
              : Number(auction.minBidIncrement))
          : Number(auction.startingPrice)
      ).toString(),
    );
    selectTab("preview");
  };

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setNow(Date.now());
    }, 60000);

    return () => {
      window.clearInterval(timerId);
    };
  }, []);

  const unreadNotifsCount = notifications.filter((n) => !n.readAt).length;
  const auctionLocations = Array.from(
    new Set(auctions.map((auc) => auc.listing.city).filter(Boolean)),
  ).sort();

  // Filtered auctions
  const filteredAuctions = auctions.filter((auc) => {
    const titleMatch =
      !searchQuery ||
      auc.listing.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      auc.listing.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (auc.listing.region &&
        auc.listing.region.toLowerCase().includes(searchQuery.toLowerCase()));

    const catMatch =
      selectedCategory === "ALL" ||
      auc.listing.category.slug === selectedCategory;

    const locMatch =
      selectedLocation === "ALL" || auc.listing.city === selectedLocation;

    const statusMatch =
      selectedStatus === "ALL" || auc.status === selectedStatus;

    return titleMatch && catMatch && locMatch && statusMatch;
  });

  const upcomingAuctions = auctions.filter(
    (a) => a.status === "SCHEDULED" || new Date(a.startAt) > new Date(),
  );
  useEffect(() => {
    const activeAuctions = auctions.filter((auction) => auction.status === "ACTIVE");
    if (activeAuctions.length === 0) return;

    const nextEndAt = Math.min(
      ...activeAuctions.map((auction) => new Date(auction.endAt).getTime()),
    );
    const timeUntilEnd = nextEndAt - Date.now();
    const refreshDelay = timeUntilEnd > 0 ? timeUntilEnd + 1000 : 30_000;
    const timeout = setTimeout(() => router.refresh(), refreshDelay);
    return () => clearTimeout(timeout);
  }, [auctions, router]);

  // Pagination States for Customer Tabs
  const [browsePage, setBrowsePage] = useState(1);
  const [browsePageSize, setBrowsePageSize] = useState(6);

  const [bidsPage, setBidsPage] = useState(1);
  const [bidsPageSize, setBidsPageSize] = useState(10);

  const [wonPage, setWonPage] = useState(1);
  const [wonPageSize, setWonPageSize] = useState(6);

  const [watchlistPage, setWatchlistPage] = useState(1);
  const [watchlistPageSize, setWatchlistPageSize] = useState(6);

  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsPageSize, setPaymentsPageSize] = useState(10);

  const [ticketsPage, setTicketsPage] = useState(1);
  const [ticketsPageSize, setTicketsPageSize] = useState(10);

  const [notifsPage, setNotifsPage] = useState(1);
  const [notifsPageSize, setNotifsPageSize] = useState(10);

  // Reset browse page when filters change
  useEffect(() => {
    setBrowsePage(1);
  }, [searchQuery, selectedCategory, selectedLocation, selectedStatus]);

  // Browse Pagination
  const browseTotal = filteredAuctions.length;
  const browseTotalPages = Math.max(1, Math.ceil(browseTotal / browsePageSize));
  const paginatedBrowseAuctions = filteredAuctions.slice(
    (browsePage - 1) * browsePageSize,
    browsePage * browsePageSize,
  );

  // Bids Pagination
  const bidsTotal = auctions.length;
  const bidsTotalPages = Math.max(1, Math.ceil(bidsTotal / bidsPageSize));
  const paginatedBids = auctions.slice(
    (bidsPage - 1) * bidsPageSize,
    bidsPage * bidsPageSize,
  );

  // Won Auctions Pagination
  const wonTotal = wonAuctions.length;
  const wonTotalPages = Math.max(1, Math.ceil(wonTotal / wonPageSize));
  const paginatedWonAuctions = wonAuctions.slice(
    (wonPage - 1) * wonPageSize,
    wonPage * wonPageSize,
  );

  // Watchlist Pagination
  const watchedAuctionsList = auctions.filter((a) => watchedIds.has(a.id));
  const watchlistTotal = watchedAuctionsList.length;
  const watchlistTotalPages = Math.max(1, Math.ceil(watchlistTotal / watchlistPageSize));
  const paginatedWatchlist = watchedAuctionsList.slice(
    (watchlistPage - 1) * watchlistPageSize,
    watchlistPage * watchlistPageSize,
  );

  // Payments Pagination
  const paymentsTotal = payments.length;
  const paymentsTotalPages = Math.max(1, Math.ceil(paymentsTotal / paymentsPageSize));
  const paginatedPayments = payments.slice(
    (paymentsPage - 1) * paymentsPageSize,
    paymentsPage * paymentsPageSize,
  );

  // Tickets Pagination
  const ticketsTotal = tickets.length;
  const ticketsTotalPages = Math.max(1, Math.ceil(ticketsTotal / ticketsPageSize));
  const paginatedTickets = tickets.slice(
    (ticketsPage - 1) * ticketsPageSize,
    ticketsPage * ticketsPageSize,
  );

  // Notifications Pagination
  const notifsTotal = notifications.length;
  const notifsTotalPages = Math.max(1, Math.ceil(notifsTotal / notifsPageSize));
  const paginatedNotifications = notifications.slice(
    (notifsPage - 1) * notifsPageSize,
    notifsPage * notifsPageSize,
  );

  // Total spent calculation
  const totalSpent = payments
    .filter((p) => p.status === "PAID")
    .reduce((sum, p) => sum + Number(p.amount), 0);

  // Handle Watchlist toggle
  const handleToggleWatchlist = (auctionId: string) => {
    startTransition(async () => {
      const res = await toggleWatchlistAction(auctionId);
      if (res.success) {
        setWatchedIds((prev) => {
          const next = new Set(prev);
          if (res.isWatched) next.add(auctionId);
          else next.delete(auctionId);
          return next;
        });
      }
    });
  };

  const handleOpenBid = (auction: DashboardAuction) => {
    handleBidNowClick(auction.id);
  };

  const handlePreviewBid = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!previewAuction) return;
    const amount = Number(previewBidAmount);
    const currentBid = Number(previewAuction.currentHighestBid || 0);
    const boundary =
      currentBid > 0
      ? currentBid +
        (previewAuction.type === "REVERSE"
          ? -Number(previewAuction.minBidIncrement)
          : Number(previewAuction.minBidIncrement))
      : Number(previewAuction.startingPrice);
    const validBid =
      Number.isFinite(amount) &&
      amount > 0 &&
      (previewAuction.type === "REVERSE" ? amount <= boundary : amount >= boundary);
    if (!paidFeeAuctionIds.has(previewAuction.id)) {
      if (!validBid) {
      setPreviewBidAmount(boundary.toString());
      }
      openEntryFee(previewAuction.id);
      return;
    }

    setPreviewBidError("");
    setPreviewBidSuccess("");
    startTransition(async () => {
      const result = await placeBuyerBidAction(
        previewAuction.id,
        previewBidAmount,
      );
      if (!result.success) {
        setPreviewBidError(result.error);
        return;
      }

      setPreviewAuction((current) =>
        current?.id === previewAuction.id
          ? {
              ...current,
              currentHighestBid: result.amount,
              highestBidderId: user.id,
              endAt: result.endAt,
              bids: [
                {
                  id: result.bidId,
                  amount: result.amount,
                  createdAt: result.createdAt,
                },
                ...(current.bids ?? []),
              ],
            }
          : current,
      );
      setPreviewBidAmount(
        (
          result.amount +
          (previewAuction.type === "REVERSE"
            ? -Number(previewAuction.minBidIncrement)
            : Number(previewAuction.minBidIncrement))
        ).toString(),
      );
      const popupMessage =
        previewAuction.type === "REVERSE"
          ? "You are currently the lowest bidder. If you bid on this list, payment settlement will be completed after the deadline."
          : "You are currently the highest bidder. If you bid on this list, you will pay the full amount of this bid after the deadline.";
      setPreviewBidSuccess(popupMessage);
      setBidPlacedPopup({
        amount: result.amount,
        title: previewAuction.listing.title,
        message: popupMessage,
      });
      router.refresh();
    });
  };

  // Format Time Remaining
  const formatTimeLeft = (dateStr: string) => {
    const diff = new Date(dateStr).getTime() - now;
    if (diff <= 0) return "Closed";
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    if (days > 0) return `${days}d ${hours}h`;
    return `${hours}h ${mins}m`;
  };
  const previewImages =
    previewAuction?.listing.images?.filter(
      (image): image is typeof image & { url: string } => Boolean(image.url),
    ) ?? [];
  const previewHeroImage =
    previewImages.find((image) => image.url === selectedPreviewImageUrl)?.url ??
    previewImages[0]?.url;
  const previewReturnLabel =
    previewReturnTab === "bids"
      ? "My Bids"
      : previewReturnTab === "dashboard"
        ? "Dashboard"
        : previewReturnTab === "watchlist"
          ? "Watchlist"
          : "Auctions";

  return (
    <div className="flex min-h-screen bg-background text-slate-800 dark:text-slate-100 transition-colors">
      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* ─────────────────── LEFT SIDEBAR (Matching Image) ─────────────────── */}
      <aside
        className={`dashboard-sidebar fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-background text-foreground transition-transform duration-300 ease-in-out dark:border-slate-800 lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between px-6 border-b border-slate-200 dark:border-slate-800">
          <ETHomeLogo dark size="md" href="/customer" />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-[#12233f] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Items */}
        <div className="flex flex-1 flex-col justify-between overflow-y-auto px-4 py-4">
          <nav className="space-y-4 text-xs">
            <div className="space-y-1">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Overview
              </div>
              <button
                onClick={() => selectTab("dashboard")}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "dashboard"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <LayoutDashboard size={16} />
                <span>Dashboard</span>
              </button>

              <button
                onClick={() => selectTab("browse")}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "browse"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <Compass size={16} />
                <span>Browse Properties</span>
              </button>
            </div>

            <div className="space-y-1">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Buying Activity
              </div>
              <button
                onClick={() => selectTab("bids")}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "bids"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <Gavel size={16} />
                  <span>My Bids</span>
                </div>
                {myBids.length > 0 && (
                  <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-xs text-blue-300">
                    {myBids.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => selectTab("won")}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "won"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <Award size={16} />
                  <span>Won Auctions</span>
                </div>
                {wonAuctions.length > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs text-amber-300">
                    {wonAuctions.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => selectTab("watchlist")}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "watchlist"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <Bookmark size={16} />
                  <span>Watchlist</span>
                </div>
                {watchedIds.size > 0 && (
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-300">
                    {watchedIds.size}
                  </span>
                )}
              </button>
            </div>

            <div className="space-y-1">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Account & Support
              </div>
              <button
                onClick={() => selectTab("notifications")}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "notifications"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <Bell size={16} />
                  <span>Notifications</span>
                </div>
                {unreadNotifsCount > 0 && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">
                    {unreadNotifsCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => selectTab("payments")}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "payments"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <CreditCard size={16} />
                <span>Payment History</span>
              </button>

              <button
                onClick={() => selectTab("tickets")}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "tickets"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <MessageSquareWarning size={16} />
                <span>Complaints & Support</span>
              </button>

              <button
                onClick={() => selectTab("account")}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "account"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <User size={16} />
                <span>Manage Account</span>
              </button>
            </div>
          </nav>

          {/* Bottom actions */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <LogoutButton className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-medium text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors" />
          </div>
        </div>
      </aside>

      {/* ─────────────────── MAIN VIEWPORT ─────────────────── */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0 w-full overflow-x-hidden">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0c1220]/95 px-4 sm:px-8 backdrop-blur-sm transition-colors">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 dark:text-slate-300 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Open sidebar navigation"
            >
              <Menu size={20} />
            </button>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
              {activeTab === "dashboard" && "Dashboard"}
              {activeTab === "browse" && "Browse Auctions"}
              {activeTab === "bids" && "My Bidding Activity"}
              {activeTab === "won" && "Won Auctions & Settlements"}
              {activeTab === "watchlist" && "Saved Watchlist"}
              {activeTab === "payments" && "Payment Records & Invoices"}
              {activeTab === "tickets" && "Support & Complaints Desk"}
              {activeTab === "profile" && "Buyer Preferences"}
              {activeTab === "account" && "Manage Account"}
              {activeTab === "notifications" && "Notification Center"}
              {activeTab === "entry-fee" && "Pay Entrance Fee"}
              {activeTab === "preview" && "Auction Preview"}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            {/* Notification Bell */}
            <button
              type="button"
              onClick={() => selectTab("notifications")}
              aria-label={
                unreadNotifsCount > 0
                  ? `Notifications (${unreadNotifsCount} unread)`
                  : "Notifications"
              }
              title="Notifications"
              className={`relative flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
                activeTab === "notifications"
                  ? "border-blue-600 bg-blue-50 text-blue-600 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-400"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Bell size={17} />
              {unreadNotifsCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-slate-950">
                  {unreadNotifsCount > 99 ? "99+" : unreadNotifsCount}
                </span>
              )}
            </button>

            {/* User Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((current) => !current)}
                className="flex items-center gap-3 border-l border-slate-200 pl-4 text-left transition-colors hover:text-slate-700"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700 text-sm">
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      className="h-9 w-9 rounded-full object-cover"
                    />
                  ) : (
                    user.name.charAt(0)
                  )}
                </div>
                <div className="text-left">
                  <div className="text-sm font-semibold text-slate-900 leading-tight">
                    {user.name}
                  </div>
                  <div className="text-xs text-slate-500">Customer</div>
                </div>
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-full z-30 mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <button
                    type="button"
                    onClick={() => selectTab("account")}
                    className="block w-full px-4 py-3 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Manage Account
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTab("profile")}
                    className="block w-full px-4 py-3 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Preferences
                  </button>
                  <div className="border-t border-slate-200 dark:border-slate-700">
                    <LogoutButton className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-rose-500 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/30" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className="mx-auto flex w-full max-w-[1800px] flex-1 flex-col p-4 sm:p-6 lg:p-8 xl:px-10 space-y-8">
          {activeTab === "entry-fee" && entryFeeAuction && (
            <EntryFeePaymentClient
              auction={{
                ...entryFeeAuction,
                listing: {
                  ...entryFeeAuction.listing,
                  images: entryFeeAuction.listing.images ?? [],
                },
              }}
              entryFeeAmount={calculateBidderEntryFee(
                entryFeeAuction.startingPrice,
              )}
              securityDepositAmount={calculateSecurityDeposit(
                entryFeeAuction.startingPrice,
              )}
              existingRegistration={
                entranceFeeRegistrations.find(
                  (entry) => entry.auctionId === entryFeeAuction.id,
                )?.registration ?? null
              }
              embedded
              onCancel={() => {
                selectTab(entryFeeReturnTab);
                router.refresh();
              }}
            />
          )}

          {activeTab === "preview" && previewAuction && (
            <div className="mx-auto w-full max-w-7xl space-y-6">
              <button
                type="button"
                onClick={() => selectTab(previewReturnTab)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowLeft size={16} />
                Back to {previewReturnLabel}
              </button>

              <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="grid lg:grid-cols-[1.4fr_0.8fr]">
                  <div className="relative min-h-72 bg-slate-100 dark:bg-slate-800 lg:min-h-[420px]">
                    {previewHeroImage ? (
                      <Image
                        src={previewHeroImage}
                        alt={previewAuction.listing.title}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-slate-400">
                        <Compass size={48} />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent p-6 pt-24 text-white sm:p-8">
                      <div className="mb-3 flex flex-wrap gap-2">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            previewAuction.status === "ACTIVE"
                              ? "bg-emerald-500 text-white"
                              : "bg-blue-600 text-white"
                          }`}
                        >
                          {previewAuction.status === "ACTIVE"
                            ? "LIVE AUCTION"
                            : previewAuction.status.replaceAll("_", " ")}
                        </span>
                        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                          {previewAuction.listing.category.icon}{" "}
                          {previewAuction.listing.category.name}
                        </span>
                      </div>
                      <h2 className="text-2xl font-bold tracking-tight sm:text-4xl">
                        {previewAuction.listing.title}
                      </h2>
                      <p className="mt-2 flex items-center gap-2 text-sm text-white/85">
                        <MapPin size={16} />
                        {[
                          previewAuction.listing.address,
                          previewAuction.listing.city,
                          previewAuction.listing.region,
                          previewAuction.listing.country,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col justify-between bg-gradient-to-br from-blue-50 to-white p-6 dark:from-slate-800 dark:to-slate-900 sm:p-8">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700 dark:text-blue-300">
                        {previewAuction.status === "ACTIVE"
                          ? `Current ${previewAuction.type === "REVERSE" ? "lowest" : "highest"} bid`
                          : previewAuction.type === "REVERSE"
                            ? "Maximum opening bid"
                            : "Starting price"}
                      </p>
                      <p className="mt-2 text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                        {Number(
                          previewAuction.currentHighestBid ||
                            previewAuction.startingPrice,
                        ).toLocaleString()}
                        <span className="ml-2 text-base font-semibold text-slate-500">
                          ETB
                        </span>
                      </p>
                      <div className="mt-6 grid grid-cols-2 gap-3">
                        <div className="rounded-2xl border border-white bg-white/80 p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                          <span className="text-xs text-slate-500">
                            Minimum increment
                          </span>
                          <p className="mt-1 font-bold text-slate-900 dark:text-white">
                            {Number(
                              previewAuction.minBidIncrement,
                            ).toLocaleString()}{" "}
                            ETB
                          </p>
                        </div>
                        <div className="rounded-2xl border border-white bg-white/80 p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
                          <span className="text-xs text-slate-500">
                            Bidding closes
                          </span>
                          <p className="mt-1 font-bold text-slate-900 dark:text-white">
                            {formatTimeLeft(previewAuction.endAt)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {previewAuction.status === "ACTIVE" &&
                    new Date(previewAuction.endAt).getTime() > now ? (
                      <form
                        onSubmit={handlePreviewBid}
                        className="mt-6 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800"
                      >
                        <label
                          htmlFor="preview-bid-amount"
                          className="text-sm font-bold text-slate-900 dark:text-white"
                        >
                          {Number(previewAuction.currentHighestBid || 0) > 0
                            ? previewAuction.type === "REVERSE"
                              ? "Lower your bid"
                              : "Increase your bid"
                            : "Place your bid"}
                        </label>
                        <div className="mt-2 flex items-center rounded-xl border border-slate-200 bg-white px-3 focus-within:border-blue-500 dark:border-slate-600 dark:bg-slate-900">
                          <input
                            id="preview-bid-amount"
                            type="number"
                            step="0.01"
                            required
                            value={previewBidAmount}
                            onChange={(event) => {
                              setPreviewBidAmount(event.target.value);
                              setPreviewBidError("");
                              setPreviewBidSuccess("");
                            }}
                            className="min-w-0 flex-1 bg-transparent py-3 text-lg font-bold text-slate-900 outline-none dark:text-white"
                            aria-describedby="preview-bid-help"
                          />
                          <span className="text-sm font-semibold text-slate-500">
                            ETB
                          </span>
                        </div>
                        <p
                          id="preview-bid-help"
                          className="mt-2 text-xs text-slate-500"
                        >
                          {previewAuction.type === "REVERSE"
                            ? "Maximum valid bid: "
                            : "Minimum valid bid: "}
                          {(
                            Number(previewAuction.currentHighestBid || 0) > 0
                              ? Number(previewAuction.currentHighestBid) +
                                (previewAuction.type === "REVERSE"
                                  ? -Number(previewAuction.minBidIncrement)
                                  : Number(previewAuction.minBidIncrement))
                              : Number(previewAuction.startingPrice)
                          ).toLocaleString()}{" "}
                          ETB · 1.5% security deposit:{" "}
                          {calculateSecurityDeposit(
                            previewAuction.startingPrice,
                          ).toLocaleString()}{" "}
                          ETB.
                          {(() => {
                            const reg = getRegistrationForAuction(
                              previewAuction.id,
                            );
                            const stage = getBidderWorkflowStage(reg);
                            if (stage === "APPROVED_TO_BID")
                              return " Your bidder registration is approved — submitting announces your bid immediately; payment is settled after the auction deadline if you win.";
                            if (stage === "ENTRY_FEE_PENDING")
                              return " Your entry-fee payment is awaiting admin verification.";
                            if (stage === "ENTRY_FEE_REJECTED")
                              return " Your entry-fee payment was rejected. Resubmit payment proof to continue.";
                            if (stage === "REGISTRATION_INCOMPLETE")
                              return " Your entry fee is approved! Complete the bidder registration form to unlock bidding.";
                            if (stage === "REGISTRATION_CORRECTION")
                              return ` Correction requested: ${reg?.correctionNote || reg?.note || "Please update your registration."}`;
                            if (stage === "REGISTRATION_PENDING")
                              return " Your bidder registration is under admin review.";
                            if (
                              stage === "REGISTRATION_REJECTED" ||
                              stage === "REGISTRATION_SUSPENDED"
                            )
                              return ` Registration ${reg?.applicationStatus?.toLowerCase()}: ${reg?.correctionNote || reg?.note || "Bidding not permitted."}`;
                            return " Pay the platform entry fee and complete bidder registration to unlock bidding.";
                          })()}
                        </p>
                        {previewBidError && (
                          <p role="alert" className="mt-2 text-xs text-rose-600">
                            {previewBidError}
                          </p>
                        )}
                        {previewBidSuccess && (
                          <p
                            role="status"
                            className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                          >
                            {previewBidSuccess}
                          </p>
                        )}
                        <button
                          type="submit"
                          disabled={isPending}
                          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-wait disabled:opacity-70"
                        >
                          <Gavel size={17} />
                          {(() => {
                            if (isPending) return "Updating bid...";
                            const reg = getRegistrationForAuction(
                              previewAuction.id,
                            );
                            const stage = getBidderWorkflowStage(reg);
                            if (stage === "APPROVED_TO_BID") {
                              return Number(
                                previewAuction.currentHighestBid || 0,
                              ) > 0
                                ? previewAuction.type === "REVERSE"
                                  ? "Lower bid"
                                  : "Increase bid"
                                : "Place bid";
                            }
                            if (stage === "ENTRY_FEE_PENDING")
                              return "View Entry Fee Status (Pending)";
                            if (stage === "ENTRY_FEE_REJECTED")
                              return "Resubmit Entry Fee Payment";
                            if (stage === "REGISTRATION_INCOMPLETE")
                              return "Complete Bidder Registration";
                            if (stage === "REGISTRATION_CORRECTION")
                              return "Fix & Resubmit Registration";
                            if (stage === "REGISTRATION_PENDING")
                              return "View Application Status (Pending)";
                            if (
                              stage === "REGISTRATION_REJECTED" ||
                              stage === "REGISTRATION_SUSPENDED"
                            )
                              return "View Registration Status";
                            return "Pay Entry Fee to Bid";
                          })()}
                        </button>
                      </form>
                    ) : (
                      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {previewAuction.status === "SCHEDULED"
                          ? "This auction has not started yet. You can review the listing and return when bidding opens."
                          : "Bidding is closed for this auction."}
                      </div>
                    )}
                  </div>
                </div>

                {previewImages.length > 1 && (
                    <div className="border-t border-slate-100 p-4 dark:border-slate-800 sm:p-6">
                      <div
                        aria-label="Listing photos; scroll horizontally to see more"
                        className="flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-3 [scrollbar-color:#94a3b8_transparent] [scrollbar-width:thin] dark:[scrollbar-color:#475569_transparent]"
                      >
                        {previewImages.map((image, index) => (
                          <button
                            key={image.id || image.url}
                            type="button"
                            onClick={() =>
                              setSelectedPreviewImageUrl(image.url)
                            }
                            aria-label={`Show listing photo ${index + 1}`}
                            aria-pressed={previewHeroImage === image.url}
                            className={`relative h-20 w-28 shrink-0 snap-start overflow-hidden rounded-xl bg-slate-100 transition dark:bg-slate-800 ${
                              previewHeroImage === image.url
                                ? "ring-2 ring-blue-600 ring-offset-2 dark:ring-offset-slate-900"
                                : "ring-1 ring-slate-200 hover:ring-2 hover:ring-blue-400 dark:ring-slate-700"
                            }`}
                          >
                            <Image
                              src={image.url}
                              alt={`${previewAuction.listing.title} photo ${index + 1}`}
                              fill
                              unoptimized
                              sizes="112px"
                              className="object-cover"
                            />
                          </button>
                        ))}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {previewImages.length} photos · Scroll horizontally or
                        select a photo to view it
                      </p>
                    </div>
                  )}
              </section>

              <div className="grid gap-6 lg:grid-cols-[1.5fr_0.8fr]">
                <div className="space-y-6">
                  <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        <FileText size={20} />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                          About this listing
                        </h3>
                        <p className="text-xs text-slate-500">
                          Full description and property information
                        </p>
                      </div>
                    </div>
                    <div className="mt-5">
                      <ExpandableDescription
                        text={previewAuction.listing.description || ""}
                        textClassName="whitespace-pre-wrap text-sm leading-7 text-slate-600 dark:text-slate-300"
                      />
                    </div>

                    <AuctionNoticeRules headingLevel="h4" />

                    {previewAuction.listing.features &&
                      previewAuction.listing.features.length > 0 && (
                        <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            Key features
                          </h4>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {previewAuction.listing.features.map((feature) => (
                              <span
                                key={feature}
                                className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200"
                              >
                                {feature}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                    {previewAuction.listing.attributes &&
                      Object.keys(previewAuction.listing.attributes).length >
                        0 && (
                        <dl className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 dark:border-slate-800">
                          {Object.entries(
                            previewAuction.listing.attributes,
                          ).map(([name, value]) => (
                            <div
                              key={name}
                              className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800"
                            >
                              <dt className="text-xs text-slate-500">
                                {name.replaceAll(/([A-Z])/g, " $1")}
                              </dt>
                              <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                                {typeof value === "string" ||
                                typeof value === "number" ||
                                typeof value === "boolean"
                                  ? String(value)
                                  : JSON.stringify(value)}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                  </section>

                  <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-violet-50 p-2.5 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
                        <CalendarDays size={20} />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                          Auction information
                        </h3>
                        <p className="text-xs text-slate-500">
                          Important dates and bidding terms
                        </p>
                      </div>
                    </div>
                    <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                        <dt className="text-xs text-slate-500">Auction starts</dt>
                        <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                          {new Date(previewAuction.startAt).toLocaleString()}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                        <dt className="text-xs text-slate-500">Auction ends</dt>
                        <dd className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                          {new Date(previewAuction.endAt).toLocaleString()}
                        </dd>
                      </div>
                      {previewAuction.listing.condition && (
                        <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                          <dt className="text-xs text-slate-500">
                            Listing condition
                          </dt>
                          <dd className="mt-1 text-sm font-semibold capitalize text-slate-900 dark:text-white">
                            {previewAuction.listing.condition
                              .replaceAll("_", " ")
                              .toLowerCase()}
                          </dd>
                        </div>
                      )}
                    </dl>
                    {previewAuction.listing.videoUrl && (
                      <a
                        href={previewAuction.listing.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300"
                      >
                        <ExternalLink size={16} />
                        View listing video
                      </a>
                    )}
                  </section>
                </div>

                <div className="space-y-6">
                  <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Seller
                    </h3>
                    <div className="mt-4 flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        {(
                          previewAuction.listing.seller?.sellerProfile
                            ?.businessName ||
                          previewAuction.listing.seller?.name ||
                          "S"
                        )
                          .charAt(0)
                          .toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {previewAuction.listing.seller?.sellerProfile
                            ?.businessName ||
                            previewAuction.listing.seller?.name ||
                            "Verified seller"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {previewAuction.listing.seller?.sellerProfile
                            ?.status === "APPROVED"
                            ? "Identity verified"
                            : "Marketplace seller"}
                        </p>
                      </div>
                    </div>
                  </section>

                  <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          Recent bids
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          Approved bids only
                        </p>
                      </div>
                      <Gavel className="text-blue-600" size={19} />
                    </div>
                    {previewAuction.bids?.length ? (
                      <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                        {previewAuction.bids.map((bid, index) => (
                          <div
                            key={bid.id}
                            className="flex items-center justify-between gap-3 py-3"
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                {index + 1}
                              </span>
                              <div>
                                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                  {Number(bid.amount).toLocaleString()} ETB
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {new Date(bid.createdAt).toLocaleString()}
                                </p>
                              </div>
                            </div>
                            {index === 0 && (
                              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                Highest
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800">
                        No approved bids yet. Be the first to participate.
                      </p>
                    )}
                  </section>

                  <p className="flex items-start gap-2 rounded-2xl bg-slate-100 p-4 text-xs leading-5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <ShieldCheck
                      size={16}
                      className="mt-0.5 shrink-0 text-emerald-600"
                    />
                    Your bid is only added to the auction after payment
                    evidence is reviewed and approved.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════ TAB 1: DASHBOARD HOME ══════════════════ */}
          {activeTab === "dashboard" && (
            <div className="space-y-6">
              {/* Welcome Banner Row (Matching Screenshot) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <User size={26} />
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">
                        Welcome back, {user.name}!
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Here&apos;s what&apos;s happening with your auction
                        account today.
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-3 border-t border-slate-100">
                    <span className="flex items-center gap-1.5 text-emerald-600 font-medium">
                      <ShieldCheck size={16} /> Verified Buyer
                    </span>
                    <span>•</span>
                    <span>Role: Buyer / Bidder</span>
                    <span>•</span>
                    <span>Account Active</span>
                  </div>
                </div>

                {/* Banner Card: Your Next Bidding Opportunity */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 p-5 text-white shadow-sm flex flex-col justify-between">
                  <div>
                    <span className="inline-block rounded-md bg-blue-500/20 px-2.5 py-1 text-xs font-semibold text-blue-300">
                      Marketplace Spotlight
                    </span>
                    <h3 className="mt-2 text-lg font-bold">
                      Your Next Bidding Opportunity
                    </h3>
                    <p className="mt-1 text-xs text-slate-300">
                      Explore verified real estate and asset listings with live
                      bidding.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab("browse")}
                    className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-blue-500 transition-colors"
                  >
                    Browse Auctions <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {/* 4 Stat Cards (Matching Screenshot) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {/* Active Bids */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <Gavel size={20} />
                    </div>
                    <button
                      onClick={() => setActiveTab("bids")}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5"
                    >
                      View all &rarr;
                    </button>
                  </div>
                  <div className="mt-3">
                    <div className="text-xs font-medium text-slate-500">
                      Active Bids
                    </div>
                    <div className="text-xl font-bold text-slate-900 mt-1">
                      {myBids.filter((b) => b.auction?.status === "ACTIVE")
                        .length || 5}
                    </div>
                  </div>
                </div>

                {/* Won Auctions */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                      <Award size={20} />
                    </div>
                    <button
                      onClick={() => setActiveTab("won")}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5"
                    >
                      View all &rarr;
                    </button>
                  </div>
                  <div className="mt-3">
                    <div className="text-xs font-medium text-slate-500">
                      Won Auctions
                    </div>
                    <div className="text-xl font-bold text-slate-900 mt-1">
                      {wonAuctions.length || 2}
                    </div>
                  </div>
                </div>

                {/* Total Spent */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                      <DollarSign size={20} />
                    </div>
                    <button
                      onClick={() => setActiveTab("payments")}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5"
                    >
                      View all &rarr;
                    </button>
                  </div>
                  <div className="mt-3">
                    <div className="text-xs font-medium text-slate-500">
                      Total Spent
                    </div>
                    <div className="text-xl font-bold text-slate-900 mt-1">
                      {totalSpent.toLocaleString()} ETB
                    </div>
                  </div>
                </div>

                {/* Watchlist */}
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Bookmark size={20} />
                    </div>
                    <button
                      onClick={() => setActiveTab("watchlist")}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-0.5"
                    >
                      View all &rarr;
                    </button>
                  </div>
                  <div className="mt-3">
                    <div className="text-xs font-medium text-slate-500">
                      Watchlist
                    </div>
                    <div className="text-xl font-bold text-slate-900 mt-1">
                      {watchedIds.size}
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Auctions Section */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900">
                      Live Auctions
                    </h3>
                    <span className="flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white shadow">
                      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                      Live Now
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedStatus("ACTIVE");
                      setActiveTab("browse");
                    }}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    View All
                  </button>
                </div>

                <div className="space-y-3">
                  {auctions
                    .filter((a) => a.status === "ACTIVE")
                    .slice(0, 6)
                    .map((auc) => (
                      <div
                        key={auc.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-100 p-3 hover:border-slate-200 transition-colors"
                      >
                        <div className="flex items-center gap-3.5">
                          <img
                            src={
                              auc.listing.images?.[0]?.url ||
                              "https://images.unsplash.com/photo-1594502184342-2e12f877aa73?auto=format&fit=crop&w=300&q=80"
                            }
                            alt={auc.listing.title}
                            className="h-14 w-20 rounded-lg object-cover"
                          />
                          <div>
                            <h4 className="font-semibold text-slate-900 text-sm">
                              {auc.listing.title}
                            </h4>
                            <p className="text-xs text-slate-500">
                              {auc.listing.category.name} • {auc.listing.city}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-6 text-xs">
                          <div>
                            <span className="text-slate-400 block">
                              Current Bid
                            </span>
                            <span className="font-bold text-slate-900">
                              {Number(
                                auc.currentHighestBid || auc.startingPrice,
                              ).toLocaleString()}{" "}
                              ETB
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">
                              Ends in
                            </span>
                            <span className="font-medium text-emerald-600 flex items-center gap-1">
                              <Clock size={12} />
                              {formatTimeLeft(auc.endAt)}
                            </span>
                          </div>
                          <button
                            onClick={() => handleBidNowClick(auc.id)}
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Bid Now
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* Upcoming Auctions Section (Matching Screenshot) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-slate-900">
                    Upcoming Auctions
                  </h3>
                  <button
                    onClick={() => {
                      setSelectedStatus("SCHEDULED");
                      setActiveTab("browse");
                    }}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    View All
                  </button>
                </div>

                <div className="space-y-3">
                  {upcomingAuctions.slice(0, 3).map((auc) => (
                    <div
                      key={auc.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-100 p-3 hover:border-slate-200 transition-colors"
                    >
                      <div className="flex items-center gap-3.5">
                        <img
                          src={
                            auc.listing.images?.[0]?.url ||
                            "https://images.unsplash.com/photo-1594502184342-2e12f877aa73?auto=format&fit=crop&w=300&q=80"
                          }
                          alt={auc.listing.title}
                          className="h-14 w-20 rounded-lg object-cover"
                        />
                        <div>
                          <h4 className="font-semibold text-slate-900 text-sm">
                            {auc.listing.title}
                          </h4>
                          <p className="text-xs text-slate-500">
                            {auc.listing.category.name} • {auc.listing.city}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-6 text-xs">
                        <div>
                          <span className="text-slate-400 block">
                            Starts in
                          </span>
                          <span className="font-medium text-slate-700 flex items-center gap-1">
                            <Clock size={12} className="text-blue-500" />
                            {formatTimeLeft(auc.startAt)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">
                            Starting from
                          </span>
                          <span className="font-bold text-slate-900">
                            {Number(auc.startingPrice).toLocaleString()} ETB
                          </span>
                        </div>
                        <button
                          onClick={() => handleBidNowClick(auc.id)}
                          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          View
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Grid: My Recent Bids (Table) & Watchlist (Cards) */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* My Recent Bids (2 cols) */}
                <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-bold text-slate-900">
                      My Recent Bids
                    </h3>
                    <button
                      onClick={() => setActiveTab("bids")}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                    >
                      View All
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-slate-400">
                          <th className="pb-3 font-semibold">Property</th>
                          <th className="pb-3 font-semibold">Current Bid</th>
                          <th className="pb-3 font-semibold">Status</th>
                          <th className="pb-3 font-semibold">End Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {auctions.slice(0, 4).map((auc, idx) => {
                          const isWinning = auc.highestBidderId === user.id;
                          const isOutbid = !isWinning && idx % 2 === 1;

                          return (
                            <tr key={auc.id} className="hover:bg-slate-50/80">
                              <td className="py-3">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={
                                      auc.listing.images?.[0]?.url ||
                                      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=200&q=80"
                                    }
                                    alt={auc.listing.title}
                                    className="h-10 w-12 rounded object-cover"
                                  />
                                  <div>
                                    <div className="font-semibold text-slate-900">
                                      {auc.listing.title}
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                      {auc.listing.category.name}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 font-bold text-slate-900">
                                {Number(
                                  auc.currentHighestBid || auc.startingPrice,
                                ).toLocaleString()}{" "}
                                ETB
                              </td>
                              <td className="py-3">
                                {isWinning ? (
                                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                                    Winning
                                  </span>
                                ) : isOutbid ? (
                                  <span className="rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700">
                                    Outbid
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                                    Active
                                  </span>
                                )}
                              </td>
                              <td className="py-3 text-slate-500">
                                {formatTimeLeft(auc.endAt)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Watchlist Quick Widget (1 col) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-bold text-slate-900">
                      Watchlist
                    </h3>
                    <button
                      onClick={() => setActiveTab("watchlist")}
                      className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                    >
                      View All
                    </button>
                  </div>

                  <div className="space-y-3">
                    {auctions.slice(0, 4).map((auc) => (
                      <div
                        key={auc.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-2.5 hover:border-slate-200"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              auc.listing.images?.[0]?.url ||
                              "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=200&q=80"
                            }
                            alt={auc.listing.title}
                            className="h-10 w-12 rounded object-cover"
                          />
                          <div>
                            <h5 className="font-semibold text-slate-900 text-xs truncate max-w-[120px]">
                              {auc.listing.title}
                            </h5>
                            <span className="font-bold text-slate-800 text-[11px]">
                              {Number(
                                auc.currentHighestBid || auc.startingPrice,
                              ).toLocaleString()}{" "}
                              ETB
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenBid(auc)}
                            className="rounded-lg bg-blue-50 px-2 py-1 text-[11px] font-semibold text-blue-600 hover:bg-blue-100"
                          >
                            Bid
                          </button>
                          <button
                            onClick={() => handleToggleWatchlist(auc.id)}
                            className="text-slate-400 hover:text-rose-500 p-1"
                          >
                            <Bookmark
                              size={14}
                              className={
                                watchedIds.has(auc.id)
                                  ? "fill-rose-500 text-rose-500"
                                  : ""
                              }
                            />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Recent Activity Feed (Matching Screenshot) */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-slate-900">
                    Recent Activity
                  </h3>
                  <button
                    onClick={() => setActiveTab("notifications")}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    View All
                  </button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                        <Gavel size={14} />
                      </div>
                      <div>
                        <span className="font-semibold text-slate-800">
                          You placed a bid on Modern Family House
                        </span>
                        <span className="text-slate-500 ml-1">
                          (320,000 ETB)
                        </span>
                      </div>
                    </div>
                    <span className="text-slate-400 text-[11px]">
                      2 hours ago
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                        <AlertCircle size={14} />
                      </div>
                      <div>
                        <span className="font-semibold text-slate-800">
                          You were outbid on Toyota Land Cruiser
                        </span>
                        <span className="text-slate-500 ml-1">
                          (42,000 ETB)
                        </span>
                      </div>
                    </div>
                    <span className="text-slate-400 text-[11px]">
                      4 hours ago
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                        <Award size={14} />
                      </div>
                      <div>
                        <span className="font-semibold text-slate-800">
                          You won the auction for Residential Land
                        </span>
                        <span className="text-slate-500 ml-1">
                          (78,000 ETB)
                        </span>
                      </div>
                    </div>
                    <span className="text-slate-400 text-[11px]">
                      1 day ago
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-xs">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                        <CheckCircle2 size={14} />
                      </div>
                      <div>
                        <span className="font-semibold text-slate-800">
                          Payment confirmed for Commercial Building
                        </span>
                        <span className="text-slate-500 ml-1">
                          (1,150,000 ETB)
                        </span>
                      </div>
                    </div>
                    <span className="text-slate-400 text-[11px]">
                      3 days ago
                    </span>
                  </div>
                </div>
              </div>

              {/* Need Help CTA Box (Matching Screenshot) */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl bg-blue-50 border border-blue-100 p-6">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                    <HelpCircle size={24} />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900">Need Help?</h4>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Our support team is ready to assist you with bidding
                      rules, escrow payments, and property verification.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setTicketMsg(null);
                    selectTab("tickets");
                  }}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow hover:bg-blue-700 transition-colors shrink-0"
                >
                  Contact Support
                </button>
              </div>
            </div>
          )}

          {/* ══════════════════ TAB 2: BROWSE AUCTIONS ══════════════════ */}
          {activeTab === "browse" && (
            <div className="space-y-6">
              {/* Filter & Search Bar */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
                <div className="flex flex-col md:flex-row items-center gap-3">
                  <div className="relative flex-1 w-full">
                    <Search
                      size={18}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    />
                    <input
                      type="text"
                      placeholder="Search by title, location (Addis Ababa, Bole, Mekelle...)"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 pl-10 pr-4 py-2.5 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/40"
                    />
                  </div>

                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full md:w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                  >
                    <option value="ALL">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    className="w-full md:w-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                  >
                    <option value="ALL">All Status</option>
                    <option value="ACTIVE">Live Auctions</option>
                    <option value="SCHEDULED">Upcoming</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>

                {/* Category Pills */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
                  <button
                    onClick={() => setSelectedCategory("ALL")}
                    className={`rounded-full px-3.5 py-1.5 font-medium transition-colors ${
                      selectedCategory === "ALL"
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                    }`}
                  >
                    All Items
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setSelectedCategory(c.slug)}
                      className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-medium transition-colors ${
                        selectedCategory === c.slug
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                      }`}
                    >
                      <span>{c.icon}</span>
                      <span>{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Auction Grid / Empty State */}
              {filteredAuctions.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center shadow-sm">
                  <Compass
                    size={40}
                    className="mx-auto text-slate-400 dark:text-slate-600 mb-3"
                  />
                  <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                    No auctions found
                  </h4>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    {searchQuery ||
                    selectedCategory !== "ALL" ||
                    selectedStatus !== "ALL"
                      ? "No live or upcoming auctions match your filters. Try clearing search filters."
                      : "There are currently no active or upcoming auctions available."}
                  </p>
                  {(searchQuery ||
                    selectedCategory !== "ALL" ||
                    selectedStatus !== "ALL") && (
                    <button
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedCategory("ALL");
                        setSelectedStatus("ALL");
                      }}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-blue-700 transition-colors"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {paginatedBrowseAuctions.map((auc) => {
                      const isLive = auc.status === "ACTIVE";
                    const isUpcoming =
                      auc.status === "SCHEDULED" ||
                      (!isLive && new Date(auc.startAt) > new Date());
                    const currentBid = Number(
                      auc.currentHighestBid || auc.startingPrice,
                    );
                    const isWatched = watchedIds.has(auc.id);

                    return (
                      <div
                        key={auc.id}
                        className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition-all hover:shadow-md"
                      >
                        <div>
                          {/* Image + Badges */}
                          <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                            <img
                              src={
                                auc.listing.images?.[0]?.url ||
                                "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80"
                              }
                              alt={auc.listing.title}
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div className="absolute left-3 top-3 flex items-center gap-2">
                              {isLive ? (
                                <span className="flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white shadow">
                                  <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                                  Live Auction
                                </span>
                              ) : isUpcoming ? (
                                <span className="rounded-md bg-blue-600 px-2.5 py-1 text-xs font-bold text-white shadow">
                                  Upcoming
                                </span>
                              ) : (
                                <span className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-bold text-white shadow">
                                  {auc.status}
                                </span>
                              )}
                            </div>

                            {/* Watchlist Bookmark Button */}
                            <button
                              onClick={() => handleToggleWatchlist(auc.id)}
                              className="absolute right-3 top-3 rounded-full bg-white/90 dark:bg-slate-900/90 p-2 text-slate-700 dark:text-slate-300 shadow backdrop-blur-sm hover:text-rose-600 transition-colors"
                            >
                              <Bookmark
                                size={16}
                                className={
                                  isWatched ? "fill-rose-500 text-rose-500" : ""
                                }
                              />
                            </button>
                          </div>

                          {/* Card Details */}
                          <div className="p-4 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-bold text-slate-900 dark:text-white text-sm line-clamp-1 flex-1">
                                {auc.listing.title}
                              </h3>
                              <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded">
                                EA-{auc.id.slice(-6).toUpperCase()}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                              <MapPin size={12} className="text-slate-400" />
                              <span>
                                {auc.listing.city}
                                {auc.listing.region ? `, ${auc.listing.region}` : ""}
                              </span>
                            </div>

                            {auc.listing.features &&
                              auc.listing.features.length > 0 && (
                                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                                  {auc.listing.features.slice(0, 3).join(" • ")}
                                </div>
                              )}

                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                              <div className="space-y-1.5 text-xs">
                                <div className="grid grid-cols-2 gap-1">
                                  <div className="flex justify-between bg-slate-50 dark:bg-slate-800/50 px-2 py-1 rounded">
                                    <span className="text-slate-500 dark:text-slate-400">Bidders:</span>
                                    <span className="font-semibold text-slate-700 dark:text-slate-300">{auc.bids?.length || 0}</span>
                                  </div>
                                  <div className="flex justify-between bg-slate-50 dark:bg-slate-800/50 px-2 py-1 rounded">
                                    <span className="text-slate-500 dark:text-slate-400">Min Increment:</span>
                                    <span className="font-semibold text-slate-700 dark:text-slate-300">{Number(auc.minBidIncrement).toLocaleString()} ETB</span>
                                  </div>
                                  <div className="flex justify-between bg-slate-50 dark:bg-slate-800/50 px-2 py-1 rounded">
                                    <span className="text-slate-500 dark:text-slate-400">Max Increment:</span>
                                    <span className="font-semibold text-slate-700 dark:text-slate-300">500,000 ETB</span>
                                  </div>
                                  <div className="flex justify-between bg-slate-50 dark:bg-slate-800/50 px-2 py-1 rounded">
                                    <span className="text-slate-500 dark:text-slate-400">Initial Price:</span>
                                    <span className="font-semibold text-slate-700 dark:text-slate-300">{Number(auc.startingPrice).toLocaleString()} ETB</span>
                                  </div>
                                </div>
                                <div className="flex justify-between bg-slate-100 dark:bg-slate-800 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700">
                                  <span className="text-slate-500 dark:text-slate-400">Remaining Time:</span>
                                  <CountdownTimer endTime={new Date(auc.endAt)} className="font-semibold text-slate-700 dark:text-slate-300" />
                                </div>
                                <div className="flex justify-between bg-slate-100 dark:bg-slate-800 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700">
                                  <span className="text-slate-500 dark:text-slate-400">End Date:</span>
                                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                                    {new Date(auc.endAt).toLocaleTimeString("en-US", {
                                      hour: "numeric",
                                      minute: "2-digit",
                                      hour12: true,
                                    })}
                                    ,{" "}
                                    {new Date(auc.endAt).toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                    })}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Card Action Buttons */}
                        <div className="px-5 pb-5 pt-0 grid grid-cols-2 gap-2">
                          <button
                            onClick={() => handleBidNowClick(auc.id)}
                            className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-center"
                          >
                            View Auction
                          </button>
                          {isLive ? (
                            <button
                              onClick={() => handleOpenBid(auc)}
                              className={`rounded-xl px-3 py-2.5 text-xs font-semibold text-white shadow transition-colors ${
                                paidFeeAuctionIds.has(auc.id)
                                  ? "bg-emerald-600 hover:bg-emerald-700"
                                  : "bg-blue-600 hover:bg-blue-700"
                              }`}
                            >
                              {(() => {
                                const stage = getBidderWorkflowStage(
                                  getRegistrationForAuction(auc.id),
                                );
                                if (stage === "APPROVED_TO_BID")
                                  return "Place Bid";
                                if (stage === "REGISTRATION_INCOMPLETE")
                                  return "Complete Registration";
                                if (stage === "REGISTRATION_CORRECTION")
                                  return "Fix Registration";
                                if (
                                  stage === "ENTRY_FEE_PENDING" ||
                                  stage === "REGISTRATION_PENDING"
                                )
                                  return "Pending Review";
                                return "Pay Entry Fee to Bid";
                              })()}
                            </button>
                          ) : (
                            <button
                              onClick={() => handleBidNowClick(auc.id)}
                              className="rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors text-center"
                            >
                              Set Reminder
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <Pagination
                  currentPage={browsePage}
                  totalPages={browseTotalPages}
                  totalItems={browseTotal}
                  pageSize={browsePageSize}
                  onPageChange={setBrowsePage}
                  onPageSizeChange={setBrowsePageSize}
                  pageSizeOptions={[6, 9, 12, 24]}
                  itemName="auctions"
                  className="mt-6 border-t border-slate-100 dark:border-slate-800 pt-4"
                />
              </>
            )}
            </div>
          )}

          {/* ══════════════════ TAB 3: MY BIDS ══════════════════ */}
          {activeTab === "bids" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  My Active & Past Bids
                </h2>
                <p className="text-xs text-slate-500">
                  Real-time status of all auctions where you have participated.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400">
                      <th className="pb-3 font-semibold">Auction Item</th>
                      <th className="pb-3 font-semibold">
                        Current Highest Bid
                      </th>
                      <th className="pb-3 font-semibold">Status</th>
                      <th className="pb-3 font-semibold">Time Remaining</th>
                      <th className="pb-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedBids.map((auc) => {
                      const isWinning = auc.highestBidderId === user.id;
                      const isLive = auc.status === "ACTIVE";

                      return (
                        <tr key={auc.id} className="hover:bg-slate-50/80">
                          <td className="py-4">
                            <div className="flex items-center gap-3.5">
                              <img
                                src={
                                  auc.listing.images?.[0]?.url ||
                                  "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=200&q=80"
                                }
                                alt={auc.listing.title}
                                className="h-12 w-16 rounded-lg object-cover"
                              />
                              <div>
                                <div className="font-semibold text-slate-900 text-sm">
                                  {auc.listing.title}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {auc.listing.city} •{" "}
                                  {auc.listing.category.name}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-4">
                            <div className="font-bold text-slate-900 text-sm">
                              {Number(
                                auc.currentHighestBid || auc.startingPrice,
                              ).toLocaleString()}{" "}
                              ETB
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Increment: +
                              {Number(auc.minBidIncrement).toLocaleString()} ETB
                            </div>
                          </td>
                          <td className="py-4">
                            {isWinning ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                                <Check size={12} /> Winning Bidder
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                                <AlertCircle size={12} /> Outbid
                              </span>
                            )}
                          </td>
                          <td className="py-4 text-slate-600">
                            <span className="flex items-center gap-1 font-medium">
                              <Clock size={13} className="text-blue-500" />
                              {formatTimeLeft(auc.endAt)}
                            </span>
                          </td>
                          <td className="py-4 text-right">
                            {isLive && (
                              <button
                                onClick={() => handleOpenBid(auc)}
                                className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow hover:bg-blue-700"
                              >
                                Increase Bid
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={bidsPage}
                totalPages={bidsTotalPages}
                totalItems={bidsTotal}
                pageSize={bidsPageSize}
                onPageChange={setBidsPage}
                onPageSizeChange={setBidsPageSize}
                pageSizeOptions={[5, 10, 20]}
                itemName="bids"
                className="pt-2 border-t border-slate-100"
              />
            </div>
          )}

          {/* ══════════════════ TAB 4: WON AUCTIONS ══════════════════ */}
          {activeTab === "won" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Won Auctions & Settlement
                  </h2>
                  <p className="text-xs text-slate-500">
                    Auctions you have won. Deposit earnest money within the
                    deadline to complete conveyance.
                  </p>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                  {paginatedWonAuctions.map((res) => (
                    <div
                      key={res.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
                    >
                      <div className="flex items-center gap-4">
                        <img
                          src={
                            res.auction.listing.images?.[0]?.url ||
                            "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=400&q=80"
                          }
                          alt={res.auction.listing.title}
                          className="h-16 w-20 rounded-xl object-cover"
                        />
                        <div>
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                            Won Auction
                          </span>
                          <h4 className="mt-1 font-bold text-slate-900 text-sm">
                            {res.auction.listing.title}
                          </h4>
                          <span className="text-xs text-slate-400">
                            {res.auction.listing.city}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                        <div>
                          <span className="text-slate-400 block">
                            Winning Amount
                          </span>
                          <span className="font-bold text-slate-900 text-sm">
                            {Number(res.winningAmount).toLocaleString()} ETB
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">
                            Earnest Deposit Due
                          </span>
                          <span className="font-bold text-blue-600 text-sm">
                            {Number(res.depositDue).toLocaleString()} ETB
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 text-xs">
                        <span className="text-slate-500">
                          Status:{" "}
                          <strong
                            className={
                              res.isSettled
                                ? "text-emerald-600"
                                : "text-amber-600"
                            }
                          >
                            {res.isSettled
                              ? "Settled & Verified"
                              : "Deposit Pending"}
                          </strong>
                        </span>

                        {!res.isSettled ? (
                          <button
                            onClick={() => {
                              setPayingResult(res);
                              setPaymentMsg(null);
                            }}
                            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-blue-700"
                          >
                            Submit Payment Proof
                          </button>
                        ) : (
                          <span className="flex items-center gap-1 font-semibold text-emerald-600">
                            <CheckCircle2 size={15} /> Fully Cleared
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <Pagination
                  currentPage={wonPage}
                  totalPages={wonTotalPages}
                  totalItems={wonTotal}
                  pageSize={wonPageSize}
                  onPageChange={setWonPage}
                  onPageSizeChange={setWonPageSize}
                  pageSizeOptions={[6, 12, 24]}
                  itemName="won auctions"
                  className="mt-6 pt-4 border-t border-slate-100"
                />
              </div>
            </div>
          )}

          {/* ══════════════════ TAB 5: WATCHLIST ══════════════════ */}
          {activeTab === "watchlist" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Saved Watchlist
                  </h2>
                  <p className="text-xs text-slate-500">
                    Auctions you have bookmarked for real-time tracking.
                  </p>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {paginatedWatchlist.map((auc) => (
                      <div
                        key={auc.id}
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm flex flex-col justify-between"
                      >
                        <div className="flex items-center gap-3.5">
                          <img
                            src={
                              auc.listing.images?.[0]?.url ||
                              "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=300&q=80"
                            }
                            alt={auc.listing.title}
                            className="h-14 w-16 rounded-xl object-cover"
                          />
                          <div>
                            <h4 className="font-bold text-slate-900 text-sm line-clamp-1">
                              {auc.listing.title}
                            </h4>
                            <div className="text-xs text-slate-500">
                              {auc.listing.city}
                            </div>
                            <div className="font-bold text-blue-600 text-sm mt-1">
                              {Number(
                                auc.currentHighestBid || auc.startingPrice,
                              ).toLocaleString()}{" "}
                              ETB
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                          <button
                            onClick={() => handleToggleWatchlist(auc.id)}
                            className="text-rose-500 hover:text-rose-600 font-semibold"
                          >
                            Remove
                          </button>
                          <button
                            onClick={() => handleOpenBid(auc)}
                            className="rounded-lg bg-blue-600 px-3.5 py-1.5 font-semibold text-white hover:bg-blue-700"
                          >
                            Place Bid
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
                <Pagination
                  currentPage={watchlistPage}
                  totalPages={watchlistTotalPages}
                  totalItems={watchlistTotal}
                  pageSize={watchlistPageSize}
                  onPageChange={setWatchlistPage}
                  onPageSizeChange={setWatchlistPageSize}
                  pageSizeOptions={[6, 12, 24]}
                  itemName="saved auctions"
                  className="mt-6 pt-4 border-t border-slate-100"
                />
              </div>
            </div>
          )}

          {/* ══════════════════ TAB 6: PAYMENTS ══════════════════ */}
          {activeTab === "payments" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Payment & Escrow Transactions
                  </h2>
                  <p className="text-xs text-slate-500">
                    Track earnest deposits, verified transactions, and receipts.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-400">
                      <th className="pb-3 font-semibold">Reference</th>
                      <th className="pb-3 font-semibold">Auction</th>
                      <th className="pb-3 font-semibold">Amount</th>
                      <th className="pb-3 font-semibold">Method</th>
                      <th className="pb-3 font-semibold">Status</th>
                      <th className="pb-3 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {paginatedPayments.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-3 font-mono text-slate-700 font-semibold">
                          {p.transactionRef || "N/A"}
                        </td>
                        <td className="py-3 font-semibold text-slate-900">
                          {p.auctionResult?.auction?.listing?.title ||
                            "Property Settlement"}
                        </td>
                        <td className="py-3 font-bold text-slate-900">
                          {Number(p.amount).toLocaleString()} ETB
                        </td>
                        <td className="py-3 text-slate-600">{p.method}</td>
                        <td className="py-3">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              p.status === "PAID"
                                ? "bg-emerald-50 text-emerald-700"
                                : p.status === "PENDING"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3 text-slate-400">
                          {p.createdAt
                            ? new Date(p.createdAt).toLocaleDateString()
                            : "N/A"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={paymentsPage}
                totalPages={paymentsTotalPages}
                totalItems={paymentsTotal}
                pageSize={paymentsPageSize}
                onPageChange={setPaymentsPage}
                onPageSizeChange={setPaymentsPageSize}
                pageSizeOptions={[5, 10, 20]}
                itemName="payments"
                className="pt-2 border-t border-slate-100"
              />
            </div>
          )}

          {/* ══════════════════ TAB 7: TICKETS / COMPLAINTS ══════════════════ */}
          {activeTab === "tickets" && (
            <div className="mx-auto w-full max-w-4xl space-y-6">
              <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
                <div className="mb-6 flex items-center gap-3 border-b border-slate-100 pb-5 dark:border-slate-800">
                  <div className="rounded-xl bg-cyan-50 p-2.5 text-cyan-600 dark:bg-cyan-950/50 dark:text-cyan-300">
                    <MessageSquareWarning size={22} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-cyan-600 dark:text-cyan-300">
                      File Support Ticket / Complaint
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Tell us what happened and our support team will review
                      your request.
                    </p>
                  </div>
                </div>

                {ticketMsg && (
                  <div
                    role={ticketMsg.error ? "alert" : "status"}
                    className={`mb-5 rounded-xl p-3 text-sm ${
                      ticketMsg.error
                        ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                        : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                    }`}
                  >
                    {ticketMsg.error || ticketMsg.success}
                  </div>
                )}

                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    const formData = new FormData(event.currentTarget);
                    startTransition(async () => {
                      const result = await submitComplaintTicketAction(formData);
                      if (result.success) {
                        setTicketMsg({ success: result.message });
                        router.refresh();
                      } else {
                        setTicketMsg({ error: result.error });
                      }
                    });
                  }}
                  className="space-y-5"
                >
                  <div>
                    <label
                      htmlFor="support-ticket-type"
                      className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Ticket Type
                    </label>
                    <select
                      id="support-ticket-type"
                      name="type"
                      required
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    >
                      <option value="COMPLAINT">Seller / Listing Complaint</option>
                      <option value="DISPUTE">Escrow / Payment Dispute</option>
                      <option value="SUPPORT">
                        General Inquiry / Bidding Help
                      </option>
                      <option value="PROBLEM_REPORT">
                        Platform Bug / Problem Report
                      </option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="support-ticket-subject"
                      className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Subject
                    </label>
                    <input
                      id="support-ticket-subject"
                      name="subject"
                      placeholder="Summary of issue"
                      required
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="support-ticket-description"
                      className="mb-2 block text-sm font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Detailed Description
                    </label>
                    <textarea
                      id="support-ticket-description"
                      name="description"
                      rows={5}
                      placeholder="Provide all facts and relevant information..."
                      required
                      className="w-full resize-y rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/15 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                  </div>

                  <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => {
                        setTicketMsg(null);
                        selectTab("dashboard");
                      }}
                      className="flex-1 rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isPending}
                      className="flex-1 rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-cyan-600 disabled:cursor-wait disabled:opacity-60"
                    >
                      {isPending ? "Submitting..." : "Submit Ticket"}
                    </button>
                  </div>
                </form>
              </section>

              <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Your Support Tickets
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Track submitted complaints and support requests.
                  </p>
                </div>
                {paginatedTickets.map((t) => (
                  <div
                    key={t.id}
                    className="space-y-2 rounded-xl border border-slate-200 p-4 text-sm transition-colors hover:border-slate-300 dark:border-slate-700 dark:hover:border-slate-600"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-blue-600">
                          {t.number}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {t.type}
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {t.subject}
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-bold ${
                          t.status === "RESOLVED"
                            ? "bg-emerald-50 text-emerald-700"
                            : t.status === "UNDER_INVESTIGATION"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{t.description}</p>
                    {t.resolution && (
                      <div className="mt-2 rounded-lg bg-emerald-50 p-2.5 text-emerald-800">
                        <strong>Admin Resolution:</strong> {t.resolution}
                      </div>
                    )}
                  </div>
                ))}
              </section>
              <Pagination
                currentPage={ticketsPage}
                totalPages={ticketsTotalPages}
                totalItems={ticketsTotal}
                pageSize={ticketsPageSize}
                onPageChange={setTicketsPage}
                onPageSizeChange={setTicketsPageSize}
                pageSizeOptions={[5, 10, 20]}
                itemName="tickets"
                className="mt-6 pt-4 border-t border-slate-100"
              />
            </div>
          )}

          {activeTab === "account" && (
            <AccountManagement
              name={user.name}
              email={user.email}
              phone={user.phone}
              avatarUrl={user.avatarUrl}
              isGoogleOnly={isGoogleOnlyAccount}
            />
          )}

          {/* ══════════════════ TAB 8: BUYER PREFERENCES ══════════════════ */}
          {activeTab === "profile" && (
            <div className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Buyer Preferences
                </h2>
                <p className="text-xs text-slate-500">
                  Set the address and location you prefer for auction searches.
                </p>
              </div>

              {profileMsg && (
                <div
                  className={`rounded-xl p-3 text-xs ${
                    profileMsg.error
                      ? "bg-rose-50 text-rose-700"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {profileMsg.error || profileMsg.success}
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const formData = new FormData(e.currentTarget);
                  startTransition(async () => {
                    const res = await updateBuyerProfileAction(formData);
                    if (res.success) setProfileMsg({ success: res.message });
                    else setProfileMsg({ error: res.error });
                  });
                }}
                className="space-y-4 text-xs"
              >
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Primary Address
                  </label>
                  <input
                    name="address"
                    defaultValue={user.buyerProfile?.address || ""}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 outline-none focus:border-blue-600 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Preferred Location Filter
                  </label>
                  <input
                    name="preferredLocation"
                    defaultValue={user.buyerProfile?.preferredLocation || ""}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 outline-none focus:border-blue-600 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow hover:bg-blue-700 disabled:opacity-50"
                >
                  Save Profile Changes
                </button>
              </form>
            </div>
          )}

          {/* ══════════════════ TAB 9: NOTIFICATIONS ══════════════════ */}
          {activeTab === "notifications" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Notification Center
                  </h2>
                  <p className="text-xs text-slate-500">
                    Real-time alerts for bids, outbid events, won auctions, and
                    settlements.
                  </p>
                </div>
                {unreadNotifsCount > 0 && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      startTransition(async () => {
                        await markAllNotificationsReadAction();
                        router.refresh();
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"
                  >
                    <CheckCircle2 size={14} /> Mark all as read ({unreadNotifsCount})
                  </button>
                )}
              </div>

              {notifications.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center">
                  <Bell className="mx-auto mb-2 text-slate-400" size={24} />
                  <p className="text-sm font-semibold text-slate-700">
                    You&apos;re all caught up
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    New bid, outbid, and settlement alerts will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                {paginatedNotifications.map((n) => (
                  <div
                    key={n.id}
                    className={`flex items-start justify-between rounded-xl p-4 text-xs transition-colors ${
                      n.readAt
                        ? "bg-slate-50 border border-slate-100"
                        : "bg-blue-50/60 border border-blue-100"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-white mt-0.5">
                        <Bell size={14} />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">
                          {n.title}
                        </h4>
                        <p className="mt-1 text-slate-600">{n.body}</p>
                        <span className="mt-2 block text-[10px] text-slate-400">
                          {new Date(n.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="ml-4 flex shrink-0 flex-col items-end gap-2">
                      {!n.readAt && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            startTransition(async () => {
                              await markNotificationReadAction(n.id);
                            });
                          }}
                          className="rounded-lg bg-blue-600 px-3 py-1 font-semibold text-white text-[11px] hover:bg-blue-700 disabled:opacity-50"
                        >
                          Mark Read
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (
                            !window.confirm(
                              "Delete this notification? This will not delete the inquiry or other users’ copies.",
                            )
                          )
                            return;
                          startTransition(async () => {
                            await deleteNotificationAction(n.id);
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1 font-semibold text-rose-700 text-[11px] hover:bg-rose-50 disabled:opacity-50"
                        aria-label={`Delete notification: ${n.title}`}
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    </div>
                  </div>
                ))}
                </div>
              )}
              <Pagination
                currentPage={notifsPage}
                totalPages={notifsTotalPages}
                totalItems={notifsTotal}
                pageSize={notifsPageSize}
                onPageChange={setNotifsPage}
                onPageSizeChange={setNotifsPageSize}
                pageSizeOptions={[5, 10, 20]}
                itemName="notifications"
                className="mt-6 pt-4 border-t border-slate-100"
              />
            </div>
          )}
        </main>
      </div>

      {/* ─────────────────── MODAL: SUBMIT PAYMENT ─────────────────── */}
      {payingResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-5 animate-in fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 font-bold text-blue-600">
                <CreditCard size={20} />
                <span>Submit Escrow Payment Proof</span>
              </div>
              <button
                onClick={() => setPayingResult(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={20} />
              </button>
            </div>

            <div className="rounded-xl bg-blue-50 p-4 text-xs space-y-1">
              <span className="text-blue-600 font-bold block">
                {payingResult.auction.listing.title}
              </span>
              <div className="flex justify-between text-slate-700">
                <span>Earnest Deposit Due:</span>
                <span className="font-bold">
                  {Number(payingResult.depositDue).toLocaleString()} ETB
                </span>
              </div>
            </div>

            {paymentMsg && (
              <div
                className={`rounded-xl p-3 text-xs ${
                  paymentMsg.error
                    ? "bg-rose-50 text-rose-700"
                    : "bg-emerald-50 text-emerald-700"
                }`}
              >
                {paymentMsg.error || paymentMsg.success}
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                formData.append("auctionResultId", payingResult.id);
                startTransition(async () => {
                  const res = await submitPaymentAction(formData);
                  if (res.success) {
                    setPaymentMsg({ success: res.message });
                    setTimeout(() => setPayingResult(null), 1800);
                  } else {
                    setPaymentMsg({ error: res.error });
                  }
                });
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Payment Method
                </label>
                <select
                  name="method"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                >
                  <option value="BANK_TRANSFER">Bank Wire / CBE / Awash</option>
                  <option value="CARD">Debit / Credit Card</option>
                  <option value="ESCROW_WALLET">Escrow Digital Wallet</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Transaction Reference / Swift No.
                </label>
                <input
                  name="transactionRef"
                  placeholder="e.g. CBE-TX-99882201"
                  required
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Receipt Document URL (Optional)
                </label>
                <input
                  name="receiptUrl"
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingResult(null)}
                  className="flex-1 rounded-xl border border-slate-200 py-3 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex-1 rounded-xl bg-blue-600 py-3 font-bold text-white shadow hover:bg-blue-700 disabled:opacity-50"
                >
                  {isPending ? "Submitting..." : "Submit Deposit Proof"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BidderStatusDialog
        isOpen={Boolean(approvedPopupAuction)}
        variant="approved"
        auctionTitle={approvedPopupAuction?.title}
        onClose={() => {
          if (approvedPopupAuction) {
            void markApprovalDialogSeenAction(
              approvedPopupAuction.registrationId,
            );
          }
          setApprovedPopupAuction(null);
        }}
        onAction={() => {
          if (approvedPopupAuction) {
            void markApprovalDialogSeenAction(
              approvedPopupAuction.registrationId,
            );
          }
          setApprovedPopupAuction(null);
          document.getElementById("preview-bid-amount")?.focus();
        }}
        actionLabel="Start Bidding"
      />

      {bidPlacedPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dashboard-bid-response-title"
        >
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="relative bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 px-6 pb-6 pt-7 text-center text-white">
              <button
                type="button"
                onClick={() => setBidPlacedPopup(null)}
                aria-label="Close dialog"
                className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
              >
                <X size={18} />
              </button>
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 ring-4 ring-white/25">
                <CheckCircle2 size={30} className="text-white" />
              </div>
              <h3
                id="dashboard-bid-response-title"
                className="text-xl font-extrabold"
              >
                Bid Submitted!
              </h3>
              <p className="mt-1 text-sm font-semibold text-emerald-100">
                {bidPlacedPopup.title} · {bidPlacedPopup.amount.toLocaleString()} ETB
              </p>
            </div>

            <div className="space-y-5 p-6 text-center">
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {bidPlacedPopup.message}
              </p>
              <button
                type="button"
                onClick={() => setBidPlacedPopup(null)}
                className="w-full rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-700"
              >
                OK, Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
