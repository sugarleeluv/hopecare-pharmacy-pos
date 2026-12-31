export type NormalizedPrescriptionStatus =
  | "NONE"
  | "PENDING_APPROVAL"
  | "NEED_DISCUSSION"
  | "APPROVED"
  | "REJECTED";

export function normalizePrescriptionStatus(
  raw: string | null | undefined
): NormalizedPrescriptionStatus {
  const upper = (raw ?? "").trim().toUpperCase();
  if (upper === "PENDING_APPROVAL" || upper === "PENDING") {
    return "PENDING_APPROVAL";
  }
  if (upper === "NEED_DISCUSSION") {
    return "NEED_DISCUSSION";
  }
  if (upper === "APPROVED") {
    return "APPROVED";
  }
  if (upper === "REJECTED") {
    return "REJECTED";
  }
  return "NONE";
}

export function getPrescriptionStatusMeta(raw: string | null | undefined): {
  status: NormalizedPrescriptionStatus;
  label: string;
  badgeClass: string;
} {
  const status = normalizePrescriptionStatus(raw);
  switch (status) {
    case "PENDING_APPROVAL":
      return {
        status,
        label: "Menunggu Approval Apoteker",
        badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
      };
    case "NEED_DISCUSSION":
      return {
        status,
        label: "Perlu Diskusi dengan Apoteker",
        badgeClass: "bg-sky-100 text-[#0077B6] border-sky-200",
      };
    case "APPROVED":
      return {
        status,
        label: "Disetujui Apoteker",
        badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
      };
    case "REJECTED":
      return {
        status,
        label: "Ditolak",
        badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
      };
    default:
      return {
        status: "NONE",
        label: "Tanpa Resep",
        badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
      };
  }
}

export function isPdfAttachmentUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  let decoded = url.toLowerCase();
  try {
    decoded = decodeURIComponent(url).toLowerCase();
  } catch {
    // URL berisi "%" yang tidak valid: periksa apa adanya agar halaman tidak crash
  }
  return decoded.split("?")[0].endsWith(".pdf") || decoded.includes(".pdf");
}
