import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  calculateSaleTax,
  postSalePerpetualJournals,
  recordStockMovement,
} from "@/lib/accounting";
import { generateInvoiceNumber } from "@/lib/format";
import { assertBranchAccess, getSessionFromCookies, requireRoles } from "@/lib/auth";

const createTransactionSchema = z.object({
  branchId: z.string().min(1),
  customerId: z.string().optional().nullable(),
  consultationId: z.string().optional().nullable(),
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
    "CASH",
    "QRIS",
    "TRANSFER",
    "CREDIT",
  ]),
  discount: z.number().int().min(0).default(0),
  applyTax: z.boolean().default(false),
  hold: z.boolean().default(false),
  resumeTransactionId: z.string().optional().nullable(),
  shiftId: z.string().optional().nullable(),
  memberId: z.string().optional().nullable(),
  redeemPoints: z.number().int().min(0).default(0),
  cashReceived: z.number().int().min(0).optional().nullable(),
  creditDetails: z
    .object({
      clientName: z.string().min(1),
      clientContact: z.string().optional().nullable(),
      dueDate: z.string().min(1),
    })
    .optional()
    .nullable(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        qty: z.number().int().positive("Kuantitas minimal 1"),
        dosageInstruction: z.string().optional().nullable(),
      })
    )
    .min(1, "Minimal 1 item obat diperlukan"),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get("branchId");
    const channel = searchParams.get("channel");
    const status = searchParams.get("status");
    const invoiceNumber = searchParams.get("invoiceNumber")?.trim();

    const where: Record<string, unknown> = {};

    if (!session) {
      // Public unauthenticated access: ONLY exact invoiceNumber lookup with sensitive fields stripped
      if (!invoiceNumber) {
        return NextResponse.json(
          { error: "Autentikasi diperlukan untuk melihat daftar transaksi." },
          { status: 401 }
        );
      }
      where.invoiceNumber = invoiceNumber;

      const transactions = await prisma.transaction.findMany({
        where,
        include: {
          branch: { select: { id: true, code: true, shortName: true, name: true, address: true } },
          items: {
            select: {
              id: true,
              productId: true,
              productName: true,
              unit: true,
              qty: true,
              unitSellPrice: true,
              lineTotalSales: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      });

      const sanitized = transactions.map((t) => ({
        id: t.id,
        invoiceNumber: t.invoiceNumber,
        branchId: t.branchId,
        customerName: t.customerName,
        clinicalNotes: t.clinicalNotes,
        channel: t.channel,
        deliveryMethod: t.deliveryMethod,
        paymentMethod: t.paymentMethod,
        subtotal: t.subtotal,
        discount: t.discount,
        shippingFee: t.shippingFee,
        packagingFee: t.packagingFee,
        totalSales: t.totalSales,
        status: t.status,
        createdAt: t.createdAt,
        updatedAt: t.updatedAt,
        branch: t.branch,
        items: t.items,
      }));

      return NextResponse.json({ transactions: sanitized });
    }

    if (session.role === "super_admin") {
      if (branchId && branchId !== "all") where.branchId = branchId;
    } else if (session.role === "cashier_admin") {
      if (!session.branchId) {
        return NextResponse.json(
          { error: "Akun kasir belum terhubung dengan cabang." },
          { status: 403 }
        );
      }
      where.branchId = session.branchId;
    } else if (session.role === "customer") {
      where.customerId = session.userId;
    } else {
      return NextResponse.json(
        { error: "Akses ditolak: Role Anda tidak berwenang mengakses daftar transaksi." },
        { status: 403 }
      );
    }

    if (channel && channel !== "all") where.channel = channel;
    if (status && status !== "all") where.status = status;
    if (invoiceNumber) where.invoiceNumber = invoiceNumber;

    if (session.role === "customer") {
      const customerTransactions = await prisma.transaction.findMany({
        where,
        include: {
          branch: { select: { id: true, code: true, shortName: true, name: true, address: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });

      const sanitizedForCustomer = customerTransactions.map(
        ({ totalHpp: _omitHpp, items, ...rest }) => ({
          ...rest,
          items: items.map(
            ({ unitBuyHpp: _u, lineTotalHpp: _l, unitCost: _c, ...itemRest }) => itemRest
          ),
        })
      );
      return NextResponse.json({ transactions: sanitizedForCustomer });
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        branch: {
          select: {
            id: true,
            code: true,
            shortName: true,
            name: true,
            address: true,
            siaNumber: true,
            pharmacistName: true,
          },
        },
        items: true,
        member: { select: { id: true, name: true, phone: true, points: true } },
        receivable: true,
        salesReturns: {
          include: { items: true },
          orderBy: { createdAt: "desc" },
        },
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
      currentSession?.role === "customer"
        ? currentSession.userId
        : data.customerId ?? null;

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

    if (data.hold && data.channel !== "pos_offline") {
      return NextResponse.json(
        { error: "Tahan transaksi (Hold) hanya tersedia untuk Kasir POS." },
        { status: 400 }
      );
    }

    if (data.channel === "pos_offline" && !data.hold && data.paymentMethod === "CREDIT") {
      if (!data.creditDetails?.clientName?.trim() || !data.creditDetails?.dueDate) {
        return NextResponse.json(
          { error: "Penjualan kredit memerlukan nama instansi/klinik dan tanggal jatuh tempo." },
          { status: 400 }
        );
      }
      const parsedDue = new Date(data.creditDetails.dueDate);
      if (Number.isNaN(parsedDue.getTime())) {
        return NextResponse.json(
          { error: "Format tanggal jatuh tempo piutang tidak valid." },
          { status: 400 }
        );
      }
    }

    const isCashPos =
      data.channel === "pos_offline" &&
      (data.paymentMethod === "CASH" || data.paymentMethod === "cash_pos");

    let resolvedShiftId: string | null = null;
    if (data.channel === "pos_offline") {
      const activeShift = data.shiftId
        ? await prisma.cashierShift.findFirst({
            where: { id: data.shiftId, branchId: branch.id, status: "OPEN" },
          })
        : await prisma.cashierShift.findFirst({
            where: { branchId: branch.id, status: "OPEN" },
            orderBy: { openedAt: "desc" },
          });

      if (!data.hold && isCashPos && !activeShift) {
        return NextResponse.json(
          {
            error:
              "Buka shift kasir terlebih dahulu sebelum memproses transaksi tunai.",
          },
          { status: 400 }
        );
      }
      resolvedShiftId = activeShift?.id ?? null;
    }

    // Aggregate duplicate productIds and preserve latest dosageInstruction
    const qtyByProduct = new Map<string, number>();
    const dosageByProduct = new Map<string, string | null>();
    for (const item of data.items) {
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.qty);
      if (item.dosageInstruction !== undefined) {
        dosageByProduct.set(item.productId, item.dosageInstruction?.trim() || null);
      }
    }
    const productIds = Array.from(qtyByProduct.keys());

    // Execute atomically: validate Rx, validate stock, deduct atomically, create transaction & perpetual journals
    const result = await prisma.$transaction(async (tx) => {
      if (data.resumeTransactionId) {
        const heldTx = await tx.transaction.findUnique({
          where: { id: data.resumeTransactionId },
          select: { id: true, branchId: true, status: true },
        });
        if (heldTx && heldTx.branchId === branch.id && heldTx.status === "PENDING") {
          await tx.transaction.delete({ where: { id: heldTx.id } });
        }
      }

      const inventories = await tx.branchInventory.findMany({
        where: {
          branchId: branch.id,
          productId: { in: productIds },
        },
        include: { product: true },
      });

      const invMap = new Map(inventories.map((inv) => [inv.productId, inv]));

      // Hard drug (Obat Keras / Rx) verification for web_online orders
      if (data.channel === "web_online") {
        const kerasInventories = Array.from(qtyByProduct.keys())
          .map((pid) => invMap.get(pid))
          .filter((inv): inv is NonNullable<typeof inv> => Boolean(inv && inv.product.drugClassification === "keras"));

        if (kerasInventories.length > 0) {
          if (!data.consultationId) {
            throw new Error(
              "RX_ERROR:Pembelian Obat Keras (Rx) secara online wajib melalui konsultasi & verifikasi resep Apoteker (consultationId diperlukan)."
            );
          }

          const consultation = await tx.consultation.findUnique({
            where: { id: data.consultationId },
            include: {
              messages: {
                where: { isRxApproved: true },
              },
            },
          });

          if (!consultation) {
            throw new Error("RX_ERROR:Sesi konsultasi / resep dokter tidak ditemukan.");
          }
          if (consultation.branchId !== branch.id) {
            throw new Error(
              "RX_ERROR:Sesi konsultasi resep tidak sesuai dengan cabang tujuan pesanan."
            );
          }
          if (consultation.prescriptionStatus !== "approved") {
            throw new Error(
              "RX_ERROR:Resep belum disetujui (approved) oleh Apoteker SIPA."
            );
          }
          if (
            resolvedCustomerId &&
            consultation.customerId &&
            consultation.customerId !== resolvedCustomerId
          ) {
            throw new Error(
              "RX_ERROR:Sesi resep tidak sesuai dengan akun pelanggan yang sedang login."
            );
          }

          for (const kerasInv of kerasInventories) {
            const approvedForProduct = consultation.messages.some(
              (m) => m.isRxApproved && m.recommendedProductId === kerasInv.productId
            );
            if (!approvedForProduct) {
              throw new Error(
                `RX_ERROR:Obat Keras ${kerasInv.product.name} belum mendapat persetujuan Apoteker pada sesi konsultasi ini.`
              );
            }
          }
        }
      }

      let subtotal = 0;
      let totalHpp = 0;
      const lineItemsToCreate: Array<{
        productId: string;
        productName: string;
        unit: string;
        qty: number;
        unitSellPrice: number;
        unitBuyHpp: number;
        unitCost: number;
        lineTotalSales: number;
        lineTotalHpp: number;
        dosageInstruction: string | null;
      }> = [];

      for (const [productId, requestedQty] of qtyByProduct.entries()) {
        const inv = invMap.get(productId);
        if (!inv) {
          throw new Error(`STOCK_ERROR:Produk tidak tersedia di cabang ${branch.shortName}`);
        }
        if (!data.hold && requestedQty > inv.stockQty) {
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
          unitCost: inv.buyPriceHpp,
          lineTotalSales,
          lineTotalHpp,
          dosageInstruction: dosageByProduct.get(productId) ?? null,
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

      // Member lookup & point redemption validation
      let pointDiscount = 0;
      if (data.memberId) {
        const member = await tx.member.findUnique({ where: { id: data.memberId } });
        if (!member) {
          throw new Error("MEMBER_ERROR:Member tidak ditemukan.");
        }
        if (!data.hold && data.redeemPoints > 0) {
          if (data.redeemPoints > member.points) {
            throw new Error(
              `MEMBER_ERROR:Poin member tidak mencukupi (diminta ${data.redeemPoints}, tersedia ${member.points}).`
            );
          }
          pointDiscount = data.redeemPoints * 100;
        }
      } else if (data.redeemPoints > 0) {
        throw new Error("MEMBER_ERROR:Pilih member terlebih dahulu untuk menukar poin.");
      }

      const discount = Math.min(data.discount + pointDiscount, subtotal);
      const productRevenue = Math.max(0, subtotal - discount);
      const taxAmount =
        data.channel === "pos_offline" && data.applyTax
          ? calculateSaleTax(subtotal, discount, true)
          : 0;
      const shippingAndPackagingRevenue = shippingFee + packagingFee;
      const totalSales = productRevenue + taxAmount + shippingAndPackagingRevenue;

      let cashReceived = data.cashReceived ?? null;
      let changeAmount: number | null = null;

      if (!data.hold && data.channel === "pos_offline" && isCashPos) {
        const received = cashReceived ?? totalSales;
        if (received < totalSales) {
          throw new Error("PAYMENT_ERROR:Nominal uang tunai diterima kurang dari total tagihan POS.");
        }
        cashReceived = received;
        changeAmount = received - totalSales;
      } else if (!data.hold && data.channel === "pos_offline" && data.paymentMethod === "CREDIT") {
        cashReceived = 0;
        changeAmount = 0;
      } else if (!data.hold && data.channel === "pos_offline") {
        cashReceived = totalSales;
        changeAmount = 0;
      }

      const invoiceNumber = generateInvoiceNumber(branch.code, data.channel);

      // Atomic stock decrement & StockMovement only when NOT on Hold
      if (!data.hold) {
        for (const [productId, requestedQty] of qtyByProduct.entries()) {
          const inv = invMap.get(productId)!;
          const updated = await tx.branchInventory.updateMany({
            where: { id: inv.id, stockQty: { gte: requestedQty } },
            data: { stockQty: { decrement: requestedQty } },
          });
          if (updated.count === 0) {
            throw new Error(`STOCK_ERROR:Stok ${inv.product.name} tidak mencukupi`);
          }

          await recordStockMovement(tx, {
            branchId: branch.id,
            productId,
            type: "SALE",
            qtyOut: requestedQty,
            unitCost: inv.buyPriceHpp,
            referenceId: invoiceNumber,
            notes: `Penjualan ${data.channel} (${invoiceNumber})`,
            skipInventoryUpdate: true,
          });
        }
      }

      const initialStatus = data.hold
        ? "PENDING"
        : data.channel === "pos_offline"
        ? "COMPLETED"
        : !branch.isCurrentlyOpen || data.deliveryMethod === "scheduled"
        ? "scheduled_next_day"
        : "pending_queue";

      const transaction = await tx.transaction.create({
        data: {
          invoiceNumber,
          branchId: branch.id,
          customerId: resolvedCustomerId,
          consultationId: data.consultationId ?? null,
          memberId: data.memberId ?? null,
          shiftId: resolvedShiftId,
          customerName: data.customerName,
          cashierName:
            currentSession && currentSession.role !== "customer"
              ? currentSession.name
              : null,
          customerPhone: data.customerPhone ?? null,
          deliveryAddress: data.deliveryAddress ?? null,
          clinicalNotes: data.clinicalNotes ?? null,
          channel: data.channel,
          deliveryMethod: data.deliveryMethod,
          paymentMethod: data.paymentMethod,
          subtotal,
          discount,
          discountAmount: discount,
          taxAmount,
          shippingFee,
          packagingFee,
          totalSales,
          totalAmount: totalSales,
          totalHpp,
          cashReceived,
          changeAmount,
          status: initialStatus,
          items: { create: lineItemsToCreate },
        },
        include: {
          items: true,
          member: { select: { id: true, name: true, phone: true, points: true } },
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

      let journalsCount = 0;
      let earnedPoints = 0;

      if (!data.hold) {
        // Defer perpetual sale journal for cash_counter until cashier marks status = completed
        if (data.paymentMethod !== "cash_counter") {
          const descriptionPrefix =
            data.channel === "web_online"
              ? `Penjualan Web Checkout (${data.paymentMethod.toUpperCase()}) - ${data.customerName}`
              : `Penjualan Kasir POS (${data.paymentMethod.toUpperCase()}) - ${branch.shortName}`;

          const journals = await postSalePerpetualJournals(tx, {
            journalRef: invoiceNumber,
            branchId: branch.id,
            transactionId: transaction.id,
            paymentMethod: data.paymentMethod,
            productRevenue,
            shippingAndPackagingRevenue,
            totalSales,
            totalHpp,
            discountAmount: discount,
            taxAmount,
            descriptionPrefix,
          });
          journalsCount = journals.length;
        }

        // Create Receivable for CREDIT sales
        if (
          data.channel === "pos_offline" &&
          data.paymentMethod === "CREDIT" &&
          data.creditDetails
        ) {
          await tx.receivable.create({
            data: {
              transactionId: transaction.id,
              branchId: branch.id,
              clientName: data.creditDetails.clientName.trim(),
              clientContact: data.creditDetails.clientContact?.trim() || null,
              dueDate: new Date(data.creditDetails.dueDate),
              totalAmount: totalSales,
              paidAmount: 0,
              status: "UNPAID",
            },
          });
        }

        // Process Member PointLedger (Redeem + Earn 1 pt / Rp 10,000 net excluding tax)
        if (data.memberId) {
          earnedPoints = Math.floor(Math.max(0, totalSales - taxAmount) / 10000);
          const netDelta = earnedPoints - data.redeemPoints;

          if (data.redeemPoints > 0) {
            await tx.pointLedger.create({
              data: {
                memberId: data.memberId,
                type: "REDEEM",
                pointsDelta: -data.redeemPoints,
                transactionId: transaction.id,
              },
            });
          }
          if (earnedPoints > 0) {
            await tx.pointLedger.create({
              data: {
                memberId: data.memberId,
                type: "EARN",
                pointsDelta: earnedPoints,
                transactionId: transaction.id,
              },
            });
          }
          if (netDelta !== 0) {
            await tx.member.update({
              where: { id: data.memberId },
              data: { points: { increment: netDelta } },
            });
          }
        }
      }

      return { transaction, journalsCount, earnedPoints };
    },
    { maxWait: 15000, timeout: 30000 }
    );

    return NextResponse.json(
      {
        message: data.hold
          ? "Transaksi ditahan (Hold) tanpa memotong stok dan jurnal."
          : data.paymentMethod === "cash_counter"
          ? "Pesanan Click & Collect tercatat. Stok cabang dikunci; jurnal penjualan akan diposting saat pelunasan di kasir."
          : "Transaksi berhasil diproses, stok cabang dipotong, dan jurnal perpetual tercatat otomatis.",
        ...result,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "";
    if (
      msg.startsWith("STOCK_ERROR:") ||
      msg.startsWith("PAYMENT_ERROR:") ||
      msg.startsWith("RX_ERROR:") ||
      msg.startsWith("MEMBER_ERROR:") ||
      msg.startsWith("PERIOD_CLOSED:") ||
      msg.startsWith("JOURNAL_")
    ) {
      return NextResponse.json({ error: msg.split(":").slice(1).join(":") }, { status: 400 });
    }
    console.error("POST /api/transactions error:", error);
    return NextResponse.json(
      { error: "Gagal memproses transaksi penjualan" },
      { status: 500 }
    );
  }
}
