export function formatIDR(amount: number): string {
  return "Rp " + Math.round(Number(amount || 0)).toLocaleString("id-ID");
}

export function formatDateTimeWIB(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date) + " WIB";
}

export function formatTimeWIB(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date) + " WIB";
}

export function formatFullDateTimeWIB(dateInput: Date | string): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const datePart = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
  const timePart = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
  return `${datePart} · ${timePart} WIB`;
}

// 8 karakter acak: tidak mudah bentrok maupun ditebak, karena nomor invoice bisa dilacak tanpa login
function randomCode(length = 8): string {
  const alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  return Array.from(
    crypto.getRandomValues(new Uint8Array(length)),
    (byte) => alphabet[byte % alphabet.length]
  ).join("");
}

function wibDateStamp(): string {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10).replaceAll("-", "");
}

export function generateInvoiceNumber(branchCode: string, channel: "web_online" | "pos_offline"): string {
  const prefix = channel === "web_online" ? "INV" : "POS";
  return `${prefix}/${wibDateStamp()}/${branchCode.toUpperCase()}/${randomCode()}`;
}

export function generateJournalRef(prefix: "PBF" | "EXP" | "RX" | "RTV", branchCode: string): string {
  return `${prefix}-${branchCode.toUpperCase()}-${wibDateStamp()}-${randomCode()}`;
}

export function parseJsonArray<T = string>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
