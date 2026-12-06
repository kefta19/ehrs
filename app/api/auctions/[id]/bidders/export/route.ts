import { NextRequest, NextResponse } from "next/server";

import { getCurrentUserFromRequest } from "@/lib/auth";
import { getAuthorizedAuctionBiddersData } from "@/lib/auction-management";
import { logAudit } from "@/lib/security";
import {
  escapeCsvCell,
  maskAddress,
  maskBankAccount,
  maskNationalId,
  maskPhone,
} from "@/lib/mask-sensitive";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const result = await getAuthorizedAuctionBiddersData(id, {
    id: user.id,
    role: user.role,
    tenantId: user.tenantId,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.reason === "NOT_FOUND" ? "Auction not found." : "Forbidden" },
      { status: result.reason === "NOT_FOUND" ? 404 : 403 },
    );
  }

  const { searchParams } = request.nextUrl;
  const search = (searchParams.get("search") ?? "").trim().toLowerCase();
  const verification = searchParams.get("verification") ?? "ALL";
  const payment = searchParams.get("payment") ?? "ALL";
  const participation = searchParams.get("participation") ?? "ALL";
  const includeUnmasked = searchParams.get("unmasked") === "true";

  const rows = result.bidders.filter((b) => {
    if (verification !== "ALL" && b.applicationStatus !== verification) {
      return false;
    }
    if (payment !== "ALL" && b.entryFeeStatus !== payment) {
      return false;
    }
    if (participation !== "ALL" && b.participationStatus !== participation) {
      return false;
    }
    if (search) {
      const name = (b.fullLegalName || b.buyer.name).toLowerCase();
      const email = (b.email || b.buyer.email).toLowerCase();
      const phone = (b.phone || b.buyer.phone || "").toLowerCase();
      if (
        !name.includes(search) &&
        !email.includes(search) &&
        !phone.includes(search)
      ) {
        return false;
      }
    }
    return true;
  });

  const headers = [
    "Registration ID",
    "Full Name",
    "Bidder Type",
    "Company Name",
    "Email",
    "Phone",
    "ID Type",
    "National ID",
    "Residential Address",
    "Registration Date",
    "Entry Fee Amount (ETB)",
    "Entry Fee Status",
    "Security Deposit Status",
    "Verification / Application Status",
    "Participation Status",
    "Total Bids Submitted",
    "Latest Bid Amount (ETB)",
    "Refund Bank",
    "Refund Account",
  ];

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((b) => {
      const fullAddress = [
        b.specificAddress,
        b.woreda,
        b.subCity,
        b.city,
        b.region,
      ]
        .filter(Boolean)
        .join(", ");
      const phoneVal = b.phone || b.buyer.phone || "";
      const row = [
        b.id,
        b.fullLegalName || b.buyer.name,
        b.bidderType,
        b.companyName || "",
        b.email || b.buyer.email,
        includeUnmasked ? phoneVal : maskPhone(phoneVal),
        b.idType || "",
        includeUnmasked
          ? b.nationalIdNumber || ""
          : maskNationalId(b.nationalIdNumber),
        includeUnmasked
          ? fullAddress || "—"
          : maskAddress({
              specificAddress: b.specificAddress,
              woreda: b.woreda,
              subCity: b.subCity,
              city: b.city,
              region: b.region,
            }),
        b.submittedAt || b.createdAt,
        b.feeAmount,
        b.entryFeeStatus,
        b.depositStatus,
        b.applicationStatus,
        b.participationStatus,
        b.totalBidsSubmitted,
        b.latestBidAmount ?? "",
        b.refundBankName || "",
        includeUnmasked
          ? b.refundAccountNumber || ""
          : maskBankAccount(b.refundAccountNumber),
      ];
      return row.map(escapeCsvCell).join(",");
    }),
  ];

  await logAudit({
    actorId: user.id,
    action: "BIDDER_LIST_EXPORTED",
    module: "AUCTIONS",
    entityType: "Auction",
    entityId: id,
    newValue: {
      rowCount: rows.length,
      unmasked: includeUnmasked,
      filters: { verification, payment, participation, hasSearch: Boolean(search) },
    },
  });

  const csvBody = `\uFEFF${lines.join("\r\n")}`;
  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="auction-${id.slice(-8)}-bidders.csv"`,
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
