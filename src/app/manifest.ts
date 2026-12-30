import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HopeCare Apotek — Belanja Obat & Konsultasi",
    short_name: "HopeCare",
    description:
      "Apotek multi-cabang resmi BPOM. Belanja obat & vitamin, tebus resep dokter, dan konsultasi apoteker ber-SIPA.",
    start_url: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#F4F9FC",
    theme_color: "#2563EB",
    icons: [
      {
        src: "/icon-192x192.webp",
        sizes: "192x192",
        type: "image/webp",
        purpose: "any",
      },
      {
        src: "/icon-512x512.webp",
        sizes: "512x512",
        type: "image/webp",
        purpose: "any",
      },
      {
        src: "/icon-512x512.webp",
        sizes: "512x512",
        type: "image/webp",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Cari Obat",
        short_name: "Cari Obat",
        description: "Telusuri katalog obat asli BPOM & vitamin",
        url: "/",
        icons: [
          {
            src: "/icon-192x192.webp",
            sizes: "192x192",
            type: "image/webp",
          },
        ],
      },
      {
        name: "Konsultasi Apoteker",
        short_name: "Konsultasi",
        description: "Chat langsung dengan Apoteker ber-SIPA",
        url: "/konsultasi",
        icons: [
          {
            src: "/icon-192x192.webp",
            sizes: "192x192",
            type: "image/webp",
          },
        ],
      },
      {
        name: "Portal Internal",
        short_name: "Portal",
        description: "Buka dashboard operasional HopeCare Apotek",
        url: "/admin",
        icons: [
          {
            src: "/icon-192x192.webp",
            sizes: "192x192",
            type: "image/webp",
          },
        ],
      },
    ],
  };
}
