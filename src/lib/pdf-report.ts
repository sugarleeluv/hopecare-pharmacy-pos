import { jsPDF } from "jspdf";

export interface PdfReportRow {
  label: string;
  amount?: number | null;
  textValue?: string;
}

export interface PdfReportSection {
  title: string;
  rows: PdfReportRow[];
  subtotal?: {
    label: string;
    amount: number;
  };
}

export interface PdfSummaryRow {
  label: string;
  amount: number;
}

export interface CorporatePdfOptions {
  reportTitle: string;
  companyName?: string;
  companySubtitle?: string;
  companyAddress: string;
  startDate: string;
  endDate: string;
  sections: PdfReportSection[];
  summaryRows?: PdfSummaryRow[];
  filename: string;
}

const NAVY: [number, number, number] = [27, 54, 93]; // #1B365D
const LIGHT_PERIOD: [number, number, number] = [238, 243, 249]; // #EEF3F9
const SUBTOTAL_BG: [number, number, number] = [232, 238, 245]; // #E8EEF5
const BORDER_GRAY: [number, number, number] = [203, 213, 225]; // #CBD5E1
const INK_DARK: [number, number, number] = [15, 23, 42]; // #0F172A

export function formatIsoToDdMmYyyy(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatAccountingParts(value: number): {
  prefix: string;
  numberText: string;
} {
  const rounded = Math.round(value);
  if (rounded === 0) {
    return { prefix: "Rp", numberText: "-" };
  }
  const absFormatted = new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(rounded));

  return {
    prefix: rounded < 0 ? "-Rp" : "Rp",
    numberText: absFormatted,
  };
}

interface LoadedLogo {
  dataUrl: string;
  aspectRatio: number; // width / height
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

    // jsPDF.addImage doesn't support WebP natively; rasterize via offscreen canvas to PNG
    const loaded = await new Promise<LoadedLogo | null>((resolve) => {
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

    return loaded;
  } catch {
    return null;
  }
}

export async function exportCorporateReportPdf(
  options: CorporatePdfOptions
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
  const amountColWidth = 56;
  const labelColWidth = contentWidth - amountColWidth;
  const amountColX = marginX + labelColWidth;
  const rightEdge = marginX + contentWidth;

  let y = 10;

  // 1. HEADER / KOP RESMI (Full Navy Banner + Original-Aspect HopeCare Logo)
  const kopHeight = 28;
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, kopHeight, "F");

