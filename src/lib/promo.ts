export interface AppliedPromo {
  code: string;
  discount: number;
}

export function evaluatePromoCode(
  codeRaw: string,
  subtotal: number
): { promo?: AppliedPromo; error?: string } {
  const code = codeRaw.trim().toUpperCase();
  if (!code) return { error: "Masukkan kode promo terlebih dahulu." };
  if (subtotal <= 0) return { error: "Keranjang Anda masih kosong." };

  if (code === "HOPECARE10") {
    return {
      promo: {
        code,
        discount: Math.min(Math.round(subtotal * 0.1), 25000),
      },
    };
  }
  if (code === "SEHAT15") {
    if (subtotal < 100000) {
      return { error: "Minimal belanja Rp 100.000 untuk kode SEHAT15." };
    }
    return { promo: { code, discount: 15000 } };
  }
  if (code === "GRATISONGKIR") {
    return { promo: { code, discount: Math.min(10000, subtotal) } };
  }

  return { error: "Kode promo tidak valid atau sudah kedaluwarsa." };
}
