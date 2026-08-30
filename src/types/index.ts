export interface Medicine {
  id: string;
  name: string;
  genericName?: string;
  category: string;
  manufacturer?: string;
  rackLocation?: string;
  minStockAlert: number;
  hsnCode?: string;
  createdAt: string;
}

export interface Batch {
  id: string;
  medicineId: string;
  batchNumber: string;
  expiryDate: string; // YYYY-MM
  quantity: number;
  purchaseRate: number;
  mrp: number;
  sellingPrice: number;
  isLegacyStock?: boolean; // Flag for unbilled/old physical stock to clear first
  createdAt: string;
}

export interface MedicineWithBatches extends Medicine {
  batches: Batch[];
  totalStock: number;
  nearestExpiry: string | null;
  minPrice: number;
  maxPrice: number;
  hasLegacyStock?: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  gstin?: string;
  address?: string;
  balanceDue: number;
  createdAt: string;
}

export interface PurchaseItem {
  id?: string;
  medicineId?: string;
  medicineName: string;
  genericName?: string;
  category?: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  freeQuantity?: number;
  purchaseRate: number;
  mrp: number;
  sellingPrice?: number;
  gstPercent: number;
  isLegacyStock?: boolean;
}

export interface Purchase {
  id: string;
  supplierId: string;
  supplierName: string;
  invoiceNumber: string;
  invoiceDate: string;
  totalAmount: number;
  paidAmount: number;
  paymentMode: 'CASH' | 'UPI' | 'BANK' | 'CREDIT';
  notes?: string;
  items: PurchaseItem[];
  createdAt: string;
}

export interface SaleItem {
  id?: string;
  medicineId: string;
  medicineName: string;
  genericName?: string;
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  unitPrice: number;
  mrp: number;
  gstPercent: number;
  discountPercent: number;
  subtotal: number;
  isLegacyStock?: boolean;
}

export interface LegacyStockStats {
  totalLegacyBatchesCount: number;
  remainingLegacyBatchesCount: number;
  totalLegacyUnits: number;
  remainingLegacyUnits: number;
  percentCleared: number;
  isAllCleared: boolean;
  clearedBatchesCount: number;
}

export interface Sale {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone?: string;
  doctorName?: string;
  totalAmount: number;
  discountAmount: number;
  netAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentMode: 'CASH' | 'UPI' | 'CARD' | 'CREDIT';
  items: SaleItem[];
  createdAt: string;
}

export interface Expense {
  id: string;
  category: string;
  amount: number;
  description?: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface CustomerPayment {
  id: string;
  customerPhone: string;
  customerName: string;
  amountPaid: number;
  paymentMode: string;
  notes?: string;
  date: string;
  createdAt: string;
}

export interface SupplierPayment {
  id: string;
  supplierId: string;
  supplierName: string;
  amountPaid: number;
  paymentMode: string;
  notes?: string;
  date: string;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  dlNumber: string; // Drug License No. (e.g. 20B/21B)
  gstin: string;
  invoiceHeader: string;
  invoiceFooter: string;
  termsConditions: string;
}
