"use client";

import { useEffect, useState, useTransition } from "react";
import {
  LayoutDashboard,
  PackagePlus,
  Gavel,
  ShieldCheck,
  Bell,
  Users,
  Award,
  Clock,
  MapPin,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  X,
  ExternalLink,
  Send,
  DollarSign,
  Plus,
  FileText,
  Upload,
  Calendar,
  Eye,
  Check,
  Menu,
  Trash2,
  UserRound,
  Edit,
  BarChart3,
  CalendarDays,
  ChevronDown,
  Clock3,
  UserCheck,
  WalletCards,
  Zap,
} from "lucide-react";
import { ETHomeLogo } from "./ethome-brand";
import { LogoutButton } from "./logout-button";
import { PaymentMethodDialog } from "./payment-method-dialog";
import { WorkflowSuccessDialog } from "./workflow-success-dialog";
import { AnimatedInput } from "./animated-input";
import {
  replyToBuyerInquiryAction,
} from "@/app/actions/seller";
import {
  deleteNotificationAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/app/actions/buyer";
import { ListingWizard } from "./listing-wizard";
import { ManageAuctionsPanel } from "./manage-auctions-panel";
import { Pagination } from "./pagination";
import { CountdownTimer } from "./countdown-timer";
import {
  listingStatusMeta,
  TONE_CLASS,
} from "@/lib/status-labels";
import { AccountManagement } from "@/components/account-management";
import {
  deleteListingAction,
  updateListingAction,
} from "@/app/actions/listing";
import { useRouter } from "next/navigation";

type SellerUser = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  [key: string]: unknown;
};

function getInquiryTicketId(notification: Notification) {
  if (notification.type !== "AUCTION_INQUIRY" || !notification.link)
    return null;
  try {
    return new URL(
      notification.link,
      "https://notifications.invalid",
    ).searchParams.get("inquiryId");
  } catch {
    return null;
  }
}

type SellerProfile = {
  status?: string;
  nationalIdNumber?: string;
  businessName?: string;
  taxId?: string;
  address?: string;
  idDocumentUrl?: string;
  [key: string]: unknown;
};

type ListingCategory = {
  id?: string;
  name?: string;
  slug?: string;
  [key: string]: unknown;
};

type ListingImage = {
  url?: string;
  [key: string]: unknown;
};

type Listing = {
  id: string;
  title: string;
  description?: string;
  city?: string;
  region?: string;
  status?: string;
  rejectionReason?: string | null;
  category?: ListingCategory;
  images?: ListingImage[];
  _count?: { auctions: number };
  [key: string]: unknown;
};

type Bid = {
  id: string;
  auctionId?: string;
  bidderId: string;
  amount: number | string;
  status: string;
  approvedAt?: string | null;
  createdAt: string;
  bidder?: {
    id: string;
    name: string;
    email: string;
    role: string;
    status: string;
  };
  payment?: {
    id: string;
    amount: number | string;
    currency: string;
    method: string;
    status: string;
    transactionRef?: string | null;
    createdAt: string;
    verifiedAt?: string | null;
    rejectionReason?: string | null;
    receiptUrl?: string | null;
    bankReferenceUrl?: string | null;
  } | null;
};

type Auction = {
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
  entryFees?: Array<{
    status: string;
    amount: number | string;
    currency: string;
  }>;
  bids?: Bid[];
  listing?: {
    id?: string;
    title?: string;
    description?: string;
    status?: string;
    city?: string;
    region?: string;
    category?: ListingCategory;
    images?: ListingImage[];
    [key: string]: unknown;
  };
  result?: {
    winningAmount?: number | string;
    depositDue?: number | string;
    isSettled?: boolean;
    reserveMet?: boolean;
    winnerReviewStatus?: "PENDING" | "APPROVED" | "REJECTED" | "NOT_REQUIRED";
    winningBidder?: { name: string };
    [key: string]: unknown;
  };
  startAt?: string;
  endAt?: string;
  [key: string]: unknown;
};

type Category = {
  id: string;
  name: string;
  slug?: string;
  [key: string]: unknown;
};

type Notification = {
  id: string;
  type?: string;
  title: string;
  body: string;
  link?: string | null;
  createdAt: string;
  readAt?: string | null;
};