  if (logoAsset) {
    const logoH = 22; // Fits cleanly inside 28mm kop height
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
  doc.text(options.companyName || "HOPECARE APOTEK", pageWidth / 2, y + 9, {
    align: "center",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    options.companySubtitle || "(Layanan Apotek & Kesehatan Multi-Cabang)",
    pageWidth / 2,
    y + 16,
    { align: "center" }
  );

  doc.setFontSize(8.5);
  const addressLines = doc.splitTextToSize(
    options.companyAddress,
    contentWidth - 16
  ) as string[];
  doc.text(addressLines[0] || "Semarang & Yogyakarta, Indonesia", pageWidth / 2, y + 22.5, {
    align: "center",
  });

  y += kopHeight + 3;

  // Thin divider line
  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.4);
  doc.line(marginX, y, rightEdge, y);
  y += 3;

  // 2. REPORT TITLE BANNER (Full Navy)
  const titleBarHeight = 10;
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, titleBarHeight, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(options.reportTitle.toUpperCase(), pageWidth / 2, y + 6.7, {
    align: "center",
  });
  y += titleBarHeight + 3.5;

  // 3. HORIZONTAL PERIOD BAR
  const periodBarHeight = 7;
  const periodLabelW = 54;
  const dateBoxW = 34;
  const sdGapW = 14;

  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, periodLabelW, periodBarHeight, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("PERIODE", marginX + 3, y + 4.8);

  const startBoxX = marginX + periodLabelW + 4;
  doc.setFillColor(...LIGHT_PERIOD);
  doc.rect(startBoxX, y, dateBoxW, periodBarHeight, "F");
  doc.setTextColor(...INK_DARK);
  doc.setFont("helvetica", "normal");
  doc.text(
    formatIsoToDdMmYyyy(options.startDate),
    startBoxX + dateBoxW / 2,
    y + 4.8,
    { align: "center" }
  );

  const sdX = startBoxX + dateBoxW;
  doc.setFont("helvetica", "bold");
  doc.text("SD", sdX + sdGapW / 2, y + 4.8, { align: "center" });

  const endBoxX = sdX + sdGapW;
  doc.setFillColor(...LIGHT_PERIOD);
  doc.rect(endBoxX, y, dateBoxW, periodBarHeight, "F");
  doc.setFont("helvetica", "normal");
  doc.text(
    formatIsoToDdMmYyyy(options.endDate),
    endBoxX + dateBoxW / 2,
    y + 4.8,
    { align: "center" }
  );

  y += periodBarHeight + 4;

  // Outer table top divider
  doc.setDrawColor(...BORDER_GRAY);
  doc.line(marginX, y, rightEdge, y);
  y += 3;

  const ensurePageSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 14) {
      doc.addPage();
      y = 14;
    }
  };

  // 4. SECTIONED TABLE
  options.sections.forEach((section, sectionIdx) => {
    ensurePageSpace(16);

    // Section Sub-Header Banner (Navy)
    const secHeaderH = 7;
    doc.setFillColor(...NAVY);
    doc.rect(marginX, y, contentWidth, secHeaderH, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(section.title.toUpperCase(), marginX + 3, y + 4.8);
    if (sectionIdx === 0) {
      doc.text("JUMLAH", amountColX + 4, y + 4.8);
    }
    y += secHeaderH;

    // Section Rows
    section.rows.forEach((row) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      const wrappedLabel = doc.splitTextToSize(
        row.label,
        labelColWidth - 8
      ) as string[];
      const rowH = Math.max(6.2, wrappedLabel.length * 4.2 + 2);
      ensurePageSpace(rowH);

      doc.setTextColor(...INK_DARK);
      wrappedLabel.forEach((line, idx) => {
        doc.text(line, marginX + 4, y + 4.3 + idx * 4.2);
      });

      if (typeof row.amount === "number") {
        const { prefix, numberText } = formatAccountingParts(row.amount);
        doc.text(prefix, amountColX + 4, y + 4.3);
        doc.text(numberText, rightEdge - 3, y + 4.3, { align: "right" });
      } else if (row.textValue) {
        doc.text(row.textValue, rightEdge - 3, y + 4.3, { align: "right" });
      }

      doc.setDrawColor(236, 240, 245);
      doc.setLineWidth(0.2);
      doc.line(marginX, y + rowH, rightEdge, y + rowH);
      y += rowH;
    });

    // Section Subtotal Row (Light Blue #E8EEF5)
    if (section.subtotal) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      const wrappedSub = doc.splitTextToSize(
        section.subtotal.label,
        labelColWidth - 8
      ) as string[];
      const subH = Math.max(7, wrappedSub.length * 4.2 + 2.5);
      ensurePageSpace(subH);

      doc.setFillColor(...SUBTOTAL_BG);
      doc.rect(marginX, y, contentWidth, subH, "F");
      doc.setTextColor(...INK_DARK);
      wrappedSub.forEach((line, idx) => {
        doc.text(line, marginX + 4, y + 4.7 + idx * 4.2);
      });

      const { prefix, numberText } = formatAccountingParts(
        section.subtotal.amount
      );
      doc.text(prefix, amountColX + 4, y + 4.7);
      doc.text(numberText, rightEdge - 3, y + 4.7, { align: "right" });

      y += subH;
    }

    y += 4;
  });

  // 5. GRAND TOTAL SUMMARY BLOCK (Full Navy Banner)
  if (options.summaryRows && options.summaryRows.length > 0) {
    const rowH = 6.8;
    const totalBlockH = options.summaryRows.length * rowH + 2;
    ensurePageSpace(totalBlockH + 6);

    doc.setFillColor(...NAVY);
    doc.rect(marginX, y, contentWidth, totalBlockH, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);

    options.summaryRows.forEach((sRow, idx) => {
      const rowY = y + 5.2 + idx * rowH;
      doc.text(sRow.label.toUpperCase(), marginX + 3, rowY);
      const { prefix, numberText } = formatAccountingParts(sRow.amount);
      doc.text(prefix, amountColX + 4, rowY);
      doc.text(numberText, rightEdge - 3, rowY, { align: "right" });
    });

    y += totalBlockH + 4;
  }

  // 6. OFFICIAL APPROVAL / PENGESAHAN BLOCK (SAK EMKM — Eka Aprilia & Jeje Dian)
  const signBlockH = 34;
  ensurePageSpace(signBlockH + 8);
  y += 4;

  const leftColCenterX = marginX + contentWidth * 0.23;
  const rightColCenterX = marginX + contentWidth * 0.77;
  const printDateLabel = new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date());

  doc.setTextColor(...INK_DARK);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Semarang, ${printDateLabel}`, rightColCenterX, y, { align: "center" });

  y += 5;
  doc.text("Disusun oleh,", leftColCenterX, y, { align: "center" });
  doc.text("Disetujui & Disahkan oleh,", rightColCenterX, y, { align: "center" });

  y += 16;
  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.3);
  doc.line(leftColCenterX - 28, y, leftColCenterX + 28, y);
  doc.line(rightColCenterX - 30, y, rightColCenterX + 30, y);

  y += 4.2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Jeje Dian", leftColCenterX, y, { align: "center" });
  doc.text("Eka Aprilia", rightColCenterX, y, { align: "center" });

  y += 3.8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text("Staf Akuntansi Pusat", leftColCenterX, y, { align: "center" });
  doc.text("Owner / Direktur PT HopeCare Farma Indonesia", rightColCenterX, y, {
    align: "center",
  });

  // Footer print timestamp
  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(
    `Dicetak otomatis oleh Sistem Akuntansi HOPECARE APOTEK (SAK EMKM · IDR) • ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`,
    marginX,
    pageHeight - 7
  );

  doc.save(options.filename);
}
