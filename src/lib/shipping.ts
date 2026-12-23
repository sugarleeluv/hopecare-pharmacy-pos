const DEFAULT_GOSEND_FLAT_FEE = 10000;

/**
 * Returns the configured flat shipping fee (in IDR) for GoSend deliveries.
 * Reads GOSEND_FLAT_FEE from environment variables, falling back to 10000.
 */
export function getGoSendFlatFee(): number {
  const raw = process.env.GOSEND_FLAT_FEE?.trim();
  if (!raw) return DEFAULT_GOSEND_FLAT_FEE;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return DEFAULT_GOSEND_FLAT_FEE;
  }
  return parsed;
}

/**
 * Human-readable delivery method label supporting both current (PICKUP / GOSEND)
 * and legacy delivery method values.
 */
export function getDeliveryMethodLabel(method: string | null | undefined): string {
  switch (method) {
    case "PICKUP":
      return "Pick Up";
    case "GOSEND":
      return "GoSend";
    case "walk_in":
      return "Walk-In POS";
    case "pickup_store":
      return "Pick Up (Click & Collect)";
    case "instant_courier":
      return "Kurir Instan";
    case "scheduled":
      return "Pengiriman Terjadwal";
    default:
      return method || "Pick Up";
  }
}
