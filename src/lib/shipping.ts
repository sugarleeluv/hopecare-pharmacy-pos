const DEFAULT_GOSEND_FLAT_FEE = 10000;

/**
 * Minimum product subtotal (in IDR) to unlock free GoSend shipping.
 */
export const FREE_SHIPPING_THRESHOLD = 300000;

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
 * Returns true if the order subtotal qualifies for free GoSend shipping.
 */
export function isFreeShippingEligible(subtotal: number): boolean {
  return subtotal >= FREE_SHIPPING_THRESHOLD;
}

/**
 * Calculates GoSend shipping fee: Rp 0 if subtotal >= FREE_SHIPPING_THRESHOLD,
 * otherwise the configured flat fee.
 */
export function calculateGoSendShippingFee(
  subtotal: number,
  flatFee: number = getGoSendFlatFee()
): number {
  return isFreeShippingEligible(subtotal) ? 0 : flatFee;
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
