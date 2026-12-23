import { NextRequest, NextResponse } from "next/server";
import { requireRoles } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const { errorResponse } = await requireRoles(["cashier_admin", "super_admin"]);
  if (errorResponse) return errorResponse;

  await request.json().catch(() => null);
  return NextResponse.json(
    {
      error:
        "Barang yang sudah di beli tidak dapat di kembalikan. Fitur refund hanya berlaku untuk retur pembelian ke vendor.",
    },
    { status: 403 }
  );
}
