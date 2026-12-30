import type { Metadata } from "next";
import { TermsPageView } from "@/components/storefront/TermsPageView";

export const metadata: Metadata = {
  title: "Syarat & Ketentuan | HopeCare Apotek",
  description:
    "Aturan utama penggunaan layanan, validasi resep dokter, pembayaran, serta pengiriman dan pengambilan obat di HopeCare Apotek.",
};

export default function SyaratKetentuanPage() {
  return <TermsPageView />;
}
