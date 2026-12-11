import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateJournalRef, parseJsonArray } from "@/lib/format";
import { assertBranchAccess, getSessionFromCookies, requireRoles } from "@/lib/auth";

const patchConsultationSchema = z.object({
  action: z.enum(["escalate", "switch_ai", "approve_rx", "reject_rx", "upload_rx", "close"]),
  productId: z.string().optional(),
  signaNote: z.string().optional(),
  prescriptionImageUrl: z.string().optional(),
  prescriptionNotes: z.string().optional(),
  pharmacistNote: z.string().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan untuk memperbarui sesi konsultasi." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const body = await request.json();
    const parsed = patchConsultationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Aksi konsultasi tidak valid", details: parsed.error.flatten() },
        { status: 400 }
      );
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

    const { action, productId, signaNote, prescriptionImageUrl, prescriptionNotes, pharmacistNote } =
      parsed.data;

    if (action === "approve_rx" || action === "reject_rx") {
      // Strict Segregation of Duties: ONLY licensed Pharmacist (SIPA) on assigned branch may verify prescriptions
      const { session: pharmSession, errorResponse } = await requireRoles(["pharmacist"]);
      if (errorResponse) return errorResponse;
      const branchErr = assertBranchAccess(pharmSession, consultation.branchId);
      if (branchErr) return branchErr;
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
      const rxCode = consultation.rxCode ?? generateJournalRef("RX", consultation.branch.code);
      const updated = await prisma.consultation.update({
        where: { id },
        data: {
          rxCode,
          mode: "pharmacist_live",
          prescriptionImageUrl: prescriptionImageUrl ?? consultation.prescriptionImageUrl,
          prescriptionNotes: prescriptionNotes ?? consultation.prescriptionNotes,
          prescriptionStatus: "pending",
          messages: {
            create: [
              {
                sender: "user",
                content: prescriptionNotes
                  ? `Mengunggah resep dokter (${rxCode}): ${prescriptionNotes}`
                  : `Mengunggah foto resep dokter (${rxCode}).`,
                attachmentUrl: prescriptionImageUrl ?? null,
              },
              {
                sender: "system",
                content: `Lampiran resep ${rxCode} diterima dan diteruskan ke meja Apoteker ${consultation.branch.pharmacistName} untuk skrining klinis.`,
              },
            ],
          },
        },
        include: { branch: true, messages: { orderBy: { createdAt: "asc" } } },
      });

      return NextResponse.json({ consultation: updated });
    }

    if (action === "approve_rx") {
      const existingRecs = parseJsonArray<string>(consultation.recommendedProductIds);
      if (productId && !existingRecs.includes(productId)) {
        existingRecs.push(productId);
      }

      const product = productId
        ? await prisma.product.findUnique({ where: { id: productId } })
        : null;

      const updated = await prisma.consultation.update({
        where: { id },
        data: {
          prescriptionStatus: "approved",
          recommendedProductIds: JSON.stringify(existingRecs),
          messages: {
            create: {
              sender: "pharmacist",
              content:
                pharmacistNote ||
                `Verifikasi Resep Resmi (${consultation.rxCode ?? "SIPA-VERIF"}): ${
                  product ? product.name : "Obat resep Anda"
                } telah LOLOS skrining klinis. Silakan klik tombol tebus di bawah untuk menambahkan langsung ke keranjang.`,
              recommendedProductId: productId ?? null,
              isRxApproved: true,
              signaNote: signaNote || "3 x sehari 1 kaplet sesudah makan (dihabiskan)",
            },
          },
        },
        include: { branch: true, messages: { orderBy: { createdAt: "asc" } } },
      });

      return NextResponse.json({ consultation: updated });
    }

    if (action === "reject_rx") {
      const updated = await prisma.consultation.update({
        where: { id },
        data: {
          prescriptionStatus: "rejected",
          messages: {
            create: {
              sender: "pharmacist",
              content:
                pharmacistNote ||
                "Mohon maaf, foto resep kurang terbaca atau memerlukan konfirmasi ulang dari dokter penulis resep. Silakan unggah ulang foto resep yang lebih jelas.",
            },
          },
        },
        include: { branch: true, messages: { orderBy: { createdAt: "asc" } } },
      });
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
    return NextResponse.json(
      { error: "Gagal memperbarui sesi konsultasi" },
      { status: 500 }
    );
  }
}
