import type { Metadata } from "next";
import {
  ClipboardCheck,
  FileText,
  Info,
  Lock,
  MessageCircle,
  UserRound,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Kebijakan Privasi | HopeCare Apotek",
  description:
    "Bagaimana HopeCare Apotek mengelola dan melindungi data pribadi, resep dokter, serta riwayat kesehatan Anda sesuai regulasi UU PDP.",
};

const PRIVACY_ITEMS = [
  {
    icon: FileText,
    title: "Pendahuluan & Komitmen",
    body: (
      <>
        Kami berkomitmen penuh melindungi data pribadi dan dokumen medis Anda
        sesuai UU PDP No. 27 Tahun 2022. Seluruh informasi diolah secara aman
        dan etis.
      </>
    ),
  },
  {
    icon: UserRound,
    title: "Data yang Dikumpulkan",
    body: (
      <>
        Hanya mencakup informasi yang diperlukan: nama, nomor kontak, alamat
        pengiriman, serta foto resep dokter untuk memproses pesanan.
      </>
    ),
  },
  {
    icon: ClipboardCheck,
    title: "Validasi Foto Resep Dokter",
    body: (
      <>
        Foto resep hanya diakses dan divalidasi oleh Apoteker ber-SIPA resmi
        demi menjamin ketepatan serta keamanan dosis obat.
      </>
    ),
  },
  {
    icon: MessageCircle,
    title: "Riwayat Konsultasi & Chat",
    body: (
      <>
        Semua percakapan dengan apoteker bersifat rahasia dan eksklusif
        digunakan untuk memberikan rekomendasi serta edukasi klinis.
      </>
    ),
  },
  {
    icon: Lock,
    title: "Keamanan & Enkripsi Data",
    body: (
      <>
        Data disimpan terenkripsi dengan proteksi standar medis tinggi. Kami
        menjamin tidak ada penjualan data kepada pihak ketiga.
      </>
    ),
  },
  {
    icon: Info,
    title: "Hak Anda & Kontak Tim Privasi",
    body: (
      <>
        Anda berhak mengakses, memperbarui, atau meminta penghapusan data Anda
        kapan saja melalui email ke{" "}
        <a
          href="mailto:privasi@hopecare.id"
          className="text-[#0B57D0] dark:text-blue-400 font-medium hover:underline"
        >
          privasi@hopecare.id
        </a>
        .
      </>
    ),
  },
];

export default function KebijakanPrivasiPage() {
  return (
    <main className="relative flex-1 overflow-hidden bg-[#F4F6FA] dark:bg-[#0A0F1C]">
      {/* Subtle soft icy-blue radial ambient glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(147,197,253,0.32)_0%,rgba(219,234,254,0.14)_45%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(59,130,246,0.16)_0%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-24 w-[560px] h-[560px] rounded-full bg-[radial-gradient(circle,rgba(147,197,253,0.28)_0%,rgba(219,234,254,0.12)_45%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(59,130,246,0.14)_0%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-b from-transparent to-white dark:to-[#0A0F1C]"
      />

      <div className="relative z-10 max-w-6xl mx-auto px-6 pt-32 pb-20">
        {/* Hero Section (2 Kolom Horizontal) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center mb-14">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2.5">
              <span
                className="w-2 h-2 rounded-full bg-[#0B57D0] dark:bg-blue-400"
                aria-hidden="true"
              />
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Legal &amp; Privasi &middot; Pembaruan: 26 Desember 2026
              </span>
            </div>

            <h1 className="text-4xl md:text-5xl lg:text-[52px] font-bold text-[#1E293B] dark:text-white tracking-tight leading-tight mt-4">
              Kebijakan Privasi
            </h1>

            <p className="text-base md:text-lg text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl mt-4">
              Bagaimana kami mengelola, melindungi data pribadi, resep dokter,
              dan riwayat kesehatan Anda secara aman dan transparan sesuai
              regulasi UU PDP.
            </p>
          </div>

          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <img
              src="/images/privacy-shield-3d.webp"
              alt="Ilustrasi 3D perlindungan data dan privasi HopeCare Apotek"
              className="w-full max-w-[320px] lg:max-w-[360px] mx-auto lg:ml-auto lg:mr-0 h-auto select-none pointer-events-none"
            />
          </div>
        </div>

        {/* Grid 6 Kartu Kebijakan Privasi (3x2) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {PRIVACY_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="bg-white dark:bg-[#11192B] rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-[0_2px_10px_rgba(15,23,42,0.03)] p-6 flex flex-col"
              >
                <div className="flex items-center gap-3 mb-3.5">
                  <span className="w-8 h-8 rounded-lg bg-[#0B57D0] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-white" aria-hidden="true" />
                  </span>
                  <h2 className="text-[16px] font-bold text-[#1E293B] dark:text-white leading-snug">
                    {item.title}
                  </h2>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {item.body}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}
