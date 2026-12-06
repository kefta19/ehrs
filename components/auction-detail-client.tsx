"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  FileCheck2,
  Gavel,
  LockKeyhole,
  Mail,
  MapPin,
  Maximize2,
  Phone,
  Send,
  ShieldCheck,
  Users,
  Video,
  X,
  Loader2,
} from "lucide-react";
import { CountdownTimer } from "@/components/countdown-timer";
import { AuctionNoticeRules } from "@/components/auction-notice-rules";
import { ExpandableDescription } from "@/components/expandable-description";
import {
  placeBuyerBidAction,
  submitAuctionInquiryAction,
} from "@/app/actions/buyer";
import { markApprovalDialogSeenAction } from "@/app/actions/bid-registration";
import { BidderStatusDialog } from "@/components/bidder-status-dialog";
import {
  calculateBidderEntryFee,
  calculateSecurityDeposit,
} from "@/lib/bidder-registration-shared";
import { isSocialVideoPostUrl } from "@/lib/social-video-url";
import styles from "./auction-detail.module.css";

interface AuctionDetail {
  id: string;
  status: string;
  type: "FORWARD" | "REVERSE";
  startAt: string;
  endAt: string;
  startingPrice: number | string;
  currentHighestBid: number | string;
  minBidIncrement: number | string;
  result: {
    winningAmount: number | string;
    reserveMet: boolean;
    winnerReviewStatus: "PENDING" | "APPROVED" | "REJECTED" | "NOT_REQUIRED";
    isCurrentUserWinner: boolean;
    winningBidderName: string | null;
  } | null;
  listing: {
    id: string;
    title: string;
    description: string;
    condition: string;
    address: string | null;
    city: string;
    region: string;
    country: string;
    features: string[];
    attributes: Record<string, unknown> | null;
    videoUrl: string | null;
    images: { id: string; url: string }[];
    category: { name: string };
    seller: {
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      sellerProfile: {
        businessName: string | null;
        status: string;
      } | null;
    };
  };
  bids: {
    id: string;
    amount: number | string;
    createdAt: string;
    bidder: { name: string };
  }[];
}

interface CurrentUser {
  id: string;
  role: string;
  email: string;
}

interface AuctionDetailClientProps {
  auction: AuctionDetail;
  user: CurrentUser | null;
  hasPaidEntranceFee: boolean;
  hasEntryFeeApproved?: boolean;
  entryFeeAmount?: number;
  securityDepositAmount?: number;
  entranceFee: {
    id?: string;
    status?: string;
    entryFeeStatus?: string;
    entryFeeNote?: string | null;
    applicationStatus?: string;
    identityVerified?: boolean;
    depositStatus?: string;
    correctionNote?: string | null;
    paymentProofUrl?: string | null;
    note?: string | null;
    workflowStage?: string;
    showApprovalPopup?: boolean;
  } | null;
  ownerMonitoring?: {
    createdAt: string;
    registeredBiddersCount: number;
    totalApprovedBidsCount: number;
  } | null;
}

type LiveReverseBid = {
  id: string;
  amount: string;
  createdAt: string;
  companyName: string;
};

const ATTRIBUTE_LABELS: Record<string, string> = {
  make: "Make",
  model: "Model",
  year: "Year",
  mileageKm: "Mileage",
  transmission: "Transmission",
  fuelType: "Fuel type",
  engine: "Engine",
  engineSize: "Engine size",
  engineCapacity: "Engine capacity",
  propertyType: "Property type",
  bedrooms: "Bedrooms",
  bathrooms: "Bathrooms",
  buildingSizeSqm: "Building size",
  lotSizeSqm: "Lot size",
  yearBuilt: "Year built",
  plotSizeSqm: "Plot size",
  zoning: "Zoning",
  titleType: "Title type",
  buildingType: "Building type",
  floorAreaSqm: "Floor area",
  floors: "Floors",
  assetType: "Asset type",
  powerCapacityKw: "Power capacity",
};

function formatAmount(amount: number | string) {
  const value = Number(amount);
  return Number.isFinite(value)
    ? new Intl.NumberFormat("en-ET", { maximumFractionDigits: 2 }).format(value)
    : String(amount);
}

