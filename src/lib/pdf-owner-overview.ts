import { jsPDF } from "jspdf";
import {
  formatExactIDR,
  formatIntegerID,
  formatPercentID,
  type OwnerDateRange,
  type OwnerOverviewData,
} from "@/lib/owner-overview";

export interface OwnerOverviewPdfOptions {
  metrics: OwnerOverviewData;
  range: OwnerDateRange;
  periodLabel: string;
  comparisonLabel: string;
  growthColumnLabel: string;
  branchScopeLabel: string;
  branchSlug: string;
  currentWindow?: { start: string; end: string };
}

type Rgb = [number, number, number];

const NAVY: Rgb = [27, 54, 93]; // #1B365D
const HOPECARE_BLUE: Rgb = [11, 87, 208]; // #0B57D0
const LIGHT_META: Rgb = [238, 243, 249]; // #EEF3F9
const CARD_BG: Rgb = [248, 250, 252]; // #F8FAFC
const BORDER_GRAY: Rgb = [203, 213, 225]; // #CBD5E1
const HAIRLINE_GRAY: Rgb = [226, 232, 240]; // #E2E8F0
const INK_DARK: Rgb = [15, 23, 42]; // #0F172A
const MUTED: Rgb = [100, 116, 139]; // #64748B
const EMERALD: Rgb = [22, 163, 74]; // #16A34A
const ROSE: Rgb = [225, 29, 72]; // #E11D48

interface LoadedLogo {
  dataUrl: string;
  aspectRatio: number;
}

