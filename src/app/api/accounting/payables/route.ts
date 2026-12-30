import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { createBalancedJournal } from "@/lib/accounting";
import { resolveReportBranchScope } from "@/lib/reports";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const createPayableSchema = z.object({
  invoiceNumber: z.string().trim().min(3, "Nomor faktur minimal 3 karakter").max(80),
  partnerId: z.string().min(1, "Pilih supplier PBF"),
  branchId: z.string().min(1, "Pilih cabang"),
  invoiceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal faktur tidak valid"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format jatuh tempo tidak valid"),
  totalAmount: z.number().int().positive("Total tagihan harus lebih dari Rp 0"),
  notes: z.string().max(300).optional().nullable(),
});

function getTodayWibBounds() {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const y = nowWib.getUTCFullYear();
  const m = String(nowWib.getUTCMonth() + 1).padStart(2, "0");
  const d = String(nowWib.getUTCDate()).padStart(2, "0");
  const startOfToday = new Date(`${y}-${m}-${d}T00:00:00.000+07:00`);
  const startOfMonth = new Date(`${y}-${m}-01T00:00:00.000+07:00`);
  const nextMonth = nowWib.getUTCMonth() === 11 ? 1 : nowWib.getUTCMonth() + 2;
  const nextMonthYear = nowWib.getUTCMonth() === 11 ? y + 1 : y;
  const endOfMonth = new Date(
    `${nextMonthYear}-${String(nextMonth).padStart(2, "0")}-01T00:00:00.000+07:00`
  );
  return { startOfToday, startOfMonth, endOfMonth };
}

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const { branchId, errorResponse: branchErr } = resolveReportBranchScope(
      session,
      searchParams.get("branchId")
    );
    if (branchErr) return branchErr;

    const statusParam = (searchParams.get("status") || "ALL").toUpperCase();
    const q = searchParams.get("q")?.trim().toLowerCase() || "";

    const where: Record<string, unknown> = {
      paymentMethod: "utang",
    };
    if (branchId) where.branchId = branchId;

    const { startOfToday, startOfMonth, endOfMonth } = getTodayWibBounds();

    const [purchases, monthPaymentsAgg] = await Promise.all([
      prisma.vendorPurchase.findMany({
        where,
        include: {
          branch: { select: { id: true, code: true, shortName: true } },
          partner: { select: { id: true, code: true, name: true, phone: true } },
          product: { select: { id: true, sku: true, name: true, unit: true } },
          payablePayments: { orderBy: { paidAt: "desc" } },
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.vendorPayablePayment.aggregate({
        where: {
          paidAt: { gte: startOfMonth, lt: endOfMonth },
          ...(branchId ? { vendorPurchase: { branchId } } : {}),
        },
        _sum: { amount: true },
      }),
    ]);

    const allRows = purchases.map((p) => {
      const totalAmount = Math.max(0, p.totalCost - (p.refundedAmount ?? 0));
      const paidAmount = Math.max(0, p.paidAmount ?? 0);
      const remaining = Math.max(0, totalAmount - paidAmount);
      const paymentStatus: "UNPAID" | "PARTIAL" | "PAID" =
        remaining === 0 ? "PAID" : paidAmount > 0 ? "PARTIAL" : "UNPAID";
      const dueDateObj = p.dueDate ? new Date(p.dueDate) : null;
      const isOverdue = Boolean(dueDateObj && dueDateObj < startOfToday && remaining > 0);
      const partnerName = p.partner?.name || p.supplierName;

      return {
        id: p.id,
        invoiceNumber: p.purchaseRef,
        purchaseRef: p.purchaseRef,
        partnerId: p.partnerId,
        partnerName,
        supplierName: partnerName,
        branchId: p.branchId,
        branch: p.branch,
        invoiceDate: p.createdAt.toISOString(),
        dueDate: p.dueDate ? p.dueDate.toISOString() : null,
        totalAmount,
        paidAmount,
        remaining,
        paymentStatus,
        isOverdue,
        createdBy: p.createdBy,
        createdById: p.createdById,
        notes:
          p.batchNo && p.batchNo !== "TAGIHAN-PBF" && !p.batchNo.startsWith("BATCH")
            ? p.batchNo
            : p.product?.name || null,
        payablePayments: p.payablePayments.map((pay) => ({
          id: pay.id,
          amount: pay.amount,
          paymentSource: pay.paymentSource,
          paidAt: pay.paidAt.toISOString(),
          paidBy: pay.paidBy,
          notes: pay.notes,
        })),
      };
    });

    const summary = {
      totalActiveDebt: allRows
        .filter((r) => r.remaining > 0)
        .reduce((s, r) => s + r.remaining, 0),
      unpaidCount: allRows.filter((r) => r.remaining > 0).length,
      overdueAmount: allRows
        .filter((r) => r.isOverdue)
        .reduce((s, r) => s + r.remaining, 0),
      overdueCount: allRows.filter((r) => r.isOverdue).length,
      paidThisMonth: monthPaymentsAgg._sum.amount ?? 0,
    };

    const filtered = allRows.filter((r) => {
      if (statusParam !== "ALL" && r.paymentStatus !== statusParam) return false;
      if (
        q &&
        !r.invoiceNumber.toLowerCase().includes(q) &&
        !r.partnerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return NextResponse.json({ summary, payables: filtered });
  } catch (error) {
    console.error("GET /api/accounting/payables error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar Utang PBF" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles(["super_admin"]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createPayableSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Data tagihan PBF tidak valid",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { invoiceNumber, partnerId, branchId, invoiceDate, dueDate, totalAmount, notes } =
      parsed.data;

    const branchErr = assertBranchAccess(session, branchId);
    if (branchErr) return branchErr;

    const [existingRef, partner, fallbackProduct] = await Promise.all([
      prisma.vendorPurchase.findUnique({ where: { purchaseRef: invoiceNumber } }),
      prisma.partner.findUnique({ where: { id: partnerId } }),
      prisma.product.findFirst({ select: { id: true } }),
    ]);

    if (existingRef) {
      return NextResponse.json(
        { error: `Nomor faktur ${invoiceNumber} sudah tercatat sebelumnya.` },
        { status: 409 }
      );
    }
    if (!partner) {
      return NextResponse.json(
        { error: "Supplier PBF tidak ditemukan." },
        { status: 404 }
      );
    }
    if (!fallbackProduct) {
      return NextResponse.json(
        { error: "Master produk kosong; tidak dapat menautkan pembelian." },
        { status: 400 }
      );
    }

    const invoiceDateObj = new Date(`${invoiceDate}T12:00:00.000+07:00`);
    const dueDateObj = new Date(`${dueDate}T23:59:59.000+07:00`);

    const result = await prisma.$transaction(
      async (tx) => {
        const payable = await tx.vendorPurchase.create({
          data: {
            purchaseRef: invoiceNumber,
            branchId,
            productId: fallbackProduct.id,
            partnerId: partner.id,
            supplierName: partner.name,
            batchNo: notes?.trim() || "TAGIHAN-PBF",
            expiredDate: "-",
            qty: 1,
            unitBuyPrice: totalAmount,
            totalCost: totalAmount,
            paymentMethod: "utang",
            paidAmount: 0,
            paymentStatus: "UNPAID",
            dueDate: dueDateObj,
            createdBy: session.name,
            createdById: session.userId,
            createdAt: invoiceDateObj,
          },
          include: {
            branch: { select: { id: true, code: true, shortName: true } },
            partner: { select: { id: true, code: true, name: true } },
          },
        });

        const journal = await createBalancedJournal(tx, {
          date: invoiceDateObj,
          branchId,
          referenceType: "RESTOCK",
          referenceId: invoiceNumber,
          journalType: "PB",
          status: "POSTED",
          partnerId: partner.id,
          partnerName: partner.name,
          description: `Tagihan Pembelian Kredit PBF ${invoiceNumber} - ${partner.name}${
            notes?.trim() ? ` (${notes.trim()})` : ""
          }`,
          createdBy: session.name,
          createdById: session.userId,
          postedById: session.userId,
          lines: [
            {
              accountCode: "1-104",
              debit: totalAmount,
              credit: 0,
              memo: `Persediaan masuk faktur ${invoiceNumber}`,
            },
            {
              accountCode: "2-101",
              debit: 0,
              credit: totalAmount,
              memo: `Utang PBF ${partner.name} (${invoiceNumber})`,
            },
          ],
        });

        return { payable, journal };
      },
      { maxWait: 15000, timeout: 30000 }
    );

    void recordSecurityLogServer(
      {
        module: "Keuangan",
        action: `Mencatat Tagihan Utang PBF ${invoiceNumber}`,
        severity: "warning",
        actorName: session.name,
        actorRole: session.role,
        userId: session.userId,
        metadata: {
          payableId: result.payable.id,
          invoiceNumber,
          partnerName: partner.name,
          totalAmount,
          branchId,
        },
      },
      request
    );

    return NextResponse.json(
      {
        message: `Tagihan PBF ${invoiceNumber} (${partner.name}) berhasil dicatat dengan Auto-Jurnal ${result.journal.entryNumber}.`,
        payable: result.payable,
        journal: result.journal,
      },
      { status: 201 }
    );
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("PERIOD_CLOSED:") || msg.startsWith("JOURNAL_")) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    console.error("POST /api/accounting/payables error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat tagihan PBF baru" },
      { status: 500 }
    );
  }
}
