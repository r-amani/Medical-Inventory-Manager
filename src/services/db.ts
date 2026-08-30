import {
  Medicine,
  Batch,
  MedicineWithBatches,
  Supplier,
  Purchase,
  PurchaseItem,
  Sale,
  SaleItem,
  Expense,
  CustomerPayment,
  SupplierPayment,
  StoreSettings,
} from '../types';
import {
  initialMedicines,
  initialBatches,
  initialSuppliers,
  initialExpenses,
  initialSales,
  initialStoreSettings,
} from './seedData';
import * as XLSX from 'xlsx';

const DB_KEYS = {
  MEDICINES: 'skm_medicines_v1',
  BATCHES: 'skm_batches_v1',
  SUPPLIERS: 'skm_suppliers_v1',
  PURCHASES: 'skm_purchases_v1',
  SALES: 'skm_sales_v1',
  EXPENSES: 'skm_expenses_v1',
  CUSTOMER_PAYMENTS: 'skm_customer_payments_v1',
  SUPPLIER_PAYMENTS: 'skm_supplier_payments_v1',
  SETTINGS: 'skm_settings_v1',
};

class DatabaseService {
  constructor() {
    this.initDatabase();
  }

  private initDatabase() {
    if (!localStorage.getItem(DB_KEYS.MEDICINES)) {
      localStorage.setItem(DB_KEYS.MEDICINES, JSON.stringify(initialMedicines));
    }
    if (!localStorage.getItem(DB_KEYS.BATCHES)) {
      localStorage.setItem(DB_KEYS.BATCHES, JSON.stringify(initialBatches));
    }
    if (!localStorage.getItem(DB_KEYS.SUPPLIERS)) {
      localStorage.setItem(DB_KEYS.SUPPLIERS, JSON.stringify(initialSuppliers));
    }
    if (!localStorage.getItem(DB_KEYS.PURCHASES)) {
      localStorage.setItem(DB_KEYS.PURCHASES, JSON.stringify([]));
    }
    if (!localStorage.getItem(DB_KEYS.SALES)) {
      localStorage.setItem(DB_KEYS.SALES, JSON.stringify(initialSales));
    }
    if (!localStorage.getItem(DB_KEYS.EXPENSES)) {
      localStorage.setItem(DB_KEYS.EXPENSES, JSON.stringify(initialExpenses));
    }
    if (!localStorage.getItem(DB_KEYS.CUSTOMER_PAYMENTS)) {
      localStorage.setItem(DB_KEYS.CUSTOMER_PAYMENTS, JSON.stringify([]));
    }
    if (!localStorage.getItem(DB_KEYS.SUPPLIER_PAYMENTS)) {
      localStorage.setItem(DB_KEYS.SUPPLIER_PAYMENTS, JSON.stringify([]));
    }
    if (!localStorage.getItem(DB_KEYS.SETTINGS)) {
      localStorage.setItem(DB_KEYS.SETTINGS, JSON.stringify(initialStoreSettings));
    }
  }

  private getItem<T>(key: string): T {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : ([] as unknown as T);
  }

  private setItem<T>(key: string, value: T): void {
    localStorage.setItem(key, JSON.stringify(value));
  }

  // --- MEDICINES & BATCHES ---

