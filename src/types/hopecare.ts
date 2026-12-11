export type UserRole = "customer" | "pharmacist" | "cashier_admin" | "super_admin";

export interface AuthUserDTO {
  id: string;
  name: string;
  email: string;
  phone: string | null;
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
  phone: string;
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
}
