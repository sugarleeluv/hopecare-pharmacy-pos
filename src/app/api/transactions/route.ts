import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  calculateSaleTax,
  deductSaleStock,
  loadJournalContext,
  postSalePerpetualJournals,
} from "@/lib/accounting";
import { generateInvoiceNumber } from "@/lib/format";
import { evaluatePromoCode } from "@/lib/promo";
import { calculateGoSendShippingFee } from "@/lib/shipping";
import { assertBranchAccess, getSessionFromCookies, requireRoles } from "@/lib/auth";
import { getClientIp, isRateLimited } from "@/lib/rate-limit";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const createTransactionSchema = z.object({
  branchId: z.string().min(1),
  customerId: z.string().optional().nullable(),
  consultationId: z.string().optional().nullable(),
  approvedByPharmacistId: z.string().trim().min(1).optional().nullable(),
  customerName: z.string().min(1).default("Pelanggan Walk-In"),
  customerPhone: z.string().optional().nullable(),
  deliveryAddress: z.string().optional().nullable(),
  shippingAddress: z.string().optional().nullable(),
  clinicalNotes: z.string().optional().nullable(),
  channel: z.enum(["web_online", "pos_offline"]),
  deliveryMethod: z.enum(["PICKUP", "GOSEND", "walk_in"]),
  paymentMethod: z.enum(["QRIS", "CASH"], {
    errorMap: () => ({
      message: "Metode pembayaran hanya mendukung QRIS atau CASH.",
    }),
  }),
  discount: z.number().int().min(0).default(0),
  promoCode: z.string().trim().max(40).optional().nullable(),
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

/**
 * Membaca semua data untuk memvalidasi penjualan secara paralel, sebelum transaksi dibuka.
 * Tiap query butuh beberapa bolak-balik ke database, jadi membacanya satu per satu di dalam
 * transaksi membuat kasir menunggu lama sambil mengunci stok.
 */
async function loadSaleContext(
  data: z.infer<typeof createTransactionSchema>,
  productIds: string[]
) {
  const [branch, inventories, activeShift, member, pharmacist, consultation, journalContext] =
    await Promise.all([
      prisma.branch.findUnique({ where: { id: data.branchId } }),
      prisma.branchInventory.findMany({
        where: { branchId: data.branchId, productId: { in: productIds } },
        include: { product: true },
      }),
      data.channel === "pos_offline"
        ? prisma.cashierShift.findFirst({
            where: {
              branchId: data.branchId,
              status: "OPEN",
              ...(data.shiftId ? { id: data.shiftId } : {}),
            },
            orderBy: { openedAt: "desc" },
          })
        : null,
      data.memberId ? prisma.member.findUnique({ where: { id: data.memberId } }) : null,
      data.approvedByPharmacistId
        ? prisma.user.findFirst({
            where: {
              id: data.approvedByPharmacistId,
              role: "pharmacist",
              isActive: true,
              branchId: data.branchId,
            },
            select: { id: true },
          })
        : null,
      data.consultationId
        ? prisma.consultation.findUnique({
            where: { id: data.consultationId },
            include: { messages: { where: { isRxApproved: true, sender: "pharmacist" } } },
          })
        : null,
      data.hold ? undefined : loadJournalContext(data.branchId),
    ]);

  return { branch, inventories, activeShift, member, pharmacist, consultation, journalContext };
}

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
      if (isRateLimited(`invoice:${getClientIp(request)}`, 20)) {
        return NextResponse.json(
          { error: "Terlalu banyak pencarian. Coba lagi sebentar." },
          { status: 429 }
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

    const { session: authSession, errorResponse: getAuthErr } = await requireRoles([
      "customer",
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (getAuthErr) return getAuthErr;

    if (authSession.role === "super_admin" || authSession.role === "accounting_staff") {
      if (branchId && branchId !== "all") where.branchId = branchId;
    } else if (authSession.role === "cashier_admin") {
      if (!authSession.branchId) {
        return NextResponse.json(
          { error: "Akun kasir belum terhubung dengan cabang." },
          { status: 403 }
        );
      }
      where.branchId = authSession.branchId;
    } else {
      where.customerId = authSession.userId;
    }

    if (channel && channel !== "all") where.channel = channel;
    if (status && status !== "all") where.status = status;
    if (invoiceNumber) where.invoiceNumber = invoiceNumber;

    if (authSession.role === "customer") {
      const customerTransactions = await prisma.transaction.findMany({
        where,
        include: {
          branch: {
            select: {
              id: true,
              code: true,
              shortName: true,
              name: true,
              address: true,
              pharmacistName: true,
              siaNumber: true,
            },
          },
          items: {
            include: {
              product: { select: { imageUrl: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });

      const sanitizedForCustomer = customerTransactions.map(
        ({ totalHpp: _omitHpp, items, ...rest }) => ({
          ...rest,
          items: items.map(
            ({
              unitBuyHpp: _u,
              lineTotalHpp: _l,
              unitCost: _c,
              product,
              ...itemRest
            }) => ({
              ...itemRest,
              imageUrl: product?.imageUrl ?? null,
            })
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

    if (authSession.role === "cashier_admin") {
      const sanitizedForCashier = transactions.map(
        ({ totalHpp: _omitHpp, items, ...rest }) => ({
          ...rest,
          items: items.map(
            ({ unitBuyHpp: _u, lineTotalHpp: _l, unitCost: _c, ...itemRest }) => itemRest
          ),
        })
      );
      return NextResponse.json({ transactions: sanitizedForCashier });
    }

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

    // Explicit session split (SoD): POS Offline strictly for cashier_admin/super_admin, web_online strictly for customer.
    // Data penjualan dibaca bersamaan dengan cek akun, tetapi hanya untuk sesi bertanda tangan sah.
    const isPos = data.channel === "pos_offline";
    const [auth, sale] = await Promise.all([
      requireRoles(isPos ? ["cashier_admin", "super_admin"] : ["customer"]),
      getSessionFromCookies(isPos ? "staff" : undefined).then((signedSession) =>
        signedSession ? loadSaleContext(data, productIds) : null
      ),
    ]);
    if (auth.errorResponse) return auth.errorResponse;
    if (!sale) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan. Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }
    if (isPos) {
      const branchErr = assertBranchAccess(auth.session, data.branchId);
      if (branchErr) return branchErr;
    }
    const posSession = isPos ? auth.session : null;
    const customerSession = isPos ? null : auth.session;

    const resolvedCustomerId = customerSession
      ? customerSession.userId
      : data.customerId ?? null;

    const { branch } = sale;
    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    const resolvedShippingAddress = (
      data.shippingAddress ??
      data.deliveryAddress ??
      ""
    ).trim();

    // Delivery method, shipping address, and payment rule validation
    if (data.channel === "web_online") {
      if (data.deliveryMethod !== "PICKUP" && data.deliveryMethod !== "GOSEND") {
        return NextResponse.json(
          {
            error: "Metode pengiriman hanya mendukung PICKUP atau GOSEND.",
          },
          { status: 400 }
        );
      }

      if (data.deliveryMethod === "GOSEND" && !resolvedShippingAddress) {
        return NextResponse.json(
          {
            error: "Alamat lengkap pengiriman wajib diisi untuk metode GoSend.",
          },
          { status: 400 }
        );
      }
    } else if (data.deliveryMethod === "GOSEND" && !resolvedShippingAddress) {
      return NextResponse.json(
        {
          error: "Alamat lengkap pengiriman wajib diisi untuk metode GoSend.",
        },
        { status: 400 }
      );
    }

    if (data.hold && data.channel !== "pos_offline") {
      return NextResponse.json(
        { error: "Tahan transaksi (Hold) hanya tersedia untuk Kasir POS." },
        { status: 400 }
      );
    }

    if (data.channel === "web_online" && (data.memberId || data.redeemPoints > 0)) {
      return NextResponse.json(
        { error: "Poin member hanya dapat digunakan melalui Kasir POS." },
        { status: 400 }
      );
    }

    const isCashPos =
      data.channel === "pos_offline" && data.paymentMethod === "CASH";

    let resolvedShiftId: string | null = null;
    if (data.channel === "pos_offline") {
      const { activeShift } = sale;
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

    const invMap = new Map(sale.inventories.map((inv) => [inv.productId, inv]));

    // Hard drug (Obat Keras / Rx) verification for both web_online and pos_offline
    const kerasInventories = Array.from(qtyByProduct.keys())
      .map((pid) => invMap.get(pid))
      .filter((inv): inv is NonNullable<typeof inv> => Boolean(inv && inv.product.drugClassification === "keras"));

    let verifiedPharmacistId: string | null = null;

    if (data.channel === "web_online" && kerasInventories.length > 0) {
      if (!data.consultationId) {
        throw new Error(
          "RX_ERROR:Pembelian Obat Keras (Rx) secara online wajib melalui konsultasi & verifikasi resep Apoteker (consultationId diperlukan)."
        );
      }

      const { consultation } = sale;
      if (!consultation) {
        throw new Error("RX_ERROR:Sesi konsultasi / resep dokter tidak ditemukan.");
      }
      if (consultation.branchId !== branch.id) {
        throw new Error(
          "RX_ERROR:Sesi konsultasi resep tidak sesuai dengan cabang tujuan pesanan."
        );
      }
      if (
        consultation.prescriptionStatus !== "APPROVED" &&
        consultation.prescriptionStatus !== "approved"
      ) {
        throw new Error(
          "RX_ERROR:Resep belum disetujui (APPROVED) oleh Apoteker SIPA."
        );
      }
      if (consultation.customerId !== resolvedCustomerId) {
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
      verifiedPharmacistId = consultation.pharmacistId ?? null;
    } else if (data.channel === "pos_offline" && !data.hold && kerasInventories.length > 0) {
      if (data.approvedByPharmacistId) {
        const { pharmacist } = sale;
        if (!pharmacist) {
          throw new Error(
            "RX_ERROR:Obat Keras (Rx) di POS wajib diverifikasi oleh Apoteker aktif yang bertugas di cabang ini."
          );
        }
        verifiedPharmacistId = pharmacist.id;
      } else if (data.consultationId) {
        const { consultation } = sale;
        if (
          !consultation ||
          consultation.branchId !== branch.id ||
          (consultation.prescriptionStatus !== "APPROVED" &&
            consultation.prescriptionStatus !== "approved")
        ) {
          throw new Error(
            "RX_ERROR:Sesi konsultasi resep tidak valid atau belum berstatus APPROVED di cabang ini."
          );
        }
        for (const kerasInv of kerasInventories) {
          const approvedForProduct = consultation.messages.some(
            (m) => m.isRxApproved && m.recommendedProductId === kerasInv.productId
          );
          if (!approvedForProduct) {
            throw new Error(
              `RX_ERROR:Obat Keras ${kerasInv.product.name} belum disetujui pada sesi konsultasi yang ditautkan.`
            );
          }
        }
        verifiedPharmacistId = consultation.pharmacistId ?? null;
      } else {
        throw new Error(
          "RX_ERROR:Transaksi POS mengandung Obat Keras (Rx). Pilih Apoteker cabang yang memverifikasi resep atau tautkan sesi konsultasi APPROVED."
        );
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

    // Compute fees authoritatively on server (free GoSend when subtotal >= Rp 300.000)
    let shippingFee = 0;
    const packagingFee = 0;
    if (data.deliveryMethod === "GOSEND") {
      shippingFee = calculateGoSendShippingFee(subtotal);
    } else {
      shippingFee = 0;
    }

    // Member lookup & point redemption validation
    let pointDiscount = 0;
    if (data.memberId) {
      const { member } = sale;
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

    // Authoritative discount: on web_online validate promoCode server-side; on pos_offline cap cashier manual discount
    if (data.channel === "pos_offline" && posSession?.role === "cashier_admin") {
      const maxCashierDiscount = Math.min(Math.floor(subtotal * 0.1), 25000);
      if (data.discount > maxCashierDiscount) {
        throw new Error(
          "FORBIDDEN_ERROR:Diskon manual kasir dibatasi maksimal 10% atau Rp 25.000. Hubungi Super Admin untuk diskon lebih besar."
        );
      }
    }
    const promoDiscount =
      data.channel === "web_online" && data.promoCode
        ? evaluatePromoCode(data.promoCode, subtotal).promo?.discount ?? 0
        : 0;
    const baseDiscount =
      data.channel === "web_online" ? promoDiscount : data.discount;
    const discount = Math.min(baseDiscount + pointDiscount, subtotal);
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
    } else if (!data.hold && data.channel === "pos_offline") {
      cashReceived = totalSales;
      changeAmount = 0;
    }

    const invoiceNumber = generateInvoiceNumber(branch.code, data.channel);

    const initialStatus = data.hold
      ? "PENDING"
      : data.channel === "pos_offline"
      ? "COMPLETED"
      : !branch.isCurrentlyOpen
      ? "scheduled_next_day"
      : "pending_queue";

    // Semua validasi sudah selesai, jadi transaksi ini hanya menulis: transaksi, jurnal, poin, lalu stok.
    const result = await prisma.$transaction(async (tx) => {
      if (data.resumeTransactionId) {
        await tx.transaction.deleteMany({
          where: { id: data.resumeTransactionId, branchId: branch.id, status: "PENDING" },
        });
      }

      const transaction = await tx.transaction.create({
        data: {
          invoiceNumber,
          branchId: branch.id,
          customerId: resolvedCustomerId,
          consultationId: data.consultationId ?? null,
          approvedByPharmacistId: verifiedPharmacistId,
          memberId: data.memberId ?? null,
          shiftId: resolvedShiftId,
          customerName: data.customerName,
          cashierName: posSession ? posSession.name : null,
          customerPhone: data.customerPhone ?? null,
          shippingAddress:
            data.deliveryMethod === "GOSEND" ? resolvedShippingAddress : null,
          deliveryAddress:
            data.deliveryMethod === "GOSEND"
              ? resolvedShippingAddress
              : data.channel === "web_online"
              ? `Pick Up - ${branch.address}`
              : data.deliveryAddress ?? null,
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
        },
      });
      const items = await tx.transactionItem.createManyAndReturn({
        data: lineItemsToCreate.map((item) => ({ ...item, transactionId: transaction.id })),
      });

      let journalsCount = 0;
      let earnedPoints = 0;

      if (!data.hold) {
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
          createdBy: posSession?.name ?? customerSession?.name ?? null,
          createdById: posSession?.userId ?? customerSession?.userId ?? null,
          context: sale.journalContext,
        });
        journalsCount = journals.length;

        // Process Member PointLedger (Redeem + Earn 1 pt / Rp 10,000 net excluding tax)
        if (data.memberId) {
          earnedPoints = Math.floor(Math.max(0, totalSales - taxAmount) / 10000);
          const netDelta = earnedPoints - data.redeemPoints;
          const ledger = [
            { type: "REDEEM", pointsDelta: -data.redeemPoints },
            { type: "EARN", pointsDelta: earnedPoints },
          ].filter((row) => row.pointsDelta !== 0);

          if (ledger.length > 0) {
            await tx.pointLedger.createMany({
              data: ledger.map((row) => ({
                ...row,
                memberId: data.memberId!,
                transactionId: transaction.id,
              })),
            });
          }
          if (netDelta !== 0) {
            // Saldo dicek lagi saat dipotong agar poin yang sama tidak ditukar dua kali bersamaan
            const updated = await tx.member.updateMany({
              where: { id: data.memberId, points: { gte: data.redeemPoints } },
              data: { points: { increment: netDelta } },
            });
            if (updated.count === 0) {
              throw new Error("MEMBER_ERROR:Poin member tidak mencukupi atau baru saja dipakai.");
            }
          }
        }

        // Stok dipotong paling akhir supaya barisnya terkunci sesingkat mungkin bagi kasir lain
        const deducted = await deductSaleStock(tx, {
          branchId: branch.id,
          referenceId: invoiceNumber,
          notes: `Penjualan ${data.channel} (${invoiceNumber})`,
          items: lineItemsToCreate,
        });
        const outOfStock = lineItemsToCreate.find((item) => !deducted.has(item.productId));
        if (outOfStock) {
          throw new Error(`STOCK_ERROR:Stok ${outOfStock.productName} tidak mencukupi`);
        }
      }

      return { transaction: { ...transaction, items }, journalsCount, earnedPoints };
    },
    { maxWait: 15000, timeout: 30000 }
    );

    const savedTransaction = {
      ...result.transaction,
      member: sale.member
        ? {
            id: sale.member.id,
            name: sale.member.name,
            phone: sale.member.phone,
            points: sale.member.points,
          }
        : null,
      branch: {
        id: branch.id,
        code: branch.code,
        name: branch.name,
        shortName: branch.shortName,
        address: branch.address,
        siaNumber: branch.siaNumber,
        pharmacistName: branch.pharmacistName,
      },
    };

    if (posSession) {
      void recordSecurityLogServer(
        {
          module: "Kasir POS",
          action: data.hold
            ? `Menahan Transaksi POS #${result.transaction.invoiceNumber}`
            : `Menyelesaikan Transaksi POS #${result.transaction.invoiceNumber}`,
          severity: "info",
          actorName: posSession.name,
          actorRole: posSession.role,
          userId: posSession.userId,
          metadata: {
            invoiceNumber: result.transaction.invoiceNumber,
            branch: branch.shortName,
            paymentMethod: data.paymentMethod,
            deliveryMethod: data.deliveryMethod,
            itemCount: data.items.length,
            total: result.transaction.totalSales,
            approvedByPharmacistId: result.transaction.approvedByPharmacistId ?? null,
          },
        },
        request
      );
    }

    const shouldStripHpp =
      Boolean(customerSession) || posSession?.role === "cashier_admin";
    const responseTransaction = shouldStripHpp
      ? (() => {
          const { totalHpp: _omitHpp, items, ...rest } = savedTransaction;
          return {
            ...rest,
            items: items.map(
              ({ unitBuyHpp: _u, lineTotalHpp: _l, unitCost: _c, ...itemRest }) =>
                itemRest
            ),
          };
        })()
      : savedTransaction;

    return NextResponse.json(
      {
        message: data.hold
          ? "Transaksi ditahan (Hold) tanpa memotong stok dan jurnal."
          : "Transaksi berhasil diproses, stok cabang dipotong, dan jurnal perpetual tercatat otomatis.",
        transaction: responseTransaction,
        journalsCount: result.journalsCount,
        earnedPoints: result.earnedPoints,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const errObj =
      error && typeof error === "object"
        ? (error as { code?: string; message?: string })
        : {};
    const msg = error instanceof Error ? error.message : "";
    const code = errObj.code ?? "";
    if (msg.startsWith("FORBIDDEN_ERROR:")) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 403 }
      );
    }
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
    if (
      code === "P2028" ||
      code === "P2024" ||
      code === "P1001" ||
      code === "P1008" ||
      msg.toLowerCase().includes("transaction already closed") ||
      msg.toLowerCase().includes("timed out fetching a new connection")
    ) {
      console.error("POST /api/transactions transient DB error:", code, msg);
      return NextResponse.json(
        {
          error:
            "Koneksi database sedang lambat, silakan coba klik Bayar sekali lagi.",
        },
        { status: 503 }
      );
    }
    console.error("POST /api/transactions error:", error);
    return NextResponse.json(
      { error: "Gagal memproses transaksi penjualan" },
      { status: 500 }
    );
  }
}
