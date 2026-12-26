import React from "react";
import { PrescriptionGuideView } from "@/components/storefront/PrescriptionGuideView";

export const metadata = {
  title: "Panduan Unggah Resep | HopeCare Apotek",
  description:
    "Panduan foto resep dokter yang valid agar segera diverifikasi oleh Apoteker ber-SIPA HopeCare Apotek.",
};

export default function PanduanResepPage() {
  return <PrescriptionGuideView />;
}
