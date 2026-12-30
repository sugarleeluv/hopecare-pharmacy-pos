import { NextRequest, NextResponse } from "next/server";
import { GET as getCanonicalPayables } from "@/app/api/accounting/payables/route";
import { POST as postCanonicalPay } from "@/app/api/accounting/payables/[id]/pay/route";

// Consolidated wrapper: delegate GET to /api/accounting/payables
export const GET = getCanonicalPayables;

// Consolidated wrapper: delegate POST to /api/accounting/payables/[id]/pay so Maker-Checker & audit log apply
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const vendorPurchaseId =
    body && typeof body === "object" && "vendorPurchaseId" in body
      ? String((body as { vendorPurchaseId?: unknown }).vendorPurchaseId ?? "").trim()
      : "";

  if (!vendorPurchaseId) {
    return NextResponse.json(
      { error: "vendorPurchaseId wajib diisi." },
      { status: 400 }
    );
  }

  const headers = new Headers(request.headers);
  headers.set("content-type", "application/json");

  const forwarded = new NextRequest(
    new URL(`/api/accounting/payables/${encodeURIComponent(vendorPurchaseId)}/pay`, request.url),
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        amount: body.amount,
        paymentSource: body.paymentSource,
        paidAt: body.paidAt,
        notes: body.notes ?? null,
      }),
    }
  );

  return postCanonicalPay(forwarded, {
    params: Promise.resolve({ id: vendorPurchaseId }),
  });
}
