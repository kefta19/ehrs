"use client";

import { useState } from "react";

export function SparklineChart({
  values,
  colorClass = "text-blue-600",
}: {
  values: number[];
  colorClass?: string;
}) {
  const safeValues =
    values.length >= 2 ? values : values.length === 1 ? [0, values[0]] : [0, 0];
  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const span = max - min || 1;
  const width = 96;
  const height = 28;
  const pad = 3;

  const points = safeValues
    .map((val, idx) => {
      const x =
        pad + (idx / Math.max(1, safeValues.length - 1)) * (width - pad * 2);
      const y =
        height - pad - ((val - min) / span) * (height - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
      className={`h-7 w-24 shrink-0 ${colorClass}`}
      fill="none"
    >
      <polyline
        points={points}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export type TimeSeriesBucket = {
  label: string;
  count: number;
  amount?: number;
};

export function BiddingActivityChart({
  buckets,
  granularityLabel,
}: {
  buckets: TimeSeriesBucket[];
  granularityLabel: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxCount = Math.max(1, ...buckets.map((b) => b.count));

  if (buckets.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-500">
        No bidding activity recorded for this selection.
      </div>
    );
  }

  return (
    <figure className="space-y-3">
      <div className="flex h-48 items-end gap-2 rounded-xl border border-slate-100 bg-slate-50/50 px-3 pt-6 pb-2">
        {buckets.map((bucket, idx) => {
          const pct = Math.round((bucket.count / maxCount) * 100);
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={bucket.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="group relative flex flex-1 flex-col items-center justify-end h-full min-w-0"
            >
              {isHovered && (
                <div className="pointer-events-none absolute -top-5 z-10 whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow">
                  {bucket.label}: {bucket.count} bid{bucket.count === 1 ? "" : "s"}
                </div>
              )}
              <div className="flex w-full flex-1 items-end justify-center">
                <div
                  style={{ height: `${Math.max(bucket.count > 0 ? 10 : 3, pct)}%` }}
                  className={`w-full max-w-[34px] rounded-t-lg transition-all duration-300 ${
                    bucket.count > 0
                      ? isHovered
                        ? "bg-blue-700"
                        : "bg-blue-600"
                      : "bg-slate-200"
                  }`}
                />
              </div>
              <span className="mt-1.5 w-full truncate text-center text-[10px] font-medium text-slate-500">
                {bucket.label}
              </span>
            </div>
          );
        })}
      </div>
      <figcaption className="flex items-center justify-between text-[11px] text-slate-500">
        <span>{granularityLabel} bid volume</span>
        <span>
          Peak: <strong className="text-slate-800">{Math.max(...buckets.map((b) => b.count))}</strong> bids
        </span>
      </figcaption>
    </figure>
  );
}

export function AuctionStatusBreakdownChart({
  active,
  upcoming,
  completed,
  cancelled,
}: {
  active: number;
  upcoming: number;
  completed: number;
  cancelled: number;
}) {
  const total = Math.max(1, active + upcoming + completed + cancelled);
  const items = [
    { label: "Active", count: active, color: "bg-emerald-500", text: "text-emerald-700" },
    { label: "Upcoming", count: upcoming, color: "bg-blue-500", text: "text-blue-700" },
    { label: "Completed", count: completed, color: "bg-purple-500", text: "text-purple-700" },
    { label: "Cancelled / Suspended", count: cancelled, color: "bg-rose-500", text: "text-rose-700" },
  ];

  return (
    <figure className="space-y-4">
      <div
        role="img"
        aria-label={`Auction status breakdown: ${active} active, ${upcoming} upcoming, ${completed} completed, ${cancelled} cancelled or suspended`}
        className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100"
      >
        {items.map((item) => {
          const widthPct = (item.count / total) * 100;
          if (widthPct <= 0) return null;
          return (
            <div
              key={item.label}
              style={{ width: `${widthPct}%` }}
              className={`${item.color} transition-all duration-300`}
              title={`${item.label}: ${item.count}`}
            />
          );
        })}
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        {items.map((item) => {
          const pct =
            active + upcoming + completed + cancelled > 0
              ? Math.round((item.count / total) * 100)
              : 0;
          return (
            <div
              key={item.label}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
            >
              <span className="flex items-center gap-2 text-slate-600">
                <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />
                {item.label}
              </span>
              <span className={`font-bold tabular-nums ${item.text}`}>
                {item.count} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
      <figcaption className="text-[11px] text-slate-500">
        Distribution across all {active + upcoming + completed + cancelled} auctions in selected window.
      </figcaption>
    </figure>
  );
}

export function AuctionValueComparisonChart({
  items,
}: {
  items: Array<{
    id: string;
    title: string;
    startingPrice: number;
    currentOrWinningPrice: number;
  }>;
}) {
  if (items.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-500">
        No auctions in the selected date range to compare starting vs. bid values.
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...items.flatMap((i) => [i.startingPrice, i.currentOrWinningPrice]),
  );

  return (
    <figure className="space-y-3">
      <div className="space-y-3">
        {items.map((item) => {
          const startPct = Math.round((item.startingPrice / maxVal) * 100);
          const highPct = Math.round((item.currentOrWinningPrice / maxVal) * 100);
          return (
            <div key={item.id} className="space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-semibold text-slate-800 max-w-[200px]">
                  {item.title}
                </span>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {item.startingPrice.toLocaleString()} →{" "}
                  <strong className="text-blue-700">
                    {item.currentOrWinningPrice > 0
                      ? `${item.currentOrWinningPrice.toLocaleString()} ETB`
                      : "No bids"}
                  </strong>
                </span>
              </div>
              <div className="space-y-1">
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    style={{ width: `${Math.max(4, startPct)}%` }}
                    className="h-full rounded-full bg-slate-400"
                    title={`Starting Price: ${item.startingPrice.toLocaleString()} ETB`}
                  />
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    style={{
                      width: `${item.currentOrWinningPrice > 0 ? Math.max(4, highPct) : 0}%`,
                    }}
                    className="h-full rounded-full bg-blue-600"
                    title={`Current / Winning Price: ${item.currentOrWinningPrice.toLocaleString()} ETB`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <figcaption className="flex items-center gap-4 pt-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-400" />
          Starting Price
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-blue-600" />
          Current / Winning Bid
        </span>
      </figcaption>
    </figure>
  );
}

export function FinancialActivityChart({
  buckets,
}: {
  buckets: TimeSeriesBucket[];
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxAmt = Math.max(1, ...buckets.map((b) => b.amount ?? 0));

  if (buckets.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-500">
        No settlement or transaction activity in this period.
      </div>
    );
  }

  return (
    <figure className="space-y-2">
      <div className="flex h-40 items-end gap-2 rounded-xl border border-slate-100 bg-slate-50/50 px-3 pt-6 pb-2">
        {buckets.map((bucket, idx) => {
          const amount = bucket.amount ?? 0;
          const pct = Math.round((amount / maxAmt) * 100);
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={bucket.label}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="relative flex flex-1 flex-col items-center justify-end h-full min-w-0"
            >
              {isHovered && (
                <div className="pointer-events-none absolute -top-5 z-10 whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow">
                  {bucket.label}: {amount.toLocaleString()} ETB
                </div>
              )}
              <div className="flex w-full flex-1 items-end justify-center">
                <div
                  style={{ height: `${Math.max(amount > 0 ? 10 : 3, pct)}%` }}
                  className={`w-full max-w-[32px] rounded-t-lg transition-all ${
                    amount > 0
                      ? isHovered
                        ? "bg-emerald-600"
                        : "bg-emerald-500"
                      : "bg-slate-200"
                  }`}
                />
              </div>
              <span className="mt-1.5 w-full truncate text-center text-[10px] font-medium text-slate-500">
                {bucket.label}
              </span>
            </div>
          );
        })}
      </div>
      <figcaption className="text-[11px] text-slate-500">
        Escrow &amp; entry-fee transaction volume (ETB) across the selected range.
      </figcaption>
    </figure>
  );
}
