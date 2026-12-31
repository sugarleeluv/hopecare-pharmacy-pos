import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";
import { requireRoles } from "@/lib/auth";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_AVATAR_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
};

export async function POST(request: NextRequest) {
  try {
    const { session, errorResponse } = await requireRoles([
      "customer",
      "pharmacist",
      "cashier_admin",
      "accounting_staff",
      "super_admin",
    ]);
    if (errorResponse) return errorResponse;

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, isActive: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Akun tidak ditemukan atau sedang dinonaktifkan." },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "File foto profil tidak ditemukan." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_AVATAR_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Format foto hanya mendukung JPG, JPEG, atau PNG." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: "Ukuran foto profil maksimal 2 MB." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    let avatarUrl: string | null = null;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const supabase = createClient(supabaseUrl, serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      });

      const storagePath = `avatars/${user.id}-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(storagePath, buffer, {
          contentType: file.type,
          upsert: true,
        });

      if (!uploadError) {
        const { data: pubData } = supabase.storage
          .from("product-images")
          .getPublicUrl(storagePath);
        if (pubData?.publicUrl) {
          avatarUrl = pubData.publicUrl;
        }
      }
    }

    // Fallback to inline data URI if Supabase Storage bucket upload is unavailable
    if (!avatarUrl) {
      avatarUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { avatarUrl },
    });

    return NextResponse.json({ avatarUrl });
  } catch (error) {
    console.error("POST /api/profile/avatar error:", error);
    return NextResponse.json(
      { error: "Gagal mengunggah foto profil." },
      { status: 500 }
    );
  }
}
