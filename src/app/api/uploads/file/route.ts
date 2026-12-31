import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { readFile, unlink } from "fs/promises";
import path from "path";
import { getAuthenticatedUser } from "@/lib/auth";

const BUCKET_NAME = "prescriptions";

async function resolveUploadSession(
  allowedStaffRoles: Array<"pharmacist" | "super_admin">
): Promise<{ userId: string; role: string; isStaff: boolean } | null> {
  const staffUser = await getAuthenticatedUser("staff");
  if (
    staffUser &&
    allowedStaffRoles.includes(staffUser.role as "pharmacist" | "super_admin")
  ) {
    return { userId: staffUser.id, role: staffUser.role, isStaff: true };
  }

  const customerUser = await getAuthenticatedUser("customer");
  if (customerUser && customerUser.role === "customer") {
    return { userId: customerUser.id, role: customerUser.role, isStaff: false };
  }

  return null;
}

function getMimeFromPath(filePath: string): string {
  const ext = filePath.split(".").pop()?.toLowerCase();
  if (ext === "pdf") return "application/pdf";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return "image/jpeg";
}

export async function GET(request: NextRequest) {
  try {
    const actor = await resolveUploadSession(["pharmacist", "super_admin"]);
    if (!actor) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan. Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const rawPath = request.nextUrl.searchParams.get("path")?.trim() ?? "";
    if (
      !rawPath ||
      !rawPath.startsWith("rx/") ||
      rawPath.includes("..") ||
      rawPath.includes("\\")
    ) {
      return NextResponse.json(
        { error: "Path file resep tidak valid." },
        { status: 400 }
      );
    }

    // Ownership guard: customers can only read files uploaded under their own userId prefix
    const segments = rawPath.split("/");
    const ownerPrefix = segments.length >= 3 ? segments[1] : null;
    if (!actor.isStaff && ownerPrefix !== actor.userId) {
      return NextResponse.json(
        { error: "Akses ditolak untuk dokumen resep ini." },
        { status: 403 }
      );
    }

    let fileBuffer: Buffer | null = null;
    const contentType = getMimeFromPath(rawPath);

    // 1. Try local private fallback first if present (fast) or Supabase Storage
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const supabase = createClient(supabaseUrl, serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      });

      // Fast path for images: redirect directly to short-lived Supabase Signed URL
      // so Vercel Serverless Functions never bottleneck or hit the 4.5 MB payload cap
      if (contentType !== "application/pdf") {
        const { data: signData, error: signErr } = await supabase.storage
          .from(BUCKET_NAME)
          .createSignedUrl(rawPath, 300);
        if (!signErr && signData?.signedUrl) {
          return NextResponse.redirect(signData.signedUrl, {
            status: 302,
            headers: {
              "Cache-Control": "private, no-store",
            },
          });
        }
      }

      const { data, error } = await supabase.storage
        .from(BUCKET_NAME)
        .download(rawPath);
      if (!error && data) {
        const arrayBuf = await data.arrayBuffer();
        fileBuffer = Buffer.from(arrayBuf);
      }
    }

    if (!fileBuffer) {
      try {
        const localFullPath = path.join(
          process.cwd(),
          "uploads",
          ...rawPath.split("/")
        );
        fileBuffer = await readFile(localFullPath);
      } catch {
        fileBuffer = null;
      }
    }

    if (!fileBuffer) {
      return NextResponse.json(
        { error: "Dokumen resep tidak ditemukan." },
        { status: 404 }
      );
    }

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": "inline",
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/uploads/file error:", error);
    return NextResponse.json(
      { error: "Gagal memuat dokumen resep." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const actor = await resolveUploadSession(["super_admin"]);
    if (!actor) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan. Silakan login terlebih dahulu." },
        { status: 401 }
      );
    }

    const rawPath = request.nextUrl.searchParams.get("path")?.trim() ?? "";
    if (
      !rawPath ||
      !rawPath.startsWith("rx/") ||
      rawPath.includes("..") ||
      rawPath.includes("\\")
    ) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }

    const segments = rawPath.split("/");
    const ownerPrefix = segments.length >= 3 ? segments[1] : null;
    if (!actor.isStaff && ownerPrefix !== actor.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceRoleKey) {
      const supabase = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      await supabase.storage.from(BUCKET_NAME).remove([rawPath]);
    }

    try {
      const localFullPath = path.join(
        process.cwd(),
        "uploads",
        ...rawPath.split("/")
      );
      await unlink(localFullPath);
    } catch {
      // Ignore if file was only in Supabase
    }

    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ deleted: false }, { status: 500 });
  }
}
