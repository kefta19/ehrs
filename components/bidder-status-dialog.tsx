"use client";

import { CheckCircle2, Award, ArrowRight, X, ShieldCheck } from "lucide-react";

interface BidderStatusDialogProps {
  isOpen: boolean;
  variant: "submitted" | "approved";
  auctionTitle?: string;
  onClose: () => void;
  onAction?: () => void;
  actionLabel?: string;
}

export function BidderStatusDialog({
  isOpen,
  variant,
  auctionTitle,
  onClose,
  onAction,
  actionLabel,
}: BidderStatusDialogProps) {
  if (!isOpen) return null;

  const isApproved = variant === "approved";

  const title = isApproved
    ? "Congratulations! You Are Approved to Bid!"
    : "Registration Submitted Successfully!";

  const message = isApproved
    ? "You have successfully completed the bidder registration process. Your account is now authorized to participate in this auction. Good luck with your bidding!"
    : "Your bidder registration has been submitted successfully. Our administration team will review your information and documents. You will receive a notification once your application is approved.";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bidder-status-dialog-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div
          className={`relative px-6 pb-6 pt-7 text-white ${
            isApproved
              ? "bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700"
              : "bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-700"
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
          >
            <X size={18} />
          </button>

          <div className="flex flex-col items-center text-center">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 ring-4 ring-white/25">
              {isApproved ? (
                <Award size={34} className="text-white" />
              ) : (
                <CheckCircle2 size={34} className="text-white" />
              )}
            </div>
            <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider">
              <ShieldCheck size={12} />
              {isApproved ? "Bidding Authorized" : "Application Received"}
            </span>
            <h3
              id="bidder-status-dialog-title"
              className="text-xl font-extrabold leading-snug"
            >
              {title}
            </h3>
          </div>
        </div>

        <div className="space-y-5 p-6">
          {auctionTitle && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center dark:border-slate-700 dark:bg-slate-800/70">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Auction Listing
              </p>
              <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                {auctionTitle}
              </p>
            </div>
          )}

          <p className="text-center text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {message}
          </p>

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                if (onAction) onAction();
                else onClose();
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-lg transition ${
                isApproved
                  ? "bg-emerald-600 shadow-emerald-600/25 hover:bg-emerald-700"
                  : "bg-blue-600 shadow-blue-600/25 hover:bg-blue-700"
              }`}
            >
              <span>
                {actionLabel || (isApproved ? "Start Bidding" : "View Status")}
              </span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
