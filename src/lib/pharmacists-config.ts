export interface PharmacistProfile {
  id: string;
  name: string;
  roleTitle: string;
  sipa: string;
  branch: string;
  photo: string;
  isLead?: boolean;
}

export const OFFICIAL_PHARMACISTS: PharmacistProfile[] = [
  {
    id: "dimas-prasetyo",
    name: "apt. Dimas Prasetyo, S.Farm.",
    roleTitle: "Apoteker Penanggung Jawab",
    sipa: "19931204/SIPA-33.74/2021/2045",
    branch: "Banyumanik",
    photo: "/images/dimas.webp",
    isLead: true,
  },
  {
    id: "siti-rahmawati",
    name: "apt. Siti Rahmawati, S.Farm.",
    roleTitle: "Apoteker Pendamping",
    sipa: "19950812/SIPA-33.74/2022/1089",
    branch: "Banyumanik",
    photo: "/images/siti.webp",
  },
  {
    id: "muhammad-fikri",
    name: "apt. Muhammad Fikri, S.Farm.",
    roleTitle: "Apoteker Pendamping",
    sipa: "19940315/SIPA-33.74/2021/3056",
    branch: "Tembalang",
    photo: "/images/fikri.webp",
  },
  {
    id: "nadia-putri",
    name: "apt. Nadia Putri, S.Farm.",
    roleTitle: "Apoteker Pendamping",
    sipa: "19961120/SIPA-33.74/2023/1124",
    branch: "Banyumanik",
    photo: "/images/pharmacists/nadia.webp",
  },
];

export const LEAD_PHARMACIST = OFFICIAL_PHARMACISTS[0];

export function getPharmacistPhotoByName(name?: string | null): string {
  const lower = (name || "").toLowerCase();
  if (lower.includes("dimas")) return "/images/dimas.webp";
  if (lower.includes("siti") || lower.includes("ratna")) return "/images/siti.webp";
  if (lower.includes("fikri")) return "/images/fikri.webp";
  if (lower.includes("nadia")) return "/images/pharmacists/nadia.webp";
  return LEAD_PHARMACIST.photo;
}