  public getMedicinesWithBatches(): MedicineWithBatches[] {
    const medicines = this.getItem<Medicine[]>(DB_KEYS.MEDICINES);
    const batches = this.getItem<Batch[]>(DB_KEYS.BATCHES);

    return medicines.map((med) => {
      const medBatches = batches.filter((b) => b.medicineId === med.id);
      
      // Sort batches: Prioritize Legacy/Old opening stock first (so it gets cleared first), then by FEFO (earliest expiry)
      medBatches.sort((a, b) => {
        const aLegacy = a.isLegacyStock && a.quantity > 0 ? 1 : 0;
        const bLegacy = b.isLegacyStock && b.quantity > 0 ? 1 : 0;
        if (aLegacy !== bLegacy) {
          return bLegacy - aLegacy; // Legacy stock first!
        }
        return a.expiryDate.localeCompare(b.expiryDate);
      });

      const totalStock = medBatches.reduce((sum, b) => sum + (Number(b.quantity) || 0), 0);
      const nearestExpiry = medBatches.length > 0 ? medBatches[0].expiryDate : null;
      const hasLegacyStock = medBatches.some((b) => b.isLegacyStock && b.quantity > 0);

      const prices = medBatches.map((b) => b.sellingPrice).filter((p) => p > 0);
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

      return {
        ...med,
        batches: medBatches,
        totalStock,
        nearestExpiry,
        minPrice,
        maxPrice,
        hasLegacyStock,
      };
    });
  }

  public getLegacyStockStats() {
    const batches = this.getItem<Batch[]>(DB_KEYS.BATCHES);
    const legacyBatches = batches.filter((b) => b.isLegacyStock);
    const totalLegacyBatchesCount = legacyBatches.length;
    const remainingLegacyBatches = legacyBatches.filter((b) => b.quantity > 0);
    const remainingLegacyBatchesCount = remainingLegacyBatches.length;
    const remainingLegacyUnits = remainingLegacyBatches.reduce((sum, b) => sum + b.quantity, 0);
    
    const clearedBatchesCount = totalLegacyBatchesCount - remainingLegacyBatchesCount;
    const percentCleared = totalLegacyBatchesCount > 0
      ? Math.round((clearedBatchesCount / totalLegacyBatchesCount) * 100)
      : 100;

    const isAllCleared = totalLegacyBatchesCount > 0 && remainingLegacyBatchesCount === 0;

    return {
      totalLegacyBatchesCount,
      remainingLegacyBatchesCount,
      remainingLegacyUnits,
      clearedBatchesCount,
      percentCleared,
      isAllCleared,
    };
  }

  public getMedicineById(id: string): Medicine | undefined {
    const medicines = this.getItem<Medicine[]>(DB_KEYS.MEDICINES);
    return medicines.find((m) => m.id === id);
  }

  public getBatchesForMedicine(medicineId: string): Batch[] {
    const batches = this.getItem<Batch[]>(DB_KEYS.BATCHES);
    return batches
      .filter((b) => b.medicineId === medicineId)
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  }

  public saveMedicine(medData: Partial<Medicine>): Medicine {
    const medicines = this.getItem<Medicine[]>(DB_KEYS.MEDICINES);
    if (medData.id) {
      const index = medicines.findIndex((m) => m.id === medData.id);
      if (index !== -1) {
        medicines[index] = { ...medicines[index], ...medData } as Medicine;
        this.setItem(DB_KEYS.MEDICINES, medicines);
        return medicines[index];
      }
    }
    const newMedicine: Medicine = {
      id: 'med-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      name: medData.name || 'New Medicine',
      genericName: medData.genericName || '',
      category: medData.category || 'Tablet',
      manufacturer: medData.manufacturer || '',
      rackLocation: medData.rackLocation || '',
      minStockAlert: Number(medData.minStockAlert) || 10,
      hsnCode: medData.hsnCode || '3004',
      createdAt: new Date().toISOString(),
    };
    medicines.unshift(newMedicine);
    this.setItem(DB_KEYS.MEDICINES, medicines);
    return newMedicine;
  }

  public deleteMedicine(id: string): void {
    let medicines = this.getItem<Medicine[]>(DB_KEYS.MEDICINES);
    medicines = medicines.filter((m) => m.id !== id);
    this.setItem(DB_KEYS.MEDICINES, medicines);

    // Also remove associated batches
    let batches = this.getItem<Batch[]>(DB_KEYS.BATCHES);
    batches = batches.filter((b) => b.medicineId !== id);
    this.setItem(DB_KEYS.BATCHES, batches);
  }

