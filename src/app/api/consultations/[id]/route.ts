import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  generateInvoiceNumber,
  generateJournalRef,
  parseJsonArray,
} from "@/lib/format";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { calculateGoSendShippingFee, getGoSendFlatFee } from "@/lib/shipping";
import {
  postSalePerpetualJournals,
  recordStockMovement,
} from "@/lib/accounting";
import { isPrescriptionFileUrl } from "@/lib/prescription-file";
import { recordSecurityLogServer } from "@/lib/security-log-server";

const patchConsultationSchema = z.object({
  action: z.enum([
    "escalate",
    "switch_ai",
    "approve_rx",
    "request_discussion",
    "reject_rx",
    "upload_rx",
    "archive",
    "unarchive",
    "close",
  ]),
  productId: z.string().optional(),
  signaNote: z.string().optional(),
  prescriptionImageUrl: z.string().optional(),
  prescriptionNotes: z.string().optional(),
  pharmacistNote: z.string().optional(),
  deliveryMethod: z.enum(["PICKUP", "GOSEND"]).optional(),
  shippingAddress: z.string().optional().nullable(),
  paymentMethod: z.enum(["QRIS", "CASH"]).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchConsultationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Aksi konsultasi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      action,
      productId,
      signaNote,
      prescriptionImageUrl,
      prescriptionNotes,
      pharmacistNote,
      deliveryMethod,
      shippingAddress,
      paymentMethod,
    } = parsed.data;

    const isClinicalAction =
      action === "approve_rx" ||
      action === "request_discussion" ||
      action === "reject_rx";
    const isArchiveAction = action === "archive" || action === "unarchive";

    // Authenticate against the exact role pool FIRST so staff actions always read
    // the staff session cookie even when a customer cookie exists in the same browser
    const { session, errorResponse: authError } = await requireRoles(
      isClinicalAction
        ? ["pharmacist"]
        : isArchiveAction
        ? ["pharmacist", "super_admin"]
        : ["customer", "pharmacist", "super_admin"]
    );
    if (authError) return authError;

    const consultation = await prisma.consultation.findUnique({
      where: { id },
      include: { branch: true },
    });

    if (!consultation) {
      return NextResponse.json({ error: "Sesi konsultasi tidak ditemukan" }, { status: 404 });
    }

    // RBAC & Ownership check
    if (session.role === "customer") {
      if (consultation.customerId !== session.userId) {
        return NextResponse.json(
          { error: "Akses ditolak: Anda tidak berwenang mengakses sesi konsultasi ini." },
          { status: 403 }
        );
      }
    } else if (session.role === "pharmacist") {
      const branchErr = assertBranchAccess(session, consultation.branchId);
      if (branchErr) return branchErr;
    } else if (session.role !== "super_admin") {
      return NextResponse.json(
        { error: "Akses ditolak: Role Anda tidak berwenang mengakses konsultasi klinis." },
        { status: 403 }
      );
    }

    if (
      prescriptionImageUrl &&
      !isPrescriptionFileUrl(
        prescriptionImageUrl,
        session.role === "customer" ? session.userId : null
      )
    ) {
      return NextResponse.json({ error: "Lampiran resep tidak valid." }, { status: 400 });
    }

    const actingStaffId: string | null = isClinicalAction ? session.userId : null;

    if (isArchiveAction) {
      const updated = await prisma.consultation.update({
        where: { id },
        data: { status: action === "archive" ? "archived" : "active" },
        include: { branch: true, messages: { orderBy: { createdAt: "asc" } } },
      });
      return NextResponse.json({ consultation: updated });
    }

    if (action === "escalate") {
      const pharmacist = await prisma.user.findFirst({
        where: { branchId: consultation.branchId, role: "pharmacist" },
      });

      const updated = await prisma.consultation.update({
        where: { id },
        data: {
          mode: "pharmacist_live",
          pharmacistId: pharmacist?.id ?? consultation.pharmacistId,
          messages: {
            create: consultation.branch.isCurrentlyOpen
              ? [
                  {
                    sender: "system",
                    content: `Handover Tele-Farmasi Diteruskan: Seluruh riwayat chat Anda telah dikirim ke ${consultation.branch.pharmacistName} (Cabang ${consultation.branch.shortName}). Anda tidak perlu mengetik ulang keluhan.`,
                  },
                  {
                    sender: "pharmacist",
                    content: `Halo ${consultation.customerName}, saya ${consultation.branch.pharmacistName} (SIPA ${consultation.branch.sipaNumber}). Saya sudah membaca riwayat keluhan Anda. Ada riwayat alergi obat atau resep dokter yang ingin ditelaah?`,
                  },
                ]
              : [
                  {
                    sender: "system",
                    content: `Cabang ${consultation.branch.shortName} sedang di luar jam operasional (${consultation.branch.openTime}-${consultation.branch.closeTime} WIB). Riwayat chat Anda telah antre untuk ${consultation.branch.pharmacistName} besok pagi, atau Anda tetap bisa bertanya ke Asisten AI.`,
                  },
                ],
          },
        },
        include: {
          branch: true,
          messages: { orderBy: { createdAt: "asc" } },
        },
      });

      return NextResponse.json({ consultation: updated });
    }

    if (action === "switch_ai") {
      const updated = await prisma.consultation.update({
        where: { id },
        data: { mode: "chatbot" },
        include: { branch: true, messages: { orderBy: { createdAt: "asc" } } },
      });
      return NextResponse.json({ consultation: updated });
    }

    if (action === "upload_rx") {
      const nextDeliveryMethod = deliveryMethod ?? (consultation.deliveryMethod as "PICKUP" | "GOSEND");
      const nextShippingAddress =
        nextDeliveryMethod === "GOSEND"
          ? (shippingAddress !== undefined ? shippingAddress?.trim() : consultation.shippingAddress) ?? null
          : null;

      if (nextDeliveryMethod === "GOSEND" && !nextShippingAddress) {
        return NextResponse.json(
          { error: "Alamat lengkap pengiriman wajib diisi untuk metode GoSend." },
          { status: 400 }
        );
      }

      const nextShippingFee =
        nextDeliveryMethod === "GOSEND" ? getGoSendFlatFee() : 0;
      const nextPaymentMethod = paymentMethod ?? consultation.paymentMethod;
      const isReupload = Boolean(consultation.rxCode || consultation.prescriptionImageUrl);
      const rxCode = consultation.rxCode ?? generateJournalRef("RX", consultation.branch.code);

      const updated = await prisma.consultation.update({
        where: { id },
        data: {
          rxCode,
          mode: "pharmacist_live",
          status: "active",
          prescriptionImageUrl: prescriptionImageUrl ?? consultation.prescriptionImageUrl,
          prescriptionNotes: prescriptionNotes ?? consultation.prescriptionNotes,
          prescriptionStatus: "PENDING_APPROVAL",
          deliveryMethod: nextDeliveryMethod,
          shippingAddress: nextShippingAddress,
          shippingFee: nextShippingFee,
          paymentMethod: nextPaymentMethod,
          messages: {
            create: [
              {
                sender: "user",
                content: prescriptionNotes
                  ? `${isReupload ? "Mengunggah ulang" : "Mengunggah"} resep dokter (${rxCode}): ${prescriptionNotes}`
                  : `${isReupload ? "Mengunggah ulang" : "Mengunggah"} foto resep dokter (${rxCode}).`,
                attachmentUrl: prescriptionImageUrl ?? null,
              },
              {
                sender: "system",
                content: isReupload
                  ? `Unggah ulang resep ${rxCode} diterima. Status kembali ke Menunggu Approval Apoteker (${consultation.branch.pharmacistName}).`
                  : `Lampiran resep ${rxCode} diterima dan diteruskan ke meja Apoteker ${consultation.branch.pharmacistName} untuk skrining klinis.`,
              },
            ],
          },
        },
        include: { branch: true, messages: { orderBy: { createdAt: "asc" } } },
      });

      return NextResponse.json({ consultation: updated });
    }

    if (action === "approve_rx") {
      if (!productId) {
        return NextResponse.json(
          { error: "Pilih produk obat resep terlebih dahulu sebelum menyetujui." },
          { status: 400 }
        );
      }

      const existingRecs = parseJsonArray<string>(consultation.recommendedProductIds);
      if (!existingRecs.includes(productId)) {
        existingRecs.push(productId);
      }

      const resolvedSigna =
        signaNote?.trim() || "3 x sehari 1 kaplet sesudah makan (dihabiskan)";

      const txResult = await prisma.$transaction(
        async (tx) => {
          // Atomic claim lock to prevent concurrent double-approval race conditions
          const claim = await tx.consultation.updateMany({
            where: { id, prescriptionStatus: { not: "APPROVED" } },
            data: { prescriptionStatus: "APPROVED" },
          });

          if (claim.count === 0) {
            const alreadyApproved = await tx.consultation.findUniqueOrThrow({
              where: { id },
              include: {
                branch: true,
                messages: { orderBy: { createdAt: "asc" } },
                transactions: {
                  where: { status: { not: "cancelled" } },
                  select: {
                    id: true,
                    invoiceNumber: true,
                    status: true,
                    totalSales: true,
                    deliveryMethod: true,
                    paymentMethod: true,
                    shippingAddress: true,
                    deliveryAddress: true,
                    shippingFee: true,
                  },
                  orderBy: { createdAt: "desc" },
                  take: 1,
                },
              },
            });
            return {
              consultation: alreadyApproved,
              transaction: alreadyApproved.transactions[0] ?? null,
              alreadyApproved: true,
            };
          }

          const inv = await tx.branchInventory.findUnique({
            where: {
              branchId_productId: {
                branchId: consultation.branchId,
                productId,
              },
            },
            include: { product: true },
          });

          if (!inv) {
            throw new Error(
              "STOCK_ERROR:Obat tidak tersedia pada inventori cabang ini."
            );
          }

          let existingOrder = await tx.transaction.findFirst({
            where: {
              consultationId: consultation.id,
              status: { not: "cancelled" },
            },
            orderBy: { createdAt: "desc" },
          });

          if (!existingOrder) {
            const updatedStock = await tx.branchInventory.updateMany({
              where: { id: inv.id, stockQty: { gte: 1 } },
              data: { stockQty: { decrement: 1 } },
            });
            if (updatedStock.count === 0) {
              throw new Error(
                `STOCK_ERROR:Stok ${inv.product.name} di cabang habis.`
              );
            }

            const invoiceNumber = generateInvoiceNumber(
              consultation.branch.code,
              "web_online"
            );

            await recordStockMovement(tx, {
              branchId: consultation.branchId,
              productId,
              type: "SALE",
              qtyOut: 1,
              unitCost: inv.buyPriceHpp,
              referenceId: invoiceNumber,
              notes: `Penjualan Resep Disetujui (${consultation.rxCode ?? invoiceNumber})`,
              skipInventoryUpdate: true,
            });

            const deliveryMethod =
              consultation.deliveryMethod === "GOSEND" ? "GOSEND" : "PICKUP";
            const subtotal = inv.sellPrice;
            const shippingFee =
              deliveryMethod === "GOSEND"
                ? calculateGoSendShippingFee(subtotal)
                : 0;
            const paymentMethod =
              consultation.paymentMethod === "CASH" ? "CASH" : "QRIS";
            const totalSales = subtotal + shippingFee;
            const totalHpp = inv.buyPriceHpp;

            const queueStatus = consultation.branch.isCurrentlyOpen
              ? "preparing"
              : "scheduled_next_day";

            existingOrder = await tx.transaction.create({
              data: {
                invoiceNumber,
                branchId: consultation.branchId,
                customerId: consultation.customerId,
                consultationId: consultation.id,
                approvedByPharmacistId: actingStaffId,
                customerName: consultation.customerName,
                customerPhone: consultation.customerPhone,
                shippingAddress:
                  deliveryMethod === "GOSEND"
                    ? consultation.shippingAddress
                    : null,
                deliveryAddress:
                  deliveryMethod === "GOSEND"
                    ? consultation.shippingAddress
                    : `Pick Up - ${consultation.branch.address}`,
                clinicalNotes: [
                  consultation.rxCode ? `Resep ${consultation.rxCode}` : null,
                  `Signa: ${resolvedSigna}`,
                  pharmacistNote?.trim() || null,
                ]
                  .filter(Boolean)
                  .join(" | "),
                channel: "web_online",
                deliveryMethod,
                paymentMethod,
                subtotal,
                discount: 0,
                discountAmount: 0,
                taxAmount: 0,
                shippingFee,
                packagingFee: 0,
                totalSales,
                totalAmount: totalSales,
                totalHpp,
                status: queueStatus,
                items: {
                  create: [
                    {
                      productId,
                      productName: inv.product.name,
                      unit: inv.product.unit,
                      qty: 1,
                      unitSellPrice: inv.sellPrice,
                      unitBuyHpp: inv.buyPriceHpp,
                      unitCost: inv.buyPriceHpp,
                      lineTotalSales: subtotal,
                      lineTotalHpp: totalHpp,
                      dosageInstruction: resolvedSigna,
                    },
                  ],
                },
              },
            });

            await postSalePerpetualJournals(tx, {
              journalRef: invoiceNumber,
              branchId: consultation.branchId,
              transactionId: existingOrder.id,
              paymentMethod,
              productRevenue: subtotal,
              shippingAndPackagingRevenue: shippingFee,
              totalSales,
              totalHpp,
              discountAmount: 0,
              taxAmount: 0,
              descriptionPrefix: `Penjualan Resep (${consultation.rxCode ?? invoiceNumber}) - ${consultation.customerName}`,
              createdBy: session.name,
              createdById: actingStaffId,
            });
          }

          const resolvedNote =
            pharmacistNote?.trim() ||
            `Resep disetujui untuk ${inv.product.name}. Pesanan ${existingOrder.invoiceNumber} masuk antrean penyiapan obat.`;

          const updatedConsultation = await tx.consultation.update({
            where: { id },
            data: {
              prescriptionStatus: "APPROVED",
              pharmacistNote: resolvedNote,
              pharmacistId: actingStaffId ?? consultation.pharmacistId,
              recommendedProductIds: JSON.stringify(existingRecs),
              messages: {
                create: {
                  sender: "pharmacist",
                  content: resolvedNote,
                  recommendedProductId: productId,
                  isRxApproved: true,
                  signaNote: resolvedSigna,
                },
              },
            },
            include: {
              branch: true,
              messages: { orderBy: { createdAt: "asc" } },
              transactions: {
                where: { status: { not: "cancelled" } },
                select: {
                  id: true,
                  invoiceNumber: true,
                  status: true,
                  totalSales: true,
                  deliveryMethod: true,
                  paymentMethod: true,
                  shippingAddress: true,
                  deliveryAddress: true,
                  shippingFee: true,
                },
                orderBy: { createdAt: "desc" },
                take: 1,
              },
            },
          });

          return {
            consultation: updatedConsultation,
            transaction: existingOrder,
          };
        },
        { maxWait: 15000, timeout: 30000 }
      );

      void recordSecurityLogServer(
        {
          module: "Persetujuan Resep",
          action: `Menyetujui Resep ${consultation.rxCode ?? id}`,
          severity: "info",
          actorName: session.name,
          actorRole: session.role,
          userId: session.userId,
          metadata: {
            consultationId: id,
            rxCode: consultation.rxCode ?? "—",
            pasien: consultation.customerName,
            invoice: txResult.transaction?.invoiceNumber ?? "—",
            cabang: consultation.branch.shortName,
          },
        },
        request
      );

      return NextResponse.json(txResult);
    }

    if (action === "request_discussion") {
      const resolvedNote =
        pharmacistNote?.trim() ||
        `Halo ${consultation.customerName}, terkait resep ${
          consultation.rxCode ?? ""
        } kami memerlukan klarifikasi singkat sebelum persetujuan (mis. riwayat alergi obat, berat badan pasien, atau foto resep yang lebih jelas). Silakan balas di chat ini.`;

      const updated = await prisma.consultation.update({
        where: { id },
        data: {
          mode: "pharmacist_live",
          prescriptionStatus: "NEED_DISCUSSION",
          pharmacistNote: resolvedNote,
          pharmacistId: actingStaffId ?? consultation.pharmacistId,
          messages: {
            create: {
              sender: "pharmacist",
              content: resolvedNote,
            },
          },
        },
        include: { branch: true, messages: { orderBy: { createdAt: "asc" } } },
      });
      return NextResponse.json({ consultation: updated });
    }

    if (action === "reject_rx") {
      const resolvedNote =
        pharmacistNote?.trim() ||
        "Mohon maaf, resep ditolak karena foto tidak terbaca atau memerlukan konfirmasi ulang dari dokter penulis resep. Silakan unggah ulang foto resep yang lebih jelas.";

      const updated = await prisma.consultation.update({
        where: { id },
        data: {
          prescriptionStatus: "REJECTED",
          pharmacistNote: resolvedNote,
          pharmacistId: actingStaffId ?? consultation.pharmacistId,
          messages: {
            create: {
              sender: "pharmacist",
              content: resolvedNote,
            },
          },
        },
        include: { branch: true, messages: { orderBy: { createdAt: "asc" } } },
      });
      void recordSecurityLogServer(
        {
          module: "Persetujuan Resep",
          action: `Menolak Resep ${consultation.rxCode ?? id}`,
          severity: "warning",
          actorName: session.name,
          actorRole: session.role,
          userId: session.userId,
          metadata: {
            consultationId: id,
            rxCode: consultation.rxCode ?? "—",
            pasien: consultation.customerName,
            cabang: consultation.branch.shortName,
          },
        },
        request
      );

      return NextResponse.json({ consultation: updated });
    }

    // close
    const updated = await prisma.consultation.update({
      where: { id },
      data: { status: "closed" },
      include: { branch: true, messages: { orderBy: { createdAt: "asc" } } },
    });
    return NextResponse.json({ consultation: updated });
  } catch (error) {
    console.error("PATCH /api/consultations/[id] error:", error);
    const msg = error instanceof Error ? error.message : "";
    if (
      msg.startsWith("STOCK_ERROR:") ||
      msg.startsWith("PERIOD_CLOSED:") ||
      msg.startsWith("JOURNAL_")
    ) {
      return NextResponse.json(
        { error: msg.split(":").slice(1).join(":") },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Gagal memperbarui sesi konsultasi" },
      { status: 500 }
    );
  }
}
