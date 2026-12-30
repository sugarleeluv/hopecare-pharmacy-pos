import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

type BranchRow = {
  id: string;
  code: string;
  name: string;
  short_name: string;
  address: string;
  city: string;
  phone: string;
  whatsapp: string;
  operational_hours: string;
  maps_url: string;
  maps_embed_url: string | null;
  sia_number: string;
  pharmacist_name: string;
  sipa_number: string;
  open_time: string;
  close_time: string;
  is_currently_open: boolean;
  created_at: string;
};

async function fetchBranchesViaSupabaseAdmin() {
  const sb = getSupabaseAdmin();
  if (!sb) return null;

  const { data, error } = await sb
    .from("branches")
    .select(
      "id, code, name, short_name, address, city, phone, whatsapp, operational_hours, maps_url, maps_embed_url, sia_number, pharmacist_name, sipa_number, open_time, close_time, is_currently_open, created_at"
    )
    .order("created_at", { ascending: true })
    .returns<BranchRow[]>();

  if (error || !data) {
    console.error("[GET /api/branches] Supabase HTTPS fallback error:", error?.message);
    return null;
  }

  return data.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    shortName: row.short_name,
    address: row.address,
    city: row.city,
    phone: row.phone,
    whatsapp: row.whatsapp,
    operationalHours: row.operational_hours,
    mapsUrl: row.maps_url,
    mapsEmbedUrl: row.maps_embed_url,
    siaNumber: row.sia_number,
    pharmacistName: row.pharmacist_name,
    sipaNumber: row.sipa_number,
    openTime: row.open_time,
    closeTime: row.close_time,
    isCurrentlyOpen: row.is_currently_open,
  }));
}

const getCachedBranches = unstable_cache(
  async () => {
    try {
      return await prisma.branch.findMany({
        select: {
          id: true,
          code: true,
          name: true,
          shortName: true,
          address: true,
          city: true,
          phone: true,
          whatsapp: true,
          operationalHours: true,
          mapsUrl: true,
          mapsEmbedUrl: true,
          siaNumber: true,
          pharmacistName: true,
          sipaNumber: true,
          openTime: true,
          closeTime: true,
          isCurrentlyOpen: true,
        },
        orderBy: { createdAt: "asc" },
      });
    } catch (prismaError) {
      console.warn(
        "[GET /api/branches] Prisma failed, attempting Supabase HTTPS fallback:",
        prismaError instanceof Error ? prismaError.message : prismaError
      );
      const fallback = await fetchBranchesViaSupabaseAdmin();
      if (fallback) return fallback;
      throw prismaError;
    }
  },
  ["hopecare-branches-list"],
  { revalidate: 60, tags: ["branches"] }
);

export async function GET() {
  try {
    const branches = await getCachedBranches();
    return NextResponse.json(
      { branches },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    const errObj =
      error && typeof error === "object"
        ? (error as { name?: string; code?: string; message?: string })
        : {};
    console.error("GET /api/branches error:", {
      name: errObj.name,
      code: errObj.code,
      message: errObj.message ?? String(error),
    });
    return NextResponse.json(
      {
        error: "Gagal memuat daftar cabang apotek",
        code: errObj.code || errObj.name || "DB_ERROR",
      },
      { status: 500 }
    );
  }
}