  public saveBatch(batchData: Partial<Batch>): Batch {
    const batches = this.getItem<Batch[]>(DB_KEYS.BATCHES);
    if (batchData.id) {
      const index = batches.findIndex((b) => b.id === batchData.id);
      if (index !== -1) {
        batches[index] = {
          ...batches[index],
          ...batchData,
          quantity: Number(batchData.quantity) || 0,
          purchaseRate: Number(batchData.purchaseRate) || 0,
          mrp: Number(batchData.mrp) || 0,
          sellingPrice: Number(batchData.sellingPrice) || 0,
          isLegacyStock: batchData.isLegacyStock !== undefined ? Boolean(batchData.isLegacyStock) : batches[index].isLegacyStock,
        };
        this.setItem(DB_KEYS.BATCHES, batches);
        return batches[index];
      }
    }
    const newBatch: Batch = {
      id: 'bat-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      medicineId: batchData.medicineId!,
      batchNumber: (batchData.batchNumber || 'BATCH01').toUpperCase().trim(),
      expiryDate: batchData.expiryDate || new Date().toISOString().slice(0, 7),
      quantity: Number(batchData.quantity) || 0,
      purchaseRate: Number(batchData.purchaseRate) || 0,
      mrp: Number(batchData.mrp) || 0,
      sellingPrice: Number(batchData.sellingPrice) || 0,
      isLegacyStock: Boolean(batchData.isLegacyStock),
      createdAt: new Date().toISOString(),
    };
    batches.push(newBatch);
    this.setItem(DB_KEYS.BATCHES, batches);
    return newBatch;
  }

  public adjustBatchStock(batchId: string, quantityChange: number): void {
    const batches = this.getItem<Batch[]>(DB_KEYS.BATCHES);
    const batch = batches.find((b) => b.id === batchId);
    if (batch) {
      batch.quantity = Math.max(0, batch.quantity + quantityChange);
      this.setItem(DB_KEYS.BATCHES, batches);
    }
  }

  public deleteBatch(batchId: string): void {
    let batches = this.getItem<Batch[]>(DB_KEYS.BATCHES);
    batches = batches.filter((b) => b.id !== batchId);
    this.setItem(DB_KEYS.BATCHES, batches);
  }

  // --- SUPPLIERS & PURCHASES ---

  public getSuppliers(): Supplier[] {
    return this.getItem<Supplier[]>(DB_KEYS.SUPPLIERS);
  }

  public saveSupplier(supplierData: Partial<Supplier>): Supplier {
    const suppliers = this.getItem<Supplier[]>(DB_KEYS.SUPPLIERS);
    if (supplierData.id) {
      const idx = suppliers.findIndex((s) => s.id === supplierData.id);
      if (idx !== -1) {
        suppliers[idx] = { ...suppliers[idx], ...supplierData };
        this.setItem(DB_KEYS.SUPPLIERS, suppliers);
        return suppliers[idx];
      }
    }
    const newSupplier: Supplier = {
      id: 'sup-' + Date.now(),
      name: supplierData.name || 'New Supplier',
      contactPerson: supplierData.contactPerson || '',
      phone: supplierData.phone || '',
      gstin: supplierData.gstin || '',
      address: supplierData.address || '',
      balanceDue: Number(supplierData.balanceDue) || 0,
      createdAt: new Date().toISOString(),
    };
    suppliers.unshift(newSupplier);
    this.setItem(DB_KEYS.SUPPLIERS, suppliers);
    return newSupplier;
  }

  public getPurchases(): Purchase[] {
    return this.getItem<Purchase[]>(DB_KEYS.PURCHASES);
  }

