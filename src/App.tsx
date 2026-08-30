import React, { useState, useEffect } from 'react';
import { StoreSettings } from './types';
import { db } from './services/db';
import { Navbar } from './components/Navbar';
import { SalesPOSPage } from './pages/SalesPOSPage';
import { InventoryPage } from './pages/InventoryPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { AccountingPage } from './pages/AccountingPage';
import { SettingsModal } from './components/SettingsModal';

export const App: React.FC = () => {
  const [activePage, setActivePage] = useState<'pos' | 'inventory' | 'purchases' | 'accounting'>('pos');
  const [settings, setSettings] = useState<StoreSettings>(db.getStoreSettings());
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Global Keyboard Shortcuts (F1 to F4)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        setActivePage('pos');
      } else if (e.key === 'F2') {
        e.preventDefault();
        setActivePage('inventory');
      } else if (e.key === 'F3') {
        e.preventDefault();
        setActivePage('purchases');
      } else if (e.key === 'F4') {
        e.preventDefault();
        setActivePage('accounting');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      
      {/* Top Navbar */}
      <Navbar
        activePage={activePage}
        setActivePage={setActivePage}
        settings={settings}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Main Page Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {activePage === 'pos' && <SalesPOSPage settings={settings} />}
        {activePage === 'inventory' && <InventoryPage />}
        {activePage === 'purchases' && <PurchasesPage />}
        {activePage === 'accounting' && <AccountingPage settings={settings} />}
      </main>

      {/* Bottom Footer (Hidden on Print) */}
      <footer className="no-print border-t border-slate-800/80 py-4 bg-slate-950 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div>
            <span>{settings.storeName}</span> • <span className="text-emerald-500">Local Offline System</span>
          </div>
          <div className="flex items-center space-x-4 text-[11px]">
            <span><kbd className="bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded border border-slate-700">F1</kbd> POS Bill</span>
            <span><kbd className="bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded border border-slate-700">F2</kbd> Inventory</span>
            <span><kbd className="bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded border border-slate-700">F3</kbd> Purchases</span>
            <span><kbd className="bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded border border-slate-700">F4</kbd> Accounts</span>
          </div>
        </div>
      </footer>

      {/* Store Settings Modal */}
      {isSettingsOpen && (
        <SettingsModal
          settings={settings}
          onClose={() => setIsSettingsOpen(false)}
          onSave={(updated) => setSettings(updated)}
        />
      )}

    </div>
  );
};

export default App;
