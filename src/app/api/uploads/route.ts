import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getSessionFromCookies } from "@/lib/auth";

const BUCKET_NAME = "prescriptions";
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "pdf"]);

function resolveFileExt(file: File): string | null {
  const mimeExt = ALLOWED_MIME_TYPES[file.type.toLowerCase()];
  if (mimeExt) return mimeExt;

  const rawExt = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (ALLOWED_EXTENSIONS.has(rawExt)) {
    return rawExt === "jpeg" ? "jpg" : rawExt;
  }
  return null;
}

function resolveMimeType(ext: string, originalType: string): string {
  if (ALLOWED_MIME_TYPES[originalType.toLowerCase()]) {
    return originalType.toLowerCase() === "image/jpg"
      ? "image/jpeg"
      : originalType.toLowerCase();
  }
  if (ext === "pdf") return "application/pdf";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  return "image/jpeg";
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { error: "Autentikasi diperlukan untuk mengunggah resep dokter." },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "File resep tidak ditemukan." },
        { status: 400 }
      );
    }

    const ext = resolveFileExt(file);
    if (!ext) {
      return NextResponse.json(
        {
          error:
            "Format file tidak diizinkan. Hanya menerima JPG, JPEG, PNG, WEBP, atau PDF.",
        },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file resep maksimal 5 MB." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const contentType = resolveMimeType(ext, file.type);

    const safeBaseName = file.name
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 50);

    // Scope path under session.userId for strict ownership checks in /api/uploads/file
    const storagePath = `rx/${session.userId}/${Date.now()}-${randomUUID()}-${safeBaseName || "resep"}.${ext}`;

    let storedInSupabase = false;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceRoleKey) {
      const supabase = createClient(supabaseUrl, serviceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      });

      const { error: bucketCheckError } =
        await supabase.storage.getBucket(BUCKET_NAME);
      if (bucketCheckError) {
        const { error: createBucketError } = await supabase.storage.createBucket(
          BUCKET_NAME,
          {
            public: false,
            fileSizeLimit: MAX_FILE_SIZE_BYTES,
            allowedMimeTypes: [
              "image/jpeg",
              "image/png",
              "image/webp",
              "application/pdf",
            ],
          }
        );
        if (createBucketError) {
          console.error(
            "Supabase storage createBucket failed:",
            createBucketError
          );
        }
      }

      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(storagePath, buffer, {
          contentType,
          upsert: false,
        });

      if (!uploadError) {
        storedInSupabase = true;
      } else {
        console.error("Supabase storage upload fallback triggered:", uploadError);
      }
    }

    // Reliable local private fallback if Supabase Storage is unavailable
    if (!storedInSupabase) {
      const localFullPath = path.join(
        process.cwd(),
        "uploads",
        ...storagePath.split("/")
      );
      await mkdir(path.dirname(localFullPath), { recursive: true });
      await writeFile(localFullPath, buffer);
    }

    const permanentProxyUrl = `/api/uploads/file?path=${encodeURIComponent(storagePath)}`;

    return NextResponse.json(
      {
        url: permanentProxyUrl,
        path: storagePath,
        filename: file.name,
        size: file.size,
        mimeType: contentType,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/uploads error:", error);
    return NextResponse.json(
      { error: "Gagal mengunggah file resep dokter." },
      { status: 500 }
    );
  }
}
