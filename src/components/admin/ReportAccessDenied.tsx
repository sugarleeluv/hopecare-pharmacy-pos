import Link from "next/link";
import { ShieldAlert, ArrowLeft, LayoutDashboard } from "lucide-react";

interface ReportAccessDeniedProps {
  role: string;
}

export function ReportAccessDenied({ role }: ReportAccessDeniedProps) {
  const isPharmacist = role === "pharmacist";

  return (
    <main className="flex-1 min-h-screen bg-[#F4F9FC] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl border border-[#FECACA] shadow-sm p-7 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-bold tracking-wide">
            403 &bull; AKSES DITOLAK
          </span>
          <h1 className="text-lg font-extrabold text-[#0B2545]">
            Akses Laporan Keuangan Dibatasi
          </h1>
          <p className="text-xs text-[#475569] leading-relaxed">
            Modul Laporan Keuangan hanya dapat diakses oleh{" "}
            <strong className="text-[#0B2545]">Super Admin / Owner</strong> dan{" "}
            <strong className="text-[#0B2545]">Kasir &amp; Admin Toko</strong>{" "}
            yang berwenang.
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F4F9FC] text-[#0B2545] text-xs font-semibold transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>

          {isPharmacist && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#0A4D7C] text-white text-xs font-semibold transition-colors"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-[#00B4D8]" aria-hidden="true" />
              <span>Dashboard Apoteker</span>
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