  public recordPurchase(purchaseData: {
    supplierId: string;
    invoiceNumber: string;
    invoiceDate: string;
    paidAmount: number;
    paymentMode: 'CASH' | 'UPI' | 'BANK' | 'CREDIT';
    notes?: string;
    items: PurchaseItem[];
  }): Purchase {
    const suppliers = this.getItem<Supplier[]>(DB_KEYS.SUPPLIERS);
    const supplier = suppliers.find((s) => s.id === purchaseData.supplierId);
    const supplierName = supplier ? supplier.name : 'Direct Supplier';

    // Calculate total
    let totalAmount = 0;
    for (const item of purchaseData.items) {
      const itemSubtotal = item.quantity * item.purchaseRate;
      const gstAmount = (itemSubtotal * (item.gstPercent || 0)) / 100;
      totalAmount += itemSubtotal + gstAmount;
    }

    const purchase: Purchase = {
      id: 'pur-' + Date.now(),
      supplierId: purchaseData.supplierId,
      supplierName,
      invoiceNumber: purchaseData.invoiceNumber,
      invoiceDate: purchaseData.invoiceDate,
      totalAmount: Math.round(totalAmount * 100) / 100,
      paidAmount: purchaseData.paidAmount,
      paymentMode: purchaseData.paymentMode,
      notes: purchaseData.notes,
      items: purchaseData.items,
      createdAt: new Date().toISOString(),
    };

    // 1. Save purchase bill
    const purchases = this.getItem<Purchase[]>(DB_KEYS.PURCHASES);
    purchases.unshift(purchase);
    this.setItem(DB_KEYS.PURCHASES, purchases);

    // 2. Atomic Inventory Batch Inward
    for (const item of purchaseData.items) {
      let medId = item.medicineId;
      if (!medId) {
        // Find existing medicine by name or create new
        const meds = this.getItem<Medicine[]>(DB_KEYS.MEDICINES);
        const existingMed = meds.find(
          (m) => m.name.toLowerCase().trim() === item.medicineName.toLowerCase().trim()
        );
        if (existingMed) {
          medId = existingMed.id;
        } else {
          const newMed = this.saveMedicine({
            name: item.medicineName,
            genericName: item.genericName || '',
            category: item.category || 'Tablet',
          });
          medId = newMed.id;
        }
      }

      // Check if batch already exists for this medicine
      const batches = this.getItem<Batch[]>(DB_KEYS.BATCHES);
      const existingBatch = batches.find(
        (b) =>
          b.medicineId === medId &&
          b.batchNumber.toLowerCase().trim() === item.batchNumber.toLowerCase().trim()
      );

      const totalInwardQty = Number(item.quantity) + (Number(item.freeQuantity) || 0);

      if (existingBatch) {
        existingBatch.quantity += totalInwardQty;
        existingBatch.purchaseRate = item.purchaseRate;
        existingBatch.mrp = item.mrp;
        existingBatch.sellingPrice = item.sellingPrice || item.mrp;
        existingBatch.expiryDate = item.expiryDate;
        this.setItem(DB_KEYS.BATCHES, batches);
      } else {
        this.saveBatch({
          medicineId: medId,
          batchNumber: item.batchNumber,
          expiryDate: item.expiryDate,
          quantity: totalInwardQty,
          purchaseRate: item.purchaseRate,
          mrp: item.mrp,
          sellingPrice: item.sellingPrice || item.mrp,
        });
      }
    }

    // 3. Update Supplier Balance Due
    const unpaidAmount = Math.max(0, purchase.totalAmount - purchase.paidAmount);
    if (supplier && unpaidAmount > 0) {
      supplier.balanceDue = (supplier.balanceDue || 0) + unpaidAmount;
      this.setItem(DB_KEYS.SUPPLIERS, suppliers);
    }

    return purchase;
  }

  // --- SALES & POS BILLING ---

  public getSales(): Sale[] {
    return this.getItem<Sale[]>(DB_KEYS.SALES);
  }

  public getNextInvoiceNumber(): string {
    const sales = this.getItem<Sale[]>(DB_KEYS.SALES);
    const count = sales.length + 1;
    const year = new Date().getFullYear();
    return `INV-${year}-${count.toString().padStart(4, '0')}`;
  }

