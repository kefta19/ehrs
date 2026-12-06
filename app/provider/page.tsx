import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { roleHome } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { ProviderDashboardClient } from "@/components/provider-dashboard-client";
import { syncAuctionStatuses } from "@/lib/auction-lifecycle";
import { isGoogleOnlyAccount } from "@/lib/account";
import { calculateBidderEntryFee } from "@/lib/bidder-registration-shared";

export const dynamic = "force-dynamic";

const ALLOWED_TABS = new Set([
  "dashboard",
  "listings",
  "auctions",
  "winners",
  "notifications",
  "account",
]);

export default async function ProviderPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
} = {}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "SELLER" && user.role !== "ADMIN") redirect(roleHome(user.role));
  const resolvedParams = searchParams ? await searchParams : {};
  const initialTab =
    resolvedParams.tab && ALLOWED_TABS.has(resolvedParams.tab)
      ? (resolvedParams.tab as
          | "dashboard"
          | "listings"
          | "auctions"
          | "winners"
          | "notifications"
          | "account")
      : undefined;

  await syncAuctionStatuses().catch((e) =>
    console.error("Auction sync error:", e),
  );

  // Fetch critical data first (listings, categories, seller profile)
  const [sellerProfile, listings, categories] = await Promise.all([
    prisma.sellerProfile.findUnique({
      where: { userId: user.id },
    }),
    prisma.listing.findMany({
      where: { sellerId: user.id },
      include: {
        category: true,
        images: { orderBy: { displayOrder: "asc" }, take: 3 },
        documents: { take: 5 },
        _count: { select: { auctions: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    }),
  ]);

  // Fetch non-critical data in parallel (auctions, notifications)
  const [rawAuctions, notifications] = await Promise.all([
    prisma.auction.findMany({
      where: { sellerId: user.id },
      include: {
        listing: {
          include: {
            category: true,
            images: {
              orderBy: [{ isPrimary: "desc" }, { displayOrder: "asc" }],
              take: 3,
            },
          },
        },
        _count: {
          select: {
            buyerRegistrations: true,
            bids: true,
          },
        },
        bids: {
          orderBy: { amount: "desc" },
          take: 25,
          include: {
            bidder: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
                status: true,
              },
            },
            payment: {
              select: {
                id: true,
                amount: true,
                currency: true,
                method: true,
                status: true,
                transactionRef: true,
                createdAt: true,
                verifiedAt: true,
                rejectionReason: true,
                receiptUrl: true,
                bankReferenceUrl: true,
              },
            },
          },
        },
        entryFees: { orderBy: { createdAt: "desc" }, take: 1 },
        result: {
          include: {
            winningBidder: true,
            payments: { take: 1 },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  const auctionIds = rawAuctions.map((a) => a.id);
  const [approvedBidGroups, approvedBidderGroups] =
    auctionIds.length > 0
      ? await Promise.all([
          prisma.bid.groupBy({
            by: ["auctionId"],
            where: { auctionId: { in: auctionIds }, status: "APPROVED" },
            _count: { _all: true },
          }),
          prisma.buyerBidRegistration.groupBy({
            by: ["auctionId"],
            where: {
              auctionId: { in: auctionIds },
              applicationStatus: "APPROVED",
              identityVerified: true,
              depositStatus: "CONFIRMED",
              OR: [{ entryFeeStatus: "APPROVED" }, { status: { in: ["PAID", "WAIVED"] } }],
            },
            _count: { _all: true },
          }),
        ])
      : [[], []];

  const approvedBidsMap = new Map(
    approvedBidGroups.map((g) => [g.auctionId, g._count._all]),
  );
  const approvedBiddersMap = new Map(
    approvedBidderGroups.map((g) => [g.auctionId, g._count._all]),
  );

  const auctions = rawAuctions.map((a) => ({
    ...a,
    registeredBiddersCount: a._count.buyerRegistrations,
    approvedBiddersCount: approvedBiddersMap.get(a.id) ?? 0,
    approvedBidsCount: approvedBidsMap.get(a.id) ?? 0,
    totalBidsCount: a._count.bids,
    requiredBidderEntryFee: calculateBidderEntryFee(a.startingPrice.toString()),
  }));

  const googleOnlyAccount = await isGoogleOnlyAccount(user.id);

  return (
    <ProviderDashboardClient
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
      }}
      isGoogleOnlyAccount={googleOnlyAccount}
      sellerProfile={sellerProfile ? JSON.parse(JSON.stringify(sellerProfile)) : null}
      listings={JSON.parse(JSON.stringify(listings))}
      auctions={JSON.parse(JSON.stringify(auctions))}
      categories={JSON.parse(JSON.stringify(categories))}
      notifications={JSON.parse(JSON.stringify(notifications))}
      initialTab={initialTab}
    />
  );
}
