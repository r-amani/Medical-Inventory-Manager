import React, { useState, useEffect } from 'react';
import { Supplier, Purchase, PurchaseItem, MedicineWithBatches } from '../types';
import { db } from '../services/db';
import {
  Truck,
  Plus,
  Search,
  ShoppingCart,
  Calendar,
  FileText,
  UserCheck,
  CheckCircle2,
  Trash2,
  X,
  CreditCard,
  Building,
  DollarSign,
  AlertCircle,
  Eye,
} from 'lucide-react';

export const PurchasesPage: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<'inward' | 'history' | 'suppliers'>('inward');
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [medicines, setMedicines] = useState<MedicineWithBatches[]>([]);

  // Selected Purchase for Detail Modal
  const [viewingPurchase, setViewingPurchase] = useState<Purchase | null>(null);

  // Supplier Add Modal
  const [isAddSupplierModalOpen, setIsAddSupplierModalOpen] = useState(false);
  const [supplierFormData, setSupplierFormData] = useState({
    name: '',
    contactPerson: '',
    phone: '',
    gstin: '',
    address: '',
    balanceDue: 0,
  });

  // Purchase Inward Form State
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'BANK' | 'CREDIT'>('CASH');
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [purchaseNotes, setPurchaseNotes] = useState('');

  // Dynamic Line Items
  const [items, setItems] = useState<PurchaseItem[]>([
    {
      medicineName: '',
      genericName: '',
      category: 'Tablet',
      batchNumber: '',
      expiryDate: '',
      quantity: 10,
      freeQuantity: 0,
      purchaseRate: 0,
      mrp: 0,
      sellingPrice: 0,
      gstPercent: 12,
    },
  ]);

  const [inwardMessage, setInwardMessage] = useState<string | null>(null);

  const loadData = () => {
    setSuppliers(db.getSuppliers());
    setPurchases(db.getPurchases());
    setMedicines(db.getMedicinesWithBatches());
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (suppliers.length > 0 && !selectedSupplierId) {
      setSelectedSupplierId(suppliers[0].id);
    }
  }, [suppliers]);

  // Handle item change
  const handleItemChange = (index: number, field: keyof PurchaseItem, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };

    // Auto-fill medicine details if existing medicine name matches
    if (field === 'medicineName') {
      const match = medicines.find((m) => m.name.toLowerCase() === String(value).toLowerCase());
      if (match) {
        updated[index].medicineId = match.id;
        updated[index].genericName = match.genericName || '';
        updated[index].category = match.category || 'Tablet';
      }
    }

    if (field === 'mrp' && (!updated[index].sellingPrice || updated[index].sellingPrice === 0)) {
      updated[index].sellingPrice = Number(value);
    }

    setItems(updated);
  };

  const handleAddItemRow = () => {
    setItems([
      ...items,
      {
        medicineName: '',
        genericName: '',
        category: 'Tablet',
        batchNumber: '',
        expiryDate: '',
        quantity: 10,
        freeQuantity: 0,
        purchaseRate: 0,
        mrp: 0,
        sellingPrice: 0,
        gstPercent: 12,
      },
    ]);
  };

  const handleRemoveItemRow = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  // Calculate totals
  let grossSubtotal = 0;
  let totalGstAmount = 0;
  items.forEach((item) => {
    const lineTotal = (Number(item.quantity) || 0) * (Number(item.purchaseRate) || 0);
    const gstVal = (lineTotal * (Number(item.gstPercent) || 0)) / 100;
    grossSubtotal += lineTotal;
    totalGstAmount += gstVal;
  });
  const netInvoiceTotal = Math.round((grossSubtotal + totalGstAmount) * 100) / 100;

  const handleSavePurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplierId) {
      alert('Please select a supplier');
      return;
    }
    if (!invoiceNumber.trim()) {
      alert('Please enter supplier invoice number');
      return;
    }
    const validItems = items.filter((it) => it.medicineName.trim() && it.batchNumber.trim() && it.expiryDate.trim());
    if (validItems.length === 0) {
      alert('Please add at least one valid item with Medicine Name, Batch No, and Expiry Date');
      return;
    }

    db.recordPurchase({
      supplierId: selectedSupplierId,
      invoiceNumber,
      invoiceDate,
      paidAmount: paymentMode === 'CREDIT' ? 0 : paidAmount || netInvoiceTotal,
      paymentMode,
      notes: purchaseNotes,
      items: validItems,
    });

    setInwardMessage(`Purchase invoice ${invoiceNumber} logged & stock updated!`);
    loadData();

    // Reset form
    setInvoiceNumber('');
    setPurchaseNotes('');
    setItems([
      {
        medicineName: '',
        genericName: '',
        category: 'Tablet',
        batchNumber: '',
        expiryDate: '',
        quantity: 10,
        freeQuantity: 0,
        purchaseRate: 0,
        mrp: 0,
        sellingPrice: 0,
        gstPercent: 12,
      },
    ]);

    setTimeout(() => {
      setInwardMessage(null);
    }, 5000);
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierFormData.name.trim()) return;

    db.saveSupplier(supplierFormData);
    setIsAddSupplierModalOpen(false);
    setSupplierFormData({
      name: '',
      contactPerson: '',
      phone: '',
      gstin: '',
      address: '',
      balanceDue: 0,
    });
    loadData();
  };

  return (
    <div className="space-y-6">
      
      {/* Sub Tabs */}
      <div className="flex items-center space-x-2 border-b border-slate-700 pb-3">
        <button
          onClick={() => setActiveSubTab('inward')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeSubTab === 'inward'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <ShoppingCart className="w-4 h-4" />
          <span>New Purchase Inward (Stock Entry)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('history')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeSubTab === 'history'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Purchase History & Bills ({purchases.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('suppliers')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeSubTab === 'suppliers'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Building className="w-4 h-4" />
          <span>Distributors / Suppliers ({suppliers.length})</span>
        </button>
      </div>

      {inwardMessage && (
        <div className="p-4 bg-emerald-500/20 border border-emerald-500 text-emerald-300 rounded-xl text-sm flex items-center space-x-3 shadow-lg">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{inwardMessage}</span>
        </div>
      )}

      {/* --- SUBTAB 1: NEW PURCHASE INWARD ENTRY --- */}
      {activeSubTab === 'inward' && (
        <form onSubmit={handleSavePurchase} className="space-y-6">
          
          {/* Header Card */}
          <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Truck className="w-5 h-5 text-emerald-400" />
              <span>Supplier & Invoice Details</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              
              {/* Supplier Select */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-300 uppercase">
                    Distributor / Supplier <span className="text-rose-400">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsAddSupplierModalOpen(true)}
                    className="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                  >
                    + Add New
                  </button>
                </div>
                <select
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Due: ₹{s.balanceDue})
                    </option>
                  ))}
                </select>
              </div>

              {/* Invoice Number */}
              <div>
                <label className="block font-semibold text-slate-300 uppercase mb-1">
                  Supplier Invoice / Bill No. <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BAL/2026/089"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono uppercase focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              {/* Invoice Date */}
              <div>
                <label className="block font-semibold text-slate-300 uppercase mb-1">
                  Invoice Date
                </label>
                <input
                  type="date"
                  required
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              {/* Payment Mode */}
              <div>
                <label className="block font-semibold text-slate-300 uppercase mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as any)}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <option value="CASH">Cash Payment</option>
                  <option value="UPI">UPI / Net Banking</option>
                  <option value="BANK">Bank Cheque / NEFT</option>
                  <option value="CREDIT">Supplier Credit (Pay Later / Udhar)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Dynamic Items Table Card */}
          <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white flex items-center space-x-2">
                <ShoppingCart className="w-5 h-5 text-sky-400" />
                <span>Medicine Inward Line Items (Auto Stock Increment)</span>
              </h3>
              <button
                type="button"
                onClick={handleAddItemRow}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer shadow"
              >
                <Plus className="w-4 h-4" />
                <span>Add Row</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300 min-w-[900px]">
                <thead className="bg-slate-900/90 text-slate-400 uppercase font-semibold border-b border-slate-700">
                  <tr>
                    <th className="py-2.5 px-2">#</th>
                    <th className="py-2.5 px-2 w-52">Medicine Brand Name *</th>
                    <th className="py-2.5 px-2 w-28">Batch No *</th>
                    <th className="py-2.5 px-2 w-24">Expiry *</th>
                    <th className="py-2.5 px-2 w-16 text-center">Qty</th>
                    <th className="py-2.5 px-2 w-16 text-center">Free</th>
                    <th className="py-2.5 px-2 w-24 text-right">Pur. Rate (₹)</th>
                    <th className="py-2.5 px-2 w-16 text-center">GST%</th>
                    <th className="py-2.5 px-2 w-24 text-right">MRP (₹)</th>
                    <th className="py-2.5 px-2 w-24 text-right">Total (₹)</th>
                    <th className="py-2.5 px-2 w-10 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/60">
                  {items.map((row, idx) => {
                    const rowSubtotal = (Number(row.quantity) || 0) * (Number(row.purchaseRate) || 0);
                    const rowGst = (rowSubtotal * (Number(row.gstPercent) || 0)) / 100;
                    const rowTotal = rowSubtotal + rowGst;

                    return (
                      <tr key={idx} className="hover:bg-slate-700/30">
                        <td className="py-2 px-2 text-slate-500 font-mono">{idx + 1}</td>

                        <td className="py-2 px-2">
                          <input
                            type="text"
                            required
                            placeholder="Type medicine name..."
                            value={row.medicineName}
                            onChange={(e) => handleItemChange(idx, 'medicineName', e.target.value)}
                            list="med-suggestions"
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-medium"
                          />
                        </td>

                        <td className="py-2 px-2">
                          <input
                            type="text"
                            required
                            placeholder="BATCH01"
                            value={row.batchNumber}
                            onChange={(e) => handleItemChange(idx, 'batchNumber', e.target.value.toUpperCase())}
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono uppercase"
                          />
                        </td>

                        <td className="py-2 px-2">
                          <input
                            type="month"
                            required
                            value={row.expiryDate}
                            onChange={(e) => handleItemChange(idx, 'expiryDate', e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white"
                          />
                        </td>

                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min="1"
                            value={row.quantity}
                            onChange={(e) => handleItemChange(idx, 'quantity', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-center font-mono"
                          />
                        </td>

                        <td className="py-2 px-2">
                          <input
                            type="number"
                            min="0"
                            value={row.freeQuantity || 0}
                            onChange={(e) => handleItemChange(idx, 'freeQuantity', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-center font-mono"
                          />
                        </td>

                        <td className="py-2 px-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={row.purchaseRate}
                            onChange={(e) => handleItemChange(idx, 'purchaseRate', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-right font-mono"
                          />
                        </td>

                        <td className="py-2 px-2">
                          <select
                            value={row.gstPercent}
                            onChange={(e) => handleItemChange(idx, 'gstPercent', Number(e.target.value))}
                            className="w-full px-1.5 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-center"
                          >
                            <option value={0}>0%</option>
                            <option value={5}>5%</option>
                            <option value={12}>12%</option>
                            <option value={18}>18%</option>
                          </select>
                        </td>

                        <td className="py-2 px-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={row.mrp}
                            onChange={(e) => handleItemChange(idx, 'mrp', Number(e.target.value))}
                            className="w-full px-2 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white text-right font-mono"
                          />
                        </td>

                        <td className="py-2 px-2 text-right font-mono font-bold text-white">
                          ₹{rowTotal.toFixed(2)}
                        </td>

                        <td className="py-2 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(idx)}
                            className="p-1 text-slate-500 hover:text-rose-400"
                            title="Remove row"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Datalist for Medicine name auto-suggest */}
              <datalist id="med-suggestions">
                {medicines.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.genericName} ({m.category})
                  </option>
                ))}
              </datalist>
            </div>

            {/* Bottom Totals Bar & Submit */}
            <div className="border-t border-slate-700 pt-4 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center space-x-6 text-xs text-slate-300 font-medium">
                <div>Subtotal: <span className="font-mono text-white font-bold">₹{grossSubtotal.toFixed(2)}</span></div>
                <div>GST Amount: <span className="font-mono text-white font-bold">₹{totalGstAmount.toFixed(2)}</span></div>
                <div className="text-base font-black text-emerald-400">
                  Total Bill: <span className="font-mono">₹{netInvoiceTotal.toFixed(2)}</span>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                {paymentMode !== 'CREDIT' && (
                  <div className="flex items-center space-x-2 text-xs">
                    <span className="text-slate-300">Amount Paid:</span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder={String(netInvoiceTotal)}
                      value={paidAmount || ''}
                      onChange={(e) => setPaidAmount(Number(e.target.value))}
                      className="w-28 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono text-xs"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-lg shadow-emerald-950/50 transition-all cursor-pointer text-sm"
                >
                  Save Inward & Add to Stock
                </button>
              </div>
            </div>
          </div>

        </form>
      )}

      {/* --- SUBTAB 2: PURCHASE BILLS HISTORY --- */}
      {activeSubTab === 'history' && (
        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl overflow-hidden shadow-xl">
          <div className="p-4 bg-slate-900/80 border-b border-slate-700 flex items-center justify-between">
            <h3 className="font-bold text-white text-base">Recorded Supplier Invoices</h3>
            <span className="text-xs text-slate-400">{purchases.length} total bills</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-900/90 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-700">
                <tr>
                  <th className="py-3.5 px-4">Invoice #</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Distributor Name</th>
                  <th className="py-3.5 px-4">Items Count</th>
                  <th className="py-3.5 px-4 text-right">Total Amount (₹)</th>
                  <th className="py-3.5 px-4 text-right">Paid Amount (₹)</th>
                  <th className="py-3.5 px-4 text-center">Payment Status</th>
                  <th className="py-3.5 px-4 text-center">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60">
                {purchases.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      <Truck className="w-12 h-12 mx-auto text-slate-600 mb-2" />
                      <p className="font-semibold text-base text-slate-300">No purchase records yet</p>
                      <p className="text-xs text-slate-500 mt-1">Inward your first supplier invoice above.</p>
                    </td>
                  </tr>
                ) : (
                  purchases.map((p) => {
                    const isCredit = p.paidAmount < p.totalAmount;

                    return (
                      <tr key={p.id} className="hover:bg-slate-700/40 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-white">{p.invoiceNumber}</td>
                        <td className="py-3.5 px-4 text-xs">{p.invoiceDate}</td>
                        <td className="py-3.5 px-4 font-medium text-slate-200">{p.supplierName}</td>
                        <td className="py-3.5 px-4 text-xs">{p.items?.length || 0} products</td>
                        <td className="py-3.5 px-4 text-right font-mono font-bold text-white">
                          ₹{p.totalAmount.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-emerald-400">
                          ₹{p.paidAmount.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              isCredit
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            }`}
                          >
                            {isCredit ? `Due: ₹${(p.totalAmount - p.paidAmount).toFixed(2)}` : 'Fully Paid'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => setViewingPurchase(p)}
                            className="p-1.5 text-slate-400 hover:text-sky-400 hover:bg-slate-700 rounded-lg cursor-pointer"
                            title="View Invoice Items"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- SUBTAB 3: SUPPLIERS DIRECTORY --- */}
      {activeSubTab === 'suppliers' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-white text-base">Registered Pharma Distributors</h3>
            <button
              onClick={() => setIsAddSupplierModalOpen(true)}
              className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold cursor-pointer shadow"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Distributor</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {suppliers.map((sup) => (
              <div
                key={sup.id}
                className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-lg space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-base font-bold text-white">{sup.name}</h4>
                    {sup.contactPerson && (
                      <p className="text-xs text-slate-400">Contact: {sup.contactPerson}</p>
                    )}
                  </div>
                  <div className="p-2 bg-slate-700/80 rounded-lg text-emerald-400">
                    <Building className="w-5 h-5" />
                  </div>
                </div>

                <div className="text-xs text-slate-300 space-y-1">
                  {sup.phone && <p><strong>Phone:</strong> {sup.phone}</p>}
                  {sup.gstin && <p><strong>GSTIN:</strong> {sup.gstin}</p>}
                  {sup.address && <p className="text-slate-400">{sup.address}</p>}
                </div>

                <div className="border-t border-slate-700 pt-3 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Outstanding Balance:</span>
                  <span
                    className={`font-mono text-sm font-bold ${
                      sup.balanceDue > 0 ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    ₹{sup.balanceDue.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- MODAL: ADD SUPPLIER --- */}
      {isAddSupplierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-800 border-b border-slate-700">
              <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                <Building className="w-5 h-5 text-emerald-400" />
                <span>Add Distributor / Supplier</span>
              </h3>
              <button onClick={() => setIsAddSupplierModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 uppercase font-semibold mb-1">
                  Distributor Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Balaji Pharma Distributors"
                  value={supplierFormData.name}
                  onChange={(e) => setSupplierFormData({ ...supplierFormData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 uppercase font-semibold mb-1">Contact Person</label>
                  <input
                    type="text"
                    placeholder="Ramesh Sharma"
                    value={supplierFormData.contactPerson}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, contactPerson: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 uppercase font-semibold mb-1">Mobile / Phone</label>
                  <input
                    type="text"
                    placeholder="9876543210"
                    value={supplierFormData.phone}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 uppercase font-semibold mb-1">GSTIN</label>
                  <input
                    type="text"
                    placeholder="07AAAAA0000A1Z5"
                    value={supplierFormData.gstin}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, gstin: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white uppercase focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 uppercase font-semibold mb-1">Opening Balance Due (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={supplierFormData.balanceDue}
                    onChange={(e) => setSupplierFormData({ ...supplierFormData, balanceDue: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 uppercase font-semibold mb-1">Address / Market Location</label>
                <textarea
                  rows={2}
                  placeholder="Plot 45, Wholesale Medicine Market..."
                  value={supplierFormData.address}
                  onChange={(e) => setSupplierFormData({ ...supplierFormData, address: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddSupplierModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-semibold shadow-lg cursor-pointer"
                >
                  Save Distributor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL: VIEW PURCHASE DETAILS --- */}
      {viewingPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-800 border-b border-slate-700">
              <div>
                <h3 className="text-base font-bold text-white">Purchase Invoice Details</h3>
                <p className="text-xs text-slate-400">
                  {viewingPurchase.invoiceNumber} | {viewingPurchase.supplierName} ({viewingPurchase.invoiceDate})
                </p>
              </div>
              <button onClick={() => setViewingPurchase(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto text-xs">
              <table className="w-full text-left text-slate-300 border-collapse">
                <thead className="bg-slate-800 text-slate-400 font-semibold uppercase">
                  <tr>
                    <th className="p-2 border-b border-slate-700">Medicine</th>
                    <th className="p-2 border-b border-slate-700">Batch</th>
                    <th className="p-2 border-b border-slate-700">Expiry</th>
                    <th className="p-2 border-b border-slate-700 text-center">Qty</th>
                    <th className="p-2 border-b border-slate-700 text-right">Rate (₹)</th>
                    <th className="p-2 border-b border-slate-700 text-right">MRP (₹)</th>
                    <th className="p-2 border-b border-slate-700 text-center">GST%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {viewingPurchase.items?.map((item, idx) => (
                    <tr key={idx}>
                      <td className="p-2 font-bold text-white">{item.medicineName}</td>
                      <td className="p-2 font-mono text-slate-300">{item.batchNumber}</td>
                      <td className="p-2 font-mono">{item.expiryDate}</td>
                      <td className="p-2 text-center font-bold">{item.quantity}</td>
                      <td className="p-2 text-right font-mono">₹{item.purchaseRate.toFixed(2)}</td>
                      <td className="p-2 text-right font-mono">₹{item.mrp.toFixed(2)}</td>
                      <td className="p-2 text-center">{item.gstPercent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-between items-center border-t border-slate-700 pt-3 text-sm font-bold">
                <span className="text-slate-400">Total Invoice Value:</span>
                <span className="font-mono text-emerald-400 text-base">₹{viewingPurchase.totalAmount.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