  public recordSale(saleData: {
    customerName: string;
    customerPhone?: string;
    doctorName?: string;
    discountAmount: number;
    paidAmount: number;
    paymentMode: 'CASH' | 'UPI' | 'CARD' | 'CREDIT';
    items: SaleItem[];
  }): Sale {
    let grossTotal = 0;
    for (const item of saleData.items) {
      grossTotal += item.subtotal;
    }
    const netAmount = Math.max(0, grossTotal - (saleData.discountAmount || 0));
    const paidAmount = Number(saleData.paidAmount) || 0;
    const balanceDue = Math.max(0, netAmount - paidAmount);

    const sale: Sale = {
      id: 'sale-' + Date.now(),
      invoiceNumber: this.getNextInvoiceNumber(),
      customerName: saleData.customerName.trim() || 'Cash Customer',
      customerPhone: saleData.customerPhone?.trim() || '',
      doctorName: saleData.doctorName?.trim() || '',
      totalAmount: Math.round(grossTotal * 100) / 100,
      discountAmount: Math.round((saleData.discountAmount || 0) * 100) / 100,
      netAmount: Math.round(netAmount * 100) / 100,
      paidAmount: Math.round(paidAmount * 100) / 100,
      balanceDue: Math.round(balanceDue * 100) / 100,
      paymentMode: saleData.paymentMode,
      items: saleData.items,
      createdAt: new Date().toISOString(),
    };

    // 1. Atomic Stock Deduction from Batches
    const batches = this.getItem<Batch[]>(DB_KEYS.BATCHES);
    for (const item of sale.items) {
      const batch = batches.find((b) => b.id === item.batchId);
      if (batch) {
        batch.quantity = Math.max(0, batch.quantity - item.quantity);
      }
    }
    this.setItem(DB_KEYS.BATCHES, batches);

    // 2. Save Sale Record
    const sales = this.getItem<Sale[]>(DB_KEYS.SALES);
    sales.unshift(sale);
    this.setItem(DB_KEYS.SALES, sales);

    return sale;
  }

  // --- EXPENSES & LEDGERS ---

  public getExpenses(): Expense[] {
    return this.getItem<Expense[]>(DB_KEYS.EXPENSES);
  }

  public saveExpense(expenseData: Partial<Expense>): Expense {
    const expenses = this.getItem<Expense[]>(DB_KEYS.EXPENSES);
    const newExpense: Expense = {
      id: 'exp-' + Date.now(),
      category: expenseData.category || 'Miscellaneous',
      amount: Number(expenseData.amount) || 0,
      description: expenseData.description || '',
      date: expenseData.date || new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
    };
    expenses.unshift(newExpense);
    this.setItem(DB_KEYS.EXPENSES, expenses);
    return newExpense;
  }

  public deleteExpense(id: string): void {
    let expenses = this.getItem<Expense[]>(DB_KEYS.EXPENSES);
    expenses = expenses.filter((e) => e.id !== id);
    this.setItem(DB_KEYS.EXPENSES, expenses);
  }

  // Customer Khata / Debt Payments
  public getCustomerPayments(): CustomerPayment[] {
    return this.getItem<CustomerPayment[]>(DB_KEYS.CUSTOMER_PAYMENTS);
  }

  public recordCustomerPayment(payment: {
    customerPhone: string;
    customerName: string;
    amountPaid: number;
    paymentMode: string;
    notes?: string;
  }): CustomerPayment {
    const payments = this.getItem<CustomerPayment[]>(DB_KEYS.CUSTOMER_PAYMENTS);
    const newPayment: CustomerPayment = {
      id: 'cpay-' + Date.now(),
      customerPhone: payment.customerPhone,
      customerName: payment.customerName,
      amountPaid: Number(payment.amountPaid) || 0,
      paymentMode: payment.paymentMode || 'CASH',
      notes: payment.notes || '',
      date: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
    };
    payments.unshift(newPayment);
    this.setItem(DB_KEYS.CUSTOMER_PAYMENTS, payments);

    // Reduce balance on past sales for this customer
    let remainingSettlement = newPayment.amountPaid;
    const sales = this.getItem<Sale[]>(DB_KEYS.SALES);
    for (const s of sales) {
      if (s.customerPhone === payment.customerPhone && s.balanceDue > 0 && remainingSettlement > 0) {
        const settle = Math.min(s.balanceDue, remainingSettlement);
        s.paidAmount += settle;
        s.balanceDue -= settle;
        remainingSettlement -= settle;
      }
    }
    this.setItem(DB_KEYS.SALES, sales);

    return newPayment;
  }

