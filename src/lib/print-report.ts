export function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Dokumen A4 landscape untuk ReportPreviewModal. metaHtml, headHtml, dan bodyHtml harus sudah di-escape. */
export function buildPrintDocument({
  title,
  branchLabel,
  metaHtml,
  headHtml,
  bodyHtml,
}: {
  title: string;
  branchLabel: string;
  metaHtml: string;
  headHtml: string;
  bodyHtml: string;
}): string {
  const printedAt = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date());

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} - HopeCare Apotek</title>
  <style>
    @page { size: A4 landscape; margin: 14mm; }
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 0; font-size: 11px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    @media screen { body { background: #ffffff; padding: 28px; min-width: 860px; } }
    tr { break-inside: avoid; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0B57D0; padding-bottom: 10px; margin-bottom: 14px; }
    .brand { font-size: 16px; font-weight: 800; color: #0B57D0; }
    .sub { font-size: 11px; color: #64748b; margin-top: 2px; }
    .title { font-size: 14px; font-weight: 700; margin-bottom: 4px; }
    .meta { font-size: 11px; color: #475569; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; }
    thead th { background: #0B57D0; color: #ffffff; text-align: left; padding: 8px 10px; font-weight: 600; font-size: 11px; }
    tbody td { padding: 7px 10px; border-bottom: 1px solid #e2e8f0; }
    tr.total-row td { background: #f8fafc; font-weight: 700; border-top: 2px solid #cbd5e1; padding: 9px 10px; }
    .footer { margin-top: 16px; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">HopeCare Apotek</div>
      <div class="sub">PT HopeCare Farma Indonesia · Portal Internal</div>
    </div>
    <div style="text-align:right">
      <div class="title">${escapeHtml(title)}</div>
      <div class="sub">Toko: ${escapeHtml(branchLabel)}</div>
    </div>
  </div>
  <div class="meta">${metaHtml}</div>
  <table>
    <thead>${headHtml}</thead>
    <tbody>${bodyHtml}</tbody>
  </table>
  <div class="footer">
    <span>Dicetak dari Sistem Akuntansi &amp; Laporan HopeCare Apotek</span>
    <span>Tanggal Cetak: ${escapeHtml(printedAt)}</span>
  </div>
</body>
</html>`;
}
