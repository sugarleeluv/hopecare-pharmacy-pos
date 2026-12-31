import { jsPDF } from "jspdf";
import { formatAccountingParts } from "./pdf-report";

export interface CustomerInvoiceItem {
  id: string;
  productName: string;
  unit?: string | null;
  qty: number;
  unitSellPrice: number;
  lineTotalSales?: number;
  lineTotal?: number;
  imageUrl?: string | null;
}

export interface CustomerInvoiceData {
  id: string;
  invoiceNumber: string;
  createdAt: string;
  status: string;
  customerName?: string | null;
  customerPhone?: string | null;
  deliveryMethod: string;
  shippingAddress?: string | null;
  deliveryAddress?: string | null;
  paymentMethod: string;
  subtotal?: number;
  discount?: number;
  shippingFee: number;
  packagingFee?: number;
  taxAmount?: number;
  totalSales: number;
  branch?: {
    shortName?: string | null;
    name?: string | null;
    address?: string | null;
    pharmacistName?: string | null;
    siaNumber?: string | null;
  } | null;
  items: CustomerInvoiceItem[];
}

const NAVY: [number, number, number] = [27, 54, 93]; // #1B365D
const LIGHT_META: [number, number, number] = [238, 243, 249]; // #EEF3F9
const SUBTOTAL_BG: [number, number, number] = [232, 238, 245]; // #E8EEF5
const BORDER_GRAY: [number, number, number] = [203, 213, 225]; // #CBD5E1
const INK_DARK: [number, number, number] = [15, 23, 42]; // #0F172A
const MUTED: [number, number, number] = [100, 116, 139]; // #64748B

export function getInvoiceStatusLabel(status: string): string {
  switch (status) {
    case "completed":
    case "COMPLETED":
      return "SELESAI / LUNAS";
    case "ready":
      return "SIAP AMBIL / KIRIM";
    case "preparing":
    case "processing":
      return "DISIAPKAN APOTEKER";
    case "pending_queue":
    case "pending":
    case "PENDING":
      return "MENUNGGU PROSES";
    case "scheduled_next_day":
      return "TERJADWAL";
    case "cancelled":
      return "DIBATALKAN";
    default:
      return status.toUpperCase();
  }
}

export function getInvoiceDeliveryLabel(method: string): string {
  const norm = (method || "").toUpperCase();
  if (norm === "GOSEND" || norm === "INSTANT_COURIER") return "GoSend (Kirim ke Alamat)";
  if (norm === "PICKUP" || norm === "PICKUP_STORE") return "Pick Up (Ambil di Apotek)";
  if (norm === "SCHEDULED") return "Pengiriman Terjadwal";
  if (norm === "WALK_IN") return "Beli Langsung (Walk-In)";
  return method || "Layanan Apotek";
}

export function getInvoicePaymentLabel(method: string): string {
  const norm = (method || "").toUpperCase();
  if (norm === "QRIS" || norm === "QRIS_POS") return "QRIS";
  if (norm === "CASH" || norm === "CASH_COUNTER" || norm === "CASH_POS") {
    return "Cash / Tunai";
  }
  return norm || "-";
}

export function formatInvoiceDateTimeWib(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  const datePart = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
  const timePart = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  })
    .format(d)
    .replace(".", ":");
  return `${datePart} ${timePart} WIB`;
}

export function resolveInvoiceItemTotal(item: CustomerInvoiceItem): number {
  if (typeof item.lineTotalSales === "number") return item.lineTotalSales;
  if (typeof item.lineTotal === "number") return item.lineTotal;
  return Math.round((item.unitSellPrice || 0) * (item.qty || 0));
}

export function resolveInvoiceSubtotal(invoice: CustomerInvoiceData): number {
  if (typeof invoice.subtotal === "number" && invoice.subtotal > 0) {
    return invoice.subtotal;
  }
  const fromItems = invoice.items.reduce(
    (sum, item) => sum + resolveInvoiceItemTotal(item),
    0
  );
  return fromItems > 0 ? fromItems : Math.max(0, invoice.totalSales - (invoice.shippingFee || 0));
}

interface LoadedLogo {
  dataUrl: string;
  aspectRatio: number;
}

