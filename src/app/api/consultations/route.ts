import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateJournalRef, parseJsonArray } from "@/lib/format";
import { requireRoles } from "@/lib/auth";
import { isPrescriptionFileUrl } from "@/lib/prescription-file";
import { getGoSendFlatFee } from "@/lib/shipping";

const createConsultationSchema = z.object({
  branchId: z.string().min(1),
  customerId: z.string().optional().nullable(),
  customerName: z.string().min(1).default("Bpk. Hendra Darmadi"),
  customerPhone: z.string().optional().nullable(),
  mode: z.enum(["chatbot", "pharmacist_live"]).default("chatbot"),
  prescriptionImageUrl: z.string().optional().nullable(),
  prescriptionNotes: z.string().optional().nullable(),
  deliveryMethod: z.enum(["PICKUP", "GOSEND"]).default("PICKUP"),
  shippingAddress: z.string().optional().nullable(),
  paymentMethod: z.enum(["QRIS", "CASH"]).default("QRIS"),
});

function isTransientDbError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string };
  if (
    e.code === "P1001" ||
    e.code === "P1002" ||
    e.code === "P1008" ||
    e.code === "P1017" ||
    e.code === "P2024"
  ) {
    return true;
  }
  const msg = (e.message || "").toLowerCase();
  return (
    msg.includes("can't reach database") ||
    msg.includes("timed out fetching a new connection") ||
    msg.includes("closed the connection") ||
    msg.includes("econnreset") ||
    msg.includes("prepared statement")
  );
}

