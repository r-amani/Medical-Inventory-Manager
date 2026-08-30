# 💊 SKM Medical Store Management System

> **Offline-First Pharmacy ERP, Inventory Clearance, & Point-of-Sale (POS) Desktop Application** built with React 19, TypeScript, Electron, and Tailwind CSS.

---

## 🌟 Key Features

### 1. 💳 Rapid Keyboard-First POS Billing (`F1`)
- **Instant Search**: Typeahead search by Brand Name (*Dolo 650*, *Augmentin 625*) or Generic Salt Composition (*Paracetamol*, *Amoxicillin*).
- **⚡ Priority Old Stock Clearance Engine**: Automatically prioritizes and allocates unbilled opening physical stock before newer distributor batches.
- **FEFO Batch Allocation**: Automatically selects the earliest-expiring batch in stock to avoid dispensing expired medicines.
- **Credit (Udhar Khata) Alerts**: Displays an instant debt warning banner when entering a customer's phone number with outstanding balances.
- **A4 / A5 Tax Invoice Engine**: Formatted print engine with Drug License numbers (DL 20B/21B), GSTIN, GST breakdown (CGST/SGST), amount in words, and pharmacist signature area.

### 2. 📦 Inventory Management & Old Stock Tracker (`F2`)
- **⚡ Legacy Opening Stock Tracker**: Real-time progress bar showing `% Cleared`, remaining old batches, and remaining physical units.
- **Milestone Notification**: Logs celebratory status when 100% of old opening stock has been sold out.
- **Multi-Batch Tracking**: Batch number, expiry date (YYYY-MM), stock quantities, purchase rate, MRP, and selling price.
- **Quick Status Filters**: `⚡ Old Stock`, `⚠️ Low Stock`, `⏰ Near Expiry (90 Days)`, `❌ Expired`, `🚫 Out of Stock`.
- **Excel Bulk Import/Export**: 1-click template download and bulk upload with optional legacy stock tagging.

### 3. 🛒 Purchases & Distributor Inward (`F3`)
- **Distributor Inward Billing**: Inward supplier stock bills with invoice numbers, payment terms (Cash / Credit / UPI), and auto-updated inventory.
- **Supplier Ledger**: Tracks distributor balances, paid amounts, and dues.

### 4. 📊 Store Accounting, Daybook & Backup (`F4`)
- **Daily Daybook**: Inflow vs. outflow tracking (cash collections vs. shop expenses like rent, power, tea, salaries).
- **Customer Khata (Udhar)**: Customer debt ledger with 1-click payment collection receipts.
- **1-Click Database Backup & Restore**: Download full database as JSON for offline USB backups and instant recovery.

---

## 🛠️ Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Desktop Runtime**: Electron 44, Electron Builder
- **Data Persistence**: Offline-First LocalStorage & LevelDB engine
- **Spreadsheet Processing**: SheetJS (XLSX)
- **Print Formatting**: CSS Paged Media for standard A4/A5 laser/inkjet printers

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn

### Installation & Local Run
```bash
# 1. Clone the repository
git clone https://github.com/your-username/skm-medical-store.git

# 2. Navigate to project folder
cd skm-medical-store

# 3. Install dependencies
npm install

# 4. Start local development server
npm run dev

# 5. Launch in Electron Desktop Mode
npm run start
```

### Packaging Windows Installer (`.exe`)
```bash
# Build production bundle and generate Windows desktop installer
npm run dist
```
The standalone `.exe` will be generated inside the `dist-electron/` directory.

---

## 📄 License
This project is open source and available under the [MIT License](LICENSE).
