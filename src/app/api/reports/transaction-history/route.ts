import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";

function getTodayWibString(): string {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const y = nowWib.getUTCFullYear();
  const m = String(nowWib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(nowWib.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatPaymentLabel(raw: string, isPurchase: boolean): string {
  const val = (raw || "").trim().toLowerCase();
  if (isPurchase) {
    if (val === "utang" || val === "kredit" || val === "credit") return "Kredit (Tempo)";
    if (val === "kas" || val === "cash" || val === "tunai") return "Tunai";
    return "Transfer Bank";
  }
  if (val === "qris") return "QRIS";
  if (val === "debit" || val === "card") return "Debit";
  if (val === "bank" || val === "transfer") return "Transfer Bank";
  return "Tunai";
}

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
      "cashier_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const typeParam = (searchParams.get("type") || "sales").toLowerCase();
    const type: "sales" | "purchases" =
      typeParam === "purchases" ? "purchases" : "sales";

    const dateParam = searchParams.get("date");
    const targetDate =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
        ? dateParam
        : getTodayWibString();

    const start = new Date(`${targetDate}T00:00:00.000+07:00`);
    const end = new Date(`${targetDate}T23:59:59.999+07:00`);

    const requestedBranchId = searchParams.get("branchId");
    let branchId: string | undefined;
    if (session.role === "super_admin" || session.role === "accounting_staff") {
      if (requestedBranchId && requestedBranchId !== "all") {
        branchId = requestedBranchId;
      }
    } else if (session.branchId) {
      branchId = session.branchId;
    }

    const search = (searchParams.get("search") || "").trim().toLowerCase();

    if (type === "sales") {
      const transactions = await prisma.transaction.findMany({
        where: {
          ...(branchId ? { branchId } : {}),
          createdAt: { gte: start, lte: end },
          status: { not: "cancelled" },
        },
        include: {
          items: true,
          branch: { select: { id: true, shortName: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      const rawRows: Array<{
        date: string;
        invoiceNumber: string;
        branchName: string;
        productName: string;
        qty: number;
        unitPrice: number;
        discount: number;
        total: number;
        paymentMethod: string;
      }> = [];

      for (const tx of transactions) {
        const txDiscount = Math.max(tx.discount || 0, tx.discountAmount || 0);
        const grossItemsSum = tx.items.reduce((s, it) => s + it.lineTotalSales, 0);
        let allocatedDiscount = 0;

        tx.items.forEach((it, idx) => {
          let lineDiscount = 0;
          if (txDiscount > 0 && grossItemsSum > 0) {
            if (idx === tx.items.length - 1) {
              lineDiscount = Math.max(0, txDiscount - allocatedDiscount);
            } else {
              lineDiscount = Math.round((it.lineTotalSales / grossItemsSum) * txDiscount);
              allocatedDiscount += lineDiscount;
            }
          }
          const lineNet = Math.max(0, it.lineTotalSales - lineDiscount);

          rawRows.push({
            date: tx.createdAt.toISOString(),
            invoiceNumber: tx.invoiceNumber,
            branchName: tx.branch?.shortName || "-",
            productName: it.productName,
            qty: it.qty,
            unitPrice: it.unitSellPrice,
            discount: lineDiscount,
            total: lineNet,
            paymentMethod: formatPaymentLabel(tx.paymentMethod, false),
          });
        });
      }

      const filtered = search
        ? rawRows.filter(
            (r) =>
              r.invoiceNumber.toLowerCase().includes(search) ||
              r.productName.toLowerCase().includes(search)
          )
        : rawRows;

      const items = filtered.map((r, idx) => ({
        no: idx + 1,
        ...r,
      }));

      const uniqueInvoices = new Set(items.map((i) => i.invoiceNumber));
      const summary = {
        totalTransactions: uniqueInvoices.size,
        totalQty: items.reduce((s, i) => s + i.qty, 0),
        totalDiscount: items.reduce((s, i) => s + i.discount, 0),
        totalRevenue: items.reduce((s, i) => s + i.total, 0),
      };

      return NextResponse.json({
        type: "sales",
        date: targetDate,
        branchId: branchId || "all",
        items,
        summary,
      });
    }

    // type === "purchases"
    const purchases = await prisma.vendorPurchase.findMany({
      where: {
        ...(branchId ? { branchId } : {}),
        createdAt: { gte: start, lte: end },
      },
      include: {
        product: { select: { id: true, name: true, unit: true } },
        partner: { select: { id: true, name: true } },
        branch: { select: { id: true, shortName: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const rawPurchaseRows = purchases.map((p) => {
      const supplierName = p.partner?.name || p.supplierName;
      const productName = p.product?.name || p.batchNo || "Produk PBF";
      const gross = p.qty * p.unitBuyPrice;
      const discount = Math.max(0, gross - p.totalCost);

      return {
        date: p.createdAt.toISOString(),
        invoiceNumber: p.purchaseRef,
        supplierName,
        branchName: p.branch?.shortName || "-",
        productName,
        qty: p.qty,
        unitPrice: p.unitBuyPrice,
        discount,
        total: p.totalCost,
        paymentMethod: formatPaymentLabel(p.paymentMethod, true),
      };
    });

    const filtered = search
      ? rawPurchaseRows.filter(
          (r) =>
            r.invoiceNumber.toLowerCase().includes(search) ||
            r.supplierName.toLowerCase().includes(search) ||
            r.productName.toLowerCase().includes(search)
        )
      : rawPurchaseRows;

    const items = filtered.map((r, idx) => ({
      no: idx + 1,
      ...r,
    }));

    const uniqueInvoices = new Set(items.map((i) => i.invoiceNumber));
    const summary = {
      totalTransactions: uniqueInvoices.size,
      totalQty: items.reduce((s, i) => s + i.qty, 0),
      totalDiscount: items.reduce((s, i) => s + i.discount, 0),
      totalExpense: items.reduce((s, i) => s + i.total, 0),
    };

    return NextResponse.json({
      type: "purchases",
      date: targetDate,
      branchId: branchId || "all",
      items,
      summary,
    });
  } catch (error) {
    console.error("GET /api/reports/transaction-history error:", error);
    return NextResponse.json(
      { error: "Gagal memuat histori transaksi" },
      { status: 500 }
    );
  }
}
