import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

const getCachedBranches = unstable_cache(
  async () => {
    return prisma.branch.findMany({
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
