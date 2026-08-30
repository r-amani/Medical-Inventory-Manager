import React, { useState, useEffect } from 'react';
import { StoreSettings } from '../types';
import { db } from '../services/db';
import {
  Pill,
  Package,
  ShoppingCart,
  CreditCard,
  BookOpen,
  Settings,
  Database,
  Calendar,
  Clock,
  Zap,
  CheckCircle2,
} from 'lucide-react';

interface NavbarProps {
  activePage: 'pos' | 'inventory' | 'purchases' | 'accounting';
  setActivePage: (page: 'pos' | 'inventory' | 'purchases' | 'accounting') => void;
  settings: StoreSettings;
  onOpenSettings: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activePage,
  setActivePage,
  settings,
  onOpenSettings,
}) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [legacyStats, setLegacyStats] = useState(db.getLegacyStockStats());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
      setLegacyStats(db.getLegacyStockStats());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="no-print bg-slate-900/95 backdrop-blur-md border-b border-slate-800 sticky top-0 z-40">
      
      {/* Top Thin Bar: Pharmacy Details, Legacy Stock Tracker & Clock */}
      <div className="bg-slate-950 px-4 py-1 border-b border-slate-800/80 flex flex-wrap items-center justify-between text-[11px] text-slate-400">
        <div className="flex items-center space-x-3">
          <span className="font-semibold text-emerald-400">DL: {settings.dlNumber}</span>
          <span className="text-slate-600">|</span>
          <span>GSTIN: <strong className="text-slate-300 font-mono">{settings.gstin}</strong></span>
          <span className="text-slate-600 hidden sm:inline">|</span>
          <span className="text-slate-400 hidden sm:inline">{settings.phone}</span>
        </div>

        {/* Live Old Stock Tracker Badge */}
        {legacyStats.totalLegacyBatchesCount > 0 && (
          <div className="flex items-center space-x-2">
            {legacyStats.isAllCleared ? (
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full font-semibold text-[10px]">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>🎉 All Old Stock Cleared!</span>
              </span>
            ) : (
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full font-semibold text-[10px]">
                <Zap className="w-3 h-3 text-amber-400 animate-pulse" />
                <span>Old Stock: {legacyStats.percentCleared}% Cleared ({legacyStats.remainingLegacyUnits} units left)</span>
              </span>
            )}
          </div>
        )}

        <div className="flex items-center space-x-3 font-mono">
          <span className="flex items-center text-slate-300">
            <Clock className="w-3 h-3 mr-1 text-emerald-400" />
            {currentTime.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-400">
            {currentTime.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
        </div>
      </div>

      {/* Main Nav Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
        
        {/* Brand & Store Name */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-emerald-500/20 border border-emerald-500/40 rounded-xl flex items-center justify-center text-emerald-400 shadow-md shadow-emerald-950/40">
            <Pill className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-base font-black text-white tracking-tight flex items-center space-x-2">
              <span>{settings.storeName}</span>
            </h1>
            <p className="text-[11px] text-emerald-400 font-medium">{settings.tagline}</p>
          </div>
        </div>

        {/* The 4 Core Navigation Modules */}
        <nav className="flex items-center space-x-1.5 sm:space-x-2 bg-slate-950/80 p-1.5 rounded-2xl border border-slate-800">
          
          {/* POS Billing (F1) */}
          <button
            onClick={() => setActivePage('pos')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activePage === 'pos'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Sales POS</span>
            <span className="hidden md:inline text-[10px] bg-black/30 px-1.5 py-0.5 rounded font-mono text-emerald-200">
              F1
            </span>
          </button>

          {/* Inventory (F2) */}
          <button
            onClick={() => setActivePage('inventory')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activePage === 'inventory'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Inventory</span>
            <span className="hidden md:inline text-[10px] bg-black/30 px-1.5 py-0.5 rounded font-mono text-emerald-200">
              F2
            </span>
          </button>

          {/* Purchases (F3) */}
          <button
            onClick={() => setActivePage('purchases')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activePage === 'purchases'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Purchases</span>
            <span className="hidden md:inline text-[10px] bg-black/30 px-1.5 py-0.5 rounded font-mono text-emerald-200">
              F3
            </span>
          </button>

          {/* Accounting (F4) */}
          <button
            onClick={() => setActivePage('accounting')}
            className={`flex items-center space-x-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activePage === 'accounting'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/50'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Daybook & Accounting</span>
            <span className="hidden md:inline text-[10px] bg-black/30 px-1.5 py-0.5 rounded font-mono text-emerald-200">
              F4
            </span>
          </button>

        </nav>

        {/* Right Action: Store Settings */}
        <div className="flex items-center space-x-2">
          <button
            onClick={onOpenSettings}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            title="Store Settings & Invoice Customization"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>

      </div>
    </header>
  );
};