  // Supplier Payments
  public getSupplierPayments(): SupplierPayment[] {
    return this.getItem<SupplierPayment[]>(DB_KEYS.SUPPLIER_PAYMENTS);
  }

  public recordSupplierPayment(payment: {
    supplierId: string;
    supplierName: string;
    amountPaid: number;
    paymentMode: string;
    notes?: string;
  }): SupplierPayment {
    const payments = this.getItem<SupplierPayment[]>(DB_KEYS.SUPPLIER_PAYMENTS);
    const newPayment: SupplierPayment = {
      id: 'spay-' + Date.now(),
      supplierId: payment.supplierId,
      supplierName: payment.supplierName,
      amountPaid: Number(payment.amountPaid) || 0,
      paymentMode: payment.paymentMode || 'CASH',
      notes: payment.notes || '',
      date: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
    };
    payments.unshift(newPayment);
    this.setItem(DB_KEYS.SUPPLIER_PAYMENTS, payments);

    // Update supplier balance
    const suppliers = this.getItem<Supplier[]>(DB_KEYS.SUPPLIERS);
    const sup = suppliers.find((s) => s.id === payment.supplierId);
    if (sup) {
      sup.balanceDue = Math.max(0, (sup.balanceDue || 0) - newPayment.amountPaid);
      this.setItem(DB_KEYS.SUPPLIERS, suppliers);
    }

    return newPayment;
  }

  // Store Settings
  public getStoreSettings(): StoreSettings {
    const data = localStorage.getItem(DB_KEYS.SETTINGS);
    return data ? JSON.parse(data) : initialStoreSettings;
  }

  public saveStoreSettings(settings: StoreSettings): void {
    this.setItem(DB_KEYS.SETTINGS, settings);
  }

  // --- 1-CLICK BACKUP & RESTORE ---

  public exportFullBackupJSON(): string {
    const backup = {
      version: '1.0',
      timestamp: new Date().toISOString(),
      medicines: this.getItem(DB_KEYS.MEDICINES),
      batches: this.getItem(DB_KEYS.BATCHES),
      suppliers: this.getItem(DB_KEYS.SUPPLIERS),
      purchases: this.getItem(DB_KEYS.PURCHASES),
      sales: this.getItem(DB_KEYS.SALES),
      expenses: this.getItem(DB_KEYS.EXPENSES),
      customerPayments: this.getItem(DB_KEYS.CUSTOMER_PAYMENTS),
      supplierPayments: this.getItem(DB_KEYS.SUPPLIER_PAYMENTS),
      settings: this.getItem(DB_KEYS.SETTINGS),
    };
    return JSON.stringify(backup, null, 2);
  }

