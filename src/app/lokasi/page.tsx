import React from "react";
import { LocationsPageView } from "@/components/storefront/LocationsPageView";

export const metadata = {
  title: "Lokasi Toko & Cabang | HOPECARE APOTEK",
  description:
    "Alamat lengkap, jam operasional, peta Google Maps, dan kontak WhatsApp resmi 3 cabang HopeCare Apotek di Semarang Tengah, Banyumanik, dan Yogyakarta.",
};

export default function LokasiPage() {
  return <LocationsPageView />;
}
