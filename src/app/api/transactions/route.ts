import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { postSalePerpetualJournals } from "@/lib/accounting";
import { generateInvoiceNumber } from "@/lib/format";
import { assertBranchAccess, getSessionFromCookies, requireRoles } from "@/lib/auth";

const createTransactionSchema = z.object({
  branchId: z.string().min(1),
  customerId: z.string().optional().nullable(),
  customerName: z.string().min(1).default("Pelanggan Walk-In"),
  customerPhone: z.string().optional().nullable(),
  deliveryAddress: z.string().optional().nullable(),
  clinicalNotes: z.string().optional().nullable(),
  channel: z.enum(["web_online", "pos_offline"]),
  deliveryMethod: z.enum(["instant_courier", "pickup_store", "scheduled", "walk_in"]),
  paymentMethod: z.enum([
    "qris",
    "va_bank",
    "e_wallet",
    "cash_counter",
    "cash_pos",
    "qris_pos",
    "debit_pos",
  ]),
  discount: z.number().int().min(0).default(0),
  cashReceived: z.number().int().min(0).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.number().int().positive("Kuantitas minimal 1"),
      })
    )
    .min(1, "Minimal 1 item obat diperlukan"),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get("branchId");
    const channel = searchParams.get("channel");
    const status = searchParams.get("status");
    const invoiceNumber = searchParams.get("invoiceNumber")?.trim();

    const where: Record<string, unknown> = {};
    if (branchId && branchId !== "all") where.branchId = branchId;
    if (channel && channel !== "all") where.channel = channel;
    if (status && status !== "all") where.status = status;
    if (invoiceNumber) where.invoiceNumber = invoiceNumber;

    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        branch: { select: { id: true, code: true, shortName: true, name: true, address: true } },
        items: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json({ transactions });
  } catch (error) {
    console.error("GET /api/transactions error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar transaksi" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createTransactionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data transaksi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // RBAC Segregation of Duties: POS Offline strictly for cashier_admin (own branch) or super_admin
    if (data.channel === "pos_offline") {
      const { session, errorResponse } = await requireRoles([
        "cashier_admin",
        "super_admin",
      ]);
      if (errorResponse) return errorResponse;
      const branchErr = assertBranchAccess(session, data.branchId);
      if (branchErr) return branchErr;
    }

    const currentSession = await getSessionFromCookies();
    const resolvedCustomerId =
      data.customerId ?? (currentSession?.role === "customer" ? currentSession.userId : null);

    const branch = await prisma.branch.findUnique({ where: { id: data.branchId } });
    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    // Operational hours & payment rule validation for web checkout
    if (data.channel === "web_online") {
      if (!branch.isCurrentlyOpen && data.deliveryMethod === "instant_courier") {
        return NextResponse.json(
          {
            error: `Cabang ${branch.shortName} sedang tutup (${branch.openTime}-${branch.closeTime} WIB). Kurir Instan tidak tersedia; silakan gunakan Pengiriman Terjadwal (Scheduled Order) atau Click & Collect.`,
          },
          { status: 400 }
        );
      }

      if (data.paymentMethod === "cash_counter" && data.deliveryMethod !== "pickup_store") {
        return NextResponse.json(
          {
            error: "Metode Bayar di Kasir hanya berlaku untuk pengambilan di apotek (Click & Collect).",
          },
          { status: 400 }
        );
      }
    }

    // Aggregate duplicate productIds if any
    const qtyByProduct = new Map<string, number>();
    for (const item of data.items) {
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.qty);
    }
    const productIds = Array.from(qtyByProduct.keys());

    // Execute atomically: validate Qty_order <= Qty_branch_stock, deduct stock, create transaction & perpetual journals
    const result = await prisma.$transaction(async (tx) => {
      const inventories = await tx.branchInventory.findMany({
        where: {
          branchId: branch.id,
          productId: { in: productIds },
        },
        include: { product: true },
      });

      const invMap = new Map(inventories.map((inv) => [inv.productId, inv]));

      let subtotal = 0;
      let totalHpp = 0;
      const lineItemsToCreate: Array<{
        productId: string;
        productName: string;
        unit: string;
        qty: number;
        unitSellPrice: number;
        unitBuyHpp: number;
        lineTotalSales: number;
        lineTotalHpp: number;
      }> = [];

      for (const [productId, requestedQty] of qtyByProduct.entries()) {
        const inv = invMap.get(productId);
        if (!inv) {
          throw new Error(`STOCK_ERROR:Produk tidak tersedia di cabang ${branch.shortName}`);
        }
        if (requestedQty > inv.stockQty) {
          throw new Error(
            `STOCK_ERROR:Stok ${inv.product.name} di ${branch.shortName} tidak mencukupi (diminta ${requestedQty}, tersedia ${inv.stockQty})`
          );
        }

        const lineTotalSales = inv.sellPrice * requestedQty;
        const lineTotalHpp = inv.buyPriceHpp * requestedQty;
        subtotal += lineTotalSales;
        totalHpp += lineTotalHpp;

        lineItemsToCreate.push({
          productId: inv.productId,
          productName: inv.product.name,
          unit: inv.product.unit,
          qty: requestedQty,
          unitSellPrice: inv.sellPrice,
          unitBuyHpp: inv.buyPriceHpp,
          lineTotalSales,
          lineTotalHpp,
        });
      }

      // Compute fees
      let shippingFee = 0;
      let packagingFee = 0;
      if (data.channel === "web_online") {
        packagingFee = 2000;
        if (data.deliveryMethod === "instant_courier") shippingFee = 15000;
        else if (data.deliveryMethod === "scheduled") shippingFee = 10000;
        else shippingFee = 0;
      }

      const discount = Math.min(data.discount, subtotal);
      const totalSales = Math.max(0, subtotal - discount + shippingFee + packagingFee);

      let cashReceived = data.cashReceived ?? null;
      let changeAmount: number | null = null;

      if (data.channel === "pos_offline" && data.paymentMethod === "cash_pos") {
        const received = cashReceived ?? totalSales;
        if (received < totalSales) {
          throw new Error("PAYMENT_ERROR:Nominal uang tunai diterima kurang dari total tagihan POS.");
        }
        cashReceived = received;
        changeAmount = received - totalSales;
      } else if (data.channel === "pos_offline") {
        cashReceived = totalSales;
        changeAmount = 0;
      }

      // Deduct stock atomically
      for (const [productId, requestedQty] of qtyByProduct.entries()) {
        const inv = invMap.get(productId)!;
        await tx.branchInventory.update({
          where: { id: inv.id },
          data: { stockQty: { decrement: requestedQty } },
        });
      }

      const invoiceNumber = generateInvoiceNumber(branch.code, data.channel);
      const initialStatus =
        data.channel === "pos_offline"
          ? "completed"
          : !branch.isCurrentlyOpen || data.deliveryMethod === "scheduled"
          ? "scheduled_next_day"
          : "pending_queue";

      const transaction = await tx.transaction.create({
        data: {
          invoiceNumber,
          branchId: branch.id,
          customerId: resolvedCustomerId,
          customerName: data.customerName,
          customerPhone: data.customerPhone ?? null,
          deliveryAddress: data.deliveryAddress ?? null,
          clinicalNotes: data.clinicalNotes ?? null,
          channel: data.channel,
          deliveryMethod: data.deliveryMethod,
          paymentMethod: data.paymentMethod,
          subtotal,
          discount,
          shippingFee,
          packagingFee,
          totalSales,
          totalHpp,
          cashReceived,
          changeAmount,
          status: initialStatus,
          items: { create: lineItemsToCreate },
        },
        include: {
          items: true,
          branch: {
            select: {
              id: true,
              code: true,
              name: true,
              shortName: true,
              address: true,
              siaNumber: true,
              pharmacistName: true,
            },
          },
        },
      });

      const descriptionPrefix =
        data.channel === "web_online"
          ? `Penjualan Web Checkout (${data.paymentMethod.toUpperCase()}) - ${data.customerName}`
          : `Penjualan Kasir POS (${data.paymentMethod.toUpperCase()}) - ${branch.shortName}`;

      const journals = await postSalePerpetualJournals(tx, {
        journalRef: invoiceNumber,
        branchId: branch.id,
        transactionId: transaction.id,
        paymentMethod: data.paymentMethod,
        totalSales,
        totalHpp,
        descriptionPrefix,
      });

      return { transaction, journalsCount: journals.length };
    });

    return NextResponse.json(
      {
        message: "Transaksi berhasil diproses, stok cabang dipotong, dan 2 pasang jurnal perpetual tercatat otomatis.",
        ...result,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (msg.startsWith("STOCK_ERROR:") || msg.startsWith("PAYMENT_ERROR:")) {
      return NextResponse.json({ error: msg.split(":").slice(1).join(":") }, { status: 400 });
    }
    console.error("POST /api/transactions error:", error);
    return NextResponse.json(
      { error: "Gagal memproses transaksi penjualan" },
      { status: 500 }
    );
  }
}