  public restoreBackupJSON(jsonString: string): boolean {
    try {
      const data = JSON.parse(jsonString);
      if (!data.medicines || !data.batches) {
        throw new Error('Invalid backup file structure.');
      }
      if (data.medicines) this.setItem(DB_KEYS.MEDICINES, data.medicines);
      if (data.batches) this.setItem(DB_KEYS.BATCHES, data.batches);
      if (data.suppliers) this.setItem(DB_KEYS.SUPPLIERS, data.suppliers);
      if (data.purchases) this.setItem(DB_KEYS.PURCHASES, data.purchases);
      if (data.sales) this.setItem(DB_KEYS.SALES, data.sales);
      if (data.expenses) this.setItem(DB_KEYS.EXPENSES, data.expenses);
      if (data.customerPayments) this.setItem(DB_KEYS.CUSTOMER_PAYMENTS, data.customerPayments);
      if (data.supplierPayments) this.setItem(DB_KEYS.SUPPLIER_PAYMENTS, data.supplierPayments);
      if (data.settings) this.setItem(DB_KEYS.SETTINGS, data.settings);
      return true;
    } catch (err) {
      console.error('Failed to restore backup', err);
      return false;
    }
  }

  // --- EXCEL IMPORT & EXPORT FOR MEDICINES ---

