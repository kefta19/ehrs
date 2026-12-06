import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { roleHome } from "@/lib/rbac";
import { syncAuctionStatuses } from "@/lib/auction-lifecycle";
import { getAuthorizedAuctionBiddersData } from "@/lib/auction-management";
import { AuctionBiddersClient } from "@/components/auction-bidders-client";

export const dynamic = "force-dynamic";

export default async function ProviderAuctionBiddersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?redirect=${encodeURIComponent(`/seller/auctions/${id}/bidders`)}`);
  }
  if (user.role !== "SELLER" && user.role !== "ADMIN") {
    redirect(roleHome(user.role));
  }

  await syncAuctionStatuses().catch((e) =>
    console.error("Auction sync error:", e),
  );

  const data = await getAuthorizedAuctionBiddersData(id, {
    id: user.id,
    role: user.role,
    tenantId: user.tenantId,
  });

  if (!data.ok) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {data.reason === "NOT_FOUND"
              ? "Auction Not Found"
              : "Access Restricted"}
          </h1>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
            {data.reason === "NOT_FOUND"
              ? "This auction could not be found."
              : "Only the auction owner or a platform administrator can view registered bidder records."}
          </p>
          <Link
            href={user.role === "ADMIN" ? "/admin" : "/seller?tab=auctions"}
            className="mt-4 inline-flex rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Back to Manage Auctions
          </Link>
        </div>
      </main>
    );
  }

  return (
    <AuctionBiddersClient
      auction={data.auction}
      bidders={data.bidders}
      viewerRole={user.role === "ADMIN" ? "ADMIN" : "SELLER"}
    />
  );
}
