"use client";

import React, { useState } from "react";
import { Plus, X } from "lucide-react";

export interface FAQItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FAQItem[] = [
  {
    question: "Bagaimana alur tebus resep di HopeCare?",
    answer:
      "Unggah foto resep dokter di halaman Tebus Resep. Apoteker ber-SIPA kami memverifikasi dosis dan ketersediaan obat terlebih dahulu sebelum Anda melanjutkan ke pembayaran.",
  },
  {
    question: "Apakah saya harus membayar sebelum resep diverifikasi?",
    answer:
      "Tidak. Anda baru melanjutkan ke pembayaran setelah resep selesai ditelaah oleh Apoteker ber-SIPA dan rincian obat serta biayanya dikonfirmasi.",
  },
  {
    question: "Apakah semua obat di HopeCare dijamin asli?",
    answer:
      "Ya. Seluruh obat dan alat kesehatan bersumber dari jalur distribusi resmi dengan standar penyimpanan kefarmasian yang terjaga.",
  },
  {
    question: "Apakah bisa berkonsultasi langsung dengan apoteker?",
    answer:
      "Bisa. Anda dapat berdiskusi langsung melalui halaman Konsultasi atau fitur Tanya Hopy untuk panduan aturan pakai obat maupun keluhan ringan.",
  },
  {
    question: "Bagaimana cara mengambil obat tanpa antre?",
    answer:
      "Setelah pesanan terverifikasi dan pembayaran selesai, Anda akan menerima notifikasi saat obat siap diambil sehingga bisa langsung mengambilnya tanpa mengantre.",
  },
  {
    question: "Apakah layanan HopeCare tersedia setiap hari?",
    answer:
      "Ya, pemesanan dan layanan konsultasi tersedia setiap hari mengikuti jam operasional masing-masing cabang yang dapat Anda cek di halaman Cabang.",
  },
];

interface FAQSectionProps {
  standalone?: boolean;
  className?: string;
}

export function FAQSection({
  standalone = false,
  className = "",
}: FAQSectionProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const HeadingTag = standalone ? "h1" : "h2";

  const handleToggle = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  return (
    <section
      aria-labelledby="faq-heading"
      className={`relative overflow-hidden bg-[#F4F6FA] dark:bg-[#0A0F1C] ${className}`}
    >
      {/* Subtle soft icy-blue radial ambient glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-[520px] h-[520px] rounded-full bg-[radial-gradient(circle,rgba(147,197,253,0.32)_0%,rgba(219,234,254,0.14)_45%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(59,130,246,0.16)_0%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-24 w-[560px] h-[560px] rounded-full bg-[radial-gradient(circle,rgba(147,197,253,0.28)_0%,rgba(219,234,254,0.12)_45%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(59,130,246,0.14)_0%,transparent_70%)]"
      />
      {standalone && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-b from-transparent to-white dark:to-[#0A0F1C]"
        />
      )}

      <div
        className={`relative z-10 max-w-6xl mx-auto px-6 ${
          standalone ? "pt-28 pb-20 lg:pt-32 lg:pb-24" : "py-20 lg:py-24"
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Kolom Kiri: Header + Ilustrasi 3D */}
          <div className="lg:col-span-5">
            <div className="inline-flex items-center gap-2.5">
              <span
                className="w-2 h-2 rounded-full bg-[#0B57D0] dark:bg-blue-400"
                aria-hidden="true"
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                FAQ
              </span>
            </div>

            <HeadingTag
              id="faq-heading"
              className="text-4xl md:text-5xl font-bold tracking-tight leading-[1.1] text-[#1E293B] dark:text-white mt-4"
            >
              Pertanyaan
              <br />
              yang Sering
              <br />
              Diajukan
            </HeadingTag>

            <p className="text-slate-500 dark:text-slate-400 text-base md:text-lg leading-relaxed max-w-sm mt-5">
              Jawaban singkat seputar layanan resep, konsultasi, dan pemesanan
              di HopeCare Apotek.
            </p>

            <img
              src="/images/faq-pharmacy-3d.webp"
              alt="Ilustrasi 3D apotek HopeCare"
              className="mt-10 w-full max-w-[300px] lg:max-w-[340px] h-auto select-none pointer-events-none"
            />
          </div>

          {/* Kolom Kanan: Accordion 6 Kartu */}
          <div className="lg:col-span-7 space-y-4">
            {FAQ_ITEMS.map((item, index) => {
              const isOpen = openIndex === index;
              const triggerId = `faq-trigger-${index}`;
              const panelId = `faq-panel-${index}`;

              return (
                <div
                  key={item.question}
                  className="bg-white dark:bg-[#11192B] rounded-2xl border border-slate-200/70 dark:border-white/10 shadow-[0_2px_10px_rgba(15,23,42,0.03)] px-6 py-5"
                >
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => handleToggle(index)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-base md:text-[17px] font-semibold text-[#1E293B] dark:text-white text-left leading-snug">
                      {item.question}
                    </span>
                    {isOpen ? (
                      <X
                        className="w-5 h-5 text-slate-600 dark:text-slate-300 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    ) : (
                      <Plus
                        className="w-5 h-5 text-slate-600 dark:text-slate-300 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                      isOpen
                        ? "grid-rows-[1fr] opacity-100"
                        : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="text-sm md:text-[15px] text-slate-500 dark:text-slate-400 leading-relaxed mt-3 pr-6">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export default FAQSection;
