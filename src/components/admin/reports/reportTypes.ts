export interface AccountDTO {
  id: string;
  code: string;
  name: string;
  category: "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "COGS" | "EXPENSE";
  normalBalance: "DEBIT" | "CREDIT";
}

export interface GeneralJournalEntryDTO {
  id: string;
  entryNumber: string;
  date: string;
  branchId: string;
  referenceType: string;
  referenceId?: string | null;
  description: string;
  isCorrection: boolean;
  createdBy?: string | null;
  branch: { id: string; code: string; shortName: string };
  lines: Array<{
    id: string;
    debit: number;
    credit: number;
    memo?: string | null;
    account: AccountDTO;
  }>;
}

export interface GeneralJournalResponse {
  summary: {
    entryCount: number;
    totalDebit: number;
    totalCredit: number;
    isBalanced: boolean;
  };
  entries: GeneralJournalEntryDTO[];
}

export interface GeneralLedgerResponse {
  accounts: AccountDTO[];
  account: AccountDTO | null;
  openingBalance: number;
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
  rows: Array<{
    id: string;
    journalEntryId: string;
    date: string;
    entryNumber: string;
    referenceType: string;
    referenceId?: string | null;
    isCorrection: boolean;
    branchCode: string;
    branchName: string;
    description: string;
    debit: number;
    credit: number;
    runningBalance: number;
  }>;
}

/** Ringkasan Buku Besar semua akun. Saldo = debit - kredit. */
export interface LedgerSummaryResponse {
  draftCount: number;
  accounts: Array<{
    code: string;
    name: string;
    openingBalance: number;
    totalDebit: number;
    totalCredit: number;
    closingBalance: number;
  }>;
}

export interface LedgerLineDTO {
  id: string;
  accountCode?: string;
  journalEntryId: string;
  date: string;
  entryNumber: string;
  referenceId?: string | null;
  branchName: string;
  partnerName?: string | null;
  description: string;
  debit: number;
  credit: number;
}

export interface TrialBalanceResponse {
  rows: Array<{
    accountId: string;
    code: string;
    name: string;
    category: string;
    normalBalance: string;
    totalDebit: number;
    totalCredit: number;
    endingDebit: number;
    endingCredit: number;
  }>;
  totals: {
    totalDebit: number;
    totalCredit: number;
    endingDebit: number;
    endingCredit: number;
    mutationDiff: number;
    endingDiff: number;
    isBalanced: boolean;
  };
}

export interface CashFlowResponse {
  filters: { startDate: string; endDate: string; branchId: string };
  statement: {
    operatingItems: Array<{ label: string; amount: number }>;
    investingItems: Array<{ label: string; amount: number }>;
    financingItems: Array<{ label: string; amount: number }>;
    netOperatingCash: number;
    netInvestingCash: number;
    netFinancingCash: number;
    netCashChange: number;
    openingCash: number;
    endingCash: number;
  };
}

export interface IncomeStatementResponse {
  statement: {
    salesRevenue: number;
    salesDiscount: number;
    salesReturn: number;
    netSales: number;
    cogs: number;
    grossProfit: number;
    operatingExpenses: number;
    cashVariance: number;
    totalExpenses: number;
    netProfit: number;
    grossMarginPct: number;
    netMarginPct: number;
  };
}

export interface BalanceSheetResponse {
  filters: { asOfDate: string; branchId: string };
  assets: Array<{ code: string; name: string; balance: number }>;
  liabilities: Array<{ code: string; name: string; balance: number }>;
  equityAccounts: Array<{ code: string; name: string; balance: number }>;
  currentPeriodEarnings: number;
  totals: {
    totalAssets: number;
    totalLiabilities: number;
    totalEquity: number;
    totalLiabilitiesAndEquity: number;
    difference: number;
    isBalanced: boolean;
  };
}

export interface SalesSummaryResponse {
  totals: {
    txCount: number;
    grossSales: number;
    discount: number;
    returns: number;
    netSales: number;
    estimatedGrossProfit: number;
  };
  byBranch: Array<{
    branchId: string;
    branchCode: string;
    branchName: string;
    txCount: number;
    grossSales: number;
    discount: number;
    returns: number;
    netSales: number;
    netCogs: number;
    estimatedGrossProfit: number;
  }>;
  byCashier: Array<{
    cashierName: string;
    txCount: number;
    grossSales: number;
    discount: number;
    netSales: number;
  }>;
  byPaymentMethod: Array<{
    paymentMethod: string;
    txCount: number;
    grossSales: number;
    netSales: number;
  }>;
  byClassification: Array<{
    classification: string;
    qtySold: number;
    grossSales: number;
    cogs: number;
    estimatedGrossProfit: number;
  }>;
}

export interface StockReportResponse {
  summary: {
    totalSku: number;
    totalQty: number;
    totalValuation: number;
    ledgerInventoryBalance: number;
    variance: number;
    lowStockCount: number;
  };
  rows: Array<{
    id: string;
    branchId: string;
    branchCode: string;
    branchName: string;
    productId: string;
    sku: string;
    productName: string;
    category: string;
    unit: string;
    batchNo: string;
    expiryDate: string;
    stockQty: number;
    minStockAlert: number;
    unitCost: number;
    sellPrice: number;
    valuation: number;
    isLowStock: boolean;
  }>;
}

export interface StockCardResponse {
  products: Array<{
    id: string;
    sku: string;
    name: string;
    unit: string;
    category: string;
  }>;
  product: {
    id: string;
    sku: string;
    name: string;
    unit: string;
    category: string;
  } | null;
  openingQty: number;
  closingQty: number;
  totalIn: number;
  totalOut: number;
  rows: Array<{
    id: string;
    createdAt: string;
    branchCode: string;
    branchName: string;
    type: string;
    qtyIn: number;
    qtyOut: number;
    unitCost: number;
    balanceAfter: number;
    runningQty: number;
    referenceId?: string | null;
    notes?: string | null;
  }>;
}

export interface PeriodRowDTO {
  id: string | null;
  branchId: string;
  branchCode: string;
  branchName: string;
  year: number;
  month: number;
  status: "OPEN" | "CLOSED";
  closedAt: string | null;
  closedBy: string | null;
}

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
) {
  const escapeCell = (val: string | number | null | undefined) => {
    const raw = val === null || val === undefined ? "" : String(val);
    if (/[",\n;]/.test(raw)) {
      return `"${raw.replace(/"/g, '""')}"`;
    }
    return raw;
  };

  const lines = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ];
  const blob = new Blob(["\uFEFF" + lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