function formatDateTime(value: Date | string) {
  return new Date(value).toLocaleString("en-ET", {
    timeZone: "Africa/Addis_Ababa",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function displayAttribute(key: string, value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  let result: string;
  if (typeof value === "boolean") result = value ? "Yes" : "No";
  else if (typeof value === "string" || typeof value === "number") result = String(value);
  else if (Array.isArray(value)) result = value.map(String).join(", ");
  else result = JSON.stringify(value) ?? String(value);
  if (key === "mileageKm") return `${formatAmount(result)} km`;
  if (["buildingSizeSqm", "lotSizeSqm", "plotSizeSqm", "floorAreaSqm"].includes(key)) return `${result} m²`;
  if (key === "powerCapacityKw") return `${result} kW`;
  return result;
}

function attributeLabel(key: string) {
  return ATTRIBUTE_LABELS[key] ?? key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replaceAll("_", " ");
}

function getYouTubeEmbedUrl(value: string) {
  if (!isSocialVideoPostUrl(value)) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    let videoId: string | null = null;
    if (host === "youtu.be" || host === "www.youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] ?? null;
    } else if (host.includes("youtube.com")) {
      videoId = url.searchParams.get("v") ?? url.pathname.split("/").filter(Boolean).at(-1) ?? null;
    }
    return videoId ? `https://www.youtube-nocookie.com/embed/${videoId}` : null;
  } catch {
    return null;
  }
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "S";
}

export function AuctionDetailClient({
  auction,
  user,
  hasPaidEntranceFee,
  hasEntryFeeApproved = false,
  entryFeeAmount,
  securityDepositAmount,
  entranceFee,
  ownerMonitoring = null,
}: AuctionDetailClientProps) {
  const router = useRouter();
  const [bidAmount, setBidAmount] = useState("");
  const [isPlacingBid, setIsPlacingBid] = useState(false);
  const [bidPopup, setBidPopup] = useState<{
    amount: number;
    message: string;
  } | null>(null);
  const [showApprovalDialog, setShowApprovalDialog] = useState(
    Boolean(entranceFee?.showApprovalPopup),
  );
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [inquiryText, setInquiryText] = useState("");
  const [isSendingInquiry, setIsSendingInquiry] = useState(false);
  const [inquiryMessage, setInquiryMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [selectedImageId, setSelectedImageId] = useState(auction.listing.images[0]?.id ?? null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [liveBids, setLiveBids] = useState<LiveReverseBid[]>([]);
  const [liveCurrentBid, setLiveCurrentBid] = useState<string | null>(null);
  const [liveEndAt, setLiveEndAt] = useState<string | null>(null);
  const [liveFeedError, setLiveFeedError] = useState<string | null>(null);
  const canViewLiveReverseBids =
    user?.role === "ADMIN" ||
    user?.id === auction.listing.seller.id ||
    (user?.role === "BUYER" && hasPaidEntranceFee);
  const selectRelativeImage = useCallback((delta: number) => {
    const images = auction.listing.images;
    if (images.length < 2) return;
    setSelectedImageId((currentId) => {
      const currentIndex = Math.max(0, images.findIndex((image) => image.id === currentId));
      const nextIndex = (currentIndex + delta + images.length) % images.length;
      return images[nextIndex].id;
    });
  }, [auction.listing.images]);

  useEffect(() => {
    if (!isViewerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsViewerOpen(false);
      if (event.key === "ArrowLeft") selectRelativeImage(-1);
      if (event.key === "ArrowRight") selectRelativeImage(1);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isViewerOpen, auction.listing.images.length, selectRelativeImage]);

  useEffect(() => {
    if (auction.type !== "REVERSE" || auction.status !== "ACTIVE" || !canViewLiveReverseBids) return;
    const controller = new AbortController();
    const refreshLiveBids = async () => {
      try {
        const response = await fetch(`/api/auctions/${encodeURIComponent(auction.id)}/live-bids`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = (await response.json()) as {
          bids?: LiveReverseBid[];
          currentBid?: string;
          endAt?: string;
          error?: string;
        };
        if (!response.ok) throw new Error(data.error ?? "Could not load live bids.");
        setLiveBids(data.bids ?? []);
        setLiveCurrentBid(data.currentBid ?? "0");
        setLiveEndAt(data.endAt ?? null);
        setLiveFeedError(null);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        setLiveFeedError(error instanceof Error ? error.message : "Could not load live bids.");
      }
    };
    void refreshLiveBids();
    const interval = window.setInterval(() => void refreshLiveBids(), 3000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [auction.id, auction.status, auction.type, canViewLiveReverseBids]);

  useEffect(() => {
    if (auction.status !== "ACTIVE" || auction.result) return;
    const timeUntilEnd = new Date(liveEndAt ?? auction.endAt).getTime() - Date.now();
    const refreshDelay = timeUntilEnd > 0 ? timeUntilEnd + 1000 : 30_000;
    const timeout = window.setTimeout(() => router.refresh(), refreshDelay);
    return () => window.clearTimeout(timeout);
  }, [auction.endAt, auction.result, auction.status, liveEndAt, router]);

  const handlePayEntranceFee = () => {
    if (!user) {
      router.push(`/login?redirect=/auction/${auction.id}`);
      return;
    }
    router.push(`/payment/entry-fee?auctionId=${auction.id}`);
  };

  const now = new Date();
  const isActive = auction.status === "ACTIVE";
  const hasStarted = now >= new Date(auction.startAt);
  const currentEndAt = liveEndAt ?? auction.endAt;
  const hasEnded = now >= new Date(currentEndAt);
  const currentBid = Number(liveCurrentBid ?? auction.currentHighestBid);
  const startingPrice = Number(auction.startingPrice);
  const minBidIncrement = Number(auction.minBidIncrement);
  const computedEntryFee =
    entryFeeAmount ?? calculateBidderEntryFee(startingPrice);
  const computedSecurityDeposit =
    securityDepositAmount ?? calculateSecurityDeposit(startingPrice);
  const workflowStage =
    entranceFee?.workflowStage ??
    (hasPaidEntranceFee ? "APPROVED_TO_BID" : "ENTRY_FEE_REQUIRED");
  const bidBoundary = currentBid > 0
    ? currentBid + (auction.type === "REVERSE" ? -minBidIncrement : minBidIncrement)
    : startingPrice;
  const selectedImage = auction.listing.images.find((image) => image.id === selectedImageId) ?? auction.listing.images[0];
  const selectedImageIndex = Math.max(0, auction.listing.images.findIndex((image) => image.id === selectedImage?.id));
  const location = [auction.listing.city, auction.listing.region, auction.listing.country].filter(Boolean).join(", ");
  const specs = [
    ...Object.entries(auction.listing.attributes ?? {})
      .map(([key, value]) => ({ key, label: attributeLabel(key), value: displayAttribute(key, value) }))
      .filter((entry): entry is { key: string; label: string; value: string } => Boolean(entry.value)),
    { key: "condition", label: "Condition", value: auction.listing.condition.replaceAll("_", " ").toLowerCase() },
    { key: "location", label: "Location", value: location },
  ].slice(0, 8);
  const youtubeEmbedUrl = auction.listing.videoUrl ? getYouTubeEmbedUrl(auction.listing.videoUrl) : null;

  const handlePlaceBid = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) {
      router.push(`/login?redirect=/auction/${auction.id}`);
      return;
    }
    if (!hasPaidEntranceFee) {
      router.push(`/payment/entry-fee?auctionId=${auction.id}`);
      return;
    }
    setMessage(null);
    const amount = Number(bidAmount);
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      (auction.type === "REVERSE" ? amount > bidBoundary : amount < bidBoundary)
    ) {
      setMessage({
        type: "error",
        text:
          auction.type === "REVERSE"
            ? `Your bid must be no more than ${formatAmount(bidBoundary)} ETB.`
            : `Your bid must be at least ${formatAmount(bidBoundary)} ETB.`,
      });
      return;
    }

    setIsPlacingBid(true);
    try {
      const result = await placeBuyerBidAction(auction.id, bidAmount.trim());
      if (!result.success) {
        setMessage({
          type: "error",
          text: result.error || "Could not submit your bid.",
        });
        return;
      }

      setLiveCurrentBid(String(result.amount));
      setLiveEndAt(result.endAt);
      const nextBoundary =
        result.amount +
        (auction.type === "REVERSE" ? -minBidIncrement : minBidIncrement);
      setBidAmount(nextBoundary > 0 ? String(nextBoundary) : "");
      const popupMessage =
        auction.type === "REVERSE"
          ? "You are currently the lowest bidder. If you bid on this list, payment settlement will be completed after the deadline."
          : "You are currently the highest bidder. If you bid on this list, you will pay the full amount of this bid after the deadline.";
      setMessage({
        type: "success",
        text: popupMessage,
      });
      setBidPopup({
        amount: result.amount,
        message: popupMessage,
      });
      router.refresh();
    } catch {
      setMessage({
        type: "error",
        text: "Could not submit your bid. Please try again.",
      });
    } finally {
      setIsPlacingBid(false);
    }
  };

  const handleSendInquiry = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSendingInquiry(true);
    setInquiryMessage(null);
    const formElement = event.currentTarget;
    const formData = new FormData(formElement);
    formData.set("auctionId", auction.id);
    const result = await submitAuctionInquiryAction(formData);
    if (result.success) {
      setInquiryMessage({ type: "success", text: result.message ?? "Your inquiry was sent to the seller." });
      setInquiryText("");
      formElement.reset();
    } else {
      setInquiryMessage({ type: "error", text: result.error ?? "Your inquiry could not be sent." });
    }
    setIsSendingInquiry(false);
  };

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <button
            type="button"
            onClick={() =>
              router.push(
                user?.role === "BUYER"
                  ? "/buyer?tab=browse"
                  : user?.role === "SELLER"
                    ? "/seller?tab=auctions"
                    : user?.role === "ADMIN"
                      ? "/admin?tab=auctions"
                      : "/dashboard",
              )
            }
            className={styles.backButton}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            {user?.role === "SELLER" ? "Back to Manage Auctions" : "Back to auctions"}
          </button>
          <span className={styles.breadcrumbDivider}>/</span>
          <span>{auction.listing.category.name}</span>
        </nav>

        {ownerMonitoring && (
          <section
            aria-label="Auction owner monitoring bar"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs text-slate-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-slate-100"
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-blue-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                {user?.role === "ADMIN" ? "Admin Monitoring" : "Owner Monitoring"}
              </span>
              <span>
                Status: <strong>{auction.status}</strong>
              </span>
              <span>
                Approved Bids: <strong>{ownerMonitoring.totalApprovedBidsCount}</strong>
              </span>
              <span>
                Created: <strong>{formatDateTime(ownerMonitoring.createdAt)}</strong>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={
                  user?.role === "ADMIN"
                    ? "/admin?tab=auctions"
                    : "/seller?tab=auctions"
                }
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                Manage Auctions
              </Link>
              <Link
                href={`/seller/auctions/${auction.id}/bidders`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 font-semibold text-white shadow-sm hover:bg-blue-700"
              >
                <Users size={14} />
                Manage Bidders ({ownerMonitoring.registeredBiddersCount})
              </Link>
            </div>
          </section>
        )}

        {auction.result?.reserveMet && auction.result.winnerReviewStatus === "PENDING" ? (
          <section className={`${styles.outcome} ${styles.outcomePending}`}>
            <Clock3 size={18} /> The final eligible bid is awaiting administrator review.
          </section>
        ) : auction.result?.reserveMet && auction.result.winnerReviewStatus === "REJECTED" ? (
          <section className={`${styles.outcome} ${styles.outcomeMuted}`}>
            The administrator did not approve the proposed winner.
          </section>
        ) : auction.result ? (
          <section className={`${styles.outcome} ${styles.outcomeSuccess}`}>
            <CheckCircle2 size={19} />
            <div>
              <strong>{auction.result.reserveMet ? "Auction result" : "Auction ended · reserve not met"}</strong>
              <p>{auction.result.reserveMet ? "Winning bid: " : `${auction.type === "REVERSE" ? "Lowest" : "Highest"} bid: `}{formatAmount(auction.result.winningAmount)} ETB
                {auction.result.reserveMet && ` · ${auction.result.isCurrentUserWinner ? "Winner: you" : `Winner: ${auction.result.winningBidderName ?? "confirmed"}`}`}
              </p>
            </div>
          </section>
        ) : auction.status === "CLOSED" ? (
          <section className={`${styles.outcome} ${styles.outcomeMuted}`}>Bidding has ended. No bids were placed, so there is no winner.</section>
        ) : null}

        <div className={styles.heroGrid}>
          <section className={styles.galleryCard} aria-label="Listing gallery">
            <div className={styles.galleryVisual}>
              {selectedImage ? (
                <button
                  type="button"
                  className={styles.mainImageButton}
                  onClick={() => setIsViewerOpen(true)}
                  aria-label={`View full-size image ${selectedImageIndex + 1} of ${auction.listing.title}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={selectedImage.url} alt={`${auction.listing.title}, photo ${selectedImageIndex + 1}`} className={styles.mainImage} />
                </button>
              ) : (
                <div className={styles.noImage}>No photos are available for this listing.</div>
              )}
              <div className={styles.galleryShade} aria-hidden="true" />
              <div className={styles.galleryBadges}>
                {isActive && <span className={styles.liveBadge}><span /> Live auction</span>}
                <span className={styles.categoryBadge}>{auction.listing.category.name}</span>
              </div>
              {selectedImage && (
                <button type="button" onClick={() => setIsViewerOpen(true)} className={styles.fullscreenButton} aria-label="Open fullscreen image viewer">
                  <Maximize2 size={16} />
                </button>
              )}
              {auction.listing.images.length > 1 && (
                <>
                  <button type="button" className={`${styles.imageArrow} ${styles.imageArrowLeft}`} onClick={() => selectRelativeImage(-1)} aria-label="Previous photo">
                    <ChevronLeft size={21} />
                  </button>
                  <button type="button" className={`${styles.imageArrow} ${styles.imageArrowRight}`} onClick={() => selectRelativeImage(1)} aria-label="Next photo">
                    <ChevronRight size={21} />
                  </button>
                </>
              )}
              <div className={styles.galleryCaption}>
                <h1>{auction.listing.title}</h1>
                <p><MapPin size={14} aria-hidden="true" /> {location}</p>
              </div>
              {selectedImage && <span className={styles.imageCount}>{selectedImageIndex + 1} / {auction.listing.images.length}</span>}
            </div>
            {auction.listing.images.length > 0 && (
              <div className={styles.thumbnailRail} aria-label="Choose a listing photo">
                {auction.listing.images.map((image, index) => (
                  <button
                    type="button"
                    key={image.id}
                    onClick={() => setSelectedImageId(image.id)}
                    aria-label={`Show photo ${index + 1}`}
                    aria-pressed={selectedImage?.id === image.id}
                    className={`${styles.thumbnail} ${selectedImage?.id === image.id ? styles.thumbnailSelected : ""}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image.url} alt="" />
                  </button>
                ))}
                <span className={styles.galleryHint}>{auction.listing.images.length} {auction.listing.images.length === 1 ? "photo" : "photos"} · Select to view</span>
              </div>
            )}
          </section>

          <aside className={styles.bidPanel} aria-label="Auction bidding">
            <div className={styles.bidPanelTop}>
              <p className={styles.eyebrow}>Current {auction.type === "REVERSE" ? "lowest" : "highest"} bid</p>
              <p className={styles.currentBid}>{currentBid > 0 ? formatAmount(currentBid) : formatAmount(startingPrice)} <span>ETB</span></p>
              {currentBid <= 0 && <p className={styles.startingHint}>Starting bid</p>}
            </div>
            <div className={styles.bidStats}>
              <div><span>Starting bid</span><strong>{formatAmount(startingPrice)} ETB</strong></div>
              <div><span>Minimum increment</span><strong>{formatAmount(minBidIncrement)} ETB</strong></div>
              <div><span>Entry service fee</span><strong>{formatAmount(computedEntryFee)} ETB</strong></div>
              <div><span>Security deposit (1.5%)</span><strong>{formatAmount(computedSecurityDeposit)} ETB</strong></div>
            </div>
            <div className={styles.timerRow}>
              <span className={styles.timerIcon}><Clock3 size={16} /></span>
              <div><span>{hasEnded ? "Auction ended" : hasStarted ? "Time remaining" : "Starts in"}</span>
                {hasStarted && !hasEnded ? <CountdownTimer endTime={new Date(currentEndAt)} className={styles.timerValue} /> :
                  <strong className={styles.timerValue}>{hasEnded ? "Bidding closed" : formatDateTime(auction.startAt)}</strong>}
              </div>
            </div>

            {user?.role === "BUYER" && hasPaidEntranceFee && isActive && !hasEnded ? (
              <form onSubmit={handlePlaceBid} className={styles.bidForm}>
                <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  <CheckCircle2 size={13} /> Approved Bidder · Eligible to Bid
                </div>
                <h2>{currentBid > 0 ? (auction.type === "REVERSE" ? "Lower your bid" : "Place your bid") : "Place your bid"}</h2>
                <label htmlFor="bidAmount">Bid amount</label>
                <div className={styles.bidInputWrap}>
                  <input
                    id="bidAmount"
                    type="number"
                    step="0.01"
                    min={auction.type === "REVERSE" ? 0.01 : bidBoundary}
                    max={auction.type === "REVERSE" ? bidBoundary : undefined}
                    value={bidAmount}
                    onChange={(event) => setBidAmount(event.target.value)}
                    placeholder={formatAmount(bidBoundary)}
                    required
                  />
                  <span>ETB</span>
                </div>
                <p className={styles.bidHint}>{auction.type === "REVERSE" ? "Maximum" : "Minimum"} valid bid: {formatAmount(bidBoundary)} ETB</p>
                <button type="submit" disabled={isPlacingBid} className={styles.primaryButton}>
                  {isPlacingBid ? (
                    <>
                      <Loader2 size={16} className={styles.spin} /> Submitting bid…
                    </>
                  ) : (
                    <>
                      <Gavel size={15} />{" "}
                      {currentBid > 0
                        ? auction.type === "REVERSE"
                          ? "Lower bid"
                          : "Increase bid"
                        : "Place bid"}
                    </>
                  )}
                </button>
                <p className={styles.feeNote}><ShieldCheck size={14} /> Announces your bid immediately. Purchase payment is settled after the auction deadline if you win.</p>
                {message && (
                  <p
                    role={message.type === "error" ? "alert" : "status"}
                    className={message.type === "success" ? styles.successMessage : styles.errorMessage}
                  >
                    {message.text}
                  </p>
                )}
              </form>
            ) : user?.role === "BUYER" && !hasPaidEntranceFee ? (
              <div className={styles.participationBox}>
                <h2><LockKeyhole size={17} /> Bidder Participation</h2>
                {workflowStage === "ENTRY_FEE_PENDING" ? (
                  <>
                    <p>
                      Your entry-fee payment of <strong>{formatAmount(computedEntryFee)} ETB</strong> is currently <strong>PENDING</strong> admin verification. Bidder registration unlocks after approval.
                      {entranceFee?.paymentProofUrl && (
                        <> <a href={entranceFee.paymentProofUrl} target="_blank" rel="noopener noreferrer">View submitted proof <ExternalLink size={12} /></a></>
                      )}
                    </p>
                  </>
                ) : workflowStage === "ENTRY_FEE_REJECTED" ? (
                  <>
                    <p>
                      Your previous entry-fee proof was rejected{entranceFee?.entryFeeNote || entranceFee?.note ? `: ${entranceFee.entryFeeNote || entranceFee.note}` : ". Please submit a new proof."}
                    </p>
                    <button type="button" onClick={handlePayEntranceFee} className={styles.primaryButton}>
                      Resubmit Entry Fee Payment
                    </button>
                  </>
                ) : workflowStage === "REGISTRATION_INCOMPLETE" ? (
                  <>
                    <p>
                      Your entry fee is <strong>APPROVED</strong>! Complete the Professional Bidder Registration form &amp; 1.5% security deposit ({formatAmount(computedSecurityDeposit)} ETB) to apply for bidding approval.
                    </p>
                    <button type="button" onClick={() => router.push(`/auction/${auction.id}/register`)} className={styles.primaryButton}>
                      Complete Bidder Registration
                    </button>
                  </>
                ) : workflowStage === "REGISTRATION_CORRECTION" ? (
                  <>
                    <p>
                      <strong>Correction requested:</strong> {entranceFee?.correctionNote || entranceFee?.note || "Please review your registration details and documents."}
                    </p>
                    <button type="button" onClick={() => router.push(`/auction/${auction.id}/register`)} className={styles.primaryButton}>
                      Update &amp; Resubmit Registration
                    </button>
                  </>
                ) : workflowStage === "REGISTRATION_PENDING" ? (
                  <>
                    <p>
                      Your bidder registration is submitted and awaiting administrator review (<strong>PENDING_REVIEW</strong>). You will be notified once approved.
                    </p>
                    <button type="button" onClick={() => router.push(`/auction/${auction.id}/register`)} className={styles.secondaryButton}>
                      View Application Status
                    </button>
                  </>
                ) : workflowStage === "REGISTRATION_REJECTED" || workflowStage === "REGISTRATION_SUSPENDED" ? (
                  <p>
                    Your bidder application status is <strong>{entranceFee?.applicationStatus}</strong>.
                    {entranceFee?.correctionNote || entranceFee?.note ? ` Reason: ${entranceFee.correctionNote || entranceFee.note}` : " Bidding is not authorized for this account."}
                  </p>
                ) : (
                  <>
                    <p>
                      To participate in bidding, pay the <strong>{formatAmount(computedEntryFee)} ETB</strong> platform entry fee and complete bidder registration.
                    </p>
                    <button type="button" onClick={handlePayEntranceFee} className={styles.primaryButton}>
                      Pay Entry Fee to Bid
                    </button>
                  </>
                )}
              </div>
            ) : user ? (
              <p className={styles.bidUnavailable}>{hasEnded || !isActive ? "Bidding is not currently open." : "Buyer accounts can participate in this auction."}</p>
            ) : (
              <div className={styles.participationBox}>
                <h2><LockKeyhole size={17} /> Ready to bid?</h2>
                <p>Sign in as a buyer to participate in this auction.</p>
                <button type="button" onClick={() => router.push(`/login?redirect=/auction/${auction.id}`)} className={styles.primaryButton}>Sign in to bid</button>
              </div>
            )}
          </aside>
        </div>

        <div className={styles.contentGrid}>
          <div className={styles.mainColumn}>
            <section className={styles.panel}>
              <div className={styles.sectionHeading}>
                <div><span className={styles.sectionIcon}><FileCheck2 size={16} /></span><div><h2>Vehicle overview</h2><p>Specifications and listing details</p></div></div>
                <span className={styles.overviewCategory}>{auction.listing.category.name}</span>
              </div>
              <dl className={styles.specGrid}>
                {specs.map((spec) => (
                  <div key={spec.key} className={styles.specItem}>
                    <dt>{spec.label}</dt><dd>{spec.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className={styles.panel}>
              <div className={styles.sectionHeading}>
                <div><span className={styles.sectionIcon}><FileCheck2 size={16} /></span><div><h2>About this listing</h2><p>Seller description and key details</p></div></div>
              </div>
              <ExpandableDescription
                text={auction.listing.description}
                textClassName={styles.descriptionText}
                buttonClassName={styles.textButton}
              />
              <AuctionNoticeRules headingLevel="h3" />
              {auction.listing.features.length > 0 && (
                <div className={styles.features}>
                  <h3>Key features</h3>
                  <ul>{auction.listing.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
                </div>
              )}
            </section>

            <section className={styles.panel}>
              <div className={styles.sectionHeading}>
                <div><span className={`${styles.sectionIcon} ${styles.calendarIcon}`}><CalendarDays size={16} /></span><div><h2>Auction information</h2><p>Important dates and bidding terms</p></div></div>
              </div>
              <dl className={styles.auctionInfoGrid}>
                <div><dt>Auction status</dt><dd>{auction.status}</dd></div>
                {ownerMonitoring && (
                  <div><dt>Created date</dt><dd>{formatDateTime(ownerMonitoring.createdAt)}</dd></div>
                )}
                <div><dt>Auction starts</dt><dd>{formatDateTime(auction.startAt)}</dd></div>
                <div><dt>Auction ends</dt><dd>{formatDateTime(currentEndAt)}</dd></div>
                <div><dt>Starting price</dt><dd>{formatAmount(startingPrice)} ETB</dd></div>
                <div><dt>Minimum increment</dt><dd>{formatAmount(minBidIncrement)} ETB</dd></div>
                <div><dt>Entry service fee</dt><dd>{formatAmount(computedEntryFee)} ETB</dd></div>
                {ownerMonitoring && (
                  <>
                    <div>
                      <dt>Total participating bidders</dt>
                      <dd>
                        <Link
                          href={`/seller/auctions/${auction.id}/bidders`}
                          className="font-semibold text-blue-600 underline hover:text-blue-700 dark:text-blue-400"
                        >
                          {ownerMonitoring.registeredBiddersCount} registered bidders
                        </Link>
                      </dd>
                    </div>
                    <div><dt>Total approved bids</dt><dd>{ownerMonitoring.totalApprovedBidsCount}</dd></div>
                  </>
                )}
                <div><dt>Listing condition</dt><dd>{auction.listing.condition.replaceAll("_", " ").toLowerCase()}</dd></div>
                <div className={styles.termsItem}><dt>Bidding terms</dt><dd>Bids must meet the minimum increment and are subject to participation fee approval.</dd></div>
              </dl>
            </section>

            {auction.type === "REVERSE" && (
              <section className={styles.panel}>
                <div className={styles.sectionHeading}>
                  <div><span className={styles.sectionIcon}><Gavel size={16} /></span><div><h2>Live reverse bids</h2><p>Approved company bids, refreshed automatically</p></div></div>
                </div>
                {!canViewLiveReverseBids ? <p className={styles.emptyState}>Sign in and receive approval for this auction to view company bid details.</p> :
                  liveFeedError ? <p role="alert" className={styles.errorMessage}>{liveFeedError}</p> :
                    liveBids.length > 0 ? <div className={styles.bidList}>
                      {liveBids.map((bid) => <div className={styles.bidRow} key={bid.id}>
                        <div><strong>{bid.companyName}</strong><time dateTime={bid.createdAt}>{formatDateTime(bid.createdAt)}</time></div><span>{formatAmount(bid.amount)} ETB</span>
                      </div>)}
                    </div> : <p className={styles.emptyState}>{isActive ? "Waiting for approved bids…" : "No approved bids yet."}</p>}
              </section>
            )}

            {auction.listing.videoUrl && (
              <section className={styles.panel}>
                <div className={styles.sectionHeading}>
                  <div><span className={styles.sectionIcon}><Video size={16} /></span><div><h2>Listing video</h2><p>Video provided by the seller</p></div></div>
                  <a className={styles.videoLink} href={auction.listing.videoUrl} target="_blank" rel="noopener noreferrer">Open video <ExternalLink size={14} /></a>
                </div>
                {youtubeEmbedUrl ? (
                  <div className={styles.videoFrame}><iframe src={youtubeEmbedUrl} title={`${auction.listing.title} listing video`} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div>
                ) : (
                  <a className={styles.externalVideo} href={auction.listing.videoUrl} target="_blank" rel="noopener noreferrer"><Video size={22} /><span>Watch listing video</span><ExternalLink size={15} /></a>
                )}
              </section>
            )}
          </div>

          <aside className={styles.sideColumn}>
            <section className={styles.panel}>
              <div className={styles.sectionHeading}><div><h2>Seller</h2><p>Listing owner</p></div></div>
              <div className={styles.sellerIdentity}>
                <span className={styles.sellerAvatar}>{initials(auction.listing.seller.name)}</span>
                <div className={styles.sellerNameBlock}>
                  <strong>{auction.listing.seller.sellerProfile?.businessName || auction.listing.seller.name}</strong>
                  {auction.listing.seller.sellerProfile?.businessName && <span>{auction.listing.seller.name}</span>}
                  {auction.listing.seller.sellerProfile?.status === "APPROVED" && <span className={styles.verified}><BadgeCheck size={13} /> Identity verified</span>}
                </div>
              </div>
              {(auction.listing.seller.email || auction.listing.seller.phone) && (
                <div className={styles.sellerContacts}>
                  {auction.listing.seller.email && <a href={`mailto:${auction.listing.seller.email}`}><Mail size={14} />{auction.listing.seller.email}</a>}
                  {auction.listing.seller.phone && <a href={`tel:${auction.listing.seller.phone}`}><Phone size={14} />{auction.listing.seller.phone}</a>}
                </div>
              )}
              {user?.role === "BUYER" && (hasPaidEntranceFee || hasEntryFeeApproved) && (
                <div className={styles.inquiryBlock}>
                  <div className={styles.inquiryTitle}><Building2 size={15} /> Contact seller</div>
                  <form onSubmit={handleSendInquiry}>
                    <label htmlFor="seller-inquiry">Send a question</label>
                    <textarea id="seller-inquiry" name="message" value={inquiryText} onChange={(event) => setInquiryText(event.target.value)} minLength={10} maxLength={2000} required rows={3} placeholder="Ask about this listing…" />
                    <p>Your account email ({user.email}) is included.</p>
                    <button type="submit" disabled={isSendingInquiry} className={styles.secondaryButton}>
                      {isSendingInquiry ? <Loader2 size={14} className={styles.spin} /> : <Send size={14} />}{isSendingInquiry ? "Sending…" : "Send inquiry"}
                    </button>
                    {inquiryMessage && <p role="status" className={inquiryMessage.type === "success" ? styles.successMessage : styles.errorMessage}>{inquiryMessage.text}</p>}
                  </form>
                </div>
              )}
              <p className={styles.privacyNote}><ShieldCheck size={14} /> Seller documents and personal identity records remain private.</p>
            </section>

            <section className={styles.panel}>
              <div className={styles.sectionHeading}>
                <div><span className={`${styles.sectionIcon} ${styles.bidIcon}`}><Gavel size={16} /></span><div><h2>Top approved bids</h2><p>Ranked by bid amount · maximum 10</p></div></div>
              </div>
              {auction.bids.length > 0 ? (
                <ol className={styles.bidList}>
                  {auction.bids.map((bid, index) => (
                    <li key={bid.id} className={`${styles.bidRow} ${index === 0 ? styles.topBid : ""}`}>
                      <div className={styles.bidderInfo}>
                        <span className={styles.bidRank}>{index === 0 ? <CheckCircle2 size={14} /> : String(index + 1).padStart(2, "0")}</span>
                        <div><strong>{bid.bidder.name}</strong><time dateTime={bid.createdAt}>{formatDateTime(bid.createdAt)}</time></div>
                      </div>
                      <span className={styles.bidAmount}>{formatAmount(bid.amount)} ETB</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <div className={styles.emptyBids}><Gavel size={20} /><strong>No approved bids yet</strong><span>Be the first to participate in this auction.</span></div>
              )}
            </section>
          </aside>
        </div>
      </div>

      {isViewerOpen && selectedImage && (
        <div className={styles.viewerBackdrop} role="dialog" aria-modal="true" aria-label={`${auction.listing.title} photo viewer`} onMouseDown={(event) => { if (event.target === event.currentTarget) setIsViewerOpen(false); }}>
          <button type="button" className={styles.viewerClose} onClick={() => setIsViewerOpen(false)} aria-label="Close image viewer"><X size={22} /></button>
          {auction.listing.images.length > 1 && <button type="button" className={`${styles.viewerArrow} ${styles.viewerArrowLeft}`} onClick={() => selectRelativeImage(-1)} aria-label="Previous photo"><ChevronLeft size={28} /></button>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.viewerImage} src={selectedImage.url} alt={`${auction.listing.title}, photo ${selectedImageIndex + 1}`} />
          {auction.listing.images.length > 1 && <button type="button" className={`${styles.viewerArrow} ${styles.viewerArrowRight}`} onClick={() => selectRelativeImage(1)} aria-label="Next photo"><ChevronRight size={28} /></button>}
          <p className={styles.viewerCaption}>{auction.listing.title} · {selectedImageIndex + 1} / {auction.listing.images.length}</p>
        </div>
      )}

      <BidderStatusDialog
        isOpen={showApprovalDialog}
        variant="approved"
        auctionTitle={auction.listing.title}
        onClose={() => {
          setShowApprovalDialog(false);
          if (entranceFee?.id) {
            void markApprovalDialogSeenAction(entranceFee.id);
          }
        }}
        onAction={() => {
          setShowApprovalDialog(false);
          if (entranceFee?.id) {
            void markApprovalDialogSeenAction(entranceFee.id);
          }
          document.getElementById("bidAmount")?.focus();
        }}
        actionLabel="Start Bidding"
      />

      {bidPopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bid-response-dialog-title"
        >
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="relative bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 px-6 pb-6 pt-7 text-center text-white">
              <button
                type="button"
                onClick={() => setBidPopup(null)}
                aria-label="Close dialog"
                className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
              >
                <X size={18} />
              </button>
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 ring-4 ring-white/25">
                <CheckCircle2 size={30} className="text-white" />
              </div>
              <h3
                id="bid-response-dialog-title"
                className="text-xl font-extrabold"
              >
                Bid Submitted!
              </h3>
              <p className="mt-1 text-sm font-semibold text-emerald-100">
                {formatAmount(bidPopup.amount)} ETB
              </p>
            </div>

            <div className="space-y-5 p-6 text-center">
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {bidPopup.message}
              </p>
              <button
                type="button"
                onClick={() => setBidPopup(null)}
                className="w-full rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/25 transition hover:bg-emerald-700"
              >
                OK, Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
