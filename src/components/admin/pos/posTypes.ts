import type { CatalogProductDTO } from "@/types/hopecare";

export const DOSAGE_PRESETS = [
  "3x1 sesudah makan",
  "2x1 sesudah makan",
  "1x1 malam hari",
  "3x1 sebelum makan",
  "1x1 pagi hari",
  "Bila perlu (maks. 3x1)",
] as const;

export interface PosCartItem {
  product: CatalogProductDTO;
  qty: number;
  dosageInstruction: string;
}

export interface TransactionItemDTO {
  id: string;
  productId: string;
  productName: string;
  unit: string;
  qty: number;
  unitSellPrice: number;
  lineTotalSales: number;
  dosageInstruction?: string | null;
}

export interface SalesReturnItemDTO {
  id: string;
  transactionItemId: string;
  productId: string;
  qty: number;
  unitRefundPrice: number;
  lineRefundAmount: number;
}

export interface SalesReturnDTO {
  id: string;
  transactionId: string;
  reason: string;
  returnNetAmount: number;
  taxReversed: number;
  refundAmount: number;
  createdBy?: string | null;
  createdAt: string;
  items: SalesReturnItemDTO[];
}

export interface MemberDTO {
  id: string;
  phone: string;
  name: string;
  points: number;
}

export interface TransactionDTO {
  id: string;
  invoiceNumber: string;
  branchId: string;
  customerName: string;
  cashierName?: string | null;
  customerPhone?: string | null;
  deliveryAddress?: string | null;
  shippingAddress?: string | null;
  clinicalNotes?: string | null;
  channel: string;
  deliveryMethod: string;
  paymentMethod: string;
  subtotal: number;
  discount: number;
  discountAmount?: number;
  taxAmount?: number;
  shippingFee: number;
  packagingFee: number;
  totalSales: number;
  totalAmount?: number;
  cashReceived?: number | null;
  changeAmount?: number | null;
  status: string;
  createdAt: string;
  branch?: {
    id: string;
    code: string;
    shortName: string;
    name: string;
    address: string;
    phone?: string;
    whatsapp?: string;
    siaNumber?: string;
    pharmacistName?: string;
  };
  member?: MemberDTO | null;
  receivable?: {
    id: string;
    clientName: string;
    clientContact?: string | null;
    dueDate: string;
    totalAmount: number;
    paidAmount: number;
    status: string;
  } | null;
  salesReturns?: SalesReturnDTO[];
  items: TransactionItemDTO[];
}

export interface ShiftDTO {
  id: string;
  branchId: string;
  cashierName: string;
  openedAt: string;
  closedAt?: string | null;
  openingCash: number;
  expectedCash: number;
  actualCash?: number | null;
  variance?: number | null;
  status: "OPEN" | "CLOSED";
  notes?: string | null;
}

export interface ShiftBreakdownDTO {
  openingCash: number;
  cashSales: number;
  cashReturns: number;
  cashReceivablePayments: number;
  cashRestocks?: number;
  cashCancellations?: number;
  expectedCash: number;
}

export interface ReceivablePaymentDTO {
  id: string;
  amount: number;
  paymentMethod: string;
  paidAt: string;
  notes?: string | null;
}

export interface ReceivableDTO {
  id: string;
  transactionId: string;
  branchId: string;
  clientName: string;
  clientContact?: string | null;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: "UNPAID" | "PARTIAL" | "PAID";
  daysElapsed: number;
  agingBucket: "0-30 hari" | "31-60 hari" | ">60 hari";
  createdAt: string;
  transaction?: {
    id: string;
    invoiceNumber: string;
    createdAt: string;
    customerName: string;
  };
  payments: ReceivablePaymentDTO[];
}

export interface AlternativeProductDTO {
  id: string;
  sku: string;
  name: string;
  brand: string;
  unit: string;
  activeIngredient: string | null;
  drugClassification: "bebas" | "bebas_terbatas" | "keras";
  imageUrl?: string | null;
  sellPrice: number;
  stockQty: number;
  priceDiff: number;
}

export interface JournalEntryDetailDTO {
  id: string;
  entryNumber: string;
  date: string;
  referenceType: string;
  description: string;
  isCorrection: boolean;
  createdBy?: string | null;
  lines: Array<{
    id: string;
    debit: number;
    credit: number;
    memo?: string | null;
    accountCode?: string;
    accountName?: string;
    account?: {
      code: string;
      name: string;
      category?: string;
    };
  }>;
}