async function loadLogoAsset(
  src = "/logo-hopecare.webp"
): Promise<LoadedLogo | null> {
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

function parseHexToRgb(hex: string, fallback: Rgb = HOPECARE_BLUE): Rgb {
  const cleaned = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return [
    parseInt(cleaned.slice(0, 2), 16),
    parseInt(cleaned.slice(2, 4), 16),
    parseInt(cleaned.slice(4, 6), 16),
  ];
}

function formatIsoDateDdMmYyyy(value: string): string {
  const isoPart = value.trim().slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoPart);
  if (!match) return value;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function getGrowthColor(value: number | null): Rgb {
  if (value === null) return MUTED;
  if (value > 0) return EMERALD;
  if (value < 0) return ROSE;
  return MUTED;
}

function getGrowthLabel(value: number | null, suffix = ""): string {
  if (value === null) return "N/A";
  const pct = formatPercentID(value, true);
  return suffix ? `${pct} ${suffix}` : pct;
}

function getTodayWibSlug(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Jakarta",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function fitText(doc: jsPDF, text: string, maxWidth: number): string {
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 3 && doc.getTextWidth(`${trimmed}...`) > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

export async function exportOwnerOverviewPdf(
  options: OwnerOverviewPdfOptions
): Promise<void> {
  const {
    metrics,
    range,
    periodLabel,
    comparisonLabel,
    growthColumnLabel,
    branchScopeLabel,
    branchSlug,
    currentWindow,
  } = options;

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

  const ensurePageSpace = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - 16) {
      doc.addPage();
      y = 14;
    }
  };

  // 1. KOP RESMI (Full Navy Banner + HopeCare Logo)
  const kopHeight = 28;
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, kopHeight, "F");

  if (logoAsset) {
    const logoH = 21;
    const logoW = Math.min(logoH * logoAsset.aspectRatio, 38);
    const finalH = logoW / logoAsset.aspectRatio;
    const logoX = marginX + 4.5;
    const logoY = y + (kopHeight - finalH) / 2;
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(logoX - 1, logoY - 1, logoW + 2, finalH + 2, 2, 2, "F");
    doc.addImage(logoAsset.dataUrl, "PNG", logoX, logoY, logoW, finalH);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("HOPECARE APOTEK", pageWidth / 2, y + 9.2, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    "(Layanan Apotek & Kesehatan Multi-Cabang)",
    pageWidth / 2,
    y + 16,
    { align: "center" }
  );

  doc.setFontSize(8.5);
  doc.text(
    "Semarang Tengah  •  Banyumanik  •  Yogyakarta",
    pageWidth / 2,
    y + 22.5,
    { align: "center" }
  );

  y += kopHeight + 3;

  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.35);
  doc.line(marginX, y, rightEdge, y);
  y += 3;

  // 2. TITLE BANNER
  const titleBarH = 9.5;
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, titleBarH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.text("LAPORAN OVERVIEW PENDAPATAN CABANG", pageWidth / 2, y + 6.4, {
    align: "center",
  });
  y += titleBarH + 3.5;

  // 3. METADATA STRIP (2-Column: CAKUPAN | PERIODE)
  const metaH = 7.5;
  const colHalfW = (contentWidth - 3) / 2;
  const labelW = 24;

  // Left: Cakupan
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, labelW, metaH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("CAKUPAN", marginX + 2.5, y + 5);

  doc.setFillColor(...LIGHT_META);
  doc.rect(marginX + labelW, y, colHalfW - labelW, metaH, "F");
  doc.setTextColor(...INK_DARK);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(
    fitText(doc, branchScopeLabel, colHalfW - labelW - 5),
    marginX + labelW + 2.5,
    y + 5
  );

  // Right: Periode
  const rightMetaX = marginX + colHalfW + 3;
  const periodeText = currentWindow
    ? `${periodLabel} (${formatIsoDateDdMmYyyy(currentWindow.start)} - ${formatIsoDateDdMmYyyy(currentWindow.end)})`
    : periodLabel;

  doc.setFillColor(...NAVY);
  doc.rect(rightMetaX, y, labelW, metaH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.text("PERIODE", rightMetaX + 2.5, y + 5);

  doc.setFillColor(...LIGHT_META);
  doc.rect(rightMetaX + labelW, y, colHalfW - labelW, metaH, "F");
  doc.setTextColor(...INK_DARK);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.text(
    fitText(doc, periodeText, colHalfW - labelW - 5),
    rightMetaX + labelW + 2.5,
    y + 5
  );

  y += metaH + 5;

  // 4. 2x2 EXECUTIVE KPI CARDS
  const cardW = 91;
  const cardH = 19;
  const cardGapX = 4;
  const cardGapY = 3;

  const kpis: Array<{
    title: string;
    value: string;
    subtext: string;
    subColor: Rgb;
  }> = [
    {
      title: "TOTAL PENDAPATAN",
      value: formatExactIDR(metrics.totalRevenue),
      subtext: getGrowthLabel(metrics.revenueMomPct, comparisonLabel),
      subColor: getGrowthColor(metrics.revenueMomPct),
    },
    {
      title: "LABA KOTOR",
      value: formatExactIDR(metrics.grossProfit),
      subtext: `Margin ${formatPercentID(metrics.grossMarginPct)}  •  HPP ${formatExactIDR(metrics.totalCogs)}`,
      subColor: MUTED,
    },
    {
      title: "TOTAL TRANSAKSI",
      value: `${formatIntegerID(metrics.totalTransactions)} transaksi`,
      subtext: getGrowthLabel(metrics.transactionsMomPct, comparisonLabel),
      subColor: getGrowthColor(metrics.transactionsMomPct),
    },
    {
      title: "RATA-RATA BELANJA (AOV)",
      value: formatExactIDR(metrics.consolidatedAov),
      subtext: getGrowthLabel(metrics.aovMomPct, comparisonLabel),
      subColor: getGrowthColor(metrics.aovMomPct),
    },
  ];

  kpis.forEach((kpi, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = marginX + col * (cardW + cardGapX);
    const cy = y + row * (cardH + cardGapY);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER_GRAY);
    doc.setLineWidth(0.3);
    doc.roundedRect(cx, cy, cardW, cardH, 2, 2, "FD");

    // Left accent strip (#0B57D0)
    doc.setFillColor(...HOPECARE_BLUE);
    doc.rect(cx, cy + 2, 2, cardH - 4, "F");

    doc.setTextColor(...MUTED);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.text(kpi.title, cx + 5.5, cy + 5.6);

    doc.setTextColor(...INK_DARK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(fitText(doc, kpi.value, cardW - 9), cx + 5.5, cy + 11.8);

    doc.setTextColor(...kpi.subColor);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.text(fitText(doc, kpi.subtext, cardW - 9), cx + 5.5, cy + 16.3);
  });

  y += cardH * 2 + cardGapY + 5.5;

  // 5. VISUAL KONTRIBUSI PENDAPATAN PER CABANG
  ensurePageSpace(18);
  const secHeaderH = 7;
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, secHeaderH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.text("KONTRIBUSI PENDAPATAN PER CABANG", marginX + 3, y + 4.8);
  y += secHeaderH + 2;

  const barRowH = 8.5;
  const branchLabelW = 46;
  const pctW = 14;
  const revW = 34;
  const barX = marginX + branchLabelW + 2;
  const barW = contentWidth - branchLabelW - pctW - revW - 8;

  metrics.branches.forEach((b) => {
    ensurePageSpace(barRowH + 1);

    doc.setTextColor(...INK_DARK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.8);
    doc.text(fitText(doc, b.branchName, branchLabelW - 2), marginX + 3, y + 5.2);

    // Track
    const trackY = y + 2.5;
    const trackH = 3.5;
    doc.setFillColor(...LIGHT_META);
    doc.roundedRect(barX, trackY, barW, trackH, 1.5, 1.5, "F");

    // Filled bar
    const clampedPct = Math.max(0, Math.min(100, b.contributionPct));
    if (clampedPct > 0) {
      const fillW = Math.max(2.5, (clampedPct / 100) * barW);
      const rgb = parseHexToRgb(b.color, HOPECARE_BLUE);
      doc.setFillColor(...rgb);
      doc.roundedRect(barX, trackY, fillW, trackH, 1.5, 1.5, "F");
    }

    // Percentage
    doc.setTextColor(...MUTED);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text(
      formatPercentID(b.contributionPct),
      barX + barW + pctW,
      y + 5.2,
      { align: "right" }
    );

    // Exact Revenue
    doc.setTextColor(...INK_DARK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text(formatExactIDR(b.revenue), rightEdge - 3, y + 5.2, {
      align: "right",
    });

    doc.setDrawColor(...HAIRLINE_GRAY);
    doc.setLineWidth(0.2);
    doc.line(marginX, y + barRowH, rightEdge, y + barRowH);
    y += barRowH;
  });

  y += 5;

  // 6. RINCIAN KINERJA PER CABANG TABLE (8 cols = 186mm)
  ensurePageSpace(22);

  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, secHeaderH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.text("RINCIAN KINERJA PER CABANG", marginX + 3, y + 4.8);
  y += secHeaderH;

  const cols: Array<{
    key: string;
    label: string;
    width: number;
    align: "left" | "center" | "right";
  }> = [
    { key: "branch", label: "CABANG", width: 38, align: "left" },
    { key: "status", label: "STATUS", width: 14, align: "center" },
    { key: "revenue", label: "PENDAPATAN", width: 31, align: "right" },
    { key: "gross", label: "LABA KOTOR", width: 31, align: "right" },
    { key: "contrib", label: "KONTR.", width: 16, align: "right" },
    { key: "trx", label: "TRX", width: 15, align: "right" },
    { key: "aov", label: "AOV", width: 23, align: "right" },
    { key: "growth", label: "GROWTH", width: 18, align: "right" },
  ];

  // Table header row
  const thH = 7;
  doc.setFillColor(...LIGHT_META);
  doc.rect(marginX, y, contentWidth, thH, "F");
  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.25);
  doc.line(marginX, y + thH, rightEdge, y + thH);

  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.1);

  let colX = marginX;
  cols.forEach((col) => {
    const padX =
      col.align === "left"
        ? colX + 2.5
        : col.align === "center"
          ? colX + col.width / 2
          : colX + col.width - 2.2;
    doc.text(col.label, padX, y + 4.7, { align: col.align });
    colX += col.width;
  });
  y += thH;

  // Data rows
  const trH = 7.2;
  metrics.branches.forEach((b, idx) => {
    ensurePageSpace(trH + 2);

    if (idx % 2 === 1) {
      doc.setFillColor(...CARD_BG);
      doc.rect(marginX, y, contentWidth, trH, "F");
    }

    let x = marginX;
    doc.setFontSize(7.3);

    // Branch name
    doc.setTextColor(...INK_DARK);
    doc.setFont("helvetica", "bold");
    doc.text(fitText(doc, b.branchName, cols[0].width - 4), x + 2.5, y + 4.8);
    x += cols[0].width;

    // Status
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...(b.isOpen ? EMERALD : ROSE));
    doc.text(b.isOpen ? "Buka" : "Tutup", x + cols[1].width / 2, y + 4.8, {
      align: "center",
    });
    x += cols[1].width;

    // Revenue
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...INK_DARK);
    doc.text(formatExactIDR(b.revenue), x + cols[2].width - 2.2, y + 4.8, {
      align: "right",
    });
    x += cols[2].width;

    // Gross Profit
    doc.text(formatExactIDR(b.grossProfit), x + cols[3].width - 2.2, y + 4.8, {
      align: "right",
    });
    x += cols[3].width;

    // Contribution
    doc.text(
      formatPercentID(b.contributionPct),
      x + cols[4].width - 2.2,
      y + 4.8,
      { align: "right" }
    );
    x += cols[4].width;

    // Transactions
    doc.text(
      formatIntegerID(b.transactions),
      x + cols[5].width - 2.2,
      y + 4.8,
      { align: "right" }
    );
    x += cols[5].width;

    // AOV
    doc.text(formatExactIDR(b.aov), x + cols[6].width - 2.2, y + 4.8, {
      align: "right",
    });
    x += cols[6].width;

    // Growth
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...getGrowthColor(b.momGrowthPct));
    doc.text(
      getGrowthLabel(b.momGrowthPct),
      x + cols[7].width - 2.2,
      y + 4.8,
      { align: "right" }
    );

    doc.setDrawColor(...HAIRLINE_GRAY);
    doc.setLineWidth(0.2);
    doc.line(marginX, y + trH, rightEdge, y + trH);
    y += trH;
  });

  // Total Konsolidasi row (Navy)
  const totalH = 8;
  ensurePageSpace(totalH + 4);
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, totalH, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.4);

  let tx = marginX;
  doc.text("TOTAL KONSOLIDASI", tx + 2.5, y + 5.2);
  tx += cols[0].width;

  doc.text("—", tx + cols[1].width / 2, y + 5.2, { align: "center" });
  tx += cols[1].width;

  doc.text(
    formatExactIDR(metrics.totalRevenue),
    tx + cols[2].width - 2.2,
    y + 5.2,
    { align: "right" }
  );
  tx += cols[2].width;

  doc.text(
    formatExactIDR(metrics.grossProfit),
    tx + cols[3].width - 2.2,
    y + 5.2,
    { align: "right" }
  );
  tx += cols[3].width;

  doc.text("100,0%", tx + cols[4].width - 2.2, y + 5.2, { align: "right" });
  tx += cols[4].width;

  doc.text(
    formatIntegerID(metrics.totalTransactions),
    tx + cols[5].width - 2.2,
    y + 5.2,
    { align: "right" }
  );
  tx += cols[5].width;

  doc.text(
    formatExactIDR(metrics.consolidatedAov),
    tx + cols[6].width - 2.2,
    y + 5.2,
    { align: "right" }
  );
  tx += cols[6].width;

  doc.text(
    getGrowthLabel(metrics.revenueMomPct),
    tx + cols[7].width - 2.2,
    y + 5.2,
    { align: "right" }
  );

  y += totalH + 5;

  // 7. RINGKASAN EKSEKUTIF CALLOUT
  const topBranch = metrics.branches[0];
  const summaryLines: string[] = [];
  if (topBranch) {
    summaryLines.push(
      `• Kontributor pendapatan tertinggi: ${topBranch.branchName} (${formatExactIDR(topBranch.revenue)} · ${formatPercentID(topBranch.contributionPct)} dari total).`
    );
  }
  summaryLines.push(
    `• Margin laba kotor konsolidasi tercatat ${formatPercentID(metrics.grossMarginPct)} (HPP ${formatExactIDR(metrics.totalCogs)}).`
  );
  summaryLines.push(
    `• Kolom Growth mengacu pada metrik ${growthColumnLabel} (${comparisonLabel}).`
  );

  const calloutH = 8 + summaryLines.length * 4.4;
  ensurePageSpace(calloutH + 6);

  doc.setFillColor(...LIGHT_META);
  doc.setDrawColor(...BORDER_GRAY);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, y, contentWidth, calloutH, 2, 2, "FD");

  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.text("RINGKASAN EKSEKUTIF", marginX + 3.5, y + 5);

  doc.setTextColor(...INK_DARK);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.4);
  summaryLines.forEach((line, idx) => {
    doc.text(
      fitText(doc, line, contentWidth - 7),
      marginX + 3.5,
      y + 9.4 + idx * 4.3
    );
  });

  y += calloutH + 8;

  // 8. PENGESAHAN RESMI (SAK EMKM — Jeje Dian & Eka Aprilia)
  const signBlockH = 34;
  ensurePageSpace(signBlockH + 4);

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
  doc.text(`Semarang, ${printDateLabel}`, rightColCenterX, y, {
    align: "center",
  });

  y += 5;
  doc.text("Disusun oleh,", leftColCenterX, y, { align: "center" });
  doc.text("Disetujui & Disahkan oleh,", rightColCenterX, y, {
    align: "center",
  });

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
  doc.setTextColor(...MUTED);
  doc.text("Staf Akuntansi Pusat", leftColCenterX, y, { align: "center" });
  doc.text("Owner / Direktur PT HopeCare Farma Indonesia", rightColCenterX, y, {
    align: "center",
  });

  // 9. FOOTER ON EVERY PAGE
  const totalPages = doc.getNumberOfPages();
  const timestamp = new Date().toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
  });

  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...HAIRLINE_GRAY);
    doc.setLineWidth(0.2);
    doc.line(marginX, pageHeight - 11, rightEdge, pageHeight - 11);

    doc.setTextColor(...MUTED);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.2);
    doc.text(
      `Dicetak otomatis oleh Sistem HOPECARE APOTEK (IDR) • ${timestamp} WIB`,
      marginX,
      pageHeight - 6.8
    );
    doc.text(
      `Halaman ${p} / ${totalPages}`,
      rightEdge,
      pageHeight - 6.8,
      { align: "right" }
    );
  }

  const safeSlug = branchSlug
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "semua-cabang";
  const filename = `HopeCare_Overview_Pendapatan_${safeSlug}_${range}_${getTodayWibSlug()}.pdf`;
  doc.save(filename);
}
