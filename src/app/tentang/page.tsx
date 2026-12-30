import type { Metadata } from "next";
import { AboutPageView } from "@/components/storefront/AboutPageView";

export const metadata: Metadata = {
  title: "Tentang Kami | HopeCare Apotek",
  description:
    "Mari berkenalan dengan HopeCare Apotek, nilai dan komitmen pelayanan klinis, sambutan founder, serta tim apoteker ber-SIPA yang berdedikasi mendampingi kesehatan Anda.",
};

export default function TentangPage() {
  return <AboutPageView />;
}
