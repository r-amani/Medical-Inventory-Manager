import React, { useState, useEffect, useMemo, useRef } from 'react';
import { MedicineWithBatches, Medicine, Batch } from '../types';
import { db } from '../services/db';
import {
  Package,
  Plus,
  Search,
  Filter,
  AlertTriangle,
  Clock,
  Layers,
  FileSpreadsheet,
  Download,
  Upload,
  Edit2,
  Trash2,
  Calendar,
  DollarSign,
  CheckCircle2,
  X,
  PlusCircle,
  TrendingDown,
  RefreshCw,
} from 'lucide-react';

export const InventoryPage: React.FC = () => {
  const [medicines, setMedicines] = useState<MedicineWithBatches[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [activeTab, setActiveTab] = useState<'all' | 'legacy_stock' | 'low_stock' | 'near_expiry' | 'expired' | 'out_of_stock'>('all');

  // Modals state
  const [isAddMedModalOpen, setIsAddMedModalOpen] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [selectedMedForBatches, setSelectedMedForBatches] = useState<MedicineWithBatches | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importAsLegacy, setImportAsLegacy] = useState(true);

  // Form states for Medicine
  const [medFormData, setMedFormData] = useState({
    name: '',
    genericName: '',
    category: 'Tablet',
    manufacturer: '',
    rackLocation: '',
    minStockAlert: 15,
    hsnCode: '3004',
  });

  // Autocomplete states
  const [suggestions, setSuggestions] = useState<{name: string, genericName: string, manufacturer: string}[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Form state for New Batch inside Batch Modal
  const [batchFormData, setBatchFormData] = useState({
    batchNumber: '',
    expiryDate: '',
    quantity: 10,
    purchaseRate: 0,
    mrp: 0,
    sellingPrice: 0,
    isLegacyStock: true,
  });

  // Import Status
  const [importStatus, setImportStatus] = useState<{ success?: string; error?: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadData = () => {
    const data = db.getMedicinesWithBatches();
    setMedicines(data);
    if (selectedMedForBatches) {
      const refreshed = data.find((m) => m.id === selectedMedForBatches.id);
      setSelectedMedForBatches(refreshed || null);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Quick Stats Calculations
  const now = new Date();
  const currentYearMonth = now.toISOString().slice(0, 7);
  
  // 90 days threshold in YYYY-MM
  const nearExpiryDate = new Date();
  nearExpiryDate.setDate(nearExpiryDate.getDate() + 90);
  const nearExpiryYearMonth = nearExpiryDate.toISOString().slice(0, 7);

  const legacyStats = useMemo(() => db.getLegacyStockStats(), [medicines]);

  const stats = useMemo(() => {
    let totalItems = medicines.length;
    let totalStockUnits = 0;
    let lowStockCount = 0;
    let nearExpiryCount = 0;
    let expiredCount = 0;
    let outOfStockCount = 0;

    medicines.forEach((m) => {
      totalStockUnits += m.totalStock;
      if (m.totalStock === 0) outOfStockCount++;
      else if (m.totalStock <= m.minStockAlert) lowStockCount++;

      m.batches.forEach((b) => {
        if (b.expiryDate < currentYearMonth) {
          expiredCount++;
        } else if (b.expiryDate <= nearExpiryYearMonth) {
          nearExpiryCount++;
        }
      });
    });

    return { totalItems, totalStockUnits, lowStockCount, nearExpiryCount, expiredCount, outOfStockCount };
  }, [medicines, currentYearMonth, nearExpiryYearMonth]);

  // Filtered medicines
  const filteredMedicines = useMemo(() => {
    return medicines.filter((med) => {
      // Search match
      const query = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !query ||
        med.name.toLowerCase().includes(query) ||
        (med.genericName && med.genericName.toLowerCase().includes(query)) ||
        (med.manufacturer && med.manufacturer.toLowerCase().includes(query)) ||
        (med.rackLocation && med.rackLocation.toLowerCase().includes(query)) ||
        med.batches.some((b) => b.batchNumber.toLowerCase().includes(query));

      if (!matchesSearch) return false;

      // Category match
      if (selectedCategory !== 'ALL' && med.category !== selectedCategory) {
        return false;
      }

      // Tab match
      if (activeTab === 'legacy_stock') {
        return med.batches.some((b) => b.isLegacyStock && b.quantity > 0);
      }
      if (activeTab === 'low_stock') {
        return med.totalStock > 0 && med.totalStock <= med.minStockAlert;
      }
      if (activeTab === 'out_of_stock') {
        return med.totalStock === 0;
      }
      if (activeTab === 'near_expiry') {
        return med.batches.some((b) => b.expiryDate >= currentYearMonth && b.expiryDate <= nearExpiryYearMonth);
      }
      if (activeTab === 'expired') {
        return med.batches.some((b) => b.expiryDate < currentYearMonth);
      }

      return true;
    });
  }, [medicines, searchTerm, selectedCategory, activeTab, currentYearMonth, nearExpiryYearMonth]);

  const categories = ['ALL', 'Tablet', 'Capsule', 'Syrup', 'Injection', 'Ointment', 'Drops', 'Inhaler', 'Powder', 'Surgical', 'Other'];

  const handleOpenAddMedicine = (medToEdit?: Medicine) => {
    if (medToEdit) {
      setEditingMedicine(medToEdit);
      setMedFormData({
        name: medToEdit.name,
        genericName: medToEdit.genericName || '',
        category: medToEdit.category || 'Tablet',
        manufacturer: medToEdit.manufacturer || '',
        rackLocation: medToEdit.rackLocation || '',
        minStockAlert: medToEdit.minStockAlert,
        hsnCode: medToEdit.hsnCode || '3004',
      });
    } else {
      setEditingMedicine(null);
      setMedFormData({
        name: '',
        genericName: '',
        category: 'Tablet',
        manufacturer: '',
        rackLocation: '',
        minStockAlert: 15,
        hsnCode: '3004',
      });
    }
    setIsAddMedModalOpen(true);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const handleMedicineNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setMedFormData({ ...medFormData, name: val });
    
    if (val.trim().length < 3) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    
    setIsSearching(true);
    setShowSuggestions(true);
    
    searchTimeout.current = setTimeout(async () => {
      try {
        if (window.electronAPI?.searchMedicines) {
          // Electron Environment
          const results = await window.electronAPI.searchMedicines(val);
          setSuggestions(results);
        } else {
          // Web Environment (via Vite Proxy)
          const res = await fetch(`/api/pharmeasy/?p=1&q=${encodeURIComponent(val)}`);
          if (res.ok) {
            const data = await res.json();
            if (data?.data?.products) {
              const mapped = data.data.products.slice(0, 10).map((p: any) => ({
                name: p.name || '',
                manufacturer: p.manufacturer || '',
                genericName: p.compositions?.length > 0 
                  ? p.compositions.map((c: any) => c.name).join(' + ') 
                  : (p.moleculeName || '')
              }));
              setSuggestions(mapped);
            }
          }
        }
      } catch (err) {
        console.error('Search failed:', err);
      } finally {
        setIsSearching(false);
      }
    }, 300);
  };

  const handleSelectSuggestion = (s: {name: string, genericName: string, manufacturer: string}) => {
    let guessedCategory = 'Tablet';
    const lowerName = s.name.toLowerCase();
    if (lowerName.includes('syrup')) guessedCategory = 'Syrup';
    else if (lowerName.includes('capsule')) guessedCategory = 'Capsule';
    else if (lowerName.includes('injection')) guessedCategory = 'Injection';
    else if (lowerName.includes('ointment') || lowerName.includes('cream')) guessedCategory = 'Ointment';
    else if (lowerName.includes('drops')) guessedCategory = 'Drops';
    else if (lowerName.includes('inhaler')) guessedCategory = 'Inhaler';
    else if (lowerName.includes('powder')) guessedCategory = 'Powder';

    setMedFormData({
      ...medFormData,
      name: s.name,
      genericName: s.genericName,
      manufacturer: s.manufacturer,
      category: guessedCategory
    });
    setShowSuggestions(false);
  };

  const handleSaveMedicine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!medFormData.name.trim()) return;

    db.saveMedicine({
      id: editingMedicine?.id,
      name: medFormData.name,
      genericName: medFormData.genericName,
      category: medFormData.category,
      manufacturer: medFormData.manufacturer,
      rackLocation: medFormData.rackLocation,
      minStockAlert: Number(medFormData.minStockAlert),
      hsnCode: medFormData.hsnCode,
    });

    setIsAddMedModalOpen(false);
    loadData();
  };

  const handleDeleteMedicine = (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete "${name}" and all its batch records?`)) {
      db.deleteMedicine(id);
      loadData();
      if (selectedMedForBatches?.id === id) {
        setSelectedMedForBatches(null);
      }
    }
  };

  const handleAddBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMedForBatches || !batchFormData.batchNumber.trim()) return;

    db.saveBatch({
      medicineId: selectedMedForBatches.id,
      batchNumber: batchFormData.batchNumber,
      expiryDate: batchFormData.expiryDate,
      quantity: Number(batchFormData.quantity),
      purchaseRate: Number(batchFormData.purchaseRate),
      mrp: Number(batchFormData.mrp),
      sellingPrice: Number(batchFormData.sellingPrice) || Number(batchFormData.mrp),
      isLegacyStock: batchFormData.isLegacyStock,
    });

    setBatchFormData({
      batchNumber: '',
      expiryDate: '',
      quantity: 10,
      purchaseRate: 0,
      mrp: 0,
      sellingPrice: 0,
      isLegacyStock: true,
    });

    loadData();
  };

  const handleAdjustStock = (batchId: string, delta: number) => {
    db.adjustBatchStock(batchId, delta);
    loadData();
  };

  const handleDeleteBatch = (batchId: string) => {
    if (window.confirm('Delete this batch entry?')) {
      db.deleteBatch(batchId);
      loadData();
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result as ArrayBuffer;
        const result = db.importInventoryFromExcel(buffer, importAsLegacy);
        setImportStatus({
          success: `Successfully imported ${result.importedCount} medicines/batches! (${result.errorCount} skipped)`,
        });
        loadData();
      } catch (err) {
        setImportStatus({ error: 'Failed to process Excel file. Please use the sample template format.' });
      }
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <div className="space-y-6">
      
      {/* Legacy Stock Clearance Progress Banner (if legacy batches exist) */}
      {legacyStats.totalLegacyBatchesCount > 0 && (
        <div className={`p-4 rounded-2xl border shadow-xl transition-all ${
          legacyStats.isAllCleared
            ? 'bg-emerald-950/40 border-emerald-500/60'
            : 'bg-slate-900/90 border-amber-500/40'
        }`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-2.5">
            <div className="flex items-center space-x-3">
              <div className={`p-2 rounded-xl ${
                legacyStats.isAllCleared ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
              }`}>
                {legacyStats.isAllCleared ? <CheckCircle2 className="w-5 h-5" /> : <RefreshCw className="w-5 h-5 animate-spin" />}
              </div>
              <div>
                <h4 className="text-sm font-bold text-white flex items-center space-x-2">
                  <span>{legacyStats.isAllCleared ? '🎉 All Legacy / Old Opening Stock Sold Out!' : '⚡ Old Opening Stock Clearance Tracker'}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                    legacyStats.isAllCleared ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                  }`}>
                    {legacyStats.percentCleared}% Cleared
                  </span>
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  {legacyStats.isAllCleared
                    ? 'All unbilled physical opening stock has been cleared from inventory. All active stock is now 100% verified against bills!'
                    : `Selling old stock first: ${legacyStats.remainingLegacyBatchesCount} old batches (${legacyStats.remainingLegacyUnits} units) left to clear.`}
                </p>
              </div>
            </div>

            <button
              onClick={() => setActiveTab('legacy_stock')}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-xl text-xs font-semibold border border-amber-500/30 cursor-pointer shrink-0 transition-all"
            >
              Filter Old Stock Items ({legacyStats.remainingLegacyBatchesCount})
            </button>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden border border-slate-700">
            <div
              className={`h-full transition-all duration-500 ${
                legacyStats.isAllCleared ? 'bg-emerald-500' : 'bg-gradient-to-r from-amber-500 to-emerald-500'
              }`}
              style={{ width: `${Math.max(5, legacyStats.percentCleared)}%` }}
            />
          </div>
        </div>
      )}

      {/* Top Banner Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
        <div className="bg-slate-800/80 border border-slate-700/80 p-4 rounded-xl shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-xs font-semibold uppercase">Total Items</span>
            <Package className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-white">{stats.totalItems}</div>
          <div className="text-[11px] text-slate-400 mt-1">{stats.totalStockUnits} total units in stock</div>
        </div>

        {/* Legacy Old Stock Button */}
        <div
          onClick={() => setActiveTab('legacy_stock')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'legacy_stock'
              ? 'bg-amber-950/40 border-amber-500 shadow-md ring-1 ring-amber-500'
              : 'bg-slate-800/80 border-slate-700/80 hover:border-amber-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-amber-400 mb-1">
            <span className="text-xs font-semibold uppercase">⚡ Old Stock</span>
            <span className="text-[10px] font-bold bg-amber-500/20 px-1.5 py-0.5 rounded text-amber-300">FEFO</span>
          </div>
          <div className="text-2xl font-bold text-amber-300">{legacyStats.remainingLegacyBatchesCount}</div>
          <div className="text-[11px] text-amber-400/80 mt-1">{legacyStats.remainingLegacyUnits} old units left</div>
        </div>

        <div
          onClick={() => setActiveTab('low_stock')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'low_stock'
              ? 'bg-amber-950/40 border-amber-500 shadow-md ring-1 ring-amber-500'
              : 'bg-slate-800/80 border-slate-700/80 hover:border-amber-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-amber-400 mb-1">
            <span className="text-xs font-semibold uppercase">Low Stock</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-amber-300">{stats.lowStockCount}</div>
          <div className="text-[11px] text-amber-400/80 mt-1">Below minimum threshold</div>
        </div>

        <div
          onClick={() => setActiveTab('near_expiry')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'near_expiry'
              ? 'bg-amber-950/40 border-amber-500 shadow-md ring-1 ring-amber-500'
              : 'bg-slate-800/80 border-slate-700/80 hover:border-amber-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-amber-400 mb-1">
            <span className="text-xs font-semibold uppercase">Near Expiry</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-amber-300">{stats.nearExpiryCount}</div>
          <div className="text-[11px] text-amber-400/80 mt-1">Expiring within 90 days</div>
        </div>

        <div
          onClick={() => setActiveTab('expired')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'expired'
              ? 'bg-rose-950/40 border-rose-500 shadow-md ring-1 ring-rose-500'
              : 'bg-slate-800/80 border-slate-700/80 hover:border-rose-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-rose-400 mb-1">
            <span className="text-xs font-semibold uppercase">Expired Stock</span>
            <TrendingDown className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-rose-400">{stats.expiredCount}</div>
          <div className="text-[11px] text-rose-400/80 mt-1">Expired batches</div>
        </div>

        <div
          onClick={() => setActiveTab('out_of_stock')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'out_of_stock'
              ? 'bg-red-950/40 border-red-500 shadow-md ring-1 ring-red-500'
              : 'bg-slate-800/80 border-slate-700/80 hover:border-red-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-red-400 mb-1">
            <span className="text-xs font-semibold uppercase">Out of Stock</span>
            <X className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-red-300">{stats.outOfStockCount}</div>
          <div className="text-[11px] text-red-400/80 mt-1">0 balance medicines</div>
        </div>

        <div
          onClick={() => setActiveTab('all')}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'all'
              ? 'bg-emerald-950/40 border-emerald-500 shadow-md ring-1 ring-emerald-500'
              : 'bg-slate-800/80 border-slate-700/80 hover:border-emerald-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-emerald-400 mb-1">
            <span className="text-xs font-semibold uppercase">All Stock</span>
            <Layers className="w-4 h-4" />
          </div>
          <div className="text-2xl font-bold text-emerald-300">View All</div>
          <div className="text-[11px] text-emerald-400/80 mt-1">Reset all filters</div>
        </div>
      </div>

      {/* Action Bar & Search */}
      <div className="bg-slate-800/90 border border-slate-700 p-4 rounded-2xl shadow-lg flex flex-col lg:flex-row gap-4 items-stretch lg:items-center justify-between">
        
        {/* Search input */}
        <div className="relative flex-1">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search medicine brand name, generic salt (e.g. Paracetamol), rack, or batch #..."
            className="w-full pl-11 pr-4 py-2.5 bg-slate-900/90 border border-slate-700 rounded-xl text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-sm font-medium"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => handleOpenAddMedicine()}
            className="flex items-center space-x-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl shadow-lg shadow-emerald-950/40 transition-all cursor-pointer text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Medicine</span>
          </button>

          <button
            onClick={() => setIsImportModalOpen(true)}
            className="flex items-center space-x-2 px-3.5 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 font-medium rounded-xl transition-all cursor-pointer text-sm"
          >
            <Upload className="w-4 h-4 text-emerald-400" />
            <span>Import Excel</span>
          </button>

          <button
            onClick={() => db.exportInventoryToExcel()}
            className="flex items-center space-x-2 px-3.5 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 font-medium rounded-xl transition-all cursor-pointer text-sm"
          >
            <Download className="w-4 h-4 text-sky-400" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* Categories Bar */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-none text-xs">
        <span className="text-slate-400 font-semibold uppercase text-[11px] mr-1 flex items-center">
          <Filter className="w-3 h-3 mr-1" /> Category:
        </span>
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg font-medium transition-all shrink-0 cursor-pointer ${
              selectedCategory === cat
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Main Medicine Table */}
      <div className="bg-slate-800/80 border border-slate-700 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-900/90 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-700">
              <tr>
                <th className="py-3.5 px-4">Medicine & Composition</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Rack / Shelf</th>
                <th className="py-3.5 px-4">Batches</th>
                <th className="py-3.5 px-4">Nearest Expiry</th>
                <th className="py-3.5 px-4 text-right">In-Stock Qty</th>
                <th className="py-3.5 px-4 text-right">Price Range (₹)</th>
                <th className="py-3.5 px-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/60">
              {filteredMedicines.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Package className="w-12 h-12 mx-auto text-slate-600 mb-2" />
                    <p className="font-semibold text-base text-slate-300">No medicines found</p>
                    <p className="text-xs text-slate-500 mt-1">Try adjusting your search filter or add a new medicine.</p>
                  </td>
                </tr>
              ) : (
                filteredMedicines.map((med) => {
                  const isLowStock = med.totalStock > 0 && med.totalStock <= med.minStockAlert;
                  const isOutOfStock = med.totalStock === 0;
                  const isExpired = med.nearestExpiry && med.nearestExpiry < currentYearMonth;
                  const isNearExpiry = med.nearestExpiry && med.nearestExpiry <= nearExpiryYearMonth && !isExpired;

                  return (
                    <tr key={med.id} className="hover:bg-slate-700/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-white text-base">{med.name}</span>
                          {med.hasLegacyStock && (
                            <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full font-bold text-[10px] flex items-center space-x-1">
                              <span>⚡ Old Stock</span>
                            </span>
                          )}
                        </div>
                        {med.genericName && (
                          <div className="text-xs text-emerald-400 font-medium">{med.genericName}</div>
                        )}
                        {med.manufacturer && (
                          <div className="text-[11px] text-slate-400">{med.manufacturer}</div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 bg-slate-700/80 text-slate-300 rounded-md text-xs font-medium">
                          {med.category}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-mono text-xs font-semibold text-slate-300 bg-slate-900/60 px-2 py-1 rounded border border-slate-700">
                          {med.rackLocation || 'Not Assigned'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => setSelectedMedForBatches(med)}
                          className="flex items-center space-x-1.5 px-2.5 py-1 bg-slate-700 hover:bg-slate-600 text-sky-300 rounded-lg text-xs font-semibold cursor-pointer transition-colors"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>{med.batches.length} {med.batches.length === 1 ? 'Batch' : 'Batches'}</span>
                        </button>
                      </td>

                      <td className="py-3.5 px-4">
                        {med.nearestExpiry ? (
                          <span
                            className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              isExpired
                                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                                : isNearExpiry
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'text-slate-300'
                            }`}
                          >
                            <Calendar className="w-3 h-3" />
                            <span>{med.nearestExpiry}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">No batch</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="font-bold text-base">
                          <span
                            className={`${
                              isOutOfStock
                                ? 'text-rose-400'
                                : isLowStock
                                ? 'text-amber-400'
                                : 'text-white'
                            }`}
                          >
                            {med.totalStock}
                          </span>
                          <span className="text-xs text-slate-400 ml-1">units</span>
                        </div>
                        {isLowStock && (
                          <div className="text-[10px] text-amber-400 font-semibold">Min: {med.minStockAlert}</div>
                        )}
                        {isOutOfStock && (
                          <div className="text-[10px] text-rose-400 font-bold">Out of stock</div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono">
                        {med.minPrice > 0 ? (
                          <span className="text-slate-200 font-semibold">
                            {med.minPrice === med.maxPrice
                              ? `₹${med.minPrice.toFixed(2)}`
                              : `₹${med.minPrice.toFixed(2)} - ₹${med.maxPrice.toFixed(2)}`}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-500">--</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            onClick={() => handleOpenAddMedicine(med)}
                            className="p-1.5 text-slate-400 hover:text-sky-400 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                            title="Edit Medicine"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            onClick={() => handleDeleteMedicine(med.id, med.name)}
                            className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                            title="Delete Medicine"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- MODAL 1: ADD / EDIT MEDICINE --- */}
      {isAddMedModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-800 border-b border-slate-700">
              <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                <Package className="w-5 h-5 text-emerald-400" />
                <span>{editingMedicine ? 'Edit Medicine Details' : 'Add New Medicine to Catalog'}</span>
              </h3>
              <button
                onClick={() => setIsAddMedModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMedicine} className="p-6 space-y-4 text-sm">
              <div className="relative">
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Medicine / Brand Name <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={medFormData.name}
                  onChange={handleMedicineNameChange}
                  onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                  placeholder="e.g. Dolo 650 Tablet, Augmentin 625 Duo"
                  className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                
                {/* Autocomplete Dropdown */}
                {showSuggestions && (medFormData.name.length >= 3) && (
                  <div className="absolute z-10 w-full mt-1 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl max-h-60 overflow-y-auto">
                    {isSearching ? (
                      <div className="p-3 text-center text-slate-400 text-xs flex items-center justify-center space-x-2">
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Searching online database...</span>
                      </div>
                    ) : suggestions.length > 0 ? (
                      <ul className="py-1">
                        {suggestions.map((s, idx) => (
                          <li 
                            key={idx}
                            onMouseDown={(e) => {
                              e.preventDefault(); // Prevent input from losing focus
                              handleSelectSuggestion(s);
                            }}
                            className="px-3 py-2 hover:bg-slate-700 cursor-pointer border-b border-slate-700/50 last:border-0"
                          >
                            <div className="font-medium text-white">{s.name}</div>
                            <div className="text-xs text-slate-400 mt-0.5 line-clamp-1">{s.genericName}</div>
                            {s.manufacturer && (
                              <div className="text-[10px] text-emerald-400 mt-0.5 font-medium uppercase tracking-wider">{s.manufacturer}</div>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="p-3 text-center text-slate-500 text-xs">
                        No matches found.
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                  Generic / Salt Composition
                </label>
                <input
                  type="text"
                  value={medFormData.genericName}
                  onChange={(e) => setMedFormData({ ...medFormData, genericName: e.target.value })}
                  placeholder="e.g. Paracetamol 650mg, Amoxicillin + Clavulanic Acid"
                  className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Category
                  </label>
                  <select
                    value={medFormData.category}
                    onChange={(e) => setMedFormData({ ...medFormData, category: e.target.value })}
                    className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  >
                    {categories.filter((c) => c !== 'ALL').map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Manufacturer / Brand
                  </label>
                  <input
                    type="text"
                    value={medFormData.manufacturer}
                    onChange={(e) => setMedFormData({ ...medFormData, manufacturer: e.target.value })}
                    placeholder="e.g. Cipla, Sun Pharma"
                    className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Rack / Shelf Location
                  </label>
                  <input
                    type="text"
                    value={medFormData.rackLocation}
                    onChange={(e) => setMedFormData({ ...medFormData, rackLocation: e.target.value })}
                    placeholder="Rack A-1"
                    className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    Min Stock Alert
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={medFormData.minStockAlert}
                    onChange={(e) => setMedFormData({ ...medFormData, minStockAlert: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 uppercase mb-1">
                    HSN Code
                  </label>
                  <input
                    type="text"
                    value={medFormData.hsnCode}
                    onChange={(e) => setMedFormData({ ...medFormData, hsnCode: e.target.value })}
                    placeholder="3004"
                    className="w-full px-3.5 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddMedModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-semibold shadow-lg cursor-pointer"
                >
                  {editingMedicine ? 'Update Medicine' : 'Save Medicine'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL 2: MANAGE BATCHES --- */}
      {selectedMedForBatches && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden my-6">
            <div className="flex items-center justify-between px-6 py-4 bg-slate-800 border-b border-slate-700">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                  <Layers className="w-5 h-5 text-sky-400" />
                  <span>Batch & Stock Management</span>
                </h3>
                <p className="text-xs text-emerald-400 font-medium">
                  {selectedMedForBatches.name} ({selectedMedForBatches.genericName || selectedMedForBatches.category})
                </p>
              </div>
              <button
                onClick={() => setSelectedMedForBatches(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              
              {/* Existing Batches List */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                  Current Batches (Sorted by First-Expiring FEFO)
                </h4>

                {selectedMedForBatches.batches.length === 0 ? (
                  <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4 text-center text-slate-400 text-sm">
                    No batches recorded yet. Add an initial batch below.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {selectedMedForBatches.batches.map((batch) => {
                      const isExpired = batch.expiryDate < currentYearMonth;
                      const isNear = batch.expiryDate <= nearExpiryYearMonth && !isExpired;

                      return (
                        <div
                          key={batch.id}
                          className={`border rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs ${
                            batch.isLegacyStock
                              ? 'bg-amber-950/20 border-amber-500/40'
                              : 'bg-slate-800/90 border-slate-700'
                          }`}
                        >
                          <div className="flex items-center space-x-3">
                            <span className="font-mono text-sm font-bold text-white bg-slate-900 px-2.5 py-1 rounded border border-slate-700">
                              {batch.batchNumber}
                            </span>
                            {batch.isLegacyStock ? (
                              <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded font-bold text-[10px]">
                                ⚡ Old Opening Stock (Clear First)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded font-semibold text-[10px]">
                                ✓ Regular Stock
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded font-semibold ${
                                isExpired
                                  ? 'bg-rose-500/20 text-rose-400'
                                  : isNear
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'text-slate-300'
                              }`}
                            >
                              Exp: {batch.expiryDate}
                            </span>
                          </div>

                          <div className="flex items-center space-x-4 font-mono">
                            <div>
                              <span className="text-slate-400 text-[10px] block">Purchase:</span>
                              <span className="text-slate-300">₹{batch.purchaseRate.toFixed(2)}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 text-[10px] block">MRP:</span>
                              <span className="text-slate-300">₹{batch.mrp.toFixed(2)}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 text-[10px] block">Sell Price:</span>
                              <span className="text-emerald-400 font-bold">₹{batch.sellingPrice.toFixed(2)}</span>
                            </div>
                          </div>

                          {/* Quick stock stepper */}
                          <div className="flex items-center space-x-2">
                            <span className="text-slate-400 text-[10px]">Stock:</span>
                            <div className="flex items-center bg-slate-900 rounded-lg border border-slate-700">
                              <button
                                onClick={() => handleAdjustStock(batch.id, -1)}
                                className="px-2 py-1 text-slate-400 hover:text-white"
                                title="Reduce 1"
                              >
                                -
                              </button>
                              <span className="px-2 font-bold text-white font-mono">{batch.quantity}</span>
                              <button
                                onClick={() => handleAdjustStock(batch.id, 1)}
                                className="px-2 py-1 text-slate-400 hover:text-white"
                                title="Add 1"
                              >
                                +
                              </button>
                            </div>

                            <button
                              onClick={() => handleDeleteBatch(batch.id)}
                              className="p-1 text-slate-500 hover:text-rose-400"
                              title="Delete Batch"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Add New Batch Form */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-3 flex items-center space-x-1.5">
                  <PlusCircle className="w-4 h-4" />
                  <span>Add New Batch for this Medicine</span>
                </h4>

                <form onSubmit={handleAddBatch} className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">Batch Number *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. DL26B01"
                      value={batchFormData.batchNumber}
                      onChange={(e) => setBatchFormData({ ...batchFormData, batchNumber: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono uppercase"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">Expiry (YYYY-MM) *</label>
                    <input
                      type="month"
                      required
                      value={batchFormData.expiryDate}
                      onChange={(e) => setBatchFormData({ ...batchFormData, expiryDate: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">Quantity</label>
                    <input
                      type="number"
                      min="0"
                      value={batchFormData.quantity}
                      onChange={(e) => setBatchFormData({ ...batchFormData, quantity: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">Purchase Rate (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={batchFormData.purchaseRate}
                      onChange={(e) => setBatchFormData({ ...batchFormData, purchaseRate: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">MRP (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={batchFormData.mrp}
                      onChange={(e) =>
                        setBatchFormData({
                          ...batchFormData,
                          mrp: Number(e.target.value),
                          sellingPrice: Number(e.target.value),
                        })
                      }
                      className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-400 mb-1">Selling Price (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={batchFormData.sellingPrice}
                      onChange={(e) => setBatchFormData({ ...batchFormData, sellingPrice: Number(e.target.value) })}
                      className="w-full px-2.5 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-white font-mono"
                    />
                  </div>

                  {/* Flag as Old Physical Opening Stock */}
                  <div className="col-span-full flex items-center space-x-2 pt-1">
                    <input
                      type="checkbox"
                      id="isLegacyStockCheck"
                      checked={batchFormData.isLegacyStock}
                      onChange={(e) => setBatchFormData({ ...batchFormData, isLegacyStock: e.target.checked })}
                      className="w-4 h-4 text-emerald-600 rounded bg-slate-800 border-slate-700 focus:ring-emerald-500 cursor-pointer"
                    />
                    <label htmlFor="isLegacyStockCheck" className="text-xs text-amber-300 font-bold cursor-pointer">
                      ⚡ Mark as Old / Unbilled Physical Opening Stock (Suggest to sell first before new stock)
                    </label>
                  </div>

                  <div className="col-span-full flex justify-end pt-2">
                    <button
                      type="submit"
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl shadow cursor-pointer text-xs flex items-center space-x-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Batch to Stock</span>
                    </button>
                  </div>
                </form>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* --- MODAL 3: EXCEL BULK IMPORT --- */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-white flex items-center space-x-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                <span>Bulk Import Medicines from Excel</span>
              </h3>
              <button onClick={() => setIsImportModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Transitioning from manual paper register or another software? Download the template, paste your medicine names, batches, rates, and upload here.
            </p>

            <div className="p-4 bg-slate-800/80 rounded-xl border border-slate-700 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">1. Download Template</span>
                <button
                  onClick={() => db.generateSampleExcelTemplate()}
                  className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-sky-300 rounded-lg text-xs font-medium flex items-center space-x-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .xlsx Template</span>
                </button>
              </div>

              <div className="border-t border-slate-700 pt-3 space-y-3">
                <span className="text-xs font-semibold text-slate-200 block">2. Upload Filled Excel File</span>
                
                {/* Legacy Flag Checkbox for Excel Import */}
                <div className="flex items-center space-x-2 bg-slate-900/80 p-2.5 rounded-xl border border-slate-700">
                  <input
                    type="checkbox"
                    id="importLegacyFlag"
                    checked={importAsLegacy}
                    onChange={(e) => setImportAsLegacy(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded bg-slate-800 border-slate-700 focus:ring-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="importLegacyFlag" className="text-xs text-amber-300 font-bold cursor-pointer">
                    ⚡ Flag all imported items as Old Physical Stock (Suggested to sell first)
                  </label>
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileUpload}
                  className="block w-full text-xs text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-500 cursor-pointer"
                />
              </div>
            </div>

            {importStatus?.success && (
              <div className="p-3 bg-emerald-500/20 border border-emerald-500 text-emerald-300 rounded-xl text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{importStatus.success}</span>
              </div>
            )}

            {importStatus?.error && (
              <div className="p-3 bg-rose-500/20 border border-rose-500 text-rose-300 rounded-xl text-xs flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{importStatus.error}</span>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={() => {
                  setIsImportModalOpen(false);
                  setImportStatus(null);
                }}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-medium cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