async function loadLogoAsset(src = "/logo-hopecare.webp"): Promise<LoadedLogo | null> {
  if (typeof window === "undefined") return null;
  try {
    const res = await fetch(src, { cache: "force-cache" });
    if (!res.ok) return null;
    const blob = await res.blob();
    const rawDataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    if (!rawDataUrl) return null;

    return await new Promise<LoadedLogo | null>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (w <= 0 || h <= 0) {
          resolve(null);
          return;
        }
        try {
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0);
          resolve({
            dataUrl: canvas.toDataURL("image/png"),
            aspectRatio: w / h,
          });
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = rawDataUrl;
    });
  } catch {
    return null;
  }
}

export async function exportCustomerInvoicePdf(
  invoice: CustomerInvoiceData
): Promise<void> {
  const logoAsset = await loadLogoAsset("/logo-hopecare.webp");
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 297mm
  const marginX = 12;
  const contentWidth = pageWidth - marginX * 2; // 186mm
  const rightEdge = marginX + contentWidth;

  let y = 10;

  // 1. KOP RESMI (Full Navy Banner + Original-Aspect HopeCare Logo)
  const kopHeight = 28;
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, kopHeight, "F");

  if (logoAsset) {
    const logoH = 22;
    const logoW = logoH * logoAsset.aspectRatio;
    const logoX = marginX + 4;
    const logoY = y + (kopHeight - logoH) / 2;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(logoX - 0.8, logoY - 0.8, logoW + 1.6, logoH + 1.6, 2, 2, "F");
    doc.addImage(logoAsset.dataUrl, "PNG", logoX, logoY, logoW, logoH);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("HOPECARE APOTEK", pageWidth / 2, y + 9, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("(Layanan Apotek & Kesehatan Multi-Cabang)", pageWidth / 2, y + 16, {
    align: "center",
  });

  doc.setFontSize(8.2);
  const addressText =
    invoice.branch?.address || "Semarang & Yogyakarta, Indonesia";
  const addrLines = doc.splitTextToSize(addressText, contentWidth - 40) as string[];
  doc.text(addrLines[0] || "Semarang & Yogyakarta, Indonesia", pageWidth / 2, y + 22.5, {
    align: "center",
  });

  y += kopHeight + 3;

  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.4);
  doc.line(marginX, y, rightEdge, y);
  y += 3;

  // 2. TITLE BANNER (Full Navy)
  const titleBarH = 10;
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, titleBarH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("INVOICE TRANSAKSI RESMI", pageWidth / 2, y + 6.7, {
    align: "center",
  });
  y += titleBarH + 4;

  // 3. METADATA HORIZONTAL BARS (Navy Label + #EEF3F9 Value)
  const pairGap = 4;
  const halfW = (contentWidth - pairGap) / 2; // 91mm
  const metaLabelW = 28;
  const metaValueW = halfW - metaLabelW;
  const metaRowH = 7;

  const drawMetaPair = (
    leftLabel: string,
    leftValue: string,
    rightLabel: string,
    rightValue: string
  ) => {
    const lx = marginX;
    doc.setFillColor(...NAVY);
    doc.rect(lx, y, metaLabelW, metaRowH, "F");
    doc.setFillColor(...LIGHT_META);
    doc.rect(lx + metaLabelW, y, metaValueW, metaRowH, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.text(leftLabel, lx + 2.5, y + 4.7);
    doc.setTextColor(...INK_DARK);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const lText = doc.splitTextToSize(leftValue, metaValueW - 4) as string[];
    doc.text(lText[0] || "-", lx + metaLabelW + 2.5, y + 4.7);

    const rx = marginX + halfW + pairGap;
    doc.setFillColor(...NAVY);
    doc.rect(rx, y, metaLabelW, metaRowH, "F");
    doc.setFillColor(...LIGHT_META);
    doc.rect(rx + metaLabelW, y, metaValueW, metaRowH, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.text(rightLabel, rx + 2.5, y + 4.7);
    doc.setTextColor(...INK_DARK);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const rText = doc.splitTextToSize(rightValue, metaValueW - 4) as string[];
    doc.text(rText[0] || "-", rx + metaLabelW + 2.5, y + 4.7);

    y += metaRowH + 2;
  };

  drawMetaPair(
    "NO. INVOICE",
    invoice.invoiceNumber,
    "TANGGAL",
    formatInvoiceDateTimeWib(invoice.createdAt)
  );
  drawMetaPair(
    "PELANGGAN",
    invoice.customerName || "-",
    "STATUS",
    getInvoiceStatusLabel(invoice.status)
  );
  drawMetaPair(
    "CABANG",
    invoice.branch?.name || invoice.branch?.shortName || "HopeCare Apotek",
    "METODE",
    `${getInvoiceDeliveryLabel(invoice.deliveryMethod)} • ${getInvoicePaymentLabel(invoice.paymentMethod)}`
  );

  const shippingAddress =
    invoice.deliveryMethod.toUpperCase() === "GOSEND"
      ? (invoice.shippingAddress || invoice.deliveryAddress || "").trim()
      : "";
  if (shippingAddress) {
    const addrValW = contentWidth - metaLabelW;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const wrappedAddr = doc.splitTextToSize(shippingAddress, addrValW - 5) as string[];
    const addrRowH = Math.max(metaRowH, wrappedAddr.length * 4 + 3);
    doc.setFillColor(...NAVY);
    doc.rect(marginX, y, metaLabelW, addrRowH, "F");
    doc.setFillColor(...LIGHT_META);
    doc.rect(marginX + metaLabelW, y, addrValW, addrRowH, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.text("ALAMAT", marginX + 2.5, y + 4.7);
    doc.setTextColor(...INK_DARK);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    wrappedAddr.forEach((line, idx) => {
      doc.text(line, marginX + metaLabelW + 2.5, y + 4.7 + idx * 4);
    });
    y += addrRowH + 2;
  }

  y += 3;

  // 4. SECTIONED TABLE: RINCIAN OBAT & PRODUK
  const colProductW = 94;
  const colQtyW = 18;
  const colUnitPriceW = 36;
  const colAmountX = marginX + colProductW + colQtyW + colUnitPriceW;
  const colQtyX = marginX + colProductW;
  const colUnitPriceX = colQtyX + colQtyW;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      y = 14;
    }
  };

  ensureSpace(16);
  const secHeaderH = 7.5;
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, secHeaderH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("RINCIAN OBAT & PRODUK", marginX + 3, y + 5);
  doc.text("QTY", colQtyX + colQtyW / 2, y + 5, { align: "center" });
  doc.text("HARGA SATUAN", colUnitPriceX + colUnitPriceW - 2, y + 5, {
    align: "right",
  });
  doc.text("JUMLAH", rightEdge - 3, y + 5, { align: "right" });
  y += secHeaderH;

  invoice.items.forEach((item) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.3);
    const wrappedName = doc.splitTextToSize(item.productName, colProductW - 6) as string[];
    const rowH = Math.max(6.8, wrappedName.length * 4.2 + 2.4);
    ensureSpace(rowH);

    doc.setTextColor(...INK_DARK);
    wrappedName.forEach((line, idx) => {
      doc.text(line, marginX + 3, y + 4.5 + idx * 4.2);
    });

    const qtyText = item.unit ? `${item.qty} ${item.unit}` : String(item.qty);
    doc.text(qtyText, colQtyX + colQtyW / 2, y + 4.5, { align: "center" });

    const unitParts = formatAccountingParts(item.unitSellPrice || 0);
    doc.text(`${unitParts.prefix} ${unitParts.numberText}`, colUnitPriceX + colUnitPriceW - 2, y + 4.5, {
      align: "right",
    });

    const lineTotal = resolveInvoiceItemTotal(item);
    const lineParts = formatAccountingParts(lineTotal);
    doc.text(lineParts.prefix, colAmountX + 3, y + 4.5);
    doc.text(lineParts.numberText, rightEdge - 3, y + 4.5, { align: "right" });

    doc.setDrawColor(236, 240, 245);
    doc.setLineWidth(0.2);
    doc.line(marginX, y + rowH, rightEdge, y + rowH);
    y += rowH;
  });

  // Subtotal / Discount / Shipping / Tax rows (#E8EEF5)
  const subtotal = resolveInvoiceSubtotal(invoice);
  const discount = Math.max(0, Math.round(invoice.discount || 0));
  const shippingFee = Math.max(0, Math.round(invoice.shippingFee || 0));
  const packagingFee = Math.max(0, Math.round(invoice.packagingFee || 0));
  const taxAmount = Math.max(0, Math.round(invoice.taxAmount || 0));

  const drawSubtotalRow = (label: string, amount: number) => {
    ensureSpace(7.5);
    const rowH = 6.8;
    doc.setFillColor(...SUBTOTAL_BG);
    doc.rect(marginX, y, contentWidth, rowH, "F");
    doc.setTextColor(...INK_DARK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.2);
    doc.text(label, marginX + 3, y + 4.6);
    const parts = formatAccountingParts(amount);
    doc.text(parts.prefix, colAmountX + 3, y + 4.6);
    doc.text(parts.numberText, rightEdge - 3, y + 4.6, { align: "right" });
    doc.setDrawColor(...BORDER_GRAY);
    doc.setLineWidth(0.2);
    doc.line(marginX, y + rowH, rightEdge, y + rowH);
    y += rowH;
  };

  drawSubtotalRow("Subtotal Produk", subtotal);
  if (discount > 0) {
    drawSubtotalRow("Diskon / Promo", -discount);
  }
  if (shippingFee > 0) {
    drawSubtotalRow(
      `Ongkos Kirim (${invoice.deliveryMethod.toUpperCase() === "GOSEND" ? "GoSend" : "Pick Up"})`,
      shippingFee
    );
  }
  if (packagingFee > 0) {
    drawSubtotalRow("Biaya Pengemasan", packagingFee);
  }
  if (taxAmount > 0) {
    drawSubtotalRow("PPN (11%)", taxAmount);
  }

  y += 2;

  // 5. GRAND TOTAL BANNER (Full Navy)
  ensureSpace(12);
  const totalH = 9;
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, totalH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("TOTAL PEMBAYARAN", marginX + 3, y + 6);
  const grandParts = formatAccountingParts(invoice.totalSales);
  doc.text(grandParts.prefix, colAmountX + 3, y + 6);
  doc.text(grandParts.numberText, rightEdge - 3, y + 6, { align: "right" });
  y += totalH + 6;

  // 6. POLICY NOTE & SIGNATURE
  ensureSpace(34);
  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(253, 230, 138);
  doc.setLineWidth(0.3);
  doc.rect(marginX, y, contentWidth, 9, "FD");
  doc.setTextColor(146, 64, 14);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(
    "Catatan Kebijakan: Barang yang sudah dibeli tidak dapat dikembalikan.",
    marginX + 3,
    y + 5.7
  );
  y += 15;

  const signCenterX = marginX + contentWidth * 0.77;
  const printDate = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  doc.setTextColor(...INK_DARK);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`${invoice.branch?.shortName || "Semarang"}, ${printDate}`, signCenterX, y, {
    align: "center",
  });
  y += 4.5;
  doc.text("Apoteker Penanggung Jawab,", signCenterX, y, { align: "center" });
  y += 15;
  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.3);
  doc.line(signCenterX - 30, y, signCenterX + 30, y);
  y += 4.2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.3);
  doc.text(
    invoice.branch?.pharmacistName || "Apoteker HopeCare Apotek",
    signCenterX,
    y,
    { align: "center" }
  );
  if (invoice.branch?.siaNumber) {
    y += 3.6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(...MUTED);
    doc.text(`SIA: ${invoice.branch.siaNumber}`, signCenterX, y, {
      align: "center",
    });
  }

  // Footer print timestamp
  doc.setTextColor(...MUTED);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.text(
    `Dicetak otomatis oleh Sistem HOPECARE APOTEK (IDR) • ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`,
    marginX,
    pageHeight - 7
  );

  const safeInv = invoice.invoiceNumber.replace(/[^A-Za-z0-9_-]/g, "_");
  doc.save(`HopeCare_Invoice_${safeInv}.pdf`);
}