export async function GET(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "customer",
      "pharmacist",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get("branchId");
    const mode = searchParams.get("mode");

    const where: Record<string, unknown> = {};

    if (session.role === "super_admin") {
      if (branchId && branchId !== "all") where.branchId = branchId;
    } else if (session.role === "pharmacist") {
      if (!session.branchId) {
        return NextResponse.json(
          { error: "Akun apoteker belum terhubung dengan cabang." },
          { status: 403 }
        );
      }
      where.branchId = session.branchId;
    } else if (session.role === "customer") {
      where.customerId = session.userId;
      if (branchId && branchId !== "all") where.branchId = branchId;
    } else {
      return NextResponse.json(
        { error: "Akses ditolak: Role Anda tidak berwenang mengakses konsultasi klinis." },
        { status: 403 }
      );
    }

    if (mode && mode !== "all") where.mode = mode;

    const effectiveBranchFilter =
      session.role === "pharmacist"
        ? session.branchId
        : branchId && branchId !== "all"
        ? branchId
        : undefined;

    const queryData = async () => {
      const list = await prisma.consultation.findMany({
        where,
        include: {
          customer: {
            select: {
              avatarUrl: true,
            },
          },
          pharmacist: {
            select: {
              avatarUrl: true,
            },
          },
          branch: {
            select: {
              id: true,
              code: true,
              shortName: true,
              pharmacistName: true,
              sipaNumber: true,
              isCurrentlyOpen: true,
              openTime: true,
              closeTime: true,
            },
          },
          messages: {
            orderBy: { createdAt: "asc" },
            include: {
              recommendationItems: {
                include: { product: true },
              },
            },
          },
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
        orderBy: { updatedAt: "desc" },
        take: session.role === "customer" ? 50 : 100,
      });

      const productIds = new Set<string>();
      for (const c of list) {
        for (const m of c.messages) {
          if (m.recommendedProductId) productIds.add(m.recommendedProductId);
          for (const item of m.recommendationItems) {
            productIds.add(item.productId);
          }
        }
        for (const pid of parseJsonArray<string>(c.recommendedProductIds)) {
          productIds.add(pid);
        }
      }

      const invs =
        productIds.size > 0
          ? await prisma.branchInventory.findMany({
              where: {
                productId: { in: Array.from(productIds) },
                ...(effectiveBranchFilter ? { branchId: effectiveBranchFilter } : {}),
              },
              include: { product: true },
            })
          : [];

      return { list, invs };
    };

    let consultations;
    let inventories;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      try {
        const res = await queryData();
        consultations = res.list;
        inventories = res.invs;
        break;
      } catch (dbErr) {
        if (attempt === 1 && isTransientDbError(dbErr)) {
          await new Promise((resolve) => setTimeout(resolve, 250));
          continue;
        }
        throw dbErr;
      }
    }

    if (!consultations || !inventories) {
      throw new Error("Gagal memuat data konsultasi");
    }

    const invKeyMap = new Map(
      inventories.map((inv) => [`${inv.branchId}:${inv.productId}`, inv])
    );

    const enriched = consultations.map((c) => ({
      ...c,
      recommendedProductIds: parseJsonArray<string>(c.recommendedProductIds),
      messages: c.messages.map((m) => {
        const inv = m.recommendedProductId
          ? invKeyMap.get(`${c.branchId}:${m.recommendedProductId}`)
          : undefined;
        const recommendationItems = m.recommendationItems.map((item) => {
          const itemInv = invKeyMap.get(`${c.branchId}:${item.productId}`);
          const p = itemInv?.product ?? item.product;
          return {
            id: item.id,
            productId: item.productId,
            sku: p.sku,
            name: p.name ?? item.snapshotName,
            brand: p.brand,
            unit: p.unit,
            category: p.category,
            drugClassification: p.drugClassification,
            imageUrl: p.imageUrl ?? null,
            snapshotName: item.snapshotName,
            snapshotPrice: item.snapshotPrice,
            sellPrice: itemInv?.sellPrice ?? item.snapshotPrice,
            stockQty: itemInv?.stockQty ?? 0,
            qty: item.qty,
            note: item.note ?? null,
          };
        });
        return {
          ...m,
          messageType:
            m.messageType ??
            (recommendationItems.length > 0 ? "PRODUCT_RECOMMENDATION" : "TEXT"),
          recommendationItems,
          recommendedProduct: inv
            ? {
                productId: inv.product.id,
                sku: inv.product.sku,
                name: inv.product.name,
                brand: inv.product.brand,
                unit: inv.product.unit,
                category: inv.product.category,
                drugClassification: inv.product.drugClassification,
                imageUrl: inv.product.imageUrl ?? null,
                sellPrice: inv.sellPrice,
                stockQty: inv.stockQty,
              }
            : null,
        };
      }),
    }));

    return NextResponse.json({ consultations: enriched });
  } catch (error) {
    const errObj =
      error && typeof error === "object"
        ? (error as { name?: string; code?: string; message?: string })
        : {};
    console.error("GET /api/consultations error:", {
      name: errObj.name || "Error",
      code: errObj.code || undefined,
      message: errObj.message || String(error),
    });
    return NextResponse.json(
      {
        error: "Gagal memuat daftar konsultasi",
        code: errObj.code || errObj.name || "DB_ERROR",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "customer",
      "pharmacist",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createConsultationSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message;
      return NextResponse.json(
        {
          error: firstIssue
            ? `Data konsultasi tidak valid: ${firstIssue}`
            : "Data konsultasi tidak valid.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (
      data.prescriptionImageUrl &&
      !isPrescriptionFileUrl(
        data.prescriptionImageUrl,
        session.role === "customer" ? session.userId : null
      )
    ) {
      return NextResponse.json({ error: "Lampiran resep tidak valid." }, { status: 400 });
    }
    const branch = await prisma.branch.findUnique({ where: { id: data.branchId } });
    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    const pharmacist = await prisma.user.findFirst({
      where: { branchId: branch.id, role: "pharmacist" },
    });

    // Always bind customerId from authenticated session for customers (prevents IDOR)
    let resolvedCustomerId: string | null =
      session.role === "customer" ? session.userId : data.customerId ?? session.userId;
    const resolvedCustomerName =
      session.role === "customer" ? session.name : data.customerName;

    if (resolvedCustomerId) {
      const dbUser = await prisma.user.findUnique({
        where: { id: resolvedCustomerId },
        select: { id: true, isActive: true },
      });
      if (!dbUser) {
        if (session.role === "customer") {
          return NextResponse.json(
            {
              error:
                "Sesi akun Anda tidak ditemukan di database. Silakan keluar dan masuk kembali.",
            },
            { status: 401 }
          );
        }
        resolvedCustomerId = null;
      } else if (!dbUser.isActive) {
        return NextResponse.json(
          { error: "Akun Anda sedang dinonaktifkan." },
          { status: 403 }
        );
      }
    }

    const hasPrescription = Boolean(data.prescriptionImageUrl || data.prescriptionNotes);
    const trimmedAddress = data.shippingAddress?.trim() || null;

    if (hasPrescription && data.deliveryMethod === "GOSEND" && !trimmedAddress) {
      return NextResponse.json(
        { error: "Alamat lengkap pengiriman wajib diisi untuk metode GoSend." },
        { status: 400 }
      );
    }

    const shippingFee =
      data.deliveryMethod === "GOSEND" ? getGoSendFlatFee() : 0;

    const rxCode = hasPrescription ? generateJournalRef("RX", branch.code) : null;
    const effectiveMode = hasPrescription ? "pharmacist_live" : data.mode;

    const initialMessages: Array<{
      sender: string;
      content: string;
      attachmentUrl?: string | null;
    }> = [
      {
        sender: "ai",
        content: `Halo ${resolvedCustomerName}! Saya Asisten Kesehatan HopeCare AI untuk Cabang ${branch.shortName}. Ceritakan gejala yang dirasakan atau pilih topik keluhan cepat di bawah ini.`,
      },
    ];

    if (hasPrescription) {
      initialMessages.push({
        sender: "user",
        content: data.prescriptionNotes
          ? `Unggah Resep Dokter (${rxCode}): ${data.prescriptionNotes}`
          : `Mengunggah foto resep dokter (${rxCode}) untuk diverifikasi Apoteker.`,
        attachmentUrl: data.prescriptionImageUrl ?? null,
      });
      initialMessages.push({
        sender: "system",
        content: branch.isCurrentlyOpen
          ? `Resep ${rxCode} berhasil masuk ke antrean verifikasi ${branch.pharmacistName} (Cabang ${branch.shortName}). Estimasi skrining klinis ±15 menit.`
          : `Resep ${rxCode} berhasil disimpan. Cabang ${branch.shortName} sedang tutup dan akan diprioritaskan esok hari pukul ${branch.openTime} WIB.`,
      });
    } else if (effectiveMode === "pharmacist_live") {
      initialMessages.push({
        sender: "system",
        content: branch.isCurrentlyOpen
          ? `Terhubung dengan ${branch.pharmacistName} (SIPA: ${branch.sipaNumber}) di Cabang ${branch.shortName}.`
          : `Apoteker cabang sedang offline (${branch.openTime}-${branch.closeTime} WIB). Pesan Anda akan dibalas saat jam buka, atau gunakan Asisten AI 24 jam.`,
      });
    }

    const consultation = await prisma.consultation.create({
      data: {
        rxCode,
        customerId: resolvedCustomerId,
        customerName: resolvedCustomerName,
        customerPhone: data.customerPhone ?? null,
        branchId: branch.id,
        pharmacistId: pharmacist?.id ?? null,
        mode: effectiveMode,
        status: "active",
        prescriptionImageUrl: data.prescriptionImageUrl ?? null,
        prescriptionNotes: data.prescriptionNotes ?? null,
        prescriptionStatus: hasPrescription ? "PENDING_APPROVAL" : "none",
        deliveryMethod: data.deliveryMethod,
        shippingAddress: data.deliveryMethod === "GOSEND" ? trimmedAddress : null,
        shippingFee,
        paymentMethod: data.paymentMethod,
        messages: { create: initialMessages },
      },
      include: {
        branch: true,
        messages: { orderBy: { createdAt: "asc" } },
      },
    });

    return NextResponse.json({ consultation }, { status: 201 });
  } catch (error) {
    console.error("POST /api/consultations error:", error);
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2003") {
        return NextResponse.json(
          {
            error:
              "Referensi akun atau cabang tidak valid. Silakan muat ulang halaman atau masuk kembali.",
          },
          { status: 400 }
        );
      }
      if (error.code === "P2002") {
        return NextResponse.json(
          { error: "Kode resep bertabrakan, silakan klik kirim ulang." },
          { status: 409 }
        );
      }
    }
    if (error instanceof Prisma.PrismaClientValidationError) {
      return NextResponse.json(
        {
          error:
            "Skema database server belum tersinkron (stale Prisma client). Silakan restart dev server (pnpm dev).",
        },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { error: "Gagal membuat sesi konsultasi. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
