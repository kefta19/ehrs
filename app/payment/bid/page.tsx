import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { roleHome } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function BidPaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ auctionId?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?redirect=/buyer?tab=browse");
  }
  if (user.role !== "BUYER") redirect(roleHome(user.role));

  const { auctionId } = await searchParams;
  if (!auctionId) {
    redirect("/buyer?tab=browse");
  }

  // Bidding announces the bid amount directly; settlement payment occurs after the deadline.
  redirect(`/auction/${encodeURIComponent(auctionId)}`);
}
