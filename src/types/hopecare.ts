export type UserRole =
  | "customer"
  | "pharmacist"
  | "cashier_admin"
  | "accounting_staff"
  | "super_admin";

export type AccountCategory =
  | "ASET"
  | "KEWAJIBAN"
  | "EKUITAS"
  | "PENDAPATAN"
  | "BEBAN"
  | "ASSET"
  | "LIABILITY"
  | "EQUITY"
  | "REVENUE"
  | "COGS"
  | "EXPENSE";

export type NormalBalance = "DEBIT" | "CREDIT";

export type JournalReferenceType =
  | "OPENING"
  | "SALE"
  | "RETURN"
  | "RESTOCK"
  | "VENDOR_REFUND"
  | "SHIFT_VARIANCE"
  | "EXPENSE"
  | "CREDIT_PAYMENT"
  | "CORRECTION";

export type StockMovementType =
  | "OPENING"
  | "SALE"
  | "RESTOCK"
  | "RETURN"
  | "ADJUSTMENT";

export type PointLedgerType = "EARN" | "REDEEM";
export type ShiftStatus = "OPEN" | "CLOSED";
export type ReceivableStatus = "UNPAID" | "PARTIAL" | "PAID";
export type AccountingPeriodStatus = "OPEN" | "CLOSED";

export interface AuthUserDTO {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl?: string | null;
  authProvider?: string;
  hasPassword?: boolean;
  role: UserRole;
  branchId: string | null;
  branch: {
    id: string;
    code: string;
    name: string;
    shortName: string;
  } | null;
}

export interface BranchDTO {
  id: string;
  code: string;
  name: string;
  shortName: string;
  address: string;
  city?: string;
  phone: string;
  whatsapp?: string;
  operationalHours?: string;
  mapsUrl?: string;
  mapsEmbedUrl?: string | null;
  siaNumber: string;
  pharmacistName: string;
  sipaNumber: string;
  openTime: string;
  closeTime: string;
  isCurrentlyOpen: boolean;
}

export interface CatalogProductDTO {
  id: string;
  sku: string;
  name: string;
  brand: string;
  unit: string;
  category: string;
  drugClassification: "bebas" | "bebas_terbatas" | "keras";
  activeIngredient?: string | null;
  indication: string;
  symptomTags: string[];
  imageUrl: string | null;
  inventoryId: string;
  batchNo: string;
  expiredDate: string;
  stockQty: number;
  minStockAlert: number;
  buyPriceHpp?: number;
  sellPrice: number;
  isLowStock: boolean;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  brand: string;
  unit: string;
  drugClassification: "bebas" | "bebas_terbatas" | "keras";
  imageUrl?: string | null;
  sellPrice: number;
  buyPriceHpp?: number;
  stockQty: number;
  qty: number;
  isRxApproved?: boolean;
  consultationId?: string;
  dosageInstruction?: string | null;
}

export interface AccountDTO {
  id: string;
  code: string;
  name: string;
  category: AccountCategory;
  normalBalance: NormalBalance;
}

export interface JournalLineDTO {
  id: string;
  journalEntryId: string;
  accountId: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  memo?: string | null;
}

export interface JournalEntryDTO {
  id: string;
  entryNumber: string;
  date: string;
  branchId: string;
  referenceType: JournalReferenceType;
  referenceId?: string | null;
  description: string;
  isCorrection: boolean;
  createdBy?: string | null;
  lines: JournalLineDTO[];
}

export interface StockMovementDTO {
  id: string;
  branchId: string;
  productId: string;
  type: StockMovementType;
  qtyIn: number;
  qtyOut: number;
  unitCost: number;
  balanceAfter: number;
  referenceId?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface MemberDTO {
  id: string;
  phone: string;
  name: string;
  points: number;
}

export interface CashierShiftDTO {
  id: string;
  branchId: string;
  cashierName: string;
  openedAt: string;
  closedAt?: string | null;
  openingCash: number;
  expectedCash: number;
  actualCash?: number | null;
  variance: number;
  status: ShiftStatus;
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
  status: ReceivableStatus;
}

export interface AccountingPeriodDTO {
  id: string;
  year: number;
  month: number;
  branchId: string;
  status: AccountingPeriodStatus;
  closedAt?: string | null;
  closedBy?: string | null;
}
