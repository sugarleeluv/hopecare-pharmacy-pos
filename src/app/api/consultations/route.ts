import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateJournalRef, parseJsonArray } from "@/lib/format";
import { getSessionFromCookies } from "@/lib/auth";

const createConsultationSchema = z.object({
  branchId: z.string().min(1),
  customerId: z.string().optional().nullable(),
  customerName: z.string().min(1).default("Bpk. Hendra Darmadi"),
  customerPhone: z.string().optional().nullable(),
  mode: z.enum(["chatbot", "pharmacist_live"]).default("chatbot"),
  prescriptionImageUrl: z.string().optional().nullable(),
  prescriptionNotes: z.string().optional().nullable(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan untuk mengakses sesi konsultasi." },
        { status: 401 }
      );
    }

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

    const consultations = await prisma.consultation.findMany({
      where,
      include: {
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
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
    });

    // Hydrate recommended product snapshots for messages (without leaking buyPriceHpp)
    const productIds = new Set<string>();
    for (const c of consultations) {
      for (const m of c.messages) {
        if (m.recommendedProductId) productIds.add(m.recommendedProductId);
      }
      for (const pid of parseJsonArray<string>(c.recommendedProductIds)) {
        productIds.add(pid);
      }
    }

    const effectiveBranchFilter =
      session.role === "pharmacist"
        ? session.branchId
        : branchId && branchId !== "all"
        ? branchId
        : undefined;

    const inventories =
      productIds.size > 0
        ? await prisma.branchInventory.findMany({
            where: {
              productId: { in: Array.from(productIds) },
              ...(effectiveBranchFilter ? { branchId: effectiveBranchFilter } : {}),
            },
            include: { product: true },
          })
        : [];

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
        return {
          ...m,
          recommendedProduct: inv
            ? {
                productId: inv.product.id,
                sku: inv.product.sku,
                name: inv.product.name,
                brand: inv.product.brand,
                unit: inv.product.unit,
                drugClassification: inv.product.drugClassification,
                sellPrice: inv.sellPrice,
                stockQty: inv.stockQty,
              }
            : null,
        };
      }),
    }));

    return NextResponse.json({ consultations: enriched });
  } catch (error) {
    console.error("GET /api/consultations error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar konsultasi" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan untuk memulai konsultasi." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = createConsultationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Data konsultasi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const branch = await prisma.branch.findUnique({ where: { id: data.branchId } });
    if (!branch) {
      return NextResponse.json({ error: "Cabang tidak ditemukan" }, { status: 404 });
    }

    const pharmacist = await prisma.user.findFirst({
      where: { branchId: branch.id, role: "pharmacist" },
    });

    // Always bind customerId from authenticated session for customers (prevents IDOR)
    const resolvedCustomerId =
      session.role === "customer" ? session.userId : data.customerId ?? session.userId;
    const resolvedCustomerName =
      session.role === "customer" ? session.name : data.customerName;

    const hasPrescription = Boolean(data.prescriptionImageUrl || data.prescriptionNotes);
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
        prescriptionStatus: hasPrescription ? "pending" : "none",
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
    return NextResponse.json(
      { error: "Gagal membuat sesi konsultasi" },
      { status: 500 }
    );
  }
}