  public exportInventoryToExcel(): void {
    const meds = this.getMedicinesWithBatches();
    const rows: any[] = [];

    meds.forEach((m) => {
      if (m.batches.length === 0) {
        rows.push({
          'Medicine Name': m.name,
          'Generic / Composition': m.genericName || '',
          Category: m.category,
          Manufacturer: m.manufacturer || '',
          'Rack / Location': m.rackLocation || '',
          'HSN Code': m.hsnCode || '3004',
          'Min Stock Alert': m.minStockAlert,
          'Batch Number': '',
          'Expiry Date (YYYY-MM)': '',
          'In-Stock Quantity': 0,
          'Purchase Rate (Rs)': 0,
          'MRP (Rs)': 0,
          'Selling Price (Rs)': 0,
        });
      } else {
        m.batches.forEach((b) => {
          rows.push({
            'Medicine Name': m.name,
            'Generic / Composition': m.genericName || '',
            Category: m.category,
            Manufacturer: m.manufacturer || '',
            'Rack / Location': m.rackLocation || '',
            'HSN Code': m.hsnCode || '3004',
            'Min Stock Alert': m.minStockAlert,
            'Batch Number': b.batchNumber,
            'Expiry Date (YYYY-MM)': b.expiryDate,
            'In-Stock Quantity': b.quantity,
            'Purchase Rate (Rs)': b.purchaseRate,
            'MRP (Rs)': b.mrp,
            'Selling Price (Rs)': b.sellingPrice,
            'Old Opening Stock (Y/N)': b.isLegacyStock ? 'YES' : 'NO',
          });
        });
      }
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Stock Inventory');
    XLSX.writeFile(workbook, `SKM_Inventory_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  public generateSampleExcelTemplate(): void {
    const templateRows = [
      {
        'Medicine Name': 'Paracetamol 500mg',
        'Generic / Composition': 'Paracetamol 500mg',
        Category: 'Tablet',
        Manufacturer: 'Cipla Ltd',
        'Rack / Location': 'Rack A-1',
        'HSN Code': '30049060',
        'Min Stock Alert': 50,
        'Batch Number': 'PAR2026A',
        'Expiry Date (YYYY-MM)': '2028-06',
        'In-Stock Quantity': 100,
        'Purchase Rate (Rs)': 12.50,
        'MRP (Rs)': 20.00,
        'Selling Price (Rs)': 19.00,
        'Old Opening Stock (Y/N)': 'YES',
      },
      {
        'Medicine Name': 'Amoxyclav 625',
        'Generic / Composition': 'Amoxicillin + Clavulanic Acid',
        Category: 'Tablet',
        Manufacturer: 'Alkem',
        'Rack / Location': 'Rack B-2',
        'HSN Code': '30041010',
        'Min Stock Alert': 20,
        'Batch Number': 'AC62501',
        'Expiry Date (YYYY-MM)': '2027-10',
        'In-Stock Quantity': 40,
        'Purchase Rate (Rs)': 130.00,
        'MRP (Rs)': 185.00,
        'Selling Price (Rs)': 180.00,
        'Old Opening Stock (Y/N)': 'YES',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Medicine Template');
    XLSX.writeFile(workbook, 'SKM_Medicine_Import_Template.xlsx');
  }

  public importInventoryFromExcel(fileData: ArrayBuffer, markAsLegacy: boolean = true): { importedCount: number; errorCount: number } {
    const workbook = XLSX.read(fileData, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json<any>(worksheet);

    let importedCount = 0;
    let errorCount = 0;

    jsonData.forEach((row) => {
      const name = row['Medicine Name'] || row['medicine_name'] || row['Name'] || row['name'];
      if (!name) {
        errorCount++;
        return;
      }

      const generic = row['Generic / Composition'] || row['generic_name'] || row['Generic'] || '';
      const category = row['Category'] || row['category'] || 'Tablet';
      const manufacturer = row['Manufacturer'] || row['manufacturer'] || '';
      const rack = row['Rack / Location'] || row['rack_location'] || row['Rack'] || '';
      const hsn = String(row['HSN Code'] || row['hsn_code'] || '3004');
      const minStock = Number(row['Min Stock Alert'] || row['min_stock'] || 10);

      // Batch columns
      const batchNo = String(row['Batch Number'] || row['batch_number'] || row['Batch'] || 'DEFAULT').trim();
      let expiry = String(row['Expiry Date (YYYY-MM)'] || row['expiry_date'] || row['Expiry'] || '2028-12').trim();
      if (expiry.length === 5 && expiry.includes('/')) {
        // MM/YY -> YYYY-MM
        const [mm, yy] = expiry.split('/');
        expiry = `20${yy}-${mm.padStart(2, '0')}`;
      }

      const qty = Number(row['In-Stock Quantity'] || row['quantity'] || row['Qty'] || 0);
      const purchaseRate = Number(row['Purchase Rate (Rs)'] || row['purchase_rate'] || 0);
      const mrp = Number(row['MRP (Rs)'] || row['mrp'] || 0);
      const sellingPrice = Number(row['Selling Price (Rs)'] || row['selling_price'] || mrp);

      const legacyVal = row['Old Opening Stock (Y/N)'] || row['Is Legacy'] || row['is_legacy'];
      const rowIsLegacy = legacyVal !== undefined ? (String(legacyVal).toUpperCase().startsWith('Y') || legacyVal === true || legacyVal === 1) : markAsLegacy;

      // Check if medicine already exists
      const medicines = this.getItem<Medicine[]>(DB_KEYS.MEDICINES);
      let med = medicines.find((m) => m.name.toLowerCase().trim() === String(name).toLowerCase().trim());

      if (!med) {
        med = this.saveMedicine({
          name: String(name).trim(),
          genericName: String(generic).trim(),
          category: String(category).trim(),
          manufacturer: String(manufacturer).trim(),
          rackLocation: String(rack).trim(),
          hsnCode: hsn,
          minStockAlert: minStock,
        });
      }

      if (batchNo && batchNo !== 'DEFAULT') {
        const batches = this.getItem<Batch[]>(DB_KEYS.BATCHES);
        const existingBatch = batches.find(
          (b) => b.medicineId === med!.id && b.batchNumber.toLowerCase().trim() === batchNo.toLowerCase().trim()
        );
        if (existingBatch) {
          existingBatch.quantity += qty;
          existingBatch.purchaseRate = purchaseRate || existingBatch.purchaseRate;
          existingBatch.mrp = mrp || existingBatch.mrp;
          existingBatch.sellingPrice = sellingPrice || existingBatch.sellingPrice;
          existingBatch.isLegacyStock = rowIsLegacy;
          this.setItem(DB_KEYS.BATCHES, batches);
        } else {
          this.saveBatch({
            medicineId: med.id,
            batchNumber: batchNo,
            expiryDate: expiry,
            quantity: qty,
            purchaseRate,
            mrp,
            sellingPrice,
            isLegacyStock: rowIsLegacy,
          });
        }
      }

      importedCount++;
    });

    return { importedCount, errorCount };
  }
}

export const db = new DatabaseService();
