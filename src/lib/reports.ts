import { NextResponse } from "next/server";
import type { SessionPayload } from "@/lib/session-token";

export function resolveReportBranchScope(
  session: SessionPayload,
  requestedBranchId?: string | null
): { branchId?: string; errorResponse: NextResponse | null } {
  if (session.role === "super_admin") {
    if (!requestedBranchId || requestedBranchId === "all") {
      return { branchId: undefined, errorResponse: null };
    }
    return { branchId: requestedBranchId, errorResponse: null };
  }

  if (session.role === "cashier_admin") {
    if (!session.branchId) {
      return {
        errorResponse: NextResponse.json(
          { error: "Akun staf belum terhubung dengan cabang manapun." },
          { status: 403 }
        ),
      };
    }
    if (
      requestedBranchId &&
      requestedBranchId !== "all" &&
      requestedBranchId !== session.branchId
    ) {
      return {
        errorResponse: NextResponse.json(
          { error: "Akses ditolak: Anda hanya dapat melihat laporan cabang Anda." },
          { status: 403 }
        ),
      };
    }
    return { branchId: session.branchId, errorResponse: null };
  }

  return {
    errorResponse: NextResponse.json(
      { error: "Akses ditolak: Role Anda tidak berwenang melihat laporan akuntansi." },
      { status: 403 }
    ),
  };
}

export function getDefaultMonthRangeWIB(): { startDate: string; endDate: string } {
  const nowWib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const year = nowWib.getUTCFullYear();
  const month = String(nowWib.getUTCMonth() + 1).padStart(2, "0");
  const day = String(nowWib.getUTCDate()).padStart(2, "0");
  return {
    startDate: `${year}-${month}-01`,
    endDate: `${year}-${month}-${day}`,
  };
}

export function parseWibDateRange(
  startDateParam?: string | null,
  endDateParam?: string | null
): { start: Date; end: Date; startDate: string; endDate: string } {
  const defaults = getDefaultMonthRangeWIB();
  const startDate =
    startDateParam && /^\d{4}-\d{2}-\d{2}$/.test(startDateParam)
      ? startDateParam
      : defaults.startDate;
  const endDate =
    endDateParam && /^\d{4}-\d{2}-\d{2}$/.test(endDateParam)
      ? endDateParam
      : defaults.endDate;

  const start = new Date(`${startDate}T00:00:00.000+07:00`);
  const end = new Date(`${endDate}T23:59:59.999+07:00`);

  return { start, end, startDate, endDate };
}

export function parseWibAsOfDate(asOfParam?: string | null): {
  asOf: Date;
  asOfDate: string;
} {
  const defaults = getDefaultMonthRangeWIB();
  const asOfDate =
    asOfParam && /^\d{4}-\d{2}-\d{2}$/.test(asOfParam)
      ? asOfParam
      : defaults.endDate;
  return {
    asOf: new Date(`${asOfDate}T23:59:59.999+07:00`),
    asOfDate,
  };
}
