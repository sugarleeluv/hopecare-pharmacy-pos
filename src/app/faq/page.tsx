import type { Metadata } from "next";
import { FAQSection } from "@/components/FAQSection";

export const metadata: Metadata = {
  title: "FAQ | HopeCare Apotek",
  description:
    "Jawaban singkat seputar layanan resep, konsultasi apoteker, dan pemesanan di HopeCare Apotek.",
};

export default function FaqPage() {
  return (
    <main className="flex-1 flex flex-col bg-[#F4F6FA] dark:bg-[#0A0F1C]">
      <FAQSection standalone />
    </main>
  );
}
