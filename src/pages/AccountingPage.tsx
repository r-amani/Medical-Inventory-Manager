import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Sale, Expense, CustomerPayment, SupplierPayment, Supplier, StoreSettings } from '../types';
import { db } from '../services/db';
import {
  DollarSign,
  TrendingUp,
  TrendingDown,
  BookOpen,
  Users,
  Building,
  FileSpreadsheet,
  Download,
  Upload,
  Plus,
  Trash2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Database,
  ArrowUpRight,
  ArrowDownLeft,
  X,
  CreditCard,
  PieChart,
} from 'lucide-react';

interface AccountingPageProps {
  settings: StoreSettings;
}

export const AccountingPage: React.FC<AccountingPageProps> = ({ settings }) => {
  const [activeTab, setActiveTab] = useState<'daybook' | 'khata' | 'suppliers' | 'pnl' | 'backup'>('daybook');

  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [customerPayments, setCustomerPayments] = useState<CustomerPayment[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<SupplierPayment[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  // Selected date for daybook
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));

  // Modals
  const [isAddExpenseModalOpen, setIsAddExpenseModalOpen] = useState(false);
  const [expenseData, setExpenseData] = useState({
    category: 'Tea & Snacks',
    amount: 100,
    description: '',
    date: new Date().toISOString().slice(0, 10),
  });

  // Customer Debt Collection Modal
  const [selectedCustomerForPayment, setSelectedCustomerForPayment] = useState<{
    phone: string;
    name: string;
    totalDue: number;
  } | null>(null);
  const [debtPaymentAmount, setDebtPaymentAmount] = useState<number>(0);
  const [debtPaymentMode, setDebtPaymentMode] = useState('CASH');

  // Supplier Payment Modal
  const [selectedSupplierForPayment, setSelectedSupplierForPayment] = useState<Supplier | null>(null);
  const [supplierPaymentAmount, setSupplierPaymentAmount] = useState<number>(0);
  const [supplierPaymentMode, setSupplierPaymentMode] = useState('CASH');

  // Backup & Restore status
  const [backupStatus, setBackupStatus] = useState<string | null>(null);
  const restoreFileRef = useRef<HTMLInputElement>(null);

  const loadData = () => {
    setSales(db.getSales());
    setExpenses(db.getExpenses());
    setCustomerPayments(db.getCustomerPayments());
    setSupplierPayments(db.getSupplierPayments());
    setSuppliers(db.getSuppliers());
  };

  useEffect(() => {
    loadData();
  }, []);

  // --- DAYBOOK CALCULATIONS FOR SELECTED DATE ---
  const daybook = useMemo(() => {
    // Sales on selected date
    const dateSales = sales.filter((s) => s.createdAt.startsWith(selectedDate));
    const cashSales = dateSales.filter((s) => s.paymentMode === 'CASH').reduce((sum, s) => sum + s.paidAmount, 0);
    const upiSales = dateSales.filter((s) => s.paymentMode === 'UPI').reduce((sum, s) => sum + s.paidAmount, 0);
    const cardSales = dateSales.filter((s) => s.paymentMode === 'CARD').reduce((sum, s) => sum + s.paidAmount, 0);
    const creditSales = dateSales.filter((s) => s.paymentMode === 'CREDIT').reduce((sum, s) => sum + s.netAmount, 0);

    // Customer Debt Recoveries on selected date
    const dateCustPayments = customerPayments.filter((p) => p.date === selectedDate);
    const cashDebtRecovered = dateCustPayments.filter((p) => p.paymentMode === 'CASH').reduce((sum, p) => sum + p.amountPaid, 0);
    const totalDebtRecovered = dateCustPayments.reduce((sum, p) => sum + p.amountPaid, 0);

    // Expenses on selected date
    const dateExpenses = expenses.filter((e) => e.date === selectedDate);
    const totalExpenses = dateExpenses.reduce((sum, e) => sum + e.amount, 0);

    // Supplier Payments on selected date
    const dateSupPayments = supplierPayments.filter((p) => p.date === selectedDate);
    const totalSupplierPayments = dateSupPayments.reduce((sum, p) => sum + p.amountPaid, 0);

    const totalCashInflow = cashSales + cashDebtRecovered;
    const totalCashOutflow = totalExpenses + (dateSupPayments.filter(p => p.paymentMode === 'CASH').reduce((sum, p) => sum + p.amountPaid, 0));
    const netCashInDrawer = totalCashInflow - totalCashOutflow;

    return {
      dateSales,
      cashSales,
      upiSales,
      cardSales,
      creditSales,
      dateCustPayments,
      cashDebtRecovered,
      totalDebtRecovered,
      dateExpenses,
      totalExpenses,
      dateSupPayments,
      totalSupplierPayments,
      totalCashInflow,
      totalCashOutflow,
      netCashInDrawer,
    };
  }, [sales, customerPayments, expenses, supplierPayments, selectedDate]);

  // --- CUSTOMER KHATA (UDHAR) SUMMARY ---
  const customerKhataList = useMemo(() => {
    const map = new Map<string, { phone: string; name: string; totalDue: number; bills: Sale[] }>();

    sales.forEach((s) => {
      if (s.balanceDue > 0 && s.customerPhone) {
        const existing = map.get(s.customerPhone);
        if (existing) {
          existing.totalDue += s.balanceDue;
          existing.bills.push(s);
        } else {
          map.set(s.customerPhone, {
            phone: s.customerPhone,
            name: s.customerName,
            totalDue: s.balanceDue,
            bills: [s],
          });
        }
      }
    });

    return Array.from(map.values());
  }, [sales]);

  // --- P&L CALCULATIONS ---
  const pnlStats = useMemo(() => {
    let totalRevenue = 0;
    let estimatedCost = 0;
    sales.forEach((s) => {
      totalRevenue += s.netAmount;
      // Estimate COGS (approx 75% of revenue or purchase price)
      s.items?.forEach((it) => {
        estimatedCost += (it.unitPrice * 0.75) * it.quantity;
      });
    });

    const totalStoreExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const grossProfit = totalRevenue - estimatedCost;
    const netProfit = grossProfit - totalStoreExpenses;

    return { totalRevenue, estimatedCost, totalStoreExpenses, grossProfit, netProfit };
  }, [sales, expenses]);

  // Handle Save Expense
  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    db.saveExpense({
      category: expenseData.category,
      amount: Number(expenseData.amount),
      description: expenseData.description,
      date: expenseData.date,
    });
    setIsAddExpenseModalOpen(false);
    setExpenseData({
      category: 'Tea & Snacks',
      amount: 100,
      description: '',
      date: new Date().toISOString().slice(0, 10),
    });
    loadData();
  };

  // Handle Settle Customer Khata
  const handleSettleCustomerDebt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerForPayment || debtPaymentAmount <= 0) return;

    db.recordCustomerPayment({
      customerPhone: selectedCustomerForPayment.phone,
      customerName: selectedCustomerForPayment.name,
      amountPaid: debtPaymentAmount,
      paymentMode: debtPaymentMode,
      notes: 'Khata partial/full settlement',
    });

    setSelectedCustomerForPayment(null);
    setDebtPaymentAmount(0);
    loadData();
  };

  // Handle Settle Supplier Due
  const handleSettleSupplierDue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplierForPayment || supplierPaymentAmount <= 0) return;

    db.recordSupplierPayment({
      supplierId: selectedSupplierForPayment.id,
      supplierName: selectedSupplierForPayment.name,
      amountPaid: supplierPaymentAmount,
      paymentMode: supplierPaymentMode,
      notes: 'Distributor ledger payment',
    });

    setSelectedSupplierForPayment(null);
    setSupplierPaymentAmount(0);
    loadData();
  };

  // 1-Click Backup Export
  const handleExportBackup = () => {
    const json = db.exportFullBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SKM_Medical_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setBackupStatus('Database backup file successfully downloaded!');
  };

  // 1-Click Backup Restore
  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const text = evt.target?.result as string;
        const success = db.restoreBackupJSON(text);
        if (success) {
          setBackupStatus('Database restored successfully! Reloading data...');
          loadData();
        } else {
          setBackupStatus('Failed to restore backup. Invalid JSON file format.');
        }
      } catch (err) {
        setBackupStatus('Error reading backup file.');
      }
    };
    reader.readAsText(file);
  };

  const expenseCategories = [
    'Tea & Snacks',
    'Electricity Bill',
    'Staff Salary',
    'Store Rent',
    'Maintenance & Repairs',
    'Transportation & Courier',
    'Packaging & Bags',
    'Miscellaneous',
  ];

  return (
    <div className="space-y-6">
      
      {/* Sub Tabs Bar */}
      <div className="flex items-center space-x-2 border-b border-slate-700 pb-3 overflow-x-auto">
        <button
          onClick={() => setActiveTab('daybook')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer shrink-0 ${
            activeTab === 'daybook'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Daily Daybook (Cash In/Out)</span>
        </button>

        <button
          onClick={() => setActiveTab('khata')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer shrink-0 ${
            activeTab === 'khata'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Customer Khata / Udhar ({customerKhataList.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('suppliers')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer shrink-0 ${
            activeTab === 'suppliers'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Building className="w-4 h-4" />
          <span>Supplier Payables</span>
        </button>

        <button
          onClick={() => setActiveTab('pnl')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer shrink-0 ${
            activeTab === 'pnl'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <PieChart className="w-4 h-4" />
          <span>P&L & Analytics</span>
        </button>

        <button
          onClick={() => setActiveTab('backup')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer shrink-0 ${
            activeTab === 'backup'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>1-Click Backup & Restore</span>
        </button>
      </div>

      {/* --- TAB 1: DAILY DAYBOOK --- */}
      {activeTab === 'daybook' && (
        <div className="space-y-6">
          
          {/* Day Selector & Action Bar */}
          <div className="bg-slate-800/90 border border-slate-700 p-4 rounded-2xl shadow-lg flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <Calendar className="w-5 h-5 text-emerald-400" />
              <label className="text-sm font-bold text-white">Select Date for Daybook:</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <button
              onClick={() => setIsAddExpenseModalOpen(true)}
              className="flex items-center justify-center space-x-2 px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-semibold rounded-xl text-xs cursor-pointer shadow-lg shadow-rose-950/40 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Log Store Expense</span>
            </button>
          </div>

          {/* Cash Summary Banner */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-800/80 border border-emerald-500/30 p-5 rounded-2xl shadow-xl">
              <div className="flex items-center justify-between text-emerald-400 mb-1">
                <span className="text-xs font-bold uppercase">Total Cash Inflow</span>
                <ArrowDownLeft className="w-5 h-5" />
              </div>
              <div className="text-3xl font-black text-emerald-400 font-mono">
                ₹{daybook.totalCashInflow.toFixed(2)}
              </div>
              <div className="text-xs text-slate-400 mt-2 space-y-0.5">
                <div>Cash Sales: <strong>₹{daybook.cashSales.toFixed(2)}</strong></div>
                <div>Khata Recovered: <strong>₹{daybook.cashDebtRecovered.toFixed(2)}</strong></div>
              </div>
            </div>

            <div className="bg-slate-800/80 border border-rose-500/30 p-5 rounded-2xl shadow-xl">
              <div className="flex items-center justify-between text-rose-400 mb-1">
                <span className="text-xs font-bold uppercase">Total Cash Outflow</span>
                <ArrowUpRight className="w-5 h-5" />
              </div>
              <div className="text-3xl font-black text-rose-400 font-mono">
                ₹{daybook.totalCashOutflow.toFixed(2)}
              </div>
              <div className="text-xs text-slate-400 mt-2 space-y-0.5">
                <div>Store Expenses: <strong>₹{daybook.totalExpenses.toFixed(2)}</strong></div>
                <div>Supplier Payments: <strong>₹{daybook.totalSupplierPayments.toFixed(2)}</strong></div>
              </div>
            </div>

            <div className="bg-slate-800/80 border border-sky-500/30 p-5 rounded-2xl shadow-xl">
              <div className="flex items-center justify-between text-sky-400 mb-1">
                <span className="text-xs font-bold uppercase">Net Cash in Drawer</span>
                <DollarSign className="w-5 h-5" />
              </div>
              <div
                className={`text-3xl font-black font-mono ${
                  daybook.netCashInDrawer >= 0 ? 'text-white' : 'text-rose-400'
                }`}
              >
                ₹{daybook.netCashInDrawer.toFixed(2)}
              </div>
              <div className="text-xs text-slate-400 mt-2">
                Digital UPI/Card today: <strong className="text-sky-300 font-mono">₹{(daybook.upiSales + daybook.cardSales).toFixed(2)}</strong>
              </div>
            </div>
          </div>

          {/* Daybook Detail Lists */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Left: Sales & Khata Recoveries for today */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-xl space-y-3">
              <h4 className="text-sm font-bold text-white flex items-center space-x-2">
                <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
                <span>Today's Inflow Transactions</span>
              </h4>

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {daybook.dateSales.length === 0 && daybook.dateCustPayments.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">No sales or inflows on this date.</p>
                ) : (
                  <>
                    {daybook.dateSales.map((s) => (
                      <div key={s.id} className="p-2.5 bg-slate-900/80 rounded-xl border border-slate-800 flex justify-between items-center text-xs">
                        <div>
                          <span className="font-bold text-white">{s.invoiceNumber}</span>
                          <span className="text-slate-400 ml-2">({s.customerName})</span>
                          <span className="text-[10px] text-emerald-400 block">{s.paymentMode}</span>
                        </div>
                        <span className="font-mono font-bold text-white">₹{s.paidAmount.toFixed(2)}</span>
                      </div>
                    ))}
                    {daybook.dateCustPayments.map((p) => (
                      <div key={p.id} className="p-2.5 bg-emerald-950/40 rounded-xl border border-emerald-800/60 flex justify-between items-center text-xs">
                        <div>
                          <span className="font-bold text-emerald-300">Khata Recovery: {p.customerName}</span>
                          <span className="text-[10px] text-slate-400 block">{p.paymentMode}</span>
                        </div>
                        <span className="font-mono font-bold text-emerald-300">₹{p.amountPaid.toFixed(2)}</span>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>

            {/* Right: Expenses & Supplier Outflow for today */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-xl space-y-3">
              <h4 className="text-sm font-bold text-white flex items-center space-x-2">
                <ArrowUpRight className="w-4 h-4 text-rose-400" />
                <span>Today's Store Expenses & Outflows</span>
              </h4>

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {daybook.dateExpenses.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">No expenses logged for this date.</p>
                ) : (
                  daybook.dateExpenses.map((exp) => (
                    <div key={exp.id} className="p-2.5 bg-slate-900/80 rounded-xl border border-slate-800 flex justify-between items-center text-xs">
                      <div>
                        <span className="font-bold text-white">{exp.category}</span>
                        {exp.description && <span className="text-slate-400 text-[11px] block">{exp.description}</span>}
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono font-bold text-rose-400">₹{exp.amount.toFixed(2)}</span>
                        <button
                          onClick={() => {
                            if (window.confirm('Delete this expense?')) {
                              db.deleteExpense(exp.id);
                              loadData();
                            }
                          }}
                          className="text-slate-500 hover:text-rose-400 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>
        </div>
      )}

      {/* --- TAB 2: CUSTOMER KHATA (UDHAR LEDGER) --- */}
      {activeTab === 'khata' && (
        <div className="space-y-4">
          <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-xl">
            <h3 className="text-base font-bold text-white mb-1">Customer Credit / Udhar Khata Directory</h3>
            <p className="text-xs text-slate-400">
              Track pending dues from customers and record partial/full settlements in 1 click.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {customerKhataList.length === 0 ? (
              <div className="col-span-full py-12 text-center text-slate-500 bg-slate-800/50 rounded-2xl border border-slate-700">
                <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-500 mb-2" />
                <p className="font-semibold text-slate-300">All customer accounts are settled!</p>
                <p className="text-xs text-slate-500 mt-1">No outstanding credit balances.</p>
              </div>
            ) : (
              customerKhataList.map((cust) => (
                <div
                  key={cust.phone}
                  className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-lg space-y-4"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-base font-bold text-white">{cust.name}</h4>
                      <p className="text-xs text-slate-400 font-mono">{cust.phone}</p>
                    </div>
                    <span className="text-xs bg-rose-500/20 text-rose-300 px-2.5 py-1 rounded-full font-bold border border-rose-500/30">
                      {cust.bills.length} Pending Bills
                    </span>
                  </div>

                  <div className="border-t border-slate-700 pt-3 flex items-center justify-between">
                    <span className="text-xs text-slate-400">Outstanding Balance:</span>
                    <span className="font-mono text-xl font-black text-rose-400">
                      ₹{cust.totalDue.toFixed(2)}
                    </span>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedCustomerForPayment(cust);
                      setDebtPaymentAmount(cust.totalDue);
                    }}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs cursor-pointer shadow transition-all"
                  >
                    Collect / Settle Payment
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* --- TAB 3: SUPPLIER PAYABLES --- */}
      {activeTab === 'suppliers' && (
        <div className="space-y-4">
          <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-xl">
            <h3 className="text-base font-bold text-white mb-1">Distributor Balances Due (Accounts Payable)</h3>
            <p className="text-xs text-slate-400">
              Track outstanding balances owed to pharmaceutical distributors and log payment vouchers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {suppliers.map((sup) => (
              <div
                key={sup.id}
                className="bg-slate-800/90 border border-slate-700 rounded-2xl p-5 shadow-lg space-y-4"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-base font-bold text-white">{sup.name}</h4>
                    {sup.contactPerson && <p className="text-xs text-slate-400">{sup.contactPerson}</p>}
                    {sup.phone && <p className="text-xs text-slate-400 font-mono">{sup.phone}</p>}
                  </div>
                </div>

                <div className="border-t border-slate-700 pt-3 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Balance Due:</span>
                  <span
                    className={`font-mono text-lg font-bold ${
                      sup.balanceDue > 0 ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    ₹{sup.balanceDue.toFixed(2)}
                  </span>
                </div>

                {sup.balanceDue > 0 && (
                  <button
                    onClick={() => {
                      setSelectedSupplierForPayment(sup);
                      setSupplierPaymentAmount(sup.balanceDue);
                    }}
                    className="w-full py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl text-xs cursor-pointer shadow transition-all"
                  >
                    Pay Supplier / Record Voucher
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* --- TAB 4: PROFIT & LOSS & ANALYTICS --- */}
      {activeTab === 'pnl' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-800/80 border border-slate-700 p-5 rounded-2xl shadow-xl">
              <span className="text-xs font-bold text-slate-400 uppercase block mb-1">Total Sales Revenue</span>
              <span className="text-2xl font-black text-white font-mono">₹{pnlStats.totalRevenue.toFixed(2)}</span>
            </div>

            <div className="bg-slate-800/80 border border-slate-700 p-5 rounded-2xl shadow-xl">
              <span className="text-xs font-bold text-slate-400 uppercase block mb-1">Est. Cost of Goods (COGS)</span>
              <span className="text-2xl font-black text-slate-300 font-mono">₹{pnlStats.estimatedCost.toFixed(2)}</span>
            </div>

            <div className="bg-slate-800/80 border border-slate-700 p-5 rounded-2xl shadow-xl">
              <span className="text-xs font-bold text-rose-400 uppercase block mb-1">Total Store Expenses</span>
              <span className="text-2xl font-black text-rose-400 font-mono">₹{pnlStats.totalStoreExpenses.toFixed(2)}</span>
            </div>

            <div className="bg-slate-800/80 border border-emerald-500/50 p-5 rounded-2xl shadow-xl ring-1 ring-emerald-500">
              <span className="text-xs font-bold text-emerald-400 uppercase block mb-1">Estimated Net Profit</span>
              <span className="text-2xl font-black text-emerald-300 font-mono">₹{pnlStats.netProfit.toFixed(2)}</span>
            </div>
          </div>
        </div>
      )}

      {/* --- TAB 5: 1-CLICK BACKUP & RESTORE --- */}
      {activeTab === 'backup' && (
        <div className="bg-slate-800/90 border border-slate-700 rounded-2xl p-6 shadow-xl space-y-6 max-w-2xl">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center space-x-2">
              <Database className="w-5 h-5 text-emerald-400" />
              <span>Offline Database Backup & 1-Click Restore</span>
            </h3>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              Your entire medical store data (medicines, batches, invoices, suppliers, khata) is stored completely locally on your computer. Download a backup file anytime to keep on a USB drive or cloud drive.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* Export */}
            <div className="p-4 bg-slate-900 rounded-xl border border-slate-700 space-y-3">
              <h4 className="font-bold text-white text-sm">Download Backup File</h4>
              <p className="text-xs text-slate-400">Creates an instant single-file `.json` backup of all records.</p>
              <button
                onClick={handleExportBackup}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center justify-center space-x-2 cursor-pointer shadow"
              >
                <Download className="w-4 h-4" />
                <span>Export Full Backup</span>
              </button>
            </div>

            {/* Restore */}
            <div className="p-4 bg-slate-900 rounded-xl border border-slate-700 space-y-3">
              <h4 className="font-bold text-white text-sm">Restore from Backup</h4>
              <p className="text-xs text-slate-400">Restore your store records from a previously downloaded file.</p>
              <input
                type="file"
                ref={restoreFileRef}
                accept=".json"
                onChange={handleRestoreBackup}
                className="block w-full text-xs text-slate-400 file:mr-2 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-sky-600 file:text-white hover:file:bg-sky-500 cursor-pointer"
              />
            </div>

          </div>

          {backupStatus && (
            <div className="p-3 bg-emerald-500/20 border border-emerald-500 text-emerald-300 rounded-xl text-xs flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{backupStatus}</span>
            </div>
          )}
        </div>
      )}

      {/* --- MODAL: ADD EXPENSE --- */}
      {isAddExpenseModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-800 border-b border-slate-700">
              <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                <DollarSign className="w-5 h-5 text-rose-400" />
                <span>Log Store Expense</span>
              </h3>
              <button onClick={() => setIsAddExpenseModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 uppercase font-semibold mb-1">Expense Category *</label>
                <select
                  value={expenseData.category}
                  onChange={(e) => setExpenseData({ ...expenseData, category: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  {expenseCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-300 uppercase font-semibold mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={expenseData.amount}
                  onChange={(e) => setExpenseData({ ...expenseData, amount: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono text-sm font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 uppercase font-semibold mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={expenseData.date}
                  onChange={(e) => setExpenseData({ ...expenseData, date: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 uppercase font-semibold mb-1">Description / Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Weekly tea for store / AC servicing..."
                  value={expenseData.description}
                  onChange={(e) => setExpenseData({ ...expenseData, description: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddExpenseModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl font-semibold shadow-lg cursor-pointer"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL: SETTLE CUSTOMER DEBT --- */}
      {selectedCustomerForPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-800 border-b border-slate-700">
              <h3 className="text-base font-bold text-white">Settle Customer Khata Payment</h3>
              <button onClick={() => setSelectedCustomerForPayment(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSettleCustomerDebt} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-800 rounded-xl border border-slate-700">
                <div className="font-bold text-white text-sm">{selectedCustomerForPayment.name}</div>
                <div className="text-slate-400 font-mono">{selectedCustomerForPayment.phone}</div>
                <div className="mt-2 text-rose-400 font-bold">
                  Total Pending Debt: ₹{selectedCustomerForPayment.totalDue.toFixed(2)}
                </div>
              </div>

              <div>
                <label className="block text-slate-300 uppercase font-semibold mb-1">Amount Received (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={selectedCustomerForPayment.totalDue}
                  value={debtPaymentAmount}
                  onChange={(e) => setDebtPaymentAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-300 uppercase font-semibold mb-1">Payment Mode</label>
                <select
                  value={debtPaymentMode}
                  onChange={(e) => setDebtPaymentMode(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI / QR</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedCustomerForPayment(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold shadow-lg cursor-pointer"
                >
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL: SETTLE SUPPLIER PAYMENT --- */}
      {selectedSupplierForPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-800 border-b border-slate-700">
              <h3 className="text-base font-bold text-white">Record Distributor Payment</h3>
              <button onClick={() => setSelectedSupplierForPayment(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSettleSupplierDue} className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-slate-800 rounded-xl border border-slate-700">
                <div className="font-bold text-white text-sm">{selectedSupplierForPayment.name}</div>
                <div className="text-amber-400 font-bold mt-1">
                  Balance Due: ₹{selectedSupplierForPayment.balanceDue.toFixed(2)}
                </div>
              </div>

              <div>
                <label className="block text-slate-300 uppercase font-semibold mb-1">Amount Paid (₹) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={supplierPaymentAmount}
                  onChange={(e) => setSupplierPaymentAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white font-mono text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-300 uppercase font-semibold mb-1">Payment Mode</label>
                <select
                  value={supplierPaymentMode}
                  onChange={(e) => setSupplierPaymentMode(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI / Net Banking</option>
                  <option value="BANK">Bank Cheque / RTGS</option>
                </select>
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedSupplierForPayment(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold shadow-lg cursor-pointer"
                >
                  Save Payment Voucher
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
