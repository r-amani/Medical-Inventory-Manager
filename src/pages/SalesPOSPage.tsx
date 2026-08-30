import React, { useState, useEffect, useRef, useMemo } from 'react';
import { MedicineWithBatches, Batch, Sale, SaleItem, StoreSettings } from '../types';
import { db } from '../services/db';
import { A4InvoiceModal } from '../components/A4InvoiceModal';
import {
  CreditCard,
  Search,
  ShoppingCart,
  Plus,
  Trash2,
  Printer,
  User,
  Phone,
  Stethoscope,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  Calendar,
  Layers,
  ArrowRight,
  RotateCcw,
  Sparkles,
  QrCode,
} from 'lucide-react';

interface SalesPOSPageProps {
  settings: StoreSettings;
}

export const SalesPOSPage: React.FC<SalesPOSPageProps> = ({ settings }) => {
  const [medicines, setMedicines] = useState<MedicineWithBatches[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'billing' | 'recent_sales'>('billing');

  // Search and selection
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMed, setSelectedMed] = useState<MedicineWithBatches | null>(null);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const [itemQty, setItemQty] = useState<number>(1);
  const [itemDiscountPercent, setItemDiscountPercent] = useState<number>(0);

  // Cart / Current Bill
  const [cartItems, setCartItems] = useState<SaleItem[]>([]);
  const [customerName, setCustomerName] = useState('Cash Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [billDiscountAmount, setBillDiscountAmount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'CARD' | 'CREDIT'>('CASH');
  const [cashTendered, setCashTendered] = useState<number>(0);

  // Printed Invoice Modal
  const [invoiceToPrint, setInvoiceToPrint] = useState<Sale | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const loadData = () => {
    setMedicines(db.getMedicinesWithBatches());
    setSales(db.getSales());
  };

  useEffect(() => {
    loadData();
    searchInputRef.current?.focus();
  }, []);

  // Check if customer has outstanding credit balance
  const customerPastDebt = useMemo(() => {
    if (!customerPhone || customerPhone.length < 10) return 0;
    const customerSales = sales.filter((s) => s.customerPhone === customerPhone);
    return customerSales.reduce((sum, s) => sum + (s.balanceDue || 0), 0);
  }, [customerPhone, sales]);

  // Autocomplete medicine search results
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase().trim();
    return medicines
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (m.genericName && m.genericName.toLowerCase().includes(q)) ||
          (m.rackLocation && m.rackLocation.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [medicines, searchQuery]);

  // Handle selecting a medicine from search
  const handleSelectMedicine = (med: MedicineWithBatches) => {
    setSelectedMed(med);
    setSearchQuery(med.name);

    // Auto-select FEFO batch (first batch with stock > 0)
    const availableBatch = med.batches.find((b) => b.quantity > 0) || med.batches[0];
    if (availableBatch) {
      setSelectedBatchId(availableBatch.id);
    } else {
      setSelectedBatchId('');
    }
    setItemQty(1);
  };

  // Add Item to Cart
  const handleAddToCart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMed || !selectedBatchId) {
      alert('Please select a medicine and an available batch');
      return;
    }

    const batch = selectedMed.batches.find((b) => b.id === selectedBatchId);
    if (!batch) return;

    if (itemQty > batch.quantity) {
      alert(`Warning: Only ${batch.quantity} units available in Batch ${batch.batchNumber}!`);
      return;
    }

    const unitPrice = batch.sellingPrice || batch.mrp;
    const grossPrice = unitPrice * itemQty;
    const disc = (grossPrice * itemDiscountPercent) / 100;
    const subtotal = grossPrice - disc;

    const newItem: SaleItem = {
      medicineId: selectedMed.id,
      medicineName: selectedMed.name,
      genericName: selectedMed.genericName,
      batchId: batch.id,
      batchNumber: batch.batchNumber,
      expiryDate: batch.expiryDate,
      quantity: itemQty,
      unitPrice,
      mrp: batch.mrp,
      gstPercent: 12,
      discountPercent: itemDiscountPercent,
      subtotal: Math.round(subtotal * 100) / 100,
      isLegacyStock: batch.isLegacyStock,
    };

    // If item already in cart with same batch, update qty
    const existingIdx = cartItems.findIndex((it) => it.batchId === batch.id);
    if (existingIdx !== -1) {
      const updated = [...cartItems];
      const newQty = updated[existingIdx].quantity + itemQty;
      if (newQty > batch.quantity) {
        alert(`Cannot add more. Total stock for batch is ${batch.quantity}.`);
        return;
      }
      updated[existingIdx].quantity = newQty;
      updated[existingIdx].subtotal = (updated[existingIdx].unitPrice * newQty) * (1 - updated[existingIdx].discountPercent / 100);
      setCartItems(updated);
    } else {
      setCartItems([...cartItems, newItem]);
    }

    // Reset selection & refocus search
    setSelectedMed(null);
    setSelectedBatchId('');
    setSearchQuery('');
    setItemQty(1);
    setItemDiscountPercent(0);
    searchInputRef.current?.focus();
  };

  const handleRemoveFromCart = (index: number) => {
    setCartItems(cartItems.filter((_, i) => i !== index));
  };

  // Totals calculations
  const grossCartTotal = cartItems.reduce((sum, it) => sum + it.subtotal, 0);
  const netPayableTotal = Math.max(0, grossCartTotal - billDiscountAmount);
  const changeToReturn = Math.max(0, cashTendered - netPayableTotal);

  // Complete Sale & Print Bill
  const handleCompleteSale = () => {
    if (cartItems.length === 0) {
      alert('Cart is empty. Add medicines first.');
      return;
    }

    const paidAmt = paymentMode === 'CREDIT' ? 0 : netPayableTotal;

    const newSale = db.recordSale({
      customerName,
      customerPhone,
      doctorName,
      discountAmount: billDiscountAmount,
      paidAmount: paidAmt,
      paymentMode,
      items: cartItems,
    });

    // Open A4 Invoice modal for instant printing
    setInvoiceToPrint(newSale);

    // Reset Billing Terminal
    setCartItems([]);
    setCustomerName('Cash Customer');
    setCustomerPhone('');
    setDoctorName('');
    setBillDiscountAmount(0);
    setPaymentMode('CASH');
    setCashTendered(0);

    loadData();
  };

  const selectedBatch = selectedMed?.batches.find((b) => b.id === selectedBatchId);

  return (
    <div className="space-y-6">
      
      {/* Sub Tabs */}
      <div className="flex items-center space-x-2 border-b border-slate-700 pb-3">
        <button
          onClick={() => setActiveSubTab('billing')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeSubTab === 'billing'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <ShoppingCart className="w-4 h-4" />
          <span>POS Billing Counter (F1)</span>
        </button>

        <button
          onClick={() => setActiveSubTab('recent_sales')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
            activeSubTab === 'recent_sales'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Past Invoices & Reprints ({sales.length})</span>
        </button>
      </div>

      {/* --- SUBTAB 1: POS BILLING COUNTER --- */}
      {activeSubTab === 'billing' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left Column: Search, Batch Selector, and Active Cart (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            
            {/* Rapid Search & Add Form */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-xl space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                <Search className="w-4 h-4 text-emerald-400" />
                <span>Fast Medicine Search & Add</span>
              </h3>

              {/* Search Box */}
              <div className="relative">
                <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (selectedMed && e.target.value !== selectedMed.name) {
                      setSelectedMed(null);
                    }
                  }}
                  placeholder="Type brand name (Dolo), generic salt (Paracetamol), or rack..."
                  className="w-full pl-11 pr-4 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white placeholder-slate-400 focus:ring-2 focus:ring-emerald-500 focus:outline-none text-sm font-medium"
                />

                {/* Dropdown Suggestions */}
                {searchResults.length > 0 && !selectedMed && (
                  <div className="absolute top-full left-0 right-0 z-30 mt-1 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden max-h-64 overflow-y-auto divide-y divide-slate-800">
                    {searchResults.map((med) => (
                      <div
                        key={med.id}
                        onClick={() => handleSelectMedicine(med)}
                        className="p-3 hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-white text-sm">{med.name}</span>
                            {med.hasLegacyStock && (
                              <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full font-bold text-[10px] flex items-center space-x-1">
                                <span>⚡ Old Stock Available</span>
                              </span>
                            )}
                          </div>
                          <span className="text-emerald-400 font-medium text-xs">({med.genericName || med.category})</span>
                          <div className="text-slate-400 text-[11px] mt-0.5">
                            Rack: <strong className="text-slate-300">{med.rackLocation || 'N/A'}</strong> | {med.manufacturer}
                          </div>
                        </div>

                        <div className="text-right">
                          <span
                            className={`font-bold font-mono text-sm ${
                              med.totalStock > 0 ? 'text-white' : 'text-rose-400'
                            }`}
                          >
                            {med.totalStock} in stock
                          </span>
                          <span className="text-emerald-400 text-xs block font-mono">
                            ₹{med.minPrice.toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Batch & Qty Selector Form */}
              {selectedMed && (
                <form onSubmit={handleAddToCart} className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div>
                      <span className="font-bold text-white text-sm">{selectedMed.name}</span>
                      <span className="text-emerald-400 ml-2">{selectedMed.genericName}</span>
                    </div>
                    <span className="text-slate-400">Rack: <strong className="text-white">{selectedMed.rackLocation}</strong></span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                    {/* Batch Selection (Prioritizes Old Stock First) */}
                    <div className="sm:col-span-2">
                      <label className="block text-slate-400 font-semibold mb-1">
                        Select Batch (Old Opening Stock Suggested First) *
                      </label>
                      <select
                        value={selectedBatchId}
                        onChange={(e) => setSelectedBatchId(e.target.value)}
                        required
                        className="w-full px-2.5 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      >
                        {selectedMed.batches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.isLegacyStock ? '⚡ [OLD STOCK] ' : '✓ [BILL STOCK] '}
                            {b.batchNumber} (Exp: {b.expiryDate}) - Qty: {b.quantity} | ₹{b.sellingPrice.toFixed(2)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Quantity */}
                    <div>
                      <label className="block text-slate-400 font-semibold mb-1">Quantity</label>
                      <input
                        type="number"
                        min="1"
                        max={selectedBatch?.quantity || 9999}
                        value={itemQty}
                        onChange={(e) => setItemQty(Number(e.target.value))}
                        className="w-full px-2.5 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono text-center text-sm font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                      />
                    </div>

                    {/* Add Button */}
                    <div>
                      <button
                        type="submit"
                        disabled={!selectedBatch || selectedBatch.quantity <= 0}
                        className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white font-bold rounded-lg shadow-lg cursor-pointer transition-all flex items-center justify-center space-x-1"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add to Bill</span>
                      </button>
                    </div>
                  </div>

                  {selectedBatch && (
                    <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-400 pt-1 gap-2">
                      {selectedBatch.isLegacyStock && (
                        <span className="text-amber-400 font-bold bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/30">
                          ⚡ Priority Old Stock (Clear First)
                        </span>
                      )}
                      <span>MRP: <strong className="text-slate-300 font-mono">₹{selectedBatch.mrp.toFixed(2)}</strong></span>
                      <span>Rate: <strong className="text-emerald-400 font-mono">₹{selectedBatch.sellingPrice.toFixed(2)}</strong></span>
                      <span>Stock: <strong className="text-white font-mono">{selectedBatch.quantity}</strong></span>
                      <span>Subtotal: <strong className="text-white font-mono text-xs">₹{(selectedBatch.sellingPrice * itemQty).toFixed(2)}</strong></span>
                    </div>
                  )}
                </form>
              )}
            </div>

            {/* Cart Items Table */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-700 pb-3">
                <h3 className="text-base font-bold text-white flex items-center space-x-2">
                  <ShoppingCart className="w-5 h-5 text-emerald-400" />
                  <span>Current Bill Items ({cartItems.length})</span>
                </h3>
                {cartItems.length > 0 && (
                  <button
                    onClick={() => setCartItems([])}
                    className="text-xs text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
                  >
                    Clear Bill
                  </button>
                )}
              </div>

              {cartItems.length === 0 ? (
                <div className="py-12 text-center text-slate-500">
                  <ShoppingCart className="w-10 h-10 mx-auto text-slate-600 mb-2" />
                  <p className="font-semibold text-slate-400">Bill cart is empty</p>
                  <p className="text-xs mt-1">Search medicines above to add items to bill.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-300">
                    <thead className="bg-slate-900/90 text-slate-400 uppercase font-semibold border-b border-slate-700">
                      <tr>
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Medicine</th>
                        <th className="py-2.5 px-3">Batch & Exp</th>
                        <th className="py-2.5 px-3 text-center">Qty</th>
                        <th className="py-2.5 px-3 text-right">Rate (₹)</th>
                        <th className="py-2.5 px-3 text-right">Subtotal (₹)</th>
                        <th className="py-2.5 px-3 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/60">
                      {cartItems.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-700/40">
                          <td className="py-2.5 px-3 text-slate-500 font-mono">{idx + 1}</td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center space-x-1.5">
                              <span className="font-bold text-white text-sm">{item.medicineName}</span>
                              {item.isLegacyStock && (
                                <span className="px-1.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded text-[9px] font-bold">
                                  ⚡ Old Stock
                                </span>
                              )}
                            </div>
                            {item.genericName && (
                              <div className="text-[10px] text-slate-400">{item.genericName}</div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono">
                            <span className="text-slate-200">{item.batchNumber}</span>
                            <span className="text-[10px] text-slate-400 block">Exp: {item.expiryDate}</span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-white font-mono text-sm">
                            {item.quantity}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">
                            ₹{item.unitPrice.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-400 text-sm">
                            ₹{item.subtotal.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              onClick={() => handleRemoveFromCart(idx)}
                              className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          </div>

          {/* Right Column: Customer Info, Payment Settlement, and Print (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            
            {/* Customer Details Card */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-xl space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                <User className="w-4 h-4 text-sky-400" />
                <span>Customer & Prescription Info</span>
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Customer / Patient Name</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Cash Customer"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-medium focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Mobile Number (For Khata/SMS)</label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                {/* Outstanding Credit Debt Warning Banner */}
                {customerPastDebt > 0 && (
                  <div className="p-3 bg-amber-500/20 border border-amber-500 text-amber-300 rounded-xl flex items-center space-x-2">
                    <AlertTriangle className="w-5 h-5 shrink-0" />
                    <div>
                      <span className="font-bold">Khata Alert:</span> Unpaid past balance of{' '}
                      <strong className="font-mono text-amber-200">₹{customerPastDebt.toFixed(2)}</strong> on this phone number!
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Doctor Name (Prescribed By)</label>
                  <input
                    type="text"
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    placeholder="Dr. S. K. Sharma"
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Payment Settlement Card */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-xl space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                <CreditCard className="w-4 h-4 text-emerald-400" />
                <span>Payment & Bill Settlement</span>
              </h3>

              {/* Payment Mode Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['CASH', 'UPI', 'CARD', 'CREDIT'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPaymentMode(mode)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      paymentMode === mode
                        ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-400'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {mode === 'CREDIT' ? 'Khata / Udhar' : mode}
                  </button>
                ))}
              </div>

              {/* Calculations Breakdown */}
              <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-2.5 text-xs font-medium">
                <div className="flex justify-between text-slate-300">
                  <span>Gross Total:</span>
                  <span className="font-mono font-bold text-white">₹{grossCartTotal.toFixed(2)}</span>
                </div>

                <div className="flex items-center justify-between text-slate-300">
                  <span>Bill Discount (₹):</span>
                  <input
                    type="number"
                    min="0"
                    value={billDiscountAmount || ''}
                    onChange={(e) => setBillDiscountAmount(Number(e.target.value))}
                    placeholder="0"
                    className="w-24 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-right text-emerald-400 font-mono font-bold"
                  />
                </div>

                <div className="flex justify-between text-base font-black text-white border-t border-slate-800 pt-2">
                  <span className="text-emerald-400">NET PAYABLE:</span>
                  <span className="font-mono text-xl text-emerald-400">₹{netPayableTotal.toFixed(2)}</span>
                </div>

                {paymentMode === 'CASH' && (
                  <div className="border-t border-slate-800 pt-2 space-y-2">
                    <div className="flex items-center justify-between text-slate-300">
                      <span>Cash Received:</span>
                      <input
                        type="number"
                        min="0"
                        value={cashTendered || ''}
                        onChange={(e) => setCashTendered(Number(e.target.value))}
                        placeholder={String(netPayableTotal)}
                        className="w-28 px-2 py-1 bg-slate-800 border border-slate-700 rounded text-right text-white font-mono font-bold text-sm"
                      />
                    </div>

                    {changeToReturn > 0 && (
                      <div className="flex justify-between text-xs font-bold text-sky-400">
                        <span>Change / Return:</span>
                        <span className="font-mono text-sm">₹{changeToReturn.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Complete & Print Button */}
              <button
                onClick={handleCompleteSale}
                disabled={cartItems.length === 0}
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white font-black text-base rounded-2xl shadow-xl shadow-emerald-950/60 transition-all cursor-pointer flex items-center justify-center space-x-2"
              >
                <Printer className="w-5 h-5" />
                <span>Complete Sale & Print A4 Invoice</span>
              </button>

            </div>

          </div>

        </div>
      )}

      {/* --- SUBTAB 2: RECENT INVOICES & REPRINTS --- */}
      {activeSubTab === 'recent_sales' && (
        <div className="bg-slate-800/80 border border-slate-700 rounded-2xl overflow-hidden shadow-xl">
          <div className="p-4 bg-slate-900/80 border-b border-slate-700 flex items-center justify-between">
            <h3 className="font-bold text-white text-base">Completed Sales Invoices</h3>
            <span className="text-xs text-slate-400">{sales.length} total bills</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-900/90 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-700">
                <tr>
                  <th className="py-3.5 px-4">Invoice #</th>
                  <th className="py-3.5 px-4">Date & Time</th>
                  <th className="py-3.5 px-4">Customer Name</th>
                  <th className="py-3.5 px-4">Mobile</th>
                  <th className="py-3.5 px-4 text-center">Items</th>
                  <th className="py-3.5 px-4 text-right">Net Amount (₹)</th>
                  <th className="py-3.5 px-4 text-center">Payment Mode</th>
                  <th className="py-3.5 px-4 text-center">Print A4</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/60">
                {sales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-700/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-white">{s.invoiceNumber}</td>
                    <td className="py-3.5 px-4 text-xs">{new Date(s.createdAt).toLocaleString('en-IN')}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-200">{s.customerName}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-400">{s.customerPhone || '--'}</td>
                    <td className="py-3.5 px-4 text-center text-xs">{s.items?.length || 0}</td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-400">
                      ₹{s.netAmount.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2.5 py-0.5 bg-slate-700/80 rounded-full text-xs font-semibold text-slate-300">
                        {s.paymentMode}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        onClick={() => setInvoiceToPrint(s)}
                        className="p-1.5 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                        title="Print A4 Tax Invoice"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- PRINTABLE A4 INVOICE MODAL --- */}
      {invoiceToPrint && (
        <A4InvoiceModal
          sale={invoiceToPrint}
          settings={settings}
          onClose={() => setInvoiceToPrint(null)}
        />
      )}

    </div>
  );
};
