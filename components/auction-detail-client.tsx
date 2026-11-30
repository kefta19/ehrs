"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Pagination } from "./pagination";
import {
  submitAuctionInquiryAction,
} from "@/app/actions/buyer";
import {
  BadgeCheck,
  Building2,
  Calendar,
  Clock,
  DollarSign,
  FileCheck2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldCheck,
  User,
  Video,
  Loader2,
  X,
} from "lucide-react";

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
  entranceFee: {
    status?: string;
    paymentProofUrl?: string | null;
    note?: string | null;
  } | null;
}

type LiveReverseBid = {
  id: string;
  amount: string;
  createdAt: string;
  companyName: string;
};

export function AuctionDetailClient({
  auction,
  user,
  hasPaidEntranceFee,
  entranceFee,
}: AuctionDetailClientProps) {
  const router = useRouter();
  const [bidAmount, setBidAmount] = useState("");
  const [isPlacingBid, setIsPlacingBid] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [inquiryText, setInquiryText] = useState("");
  const [isSendingInquiry, setIsSendingInquiry] = useState(false);
  const [inquiryMessage, setInquiryMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [bidsPage, setBidsPage] = useState(1);
  const [bidsPageSize, setBidsPageSize] = useState(10);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(
    auction.listing.images[0]?.id ?? null,
  );
  const [liveBids, setLiveBids] = useState<LiveReverseBid[]>([]);
  const [liveCurrentBid, setLiveCurrentBid] = useState<string | null>(null);
  const [liveEndAt, setLiveEndAt] = useState<string | null>(null);
  const [liveFeedError, setLiveFeedError] = useState<string | null>(null);
  const canViewLiveReverseBids =
    user?.role === "ADMIN" ||
    user?.id === auction.listing.seller.id ||
    (user?.role === "BUYER" && hasPaidEntranceFee);

  useEffect(() => {
    if (
      auction.type !== "REVERSE" ||
      auction.status !== "ACTIVE" ||
      !canViewLiveReverseBids
    )
      return;

    const controller = new AbortController();
    const refreshLiveBids = async () => {
      try {
        const response = await fetch(
          `/api/auctions/${encodeURIComponent(auction.id)}/live-bids`,
          { cache: "no-store", signal: controller.signal },
        );
        const data = (await response.json()) as {
          bids?: LiveReverseBid[];
          currentBid?: string;
          endAt?: string;
          error?: string;
        };
        if (!response.ok)
          throw new Error(data.error ?? "Could not load live bids.");
        setLiveBids(data.bids ?? []);
        setLiveCurrentBid(data.currentBid ?? "0");
        setLiveEndAt(data.endAt ?? null);
        setLiveFeedError(null);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        setLiveFeedError(
          error instanceof Error ? error.message : "Could not load live bids.",
        );
      }
    };

    void refreshLiveBids();
    const interval = setInterval(() => void refreshLiveBids(), 3000);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [auction.id, auction.status, auction.type, canViewLiveReverseBids]);

  useEffect(() => {
    if (auction.status !== "ACTIVE" || auction.result) return;

    const timeUntilEnd =
      new Date(liveEndAt ?? auction.endAt).getTime() - Date.now();
    const refreshDelay =
      timeUntilEnd > 0 ? timeUntilEnd + 1000 : 30_000;
    const timeout = setTimeout(() => router.refresh(), refreshDelay);
    return () => clearTimeout(timeout);
  }, [auction.endAt, auction.result, auction.status, liveEndAt, router]);

  const totalBids = auction.bids.length;
  const totalBidsPages = Math.max(1, Math.ceil(totalBids / bidsPageSize));
  const paginatedBids = auction.bids.slice(
    (bidsPage - 1) * bidsPageSize,
    bidsPage * bidsPageSize,
  );

  const handlePayEntranceFee = () => {
    if (!user) {
      router.push(`/login?redirect=/auction/${auction.id}`);
      return;
    }
    router.push(`/payment/entry-fee?auctionId=${auction.id}`);
  };
  
  const handlePlaceBid = (e: React.FormEvent) => {
    e.preventDefault();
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
      (auction.type === "REVERSE"
        ? amount > bidBoundary
        : amount < bidBoundary)
    ) {
      setMessage({
        type: "error",
        text:
          auction.type === "REVERSE"
            ? `Your bid must be no more than ${bidBoundary.toLocaleString()} ETB.`
            : `Your bid must be at least ${bidBoundary.toLocaleString()} ETB.`,
      });
      return;
    }

    setIsPlacingBid(true);
    router.push(
      `/payment/bid?auctionId=${encodeURIComponent(auction.id)}&bidAmount=${encodeURIComponent(bidAmount)}`,
    );
  };

  const handleSendInquiry = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSendingInquiry(true);
    setInquiryMessage(null);

    const formElement = e.currentTarget;
    const formData = new FormData(formElement);
    formData.set("auctionId", auction.id);
    const result = await submitAuctionInquiryAction(formData);
    if (result.success) {
      setInquiryMessage({
        type: "success",
        text: result.message ?? "Your inquiry was sent to the seller.",
      });
      setInquiryText("");
    } else {
      setInquiryMessage({
        type: "error",
        text: result.error ?? "Your inquiry could not be sent.",
      });
    }
    if (result.success) formElement.reset();
    setIsSendingInquiry(false);
  };

  const now = new Date();
  const isActive = auction.status === "ACTIVE";
  const isScheduled = auction.status === "SCHEDULED";
  const hasStarted = now >= new Date(auction.startAt);
  const currentEndAt = liveEndAt ?? auction.endAt;
  const hasEnded = now >= new Date(currentEndAt);

  const formatTime = (date: Date | string) => {
    return new Date(date).toLocaleString();
  };

  const timeLeft = Math.max(0, new Date(currentEndAt).getTime() - now.getTime());
  const hoursLeft = Math.floor(timeLeft / (1000 * 60 * 60));
  const minutesLeft = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));

  const currentBid = Number(liveCurrentBid ?? auction.currentHighestBid);
  const startingPrice = Number(auction.startingPrice);
  const minBidIncrement = Number(auction.minBidIncrement);
  const bidBoundary =
    currentBid > 0
      ? currentBid +
        (auction.type === "REVERSE" ? -minBidIncrement : minBidIncrement)
      : startingPrice;
  const selectedImage =
    auction.listing.images.find((image) => image.id === selectedImageId) ??
    auction.listing.images[0];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-blue-50/50 text-foreground transition-colors dark:from-slate-950 dark:via-slate-950 dark:to-slate-900">
      <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        <header className="mb-5 rounded-3xl border border-blue-100/80 bg-gradient-to-br from-white via-white to-blue-50/70 p-6 shadow-lg shadow-slate-200/50 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/30 dark:shadow-black/20 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ring-black/5 ${
                isActive ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" : isScheduled ? "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300" : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}>
                {auction.status}
              </span>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                {auction.listing.category.name}
              </span>
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-100 dark:bg-indigo-950 dark:text-indigo-300 dark:ring-indigo-900">
                {auction.type === "REVERSE" ? "Reverse auction" : "Forward auction"}
              </span>
              {auction.listing.seller.sellerProfile?.status === "APPROVED" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-100 dark:bg-teal-950 dark:text-teal-300 dark:ring-teal-900">
                  <BadgeCheck size={14} /> Seller verified
                </span>
              )}
            </div>
            {user?.role === "BUYER" && (
              <button
                type="button"
                onClick={() => router.push("/buyer?tab=browse")}
                aria-label="Close auction details and return to browse"
                title="Close details"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white/80 text-slate-500 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-blue-800 dark:hover:bg-blue-950 dark:hover:text-blue-300"
              >
                <X size={18} />
              </button>
            )}
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            {auction.listing.title}
          </h1>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-sm text-slate-600 ring-1 ring-slate-200/80 dark:bg-slate-800/80 dark:text-slate-300 dark:ring-slate-700">
            <MapPin size={16} className="shrink-0 text-blue-600" />
            {auction.listing.city}, {auction.listing.region}, {auction.listing.country}
          </p>
          {auction.result?.reserveMet &&
          auction.result.winnerReviewStatus === "PENDING" ? (
            <p className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              The final eligible bid is awaiting administrator review.
            </p>
          ) : auction.result?.reserveMet &&
            auction.result.winnerReviewStatus === "REJECTED" ? (
            <p className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              The administrator did not approve the proposed winner.
            </p>
          ) : auction.result ? (
            <section className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/40">
              <h2 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                {auction.result.reserveMet
                  ? "Auction winner"
                  : "Auction ended — reserve not met"}
              </h2>
              <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">
                {auction.result.reserveMet
                  ? "Winning bid: "
                  : `${auction.type === "REVERSE" ? "Lowest" : "Highest"} bid: `}
                {Number(auction.result.winningAmount).toLocaleString()} ETB
              </p>
              {auction.result.reserveMet && (
                <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">
                  Winning bidder:{" "}
                  {auction.result.isCurrentUserWinner
                    ? "You"
                    : auction.result.winningBidderName ?? "Winner confirmed"}
                </p>
              )}
              {!auction.result.reserveMet && (
                <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">
                  No winner was confirmed for this auction.
                </p>
              )}
            </section>
          ) : auction.status === "CLOSED" ? (
            <p className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              Bidding has ended. No bids were placed, so there is no winner.
            </p>
          ) : null}
        </header>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Main Content */}
          <div className="space-y-5 lg:col-span-2">
            <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-4 shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/10 sm:p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">Gallery</p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">Listing photos</h2>
                </div>
                {auction.listing.images.length > 1 && (
                  <span className="rounded-full bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    {auction.listing.images.length} photos
                  </span>
                )}
              </div>
              {auction.listing.images.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_112px]">
                  <a
                    href={selectedImage?.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group relative block h-64 overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-800 sm:h-[25rem]"
                    aria-label={`Open full-size photo of ${auction.listing.title}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedImage?.url}
                      alt={`${auction.listing.title} photo`}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute inset-x-4 bottom-4 flex items-center justify-between rounded-xl bg-slate-950/65 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm">
                      <span>View full image</span>
                      <span>{Math.max(1, auction.listing.images.findIndex((image) => image.id === selectedImage?.id) + 1)} / {auction.listing.images.length}</span>
                    </span>
                  </a>
                  <div className="flex gap-2 overflow-x-auto sm:flex-col sm:overflow-y-auto">
                    {auction.listing.images.map((image, index) => (
                    <a
                      key={image.id}
                      href={image.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(event) => {
                        event.preventDefault();
                        setSelectedImageId(image.id);
                      }}
                      className={`group relative h-20 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 ring-2 transition dark:bg-slate-800 sm:h-24 sm:w-full ${selectedImage?.id === image.id ? "ring-blue-500" : "ring-transparent hover:ring-blue-200 dark:hover:ring-blue-800"}`}
                      aria-label={`Show photo ${index + 1} of ${auction.listing.title}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={image.url}
                        alt={`${auction.listing.title} photo`}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </a>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-slate-50 py-16 text-center text-sm text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  No photos are available for this listing.
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/10 sm:p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Full listing description</h2>
              <p className={`mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-700 dark:text-slate-300 ${isDescriptionExpanded ? "" : "line-clamp-3"}`}>
                {auction.listing.description}
              </p>
              {auction.listing.description.length > 180 && (
                <button
                  type="button"
                  onClick={() => setIsDescriptionExpanded((expanded) => !expanded)}
                  aria-expanded={isDescriptionExpanded}
                  className="mt-2 text-sm font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                >
                  {isDescriptionExpanded ? "Show less" : "Show more"}
                </button>
              )}
              {auction.listing.videoUrl && (
                <a
                  href={auction.listing.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-600/25"
                >
                  <Video size={17} /> Open listing video
                </a>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/10 sm:p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Asset information</h2>
              <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Location</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-white">
                    {[auction.listing.address, auction.listing.city, auction.listing.region, auction.listing.country].filter(Boolean).join(", ")}
                  </dd>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Category</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-white">{auction.listing.category.name}</dd>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Condition</dt>
                  <dd className="mt-1 text-sm font-medium capitalize text-slate-900 dark:text-white">
                    {auction.listing.condition.replaceAll("_", " ").toLowerCase()}
                  </dd>
                </div>
              </dl>
              {auction.listing.features.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">Features</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {auction.listing.features.map((feature) => (
                      <span key={feature} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-200">{feature}</span>
                    ))}
                  </div>
                </div>
              )}
              {auction.listing.attributes && Object.keys(auction.listing.attributes).length > 0 && (
                <dl className="mt-5 grid gap-3 sm:grid-cols-2">
                  {Object.entries(auction.listing.attributes).map(([key, value]) => (
                    <div key={key} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                      <dt className="text-xs text-slate-500">{key.replaceAll("_", " ")}</dt>
                      <dd className="mt-1 break-words text-sm font-medium text-slate-800 dark:text-slate-200">
                        {typeof value === "string" || typeof value === "number" || typeof value === "boolean"
                          ? String(value)
                          : JSON.stringify(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>

            <section className="rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-5 shadow-sm dark:border-blue-900 dark:from-blue-950/50 dark:to-slate-900">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 shrink-0 text-blue-700 dark:text-blue-300" size={20} />
                <div>
                  <h2 className="font-bold text-slate-900 dark:text-white">Seller privacy and document review</h2>
                  <p className="mt-1 text-sm leading-6 text-slate-700 dark:text-slate-300">
                    The seller&apos;s identity is reviewed by the platform. National ID numbers, ID files, and ownership documents are private and are not shared with buyers.
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/10 sm:p-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {auction.type === "REVERSE" ? "Reverse bid history" : "Bid history"}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {auction.bids.length} {auction.bids.length === 1 ? "bid" : "bids"} · Other bidders are anonymized.
              </p>
              {auction.bids.length > 0 ? (
                <>
                  <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                    {paginatedBids.map((bid) => (
                      <div key={bid.id} className="flex items-center justify-between gap-4 py-3">
                        <div>
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{bid.bidder.name}</span>
                          <time className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400" dateTime={bid.createdAt}>
                            {formatTime(bid.createdAt)}
                          </time>
                        </div>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{Number(bid.amount).toLocaleString()} ETB</span>
                      </div>
                    ))}
                  </div>
                  <Pagination
                    currentPage={bidsPage}
                    totalPages={totalBidsPages}
                    totalItems={totalBids}
                    pageSize={bidsPageSize}
                    onPageChange={setBidsPage}
                    onPageSizeChange={setBidsPageSize}
                    pageSizeOptions={[5, 10, 20]}
                    itemName="bids"
                    className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800"
                  />
                </>
              ) : (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No bids yet. Be the first to participate.</p>
              )}
            </section>
            {auction.type === "REVERSE" && (
              <section className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-5 shadow-sm dark:border-indigo-900 dark:from-indigo-950/40 dark:to-slate-900 sm:p-6">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  Live reverse bids
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Authorized participants see approved company names and bid amounts. Updates refresh automatically.
                </p>
                {!canViewLiveReverseBids ? (
                  <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
                    Sign in and receive approval for this auction to view the live company bid feed.
                  </p>
                ) : liveFeedError ? (
                  <p role="alert" className="mt-4 text-sm text-rose-700 dark:text-rose-300">
                    {liveFeedError}
                  </p>
                ) : liveBids.length > 0 ? (
                  <div className="mt-4 divide-y divide-indigo-100 dark:divide-indigo-900">
                    {liveBids.map((bid) => (
                      <div key={bid.id} className="flex items-center justify-between gap-4 py-3">
                        <div>
                          <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                            {bid.companyName}
                          </span>
                          <time className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400" dateTime={bid.createdAt}>
                            {formatTime(bid.createdAt)}
                          </time>
                        </div>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {Number(bid.amount).toLocaleString()} ETB
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                    {isActive ? "Waiting for approved bids…" : "No approved bids yet."}
                  </p>
                )}
              </section>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-5 lg:sticky lg:top-6 lg:self-start">
            <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/10">
              <div className="border-b border-slate-100 bg-gradient-to-r from-blue-50 to-white px-5 py-4 dark:border-slate-800 dark:from-blue-950/50 dark:to-slate-900 sm:px-6">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">Live auction</p>
                <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">Auction overview</h2>
              </div>
              <div className="p-5 sm:p-6">
              <dl className="mt-4 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"><DollarSign size={18} /></div>
                  <div className="min-w-0">
                    <dt className="text-xs text-slate-500">
                      Current {auction.type === "REVERSE" ? "lowest" : "highest"} bid
                    </dt>
                    <dd className="mt-0.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                      {currentBid > 0 ? `${currentBid.toLocaleString()} ETB` : `${startingPrice.toLocaleString()} ETB starting`}
                    </dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><DollarSign size={18} /></div>
                  <div>
                    <dt className="text-xs text-slate-500">Minimum increment</dt>
                    <dd className="font-semibold text-slate-800 dark:text-slate-200">{minBidIncrement.toLocaleString()} ETB</dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><Calendar size={18} /></div>
                  <div>
                    <dt className="text-xs text-slate-500">Auction starts</dt>
                    <dd className="text-sm font-medium text-slate-800 dark:text-slate-200">{formatTime(auction.startAt)}</dd>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><Clock size={18} /></div>
                  <div>
                    <dt className="text-xs text-slate-500">Auction ends</dt>
                    <dd className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {hasEnded ? "Auction ended" : hasStarted ? `${hoursLeft}h ${minutesLeft}m remaining` : formatTime(currentEndAt)}
                    </dd>
                  </div>
                </div>
              </dl>
              </div>
            </section>

            {/* Entrance Fee */}
            {!hasPaidEntranceFee && (
              <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm dark:border-amber-900 dark:from-amber-950/40 dark:to-slate-900 sm:p-6">
                <h2 className="mb-2 flex items-center gap-2 text-lg font-bold text-amber-900 dark:text-amber-200">
                  <Lock className="h-5 w-5" />
                  Participation requirements
                </h2>
                {entranceFee?.status === "PENDING" ? (
                  <div className="space-y-2 text-sm text-amber-900 dark:text-amber-200">
                    <p>Your payment proof is under review. Bidding and seller inquiries unlock after approval.</p>
                    {entranceFee.paymentProofUrl && (
                      <a href={entranceFee.paymentProofUrl} target="_blank" rel="noopener noreferrer" className="block underline">
                        View submitted payment proof
                      </a>
                    )}
                  </div>
                ) : (
                  <>
                    <p className="mb-4 text-sm leading-6 text-amber-800 dark:text-amber-200">
                      Complete the auction entrance-fee requirement. Bidding and seller inquiries become available after payment is verified.
                    </p>
                    {entranceFee?.status === "REJECTED" && (
                      <p className="mb-4 text-sm text-rose-700 dark:text-rose-300">
                        Previous proof rejected{entranceFee.note ? `: ${entranceFee.note}` : "."} Please resubmit with a valid receipt.
                      </p>
                    )}
                    <button
                      onClick={handlePayEntranceFee}
                      className="w-full rounded-xl bg-gradient-to-r from-amber-600 to-orange-500 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-amber-600/20 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-amber-600/25"
                    >
                      {entranceFee?.status === "REJECTED" ? "Resubmit Payment Proof" : "Pay Entrance Fee"}
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Seller Contact - Only shown if authenticated and paid entrance fee */}
            {user?.role === "BUYER" && hasPaidEntranceFee && (
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/10 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">Contact the seller</h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Your email is included with your inquiry.</p>
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    <User size={20} />
                  </div>
                </div>

                <div className="mt-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <User size={17} className="mt-0.5 text-slate-400" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{auction.listing.seller.name}</p>
                      {auction.listing.seller.sellerProfile?.businessName && (
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <Building2 size={13} /> {auction.listing.seller.sellerProfile.businessName}
                        </p>
                      )}
                    </div>
                  </div>
                  {auction.listing.seller.email && (
                    <a
                      href={`mailto:${auction.listing.seller.email}`}
                      className="flex items-center gap-3 break-all text-sm font-medium text-blue-700 hover:underline dark:text-blue-300"
                    >
                      <Mail size={17} className="shrink-0" /> {auction.listing.seller.email}
                    </a>
                  )}
                  {auction.listing.seller.phone && (
                    <a
                      href={`tel:${auction.listing.seller.phone}`}
                      className="flex items-center gap-3 text-sm font-medium text-blue-700 hover:underline dark:text-blue-300"
                    >
                      <Phone size={17} className="shrink-0" /> {auction.listing.seller.phone}
                    </a>
                  )}
                  {auction.listing.seller.sellerProfile?.status === "APPROVED" && (
                    <p className="flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      <FileCheck2 size={16} /> Seller identity verified by the platform
                    </p>
                  )}
                </div>

                <form onSubmit={handleSendInquiry} className="mt-5 border-t border-slate-100 pt-5 dark:border-slate-800">
                  <label htmlFor="seller-inquiry" className="block text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Send an inquiry
                  </label>
                  <textarea
                    id="seller-inquiry"
                    name="message"
                    value={inquiryText}
                    onChange={(event) => setInquiryText(event.target.value)}
                    minLength={10}
                    maxLength={2000}
                    required
                    rows={4}
                    placeholder="Ask the seller a question about this listing..."
                    className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-blue-900/50"
                  />
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    10–2,000 characters. Your account email ({user.email}) will be included.
                  </p>
                  <button
                    type="submit"
                    disabled={isSendingInquiry}
                    className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-600/25 disabled:cursor-wait disabled:opacity-60"
                  >
                    {isSendingInquiry ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                    {isSendingInquiry ? "Sending inquiry..." : "Send inquiry"}
                  </button>
                  {inquiryMessage && (
                    <p
                      role="status"
                      className={`mt-3 rounded-xl p-3 text-sm ${
                        inquiryMessage.type === "success"
                          ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                      }`}
                    >
                      {inquiryMessage.text}
                    </p>
                  )}
                </form>
              </section>
            )}

            {/* Place Bid Form */}
            {user?.role === "BUYER" && hasPaidEntranceFee && isActive && !hasEnded && (
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/10 sm:p-6">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {currentBid > 0
                    ? auction.type === "REVERSE"
                      ? "Lower your bid"
                      : "Increase your bid"
                    : "Place your bid"}
                </h2>
                <form onSubmit={handlePlaceBid} className="space-y-4">
                  <div>
                    <label htmlFor="bidAmount" className="mb-1 mt-4 block text-sm font-medium text-slate-800 dark:text-slate-200">
                      {auction.type === "REVERSE"
                        ? "Reverse bid (ETB)"
                        : "Bid Amount (ETB)"}
                    </label>
                    <input
                      id="bidAmount"
                      type="number"
                      step="0.01"
                      min={auction.type === "REVERSE" ? 0.01 : bidBoundary}
                      max={auction.type === "REVERSE" ? bidBoundary : undefined}
                      value={bidAmount}
                      onChange={(e) => setBidAmount(e.target.value)}
                      placeholder={`${auction.type === "REVERSE" ? "Maximum" : "Minimum"}: ${bidBoundary.toLocaleString()} ETB`}
                      required
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {auction.type === "REVERSE" ? "Maximum" : "Minimum"} valid bid:{" "}
                      {bidBoundary.toLocaleString()} ETB
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-3 font-semibold text-white shadow-md shadow-blue-600/20 transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-blue-600/25 disabled:opacity-50"
                    disabled={isPlacingBid}
                  >
                    {isPlacingBid ? (
                      <>
                        <Loader2 className="inline mr-2 h-4 w-4 animate-spin" />
                        Placing Bid...
                      </>
                    ) : (
                      "Continue to Bid Payment"
                    )}
                  </button>
                </form>
                {message && (
                  <div role="status" className={`mt-4 rounded-xl p-3 ${
                    message.type === "error" ? "bg-red-50 border border-red-200 text-red-800" : "bg-green-50 border border-green-200 text-green-800"
                  }`}>
                    {message.text}
                  </div>
                )}
              </section>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