export function ProviderDashboardClient({
  user,
  isGoogleOnlyAccount,
  sellerProfile,
  listings,
  auctions,
  categories,
  notifications,
  initialTab,
}: {
  user: SellerUser;
  isGoogleOnlyAccount: boolean;
  sellerProfile: SellerProfile | null;
  listings: Listing[];
  auctions: Auction[];
  categories: Category[];
  notifications: Notification[];
  initialTab?:
    | "dashboard"
    | "listings"
    | "auctions"
    | "winners"
    | "notifications"
    | "account";
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<
    | "dashboard"
    | "listings"
    | "create-listing"
    | "auctions"
    | "create-auction"
    | "winners"
    | "notifications"
    | "account"
  >(initialTab ?? "dashboard");

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const selectTab = (tab: typeof activeTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };
  const [isPending, startTransition] = useTransition();
  const [listingDeleteMessage, setListingDeleteMessage] = useState<{
    error?: string;
    message?: string;
  } | null>(null);
  const [inquiryReplies, setInquiryReplies] = useState<Record<string, string>>(
    {},
  );
  const [replyingToInquiry, setReplyingToInquiry] = useState<string | null>(
    null,
  );
  const [inquiryReplyFeedback, setInquiryReplyFeedback] = useState<
    Record<string, { success: boolean; message: string }>
  >({});
  const handleReplyToInquiry = async (
    event: React.FormEvent<HTMLFormElement>,
    ticketId: string,
  ) => {
    event.preventDefault();
    setReplyingToInquiry(ticketId);
    setInquiryReplyFeedback((current) => {
      const next = { ...current };
      delete next[ticketId];
      return next;
    });

    const formElement = event.currentTarget;
    const formData = new FormData(formElement);
    formData.set("ticketId", ticketId);
    try {
      const result = await replyToBuyerInquiryAction(formData);
      if ("error" in result) {
        setInquiryReplyFeedback((current) => ({
          ...current,
          [ticketId]: { success: false, message: result.error },
        }));
      } else {
        setInquiryReplyFeedback((current) => ({
          ...current,
          [ticketId]: {
            success: true,
            message: result.message ?? "Reply sent.",
          },
        }));
        setInquiryReplies((current) => ({ ...current, [ticketId]: "" }));
        formElement.reset();
      }
    } catch (error) {
      console.error("[Seller inquiry reply] Could not send reply:", error);
      setInquiryReplyFeedback((current) => ({
        ...current,
        [ticketId]: {
          success: false,
          message: "Could not send your reply. Please try again.",
        },
      }));
    } finally {
      setReplyingToInquiry(null);
    }
  };

  // Listing and auction creation flow
  const [wizardStartStep, setWizardStartStep] = useState<1 | 2>(1);
  const [selectedListingForAuction, setSelectedListingForAuction] =
    useState<Listing | null>(null);
  const openListingWizard = () => {
    setSelectedListingForAuction(null);
    setWizardStartStep(1);
    selectTab("create-listing");
  };
  const openAuctionWizard = (listing: Listing | null = null) => {
    setSelectedListingForAuction(listing);
    setWizardStartStep(2);
    selectTab("create-auction");
  };
  const [showEditListingModal, setShowEditListingModal] = useState(false);
  const [selectedListingForEdit, setSelectedListingForEdit] =
    useState<Listing | null>(null);
  const [editListingForm, setEditListingForm] = useState({
    title: "",
    description: "",
    city: "",
    region: "",
    address: "",
    features: [] as string[],
  });
  const [editListingMessage, setEditListingMessage] = useState<{
    error?: string;
    message?: string;
  } | null>(null);

// Local state for listings to avoid full page refresh
  const [localListings, setLocalListings] = useState<Listing[]>(listings);

  // Payment and success dialogs
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [successDialogData, setSuccessDialogData] = useState<{
    title: string;
    message: string;
    nextStep?: string;
    icon?: "success" | "info" | "warning";
  } | null>(null);

  // Active category selection in listing creation
  const [selectedCatSlug, setSelectedCatSlug] = useState<string>("homes");

  // Summary Metrics
  const activeAuctions = auctions.filter((a) => a.status === "ACTIVE");
  const scheduledAuctions = auctions.filter((a) => a.status === "SCHEDULED");
  const completedAuctions = auctions.filter((a) => a.status === "COMPLETED");
  const [dateRange, setDateRange] = useState<
    "TODAY" | "7_DAYS" | "30_DAYS" | "90_DAYS"
  >("30_DAYS");
  const [dashboardNow, setDashboardNow] = useState(() => new Date());
  useEffect(() => {
    const interval = window.setInterval(
      () => setDashboardNow(new Date()),
      30_000,
    );
    return () => window.clearInterval(interval);
  }, []);

  // All bids across seller's auctions
  const allBids: Array<
    Bid & {
      auctionTitle: string;
      auctionStatus?: string;
      auctionEndAt?: string;
    }
  > = auctions
    .flatMap((a) =>
      (a.bids || []).map((b: Bid) => ({
        ...b,
        auctionTitle: a.listing?.title || "Auction Item",
        auctionStatus: a.status,
        auctionEndAt: a.endAt,
      })),
    )
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

  // Total sales volume
  const totalSales = completedAuctions.reduce(
    (sum, a) =>
      sum + Number(a.result?.winningAmount || a.currentHighestBid || 0),
    0,
  );
  const rangeDays =
    dateRange === "TODAY"
      ? 1
      : dateRange === "7_DAYS"
        ? 7
        : dateRange === "30_DAYS"
          ? 30
          : 90;
  const rangeStart = new Date(dashboardNow);
  rangeStart.setHours(0, 0, 0, 0);
  rangeStart.setDate(rangeStart.getDate() - (rangeDays - 1));
  const rangeAuctions = auctions.filter(
    (auction) =>
      !auction.createdAt ||
      new Date(auction.createdAt).getTime() >= rangeStart.getTime(),
  );
  const rangeBids = allBids.filter(
    (bid) => new Date(bid.createdAt).getTime() >= rangeStart.getTime(),
  );
  const uniqueBidderIds = new Set(
    allBids
      .map((bid) => bid.bidderId)
      .filter((bidderId): bidderId is string => Boolean(bidderId)),
  );
  const pendingSettlements = completedAuctions.reduce(
    (sum, auction) =>
      sum +
      (!auction.result?.isSettled
        ? Number(auction.result?.depositDue || auction.result?.winningAmount || 0)
        : 0),
    0,
  );
  const completedSettlements = completedAuctions.reduce(
    (sum, auction) =>
      sum +
      (auction.result?.isSettled
        ? Number(auction.result?.depositDue || auction.result?.winningAmount || 0)
        : 0),
    0,
  );
  const bidSpark = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(dashboardNow);
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - (6 - index));
    const nextDay = new Date(day);
    nextDay.setDate(nextDay.getDate() + 1);
    return allBids.filter((bid) => {
      const submittedAt = new Date(bid.createdAt).getTime();
      return submittedAt >= day.getTime() && submittedAt < nextDay.getTime();
    }).length;
  });
  const sparkMax = Math.max(1, ...bidSpark);

  // Pagination States for Seller Tabs
  const [listingsPage, setListingsPage] = useState(1);
  const [listingsPageSize, setListingsPageSize] = useState(6);
  const listingsTotal = localListings.length;
  const listingsTotalPages = Math.max(1, Math.ceil(listingsTotal / listingsPageSize));
  const paginatedListings = localListings.slice(
    (listingsPage - 1) * listingsPageSize,
    listingsPage * listingsPageSize,
  );

  const wonAuctionsList = auctions.filter((a) => a.status === "COMPLETED" || a.result);
  useEffect(() => {
    const activeAuctions = auctions.filter(
      (auction) => auction.status === "ACTIVE" && !auction.result,
    );
    if (activeAuctions.length === 0) return;

    const nextEndAt = Math.min(
      ...activeAuctions.map((auction) =>
        auction.endAt ? new Date(auction.endAt).getTime() : Number.POSITIVE_INFINITY,
      ),
    );
    if (!Number.isFinite(nextEndAt)) return;

    const timeUntilEnd = nextEndAt - Date.now();
    const refreshDelay = timeUntilEnd > 0 ? timeUntilEnd + 1000 : 30_000;
    const timeout = setTimeout(() => router.refresh(), refreshDelay);
    return () => clearTimeout(timeout);
  }, [auctions, router]);

  const [winnersPage, setWinnersPage] = useState(1);
  const [winnersPageSize, setWinnersPageSize] = useState(6);
  const winnersTotal = wonAuctionsList.length;
  const winnersTotalPages = Math.max(1, Math.ceil(winnersTotal / winnersPageSize));
  const paginatedWinners = wonAuctionsList.slice(
    (winnersPage - 1) * winnersPageSize,
    winnersPage * winnersPageSize,
  );

  const [notifsPage, setNotifsPage] = useState(1);
  const [notifsPageSize, setNotifsPageSize] = useState(10);
  const notifsTotal = notifications.length;
  const notifsTotalPages = Math.max(1, Math.ceil(notifsTotal / notifsPageSize));
  const paginatedNotifications = notifications.slice(
    (notifsPage - 1) * notifsPageSize,
    notifsPage * notifsPageSize,
  );

  return (
    <div className="flex min-h-screen bg-background text-slate-800 dark:text-slate-100 transition-colors">
      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* ─────────────────── LEFT SIDEBAR ─────────────────── */}
      <aside
        className={`dashboard-sidebar fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-background text-foreground transition-transform duration-300 ease-in-out dark:border-slate-800 lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between px-6 border-b border-slate-200 dark:border-slate-800">
          <ETHomeLogo dark size="md" href="/seller" />
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-[#12233f] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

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
                <span>Seller Overview</span>
              </button>
            </div>

            <div className="space-y-1">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Listings & Auctions
              </div>
              <button
                onClick={() => selectTab("listings")}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "listings"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <PackagePlus size={16} />
                  <span>My Listings</span>
                </div>
                <span className="rounded-full bg-blue-500/20 px-2 py-0.5 text-xs text-blue-300">
                  {listings.length}
                </span>
              </button>

              <button
                onClick={() => selectTab("auctions")}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "auctions"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <Gavel size={16} />
                  <span>Manage Auctions</span>
                </div>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs text-emerald-300">
                  {auctions.length}
                </span>
              </button>

              <button
                onClick={() => selectTab("winners")}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "winners"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <Award size={16} />
                <span>Winning Bidders</span>
              </button>
            </div>

            <div className="space-y-1">
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Business & Account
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
                {notifications.filter((n) => !n.readAt).length > 0 && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">
                    {notifications.filter((n) => !n.readAt).length}
                  </span>
                )}
              </button>

              <button
                onClick={() => selectTab("account")}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 font-medium transition-all ${
                  activeTab === "account"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-400 hover:bg-[#12233f] hover:text-white"
                }`}
              >
                <UserRound size={16} />
                <span>Manage Account</span>
              </button>
            </div>
          </nav>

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
              aria-label="Open sidebar"
            >
              <Menu size={20} />
            </button>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
              {activeTab === "dashboard" && "Seller Control Center"}
              {activeTab === "listings" && "My Auction Items & Assets"}
              {activeTab === "create-listing" && "Add New Auction Item"}
              {activeTab === "create-auction" && "Schedule Auction"}
              {activeTab === "auctions" && "Manage Scheduled & Live Auctions"}
              {activeTab === "winners" && "Winning Bidders & Conveyance"}
              {activeTab === "notifications" && "Seller Alerts"}
              {activeTab === "account" && "Manage Account"}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => selectTab("notifications")}
              aria-label={
                notifications.filter((n) => !n.readAt).length > 0
                  ? `Notifications (${notifications.filter((n) => !n.readAt).length} unread)`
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
              {notifications.filter((n) => !n.readAt).length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-slate-950">
                  {notifications.filter((n) => !n.readAt).length > 99
                    ? "99+"
                    : notifications.filter((n) => !n.readAt).length}
                </span>
              )}
            </button>
            <button
              onClick={openListingWizard}
              className="hidden sm:flex items-center gap-2 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow hover:bg-blue-700 transition-colors"
            >
              <Plus size={16} /> Create New Auction
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((current) => !current)}
                className="flex items-center gap-3 border-l border-slate-200 pl-4 text-left transition-colors hover:text-slate-700"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700 text-sm">
                  {user.name.charAt(0)}
                </div>
                <div className="text-left">
                  <div className="text-sm font-semibold text-slate-900 leading-tight">
                    {user.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    Seller / Auction Owner
                  </div>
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
          {(activeTab === "create-listing" ||
            activeTab === "create-auction") && (
            <ListingWizard
              categories={categories}
              listings={localListings}
              startStep={wizardStartStep}
              initialListingId={selectedListingForAuction?.id ?? null}
              onClose={() => {
                setSelectedListingForAuction(null);
                selectTab("listings");
              }}
            />
          )}

          {/* ══════════════════ TAB 1: OVERVIEW ══════════════════ */}
          {activeTab === "dashboard" && (
            <div className="space-y-6">
              <section className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">
                    {dashboardNow.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                    <span className="mx-2 text-slate-300">·</span>
                    {dashboardNow.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                  </p>
                  <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                    Welcome back, {user.name.split(" ")[0]}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {activeAuctions.length} active · {scheduledAuctions.length} upcoming · {rangeBids.length} bids in this period
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="relative">
                    <CalendarDays className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                    <select
                      value={dateRange}
                      onChange={(event) => setDateRange(event.target.value as typeof dateRange)}
                      className="h-10 appearance-none rounded-xl border border-slate-200 bg-white pl-9 pr-9 text-xs font-semibold text-slate-700 shadow-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <option value="TODAY">Today</option>
                      <option value="7_DAYS">Last 7 Days</option>
                      <option value="30_DAYS">Last 30 Days</option>
                      <option value="90_DAYS">Last 90 Days</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                  </label>
                  <button onClick={openListingWizard} className="flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700">
                    <Plus size={16} /> Create New Auction
                  </button>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: "Total Auctions", value: rangeAuctions.length, icon: Gavel, tone: "blue", target: "auctions" },
                  { label: "Active Auctions", value: activeAuctions.length, icon: Zap, tone: "emerald", target: "auctions" },
                  { label: "Upcoming Auctions", value: scheduledAuctions.length, icon: Clock3, tone: "purple", target: "auctions" },
                  { label: "Completed Auctions", value: completedAuctions.length, icon: CheckCircle2, tone: "cyan", target: "winners" },
                  { label: "Total Bids Received", value: rangeBids.length, icon: TrendingUp, tone: "amber", target: "auctions", spark: true },
                  { label: "Unique Bidders", value: uniqueBidderIds.size, icon: UserCheck, tone: "indigo", target: "auctions" },
                  { label: "Gross Auction Volume", value: `${totalSales.toLocaleString()} ETB`, icon: DollarSign, tone: "rose", target: "winners" },
                  { label: "Pending Settlements", value: `${pendingSettlements.toLocaleString()} ETB`, icon: WalletCards, tone: "orange", target: "winners" },
                ].map((card) => {
                  const Icon = card.icon;
                  const toneClasses: Record<string, string> = {
                    blue: "bg-blue-50 text-blue-600", emerald: "bg-emerald-50 text-emerald-600",
                    purple: "bg-purple-50 text-purple-600", cyan: "bg-cyan-50 text-cyan-600",
                    amber: "bg-amber-50 text-amber-600", indigo: "bg-indigo-50 text-indigo-600",
                    rose: "bg-rose-50 text-rose-600", orange: "bg-orange-50 text-orange-600",
                  };
                  return (
                    <button
                      key={card.label}
                      type="button"
                      onClick={() => selectTab(card.target as typeof activeTab)}
                      className="group rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-start justify-between">
                        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${toneClasses[card.tone]}`}><Icon size={18} /></div>
                        {card.spark && (
                          <svg viewBox="0 0 84 32" className="h-8 w-20" aria-label="Bids over the last 7 days">
                            <polyline points={bidSpark.map((value, index) => `${(index * 84) / 6},${30 - (value / sparkMax) * 26}`).join(" ")} fill="none" stroke="var(--primary-color)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </div>
                      <div className="mt-4 text-xs font-medium text-slate-500">{card.label}</div>
                      <div className="mt-1 text-xl font-bold tracking-tight text-slate-950 dark:text-white">{card.value}</div>
                    </button>
                  );
                })}
              </section>

              {scheduledAuctions.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-slate-950 dark:text-white">Upcoming Auctions</h3>
                      <p className="mt-1 text-xs text-slate-500">Scheduled auctions and publication status</p>
                    </div>
                    <button onClick={() => selectTab("auctions")} className="text-xs font-bold text-blue-600">Manage all</button>
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {scheduledAuctions.slice(0, 3).map((auction) => (
                      <button
                        key={auction.id}
                        type="button"
                        onClick={() => selectTab("auctions")}
                        className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-800 dark:hover:bg-slate-800"
                      >
                        <img src={auction.listing?.images?.[0]?.url || "/auction-fallback.jpg"} alt="" className="h-14 w-14 rounded-lg object-cover" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">{auction.listing?.title}</span>
                          <span className="mt-1 block text-[11px] text-slate-500">
                            {auction.startAt
                              ? new Date(auction.startAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
                              : "Start date unavailable"}
                          </span>
                          <span className="mt-1 block text-[11px] font-semibold text-purple-600">Scheduled</span>
                        </span>
                        <Clock3 size={15} className="shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Active Auctions Live Board */}
              <div className="mx-auto w-full max-w-6xl rounded-2xl border border-slate-200 bg-white p-3 shadow-sm space-y-3 sm:p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">
                    Live Active Auctions
                  </h3>
                  <button
                    onClick={() => setActiveTab("auctions")}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Manage All &rarr;
                  </button>
                </div>

                <div className="grid grid-cols-1 justify-items-center gap-2 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {activeAuctions.map((auc) => (
                    <div
                      key={auc.id}
                      className="group flex w-full max-w-[300px] flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="relative aspect-[16/6] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                        <img
                          src={
                            auc.listing?.images?.[0]?.url ||
                            "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80"
                          }
                          alt={auc.listing?.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute left-2 top-2">
                          <span className="flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white shadow">
                            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                            Live Auction
                          </span>
                        </div>
                      </div>

                      <div className="p-2.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-slate-900 dark:text-white text-sm line-clamp-1 flex-1">
                            {auc.listing?.title}
                          </h3>
                          <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded">
                            EA-{auc.id.slice(-6).toUpperCase()}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <MapPin size={12} className="text-slate-400" />
                          <span>
                            {auc.listing?.city}
                            {auc.listing?.region ? `, ${auc.listing.region}` : ""}
                          </span>
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                          <div className="space-y-1.5 text-xs">
                            <div className="grid grid-cols-2 gap-1">
                              <div className="flex justify-between bg-slate-50 dark:bg-slate-800/50 px-1.5 py-1 rounded">
                                <span className="text-slate-500 dark:text-slate-400">Bidders:</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-300">{auc.registeredBiddersCount ?? 0}</span>
                              </div>
                              <div className="flex justify-between bg-slate-50 dark:bg-slate-800/50 px-1.5 py-1 rounded">
                                <span className="text-slate-500 dark:text-slate-400">Min Increment:</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-300">{Number(auc.minBidIncrement).toLocaleString()} ETB</span>
                              </div>
                              <div className="flex justify-between bg-slate-50 dark:bg-slate-800/50 px-1.5 py-1 rounded">
                                <span className="text-slate-500 dark:text-slate-400">Max Increment:</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-300">500,000 ETB</span>
                              </div>
                              <div className="flex justify-between bg-slate-50 dark:bg-slate-800/50 px-1.5 py-1 rounded">
                                <span className="text-slate-500 dark:text-slate-400">Initial Price:</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-300">{Number(auc.startingPrice).toLocaleString()} ETB</span>
                              </div>
                            </div>
                            <div className="flex justify-between bg-slate-100 dark:bg-slate-800 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700">
                              <span className="text-slate-500 dark:text-slate-400">Remaining Time:</span>
                              {auc.endAt ? (
                                <CountdownTimer endTime={new Date(auc.endAt)} className="font-semibold text-slate-700 dark:text-slate-300" />
                              ) : (
                                <span>—</span>
                              )}
                            </div>
                            <div className="flex justify-between bg-slate-100 dark:bg-slate-800 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700">
                              <span className="text-slate-500 dark:text-slate-400">End Date:</span>
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {auc.endAt
                                  ? `${new Date(auc.endAt).toLocaleTimeString("en-US", {
                                      hour: "numeric",
                                      minute: "2-digit",
                                      hour12: true,
                                    })}, ${new Date(auc.endAt).toLocaleDateString("en-US", {
                                      month: "short",
                                      day: "numeric",
                                      year: "numeric",
                                    })}`
                                  : "—"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <section className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,.75fr)]">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-slate-950 dark:text-white">Bidding Activity</h3>
                      <p className="mt-1 text-xs text-slate-500">Bid submissions over the last 7 days</p>
                    </div>
                    <BarChart3 size={18} className="text-slate-400" />
                  </div>
                  <div className="mt-5 flex h-44 items-end gap-2 rounded-xl border border-slate-100 px-3 pb-3 pt-6 dark:border-slate-800">
                    {bidSpark.map((value, index) => (
                      <div key={index} className="flex h-full flex-1 flex-col justify-end gap-2 text-center">
                        <div className="relative mx-auto w-full max-w-10 rounded-t-md bg-blue-100 dark:bg-blue-950">
                          <div className="absolute bottom-0 w-full rounded-t-md bg-blue-600" style={{ height: `${(value / sparkMax) * 100}%`, minHeight: value ? 6 : 0 }} />
                        </div>
                        <span className="text-[10px] font-medium text-slate-400">
                          {new Date(dashboardNow.getFullYear(), dashboardNow.getMonth(), dashboardNow.getDate() - (6 - index)).toLocaleDateString("en-US", { weekday: "short" })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-slate-950 dark:text-white">Financial Overview</h3>
                      <p className="mt-1 text-xs text-slate-500">Winning bid value, not received income</p>
                    </div>
                    <WalletCards size={18} className="text-slate-400" />
                  </div>
                  <div className="mt-5 space-y-3">
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                      <span className="text-xs text-slate-500">Gross auction volume</span>
                      <strong className="text-sm text-slate-900 dark:text-white">{totalSales.toLocaleString()} ETB</strong>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                      <span className="text-xs text-slate-500">Pending settlements</span>
                      <strong className="text-sm text-amber-600">{pendingSettlements.toLocaleString()} ETB</strong>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
                      <span className="text-xs text-slate-500">Completed settlements</span>
                      <strong className="text-sm text-emerald-600">{completedSettlements.toLocaleString()} ETB</strong>
                    </div>
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(320px,.75fr)]">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-950 dark:text-white">Unread Notifications</h3>
                    <button onClick={() => selectTab("notifications")} className="text-xs font-bold text-blue-600">View all</button>
                  </div>
                  <div className="mt-4 space-y-3">
                    {notifications.filter((notification) => !notification.readAt).slice(0, 4).map((notification) => (
                      <button key={notification.id} onClick={() => selectTab("notifications")} className="flex w-full items-start gap-3 text-left">
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">{notification.title}</span>
                          <span className="mt-1 block text-[11px] text-slate-500">{new Date(notification.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                        </span>
                      </button>
                    ))}
                    {notifications.filter((notification) => !notification.readAt).length === 0 && (
                      <p className="rounded-xl bg-slate-50 py-8 text-center text-xs text-slate-500 dark:bg-slate-950">No unread notifications.</p>
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="font-bold text-slate-950 dark:text-white">Quick Actions</h3>
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {[
                      { label: "Create auction", icon: Plus, action: openListingWizard },
                      { label: "Manage auctions", icon: Gavel, action: () => selectTab("auctions") },
                      { label: "Winning bidders", icon: Award, action: () => selectTab("winners") },
                      { label: "Notifications", icon: Bell, action: () => selectTab("notifications") },
                      { label: "Manage account", icon: UserRound, action: () => selectTab("account") },
                      { label: "My listings", icon: PackagePlus, action: () => selectTab("listings") },
                    ].map((action) => {
                      const Icon = action.icon;
                      return (
                        <button key={action.label} type="button" onClick={action.action} className="flex min-h-20 flex-col items-start justify-between rounded-xl border border-slate-200 p-3 text-left text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800">
                          <Icon size={17} /><span>{action.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Recent Bids Feed */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-slate-900">
                    Latest Bids on Your Items
                  </h3>
                  <button
                    onClick={() => setActiveTab("auctions")}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Manage Auctions &rarr;
                  </button>
                </div>

                <div className="divide-y divide-slate-100 text-xs">
                  {allBids.slice(0, 5).map((b, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between py-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-blue-600 font-bold text-[10px]">
                          ETB
                        </div>
                        <div>
                          <span className="font-semibold text-slate-900 block">
                            {b.auctionTitle}
                          </span>
                          <span className="text-slate-400 text-[11px]">
                            Bidder: {b.bidder?.name || `Authorized bidder ${b.bidderId?.slice(0, 8)}`}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-900 text-sm block">
                          {Number(b.amount).toLocaleString()} ETB
                        </span>
                        <span className="text-slate-400 text-[10px]">
                          {new Date(b.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                        </span>
                        <span className={`mt-1 block text-[10px] font-bold ${
                          b.status === "APPROVED"
                            ? "text-emerald-600"
                            : b.status === "REJECTED"
                              ? "text-rose-600"
                              : "text-amber-600"
                        }`}>
                          {b.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════ TAB 2: MY LISTINGS ══════════════════ */}
          {activeTab === "listings" && (
            <div className="space-y-6">
              {listingDeleteMessage && (
                <div
                  className={`rounded-xl border p-3 text-xs ${
                    listingDeleteMessage.error
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-emerald-200 bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {listingDeleteMessage.error || listingDeleteMessage.message}
                </div>
              )}
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    My Listed Assets & Properties
                  </h2>
                  <p className="text-xs text-slate-500">
                    Approved items can be scheduled for live auction.
                  </p>
                </div>
                <button
                  onClick={openListingWizard}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow hover:bg-blue-700 flex items-center gap-2"
                >
                  <Plus size={16} /> Add New Listing
                </button>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {paginatedListings.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-[16/10] bg-slate-100">
                        <img
                          src={
                            l.images?.[0]?.url ||
                            "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=400&q=80"
                          }
                          alt={l.title}
                          className="h-full w-full object-cover"
                        />
                        <span
                          className={`absolute top-3 left-3 rounded-md px-2 py-0.5 text-xs font-semibold ${TONE_CLASS[listingStatusMeta(l.status || "DRAFT").tone]}`}
                        >
                          {" "}
                          {listingStatusMeta(l.status || "DRAFT").label}
                        </span>
                      </div>

                      <div className="p-5 space-y-2">
                        <span className="text-xs font-bold text-blue-600">
                          {l.category?.name}
                        </span>
                        <h4 className="font-bold text-slate-900 text-sm line-clamp-1">
                          {l.title}
                        </h4>
                        <p className="text-xs text-slate-500 line-clamp-2">
                          {l.description}
                        </p>
                        {l.status === "REJECTED" && l.rejectionReason && (
                          <p className="rounded-lg bg-rose-50 p-2 text-[11px] text-rose-700">
                            Admin: {l.rejectionReason}
                          </p>
                        )}
                        <div className="flex items-center gap-1 text-[11px] text-slate-400">
                          <MapPin size={12} /> {l.city}, {l.region}
                        </div>
                      </div>
                    </div>

                    <div className="p-5 pt-0 border-t border-slate-100 mt-4 flex items-center justify-end text-xs">
                      <div className="flex items-center gap-2">
                        {(l.status === "DRAFT" ||
                          l.status === "REJECTED" ||
                          l.status === "PENDING_REVIEW") && (
                          <button
                            onClick={() => {
                              setSelectedListingForEdit(l);
                              setEditListingForm({
                                title: l.title,
                                description: (l.description as string) || "",
                                city: (l.city as string) || "",
                                region: (l.region as string) || "",
                                address: (l.address as string) || "",
                                features: (l.features as string[]) || [],
                              });
                              setShowEditListingModal(true);
                            }}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Edit size={14} />
                          </button>
                        )}
                        {(l.status === "DRAFT" || l.status === "REJECTED") && (
                          <>
                            <button
                              disabled={
                                isPending || (l._count?.auctions ?? 0) > 0
                              }
                              onClick={() => {
                                if (
                                  !window.confirm(
                                    `Delete "${l.title}"? This cannot be undone.`,
                                  )
                                ) {
                                  return;
                                }
                                startTransition(async () => {
                                  const result = await deleteListingAction(
                                    l.id,
                                  );
                                  setListingDeleteMessage(result);
                                  if (result.success) router.refresh();
                                });
                              }}
                              title={
                                (l._count?.auctions ?? 0) > 0
                                  ? "Listings with auction history cannot be deleted."
                                  : undefined
                              }
                              className="rounded-lg border border-rose-200 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Delete
                            </button>
                            <button
                              onClick={() => openAuctionWizard(l)}
                              className="rounded-lg bg-blue-600 px-3 py-1.5 font-semibold text-white hover:bg-blue-700"
                            >
                              Create Auction &rarr;
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <Pagination
                currentPage={listingsPage}
                totalPages={listingsTotalPages}
                totalItems={listingsTotal}
                pageSize={listingsPageSize}
                onPageChange={setListingsPage}
                onPageSizeChange={setListingsPageSize}
                pageSizeOptions={[6, 12, 24]}
                itemName="listings"
                className="mt-6 pt-4 border-t border-slate-100"
              />
            </div>
          )}

          {/* ══════════════════ TAB 3: MANAGE AUCTIONS ══════════════════ */}
          {activeTab === "auctions" && (
            <ManageAuctionsPanel
              auctions={auctions}
              onScheduleNew={() => openAuctionWizard()}
              onPaySellerFee={() => setShowPaymentDialog(true)}
            />
          )}

          {/* ══════════════════ TAB 4: WINNING BIDDERS ══════════════════ */}
          {activeTab === "winners" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Winning Bidders & Conveyance
                </h2>
                <p className="text-xs text-slate-500">
                  Concluded auctions awaiting settlement and title deed
                  transfer.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                {paginatedWinners.map((auc) => (
                    <div
                      key={auc.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`rounded px-2.5 py-0.5 text-xs font-bold ${
                            auc.result?.reserveMet &&
                            auc.result.winnerReviewStatus === "APPROVED"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {!auc.result?.reserveMet
                            ? "Reserve Not Met"
                            : auc.result.winnerReviewStatus === "PENDING"
                              ? "Awaiting Admin Review"
                              : auc.result.winnerReviewStatus === "REJECTED"
                                ? "Proposed Winner Rejected"
                                : "Approved Winner"}
                        </span>
                        <span className="text-xs text-slate-400">
                          {auc.endAt
                            ? new Date(auc.endAt).toLocaleDateString()
                            : "N/A"}
                        </span>
                      </div>

                      <h4 className="font-bold text-slate-900 text-sm">
                        {auc.listing?.title}
                      </h4>

                      <div className="rounded-xl bg-slate-50 p-4 text-xs space-y-2">
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            {auc.result?.reserveMet
                              ? auc.result.winnerReviewStatus === "PENDING"
                                ? "Proposed bidder:"
                                : "Winning bidder:"
                              : `${auc.type === "REVERSE" ? "Lowest" : "Highest"} bidder:`}
                          </span>
                          <span className="font-bold text-slate-900">
                            {auc.result?.reserveMet
                              ? auc.result.winningBidder?.name || "Not available"
                              : "No approved winner"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">
                            {auc.result?.reserveMet
                              ? "Winning Amount:"
                              : `${auc.type === "REVERSE" ? "Lowest" : "Highest"} Bid:`}
                          </span>
                          <span className="font-bold text-slate-900">
                            {Number(
                              auc.result?.winningAmount ||
                                auc.currentHighestBid,
                            ).toLocaleString()}{" "}
                            ETB
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Deposit Due:</span>
                          <span className="font-bold text-blue-600">
                            {auc.result?.winnerReviewStatus === "APPROVED"
                              ? `${Number(auc.result?.depositDue || 0).toLocaleString()} ETB`
                              : "Available after approval"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Escrow Status:</span>
                          <span className="font-bold text-emerald-600">
                            {auc.result?.winnerReviewStatus !== "APPROVED"
                              ? "Awaiting winner review"
                              : auc.result?.isSettled
                              ? "Settled & Verified"
                              : "Pending Deposit"}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
              <Pagination
                currentPage={winnersPage}
                totalPages={winnersTotalPages}
                totalItems={winnersTotal}
                pageSize={winnersPageSize}
                onPageChange={setWinnersPage}
                onPageSizeChange={setWinnersPageSize}
                pageSizeOptions={[6, 12, 24]}
                itemName="concluded auctions"
                className="mt-6 pt-4 border-t border-slate-100"
              />
            </div>
          )}

          {activeTab === "notifications" && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Notification Center
                  </h2>
                  <p className="text-xs text-slate-500">
                    Updates about your listings, auctions, payments, and account.
                    Reply to buyer inquiries here.
                  </p>
                </div>
                {notifications.filter((n) => !n.readAt).length > 0 && (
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
                    <CheckCircle2 size={14} /> Mark all as read (
                    {notifications.filter((n) => !n.readAt).length})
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
                    New updates will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {paginatedNotifications.map((notification) => {
                    const inquiryTicketId = getInquiryTicketId(notification);
                    return (
                      <article
                        key={notification.id}
                        className={`flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-start sm:justify-between ${
                          notification.readAt
                            ? "border-slate-100 bg-slate-50"
                            : "border-blue-100 bg-blue-50/60"
                        }`}
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${
                              notification.readAt
                                ? "bg-slate-400"
                                : "bg-blue-600"
                            }`}
                          >
                            <Bell size={14} />
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-slate-900">
                              {notification.title}
                            </h3>
                            <p className="mt-1 text-xs leading-5 text-slate-600">
                              {notification.body}
                            </p>
                            <time
                              className="mt-2 block text-[10px] text-slate-400"
                              dateTime={notification.createdAt}
                            >
                              {new Date(
                                notification.createdAt,
                              ).toLocaleString()}
                            </time>
                            {notification.link && (
                              <a
                                href={notification.link}
                                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800"
                              >
                                View details <ExternalLink size={12} />
                              </a>
                            )}

                            {inquiryTicketId && (
                              <form
                                onSubmit={(event) =>
                                  handleReplyToInquiry(event, inquiryTicketId)
                                }
                                className="mt-4 max-w-xl rounded-xl border border-blue-100 bg-white p-3 dark:border-slate-700 dark:bg-slate-900"
                              >
                                <label
                                  htmlFor={`inquiry-reply-${notification.id}`}
                                  className="text-xs font-semibold text-slate-800 dark:text-slate-200"
                                >
                                  Reply to this buyer
                                </label>
                                <textarea
                                  id={`inquiry-reply-${notification.id}`}
                                  name="message"
                                  value={inquiryReplies[inquiryTicketId] ?? ""}
                                  onChange={(event) =>
                                    setInquiryReplies((current) => ({
                                      ...current,
                                      [inquiryTicketId]: event.target.value,
                                    }))
                                  }
                                  minLength={2}
                                  maxLength={2000}
                                  required
                                  rows={3}
                                  placeholder="Write a helpful reply to the buyer..."
                                  className="mt-2 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                                <div className="mt-2 flex items-center justify-between gap-3">
                                  <span className="text-[10px] text-slate-500">
                                    2–2,000 characters
                                  </span>
                                  <button
                                    type="submit"
                                    disabled={
                                      replyingToInquiry === inquiryTicketId
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60"
                                  >
                                    <Send size={13} />
                                    {replyingToInquiry === inquiryTicketId
                                      ? "Sending..."
                                      : "Send reply"}
                                  </button>
                                </div>
                                {inquiryReplyFeedback[inquiryTicketId] && (
                                  <p
                                    role="status"
                                    className={`mt-2 text-xs ${
                                      inquiryReplyFeedback[inquiryTicketId]
                                        .success
                                        ? "text-emerald-700 dark:text-emerald-400"
                                        : "text-rose-700 dark:text-rose-400"
                                    }`}
                                  >
                                    {
                                      inquiryReplyFeedback[inquiryTicketId]
                                        .message
                                    }
                                  </p>
                                )}
                              </form>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-2">
                          {!notification.readAt && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() =>
                                startTransition(async () => {
                                  await markNotificationReadAction(
                                    notification.id,
                                  );
                                  router.refresh();
                                })
                              }
                              className="rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              Mark as read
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
                                await deleteNotificationAction(notification.id);
                              });
                            }}
                            aria-label={`Delete notification: ${notification.title}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        </div>
                      </article>
                    );
                  })}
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
            </section>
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
        </main>
      </div>

      {/* Edit Listing Modal */}
      {showEditListingModal && selectedListingForEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 p-6 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Edit Listing</h3>
              <button
                onClick={() => {
                  setShowEditListingModal(false);
                  setSelectedListingForEdit(null);
                  setEditListingMessage(null);
                }}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {editListingMessage && (
                <div
                  className={`rounded-lg p-3 text-sm ${
                    editListingMessage.error
                      ? "bg-rose-50 text-rose-700"
                      : "bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {editListingMessage.error || editListingMessage.message}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1 text-xs">
                  Title
                </label>
                <input
                  type="text"
                  value={editListingForm.title}
                  onChange={(e) =>
                    setEditListingForm({
                      ...editListingForm,
                      title: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 transition bg-white"
                  placeholder="Enter listing title"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 text-xs">
                  Description
                </label>
                <textarea
                  value={editListingForm.description}
                  onChange={(e) =>
                    setEditListingForm({
                      ...editListingForm,
                      description: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 transition bg-white min-h-[120px]"
                  placeholder="Enter detailed description"
                  rows={4}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 text-xs">
                    City
                  </label>
                  <input
                    type="text"
                    value={editListingForm.city}
                    onChange={(e) =>
                      setEditListingForm({
                        ...editListingForm,
                        city: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 transition bg-white"
                    placeholder="City"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 text-xs">
                    Region
                  </label>
                  <input
                    type="text"
                    value={editListingForm.region}
                    onChange={(e) =>
                      setEditListingForm({
                        ...editListingForm,
                        region: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 transition bg-white"
                    placeholder="Region"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 text-xs">
                  Address
                </label>
                <input
                  type="text"
                  value={editListingForm.address}
                  onChange={(e) =>
                    setEditListingForm({
                      ...editListingForm,
                      address: e.target.value,
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 transition bg-white"
                  placeholder="Full address"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1 text-xs">
                  Features (comma-separated)
                </label>
                <input
                  type="text"
                  value={editListingForm.features.join(", ")}
                  onChange={(e) =>
                    setEditListingForm({
                      ...editListingForm,
                      features: e.target.value
                        .split(",")
                        .map((f) => f.trim())
                        .filter(Boolean),
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 transition bg-white"
                  placeholder="e.g., Swimming pool, Garage, Garden"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  onClick={() => {
                    setShowEditListingModal(false);
                    setSelectedListingForEdit(null);
                    setEditListingMessage(null);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  disabled={isPending}
                  onClick={() => {
                    startTransition(async () => {
                      const result = await updateListingAction(
                        selectedListingForEdit.id,
                        editListingForm,
                      );
                      setEditListingMessage(result);
                      if (result.success) {
                        // Update local state instead of full page refresh
                        setLocalListings((prevListings) =>
                          prevListings.map((l) =>
                            l.id === selectedListingForEdit.id
                              ? { ...l, ...editListingForm }
                              : l,
                          ),
                        );
                        setTimeout(() => {
                          setShowEditListingModal(false);
                          setSelectedListingForEdit(null);
                          setEditListingMessage(null);
                        }, 1500);
                      }
                    });
                  }}
                  className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isPending ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Method Dialog */}
      {showPaymentDialog && (
        <PaymentMethodDialog
          isOpen={showPaymentDialog}
          onClose={() => setShowPaymentDialog(false)}
          onMethodSelect={(method) => {
            // Handle payment method selection
            console.log("Selected payment method:", method);
            setSuccessDialogData({
              title: "Payment Initiated",
              message: `You selected ${method.toUpperCase()} payment. Please complete the payment process.`,
              nextStep: "Wait for payment confirmation",
              icon: "info",
            });
            setShowSuccessDialog(true);
          }}
          amount={5000}
          currency="ETB"
        />
      )}

      {/* Success Dialog */}
      {showSuccessDialog && successDialogData && (
        <WorkflowSuccessDialog
          isOpen={showSuccessDialog}
          onClose={() => setShowSuccessDialog(false)}
          title={successDialogData.title}
          message={successDialogData.message}
          nextStep={successDialogData.nextStep}
          icon={successDialogData.icon}
        />
      )}
    </div>
  );
}
