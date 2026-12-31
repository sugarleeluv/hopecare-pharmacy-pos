/**
 * Lampiran resep hanya boleh menunjuk ke proxy unggahan internal, supaya pelanggan tidak bisa
 * menyisipkan situs luar yang dibuka di layar apoteker. `ownerId` null = berkas milik siapa pun (staf).
 */
export function isPrescriptionFileUrl(url: string, ownerId: string | null): boolean {
  const prefix = "/api/uploads/file?path=";
  if (!url.startsWith(prefix)) return false;
  try {
    const path = decodeURIComponent(url.slice(prefix.length));
    return (
      /^rx\/[^/\\?#&]+\/[^/\\?#&]+$/.test(path) &&
      !path.includes("..") &&
      (ownerId === null || path.startsWith(`rx/${ownerId}/`))
    );
  } catch {
    return false;
  }
}
