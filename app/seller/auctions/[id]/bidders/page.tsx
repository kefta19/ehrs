import ProviderAuctionBiddersPage from "@/app/provider/auctions/[id]/bidders/page";

export const dynamic = "force-dynamic";

export default function SellerAuctionBiddersPage(props: {
  params: Promise<{ id: string }>;
}) {
  return ProviderAuctionBiddersPage(props);
}
