import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateJournalRef, parseJsonArray } from "@/lib/format";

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
    const { searchParams } = new URL(request.url);
    const branchId = searchParams.get("branchId");
    const mode = searchParams.get("mode");

    const where: Record<string, unknown> = {};
    if (branchId && branchId !== "all") where.branchId = branchId;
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

    // Hydrate recommended product snapshots for messages
    const productIds = new Set<string>();
    for (const c of consultations) {
      for (const m of c.messages) {
        if (m.recommendedProductId) productIds.add(m.recommendedProductId);
      }
      for (const pid of parseJsonArray<string>(c.recommendedProductIds)) {
        productIds.add(pid);
      }
    }

    const inventories =
      productIds.size > 0
        ? await prisma.branchInventory.findMany({
            where: {
              productId: { in: Array.from(productIds) },
              ...(branchId && branchId !== "all" ? { branchId } : {}),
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
                buyPriceHpp: inv.buyPriceHpp,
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
        content: `Halo ${data.customerName}! Saya Asisten Kesehatan HopeCare AI untuk Cabang ${branch.shortName}. Ceritakan gejala yang dirasakan atau pilih topik keluhan cepat di bawah ini.`,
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
        customerId: data.customerId ?? null,
        customerName: data.customerName,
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
