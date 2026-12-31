import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateChatbotResponse } from "@/lib/chatbot";
import { parseJsonArray } from "@/lib/format";
import { assertBranchAccess, requireRoles } from "@/lib/auth";
import { isPrescriptionFileUrl } from "@/lib/prescription-file";
import { hydrateMessagesForBranch } from "@/lib/consultation-hydration";

const recommendationItemInputSchema = z.object({
  productId: z.string().min(1),
  qty: z.number().int().min(1).max(99).default(1),
  note: z.string().max(300).optional().nullable(),
});

const postMessageSchema = z.object({
  sender: z.enum(["user", "pharmacist"]),
  messageType: z.enum(["TEXT", "PRODUCT_RECOMMENDATION"]).optional(),
  content: z.string().optional().default(""),
  recommendedProductId: z.string().optional().nullable(),
  recommendationItems: z.array(recommendationItemInputSchema).max(10).optional(),
  signaNote: z.string().optional().nullable(),
  attachmentUrl: z.string().optional().nullable(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { session, errorResponse: authError } = await requireRoles([
      "customer",
      "pharmacist",
      "super_admin",
    ]);
    if (authError) return authError;

    const { id } = await context.params;
    const body = await request.json();
    const parsed = postMessageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Pesan tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const hasRecItems = Boolean(data.recommendationItems && data.recommendationItems.length > 0);
    const trimmedContent = data.content.trim();
    if (!trimmedContent && !hasRecItems && !data.attachmentUrl) {
      return NextResponse.json(
        { error: "Pesan atau rekomendasi produk tidak boleh kosong." },
        { status: 400 }
      );
    }

    if (
      data.attachmentUrl &&
      !isPrescriptionFileUrl(
        data.attachmentUrl,
        session.role === "customer" ? session.userId : null
      )
    ) {
      return NextResponse.json({ error: "Lampiran tidak valid." }, { status: 400 });
    }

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
          { error: "Akses ditolak: Anda tidak berwenang mengirim pesan ke sesi ini." },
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

    // Only licensed Pharmacist (own branch) may send clinical replies or product recommendations
    if (data.sender === "pharmacist" || hasRecItems) {
      if (data.sender !== "pharmacist") {
        return NextResponse.json(
          { error: "Hanya Apoteker yang dapat mengirim kartu rekomendasi obat." },
          { status: 403 }
        );
      }
      const { session: staffSession, errorResponse } = await requireRoles([
        "pharmacist",
      ]);
      if (errorResponse) return errorResponse;
      const branchErr = assertBranchAccess(staffSession, consultation.branchId);
      if (branchErr) return branchErr;
    }

    let preparedRecommendationRows: Array<{
      productId: string;
      snapshotName: string;
      snapshotPrice: number;
      qty: number;
      note: string | null;
    }> = [];

    if (hasRecItems && data.recommendationItems) {
      const requestedIds = Array.from(
        new Set(data.recommendationItems.map((i) => i.productId))
      );
      const branchInvs = await prisma.branchInventory.findMany({
        where: {
          branchId: consultation.branchId,
          productId: { in: requestedIds },
        },
        include: { product: true },
      });
      const invMap = new Map(branchInvs.map((inv) => [inv.productId, inv]));

      for (const item of data.recommendationItems) {
        const inv = invMap.get(item.productId);
        if (!inv) {
          return NextResponse.json(
            { error: "Produk rekomendasi tidak ditemukan di cabang sesi ini." },
            { status: 400 }
          );
        }
        preparedRecommendationRows.push({
          productId: inv.productId,
          snapshotName: inv.product.name,
          snapshotPrice: inv.sellPrice,
          qty: item.qty,
          note: item.note?.trim() || null,
        });
      }
    }

    const effectiveMessageType =
      preparedRecommendationRows.length > 0
        ? "PRODUCT_RECOMMENDATION"
        : data.messageType ?? "TEXT";

    const finalContent =
      trimmedContent ||
      (preparedRecommendationRows.length > 0
        ? `Rekomendasi ${preparedRecommendationRows.length} produk obat dari Apoteker (${consultation.branch.shortName}):`
        : "Lampiran resep");

    // 1. Save sender message
    const createdMessage = await prisma.consultationMessage.create({
      data: {
        consultationId: id,
        sender: data.sender,
        messageType: effectiveMessageType,
        content: finalContent,
        recommendedProductId:
          data.recommendedProductId ??
          preparedRecommendationRows[0]?.productId ??
          null,
        // isRxApproved sengaja tidak diterima dari klien: hanya aksi approve_rx yang boleh mengesahkan obat keras
        signaNote: data.sender === "pharmacist" ? data.signaNote ?? null : null,
        attachmentUrl: data.attachmentUrl ?? null,
        ...(preparedRecommendationRows.length > 0
          ? {
              recommendationItems: {
                create: preparedRecommendationRows,
              },
            }
          : {}),
      },
      include: {
        recommendationItems: {
          include: { product: true },
        },
      },
    });

    const newMessages = [createdMessage];
    let aiRecommendedProducts: unknown[] = [];

    // 2. If user sent message while in chatbot mode, auto-reply using Layer 1 symptom engine
    if (data.sender === "user" && consultation.mode === "chatbot") {
      const aiResult = await generateChatbotResponse(consultation.branchId, finalContent);
      aiRecommendedProducts = aiResult.recommendedProducts;

      const aiRecRows = aiResult.recommendedProducts.map((p) => ({
        productId: p.productId,
        snapshotName: p.name,
        snapshotPrice: p.sellPrice,
        qty: 1,
        note: null,
      }));

      const aiMessage = await prisma.consultationMessage.create({
        data: {
          consultationId: id,
          sender: "ai",
          messageType: aiRecRows.length > 0 ? "PRODUCT_RECOMMENDATION" : "TEXT",
          content: aiResult.replyText,
          recommendedProductId: aiResult.recommendedProducts[0]?.productId ?? null,
          ...(aiRecRows.length > 0
            ? {
                recommendationItems: {
                  create: aiRecRows,
                },
              }
            : {}),
        },
        include: {
          recommendationItems: {
            include: { product: true },
          },
        },
      });
      newMessages.push(aiMessage);

      if (aiResult.recommendedProducts.length > 0) {
        const currentRecs = parseJsonArray<string>(consultation.recommendedProductIds);
        for (const p of aiResult.recommendedProducts) {
          if (!currentRecs.includes(p.productId)) currentRecs.push(p.productId);
        }
        await prisma.consultation.update({
          where: { id },
          data: {
            recommendedProductIds: JSON.stringify(currentRecs),
            updatedAt: new Date(),
          },
        });
      }
    } else if (preparedRecommendationRows.length > 0) {
      const currentRecs = parseJsonArray<string>(consultation.recommendedProductIds);
      for (const p of preparedRecommendationRows) {
        if (!currentRecs.includes(p.productId)) currentRecs.push(p.productId);
      }
      await prisma.consultation.update({
        where: { id },
        data: {
          recommendedProductIds: JSON.stringify(currentRecs),
          updatedAt: new Date(),
        },
      });
    } else {
      await prisma.consultation.update({
        where: { id },
        data: { updatedAt: new Date() },
      });
    }

    const hydratedMessages = await hydrateMessagesForBranch(
      consultation.branchId,
      newMessages
    );

    return NextResponse.json(
      {
        messages: hydratedMessages,
        aiRecommendedProducts,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/consultations/[id]/messages error:", error);
    return NextResponse.json(
      { error: "Gagal mengirim pesan konsultasi" },
      { status: 500 }
    );
  }
}
