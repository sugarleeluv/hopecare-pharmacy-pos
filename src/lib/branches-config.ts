export interface OfficialBranchInfo {
  code: "SMG" | "BYM" | "YK";
  name: string;
  shortName: string;
  address: string;
  city: string;
  phone: string;
  whatsapp: string;
  operationalHours: string;
  openTime: string;
  closeTime: string;
  mapsUrl: string;
  siaNumber: string;
  pharmacistName: string;
  sipaNumber: string;
}

export function formatWhatsappWaMe(phoneOrWa: string): string {
  const digits = (phoneOrWa || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return `62${digits}`;
}

export function buildGoogleMapsEmbedUrl(address: string): string {
  return `https://maps.google.com/maps?q=${encodeURIComponent(
    address
  )}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
}

export const OFFICIAL_BRANCHES: OfficialBranchInfo[] = [
  {
    code: "SMG",
    name: "Apt. HopeCare Semarang Tengah",
    shortName: "Semarang Tengah",
    address:
      "Jl. Suratmo No.319d, Manyaran, Kec. Semarang Barat, Kota Semarang, Jawa Tengah 50147",
    city: "Kota Semarang, Jawa Tengah",
    phone: "098735462198",
    whatsapp: "098735462198",
    operationalHours: "08:00 - 21:00 WIB",
    openTime: "08:00",
    closeTime: "21:00",
    mapsUrl: "https://maps.app.goo.gl/E2SBV5UJxPW7TnvY9?g_st=ac",
    siaNumber: "449.1/Apt-SMG/2026",
    pharmacistName: "apt. Nadia Safira, S.Farm.",
    sipaNumber: "19930412/SIPA_33.74/2022/2041",
  },
  {
    code: "BYM",
    name: "Apt. HopeCare Banyumanik",
    shortName: "Banyumanik",
    address:
      "Jl. Prof. Soedarto No.50239, Tembalang, Kec. Tembalang, Kota Semarang, Jawa Tengah 50275",
    city: "Kota Semarang, Jawa Tengah",
    phone: "081235765094",
    whatsapp: "081235765094",
    operationalHours: "08:00 - 21:00 WIB",
    openTime: "08:00",
    closeTime: "21:00",
    mapsUrl: "https://maps.app.goo.gl/UXeKes2c2ntAFYfX8",
    siaNumber: "449.2/Apt-BYM/2026",
    pharmacistName: "apt. Dimas Prasetyo, S.Farm.",
    sipaNumber: "19931204/SIPA-33.74/2021/2045",
  },
  {
    code: "YK",
    name: "Apt. HopeCare Yogyakarta",
    shortName: "Yogyakarta",
    address:
      "Jl. Malioboro No.123, Sosromenduran, Gedong Tengen, Kota Yogyakarta, Daerah Istimewa Yogyakarta 55271",
    city: "Kota Yogyakarta, D.I. Yogyakarta",
    phone: "083618563768",
    whatsapp: "083618563768",
    operationalHours: "08:00 - 21:00 WIB",
    openTime: "08:00",
    closeTime: "21:00",
    mapsUrl: "https://maps.app.goo.gl/DFhwCJrJTjn56sMb8?g_st=ac",
    siaNumber: "449.3/Apt-YK/2026",
    pharmacistName: "apt. Ratna Kusuma, S.Farm.",
    sipaNumber: "19921105/SIPA_34.71/2022/0928",
  },
];

export const OFFICIAL_BRANCH_BY_CODE = Object.fromEntries(
  OFFICIAL_BRANCHES.map((b) => [b.code, b])
) as Record<OfficialBranchInfo["code"], OfficialBranchInfo>;
