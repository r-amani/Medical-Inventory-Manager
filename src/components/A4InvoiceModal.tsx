import React from 'react';
import { Sale, StoreSettings } from '../types';
import { Printer, X, Download, HeartHandshake, CheckCircle } from 'lucide-react';

interface A4InvoiceModalProps {
  sale: Sale;
  settings: StoreSettings;
  onClose: () => void;
}

// Convert numbers to Indian Rupees Words
function numberToWords(num: number): string {
  if (num === 0) return 'Zero Rupees Only';
  const a = [
    '', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ',
    'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen '
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function inWords(n: number): string {
    if (n < 20) return a[n];
    const digit = n % 10;
    if (n < 100) return b[Math.floor(n / 10)] + (digit ? ' ' + a[digit] : '');
    if (n < 1000) return a[Math.floor(n / 100)] + 'Hundred ' + (n % 100 === 0 ? '' : 'and ' + inWords(n % 100));
    if (n < 100000) return inWords(Math.floor(n / 1000)) + 'Thousand ' + (n % 1000 !== 0 ? ' ' + inWords(n % 1000) : '');
    if (n < 10000000) return inWords(Math.floor(n / 100000)) + 'Lakh ' + (n % 100000 !== 0 ? ' ' + inWords(n % 100000) : '');
    return inWords(Math.floor(n / 10000000)) + 'Crore ' + (n % 10000000 !== 0 ? ' ' + inWords(n % 10000000) : '');
  }

  const integerPart = Math.floor(num);
  const decimalPart = Math.round((num - integerPart) * 100);

  let result = 'Rupees ' + inWords(integerPart);
  if (decimalPart > 0) {
    result += 'and ' + inWords(decimalPart) + 'Paise ';
  }
  return result.trim() + ' Only';
}

export const A4InvoiceModal: React.FC<A4InvoiceModalProps> = ({ sale, settings, onClose }) => {
  const handlePrint = () => {
    window.print();
  };

  // Calculate tax breakdown
  let totalTaxable = 0;
  let totalGst = 0;
  sale.items.forEach((item) => {
    const gstRate = item.gstPercent || 12;
    const basePrice = item.subtotal / (1 + gstRate / 100);
    const gstVal = item.subtotal - basePrice;
    totalTaxable += basePrice;
    totalGst += gstVal;
  });

  const cgst = totalGst / 2;
  const sgst = totalGst / 2;

  // Calculate total MRP vs Sale Price for savings
  const totalMrp = sale.items.reduce((sum, item) => sum + item.mrp * item.quantity, 0);
  const totalSavings = Math.max(0, totalMrp - sale.netAmount);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      {/* Modal Card */}
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden my-6">
        
        {/* Modal Top Actions (Hidden on Print) */}
        <div className="no-print flex items-center justify-between px-6 py-4 bg-slate-800/80 border-b border-slate-700">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-lg">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Invoice Generated Successfully</h2>
              <p className="text-xs text-slate-400">Invoice: {sale.invoiceNumber} | Payment: {sale.paymentMode}</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={handlePrint}
              className="flex items-center space-x-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl shadow-lg shadow-emerald-900/30 transition-all cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print A4 Invoice</span>
            </button>

            <button
              onClick={handlePrint}
              className="flex items-center space-x-2 px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 font-medium rounded-xl transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Save PDF</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Invoice Preview Container (This renders as pure white A4 print sheet) */}
        <div className="p-4 sm:p-8 bg-slate-950 flex justify-center max-h-[80vh] overflow-y-auto">
          
          {/* THE ACTUAL A4 INVOICE SHEET */}
          <div className="printable-a4-invoice bg-white text-black p-8 rounded-lg shadow-xl w-full max-w-[210mm] min-h-[297mm] flex flex-col justify-between font-sans text-xs border border-gray-300">
            
            <div>
              {/* Header */}
              <div className="border-b-2 border-black pb-4 mb-4 text-center">
                <h1 className="text-2xl font-black tracking-tight text-gray-900 uppercase">
                  {settings.storeName}
                </h1>
                <p className="text-xs font-semibold text-gray-700 mt-0.5">{settings.tagline}</p>
                <p className="text-xs text-gray-600 mt-1 max-w-xl mx-auto">{settings.address}</p>
                <div className="flex flex-wrap justify-center gap-x-4 text-xs font-medium text-gray-700 mt-1">
                  <span><strong>Ph:</strong> {settings.phone}</span>
                  {settings.email && <span><strong>Email:</strong> {settings.email}</span>}
                </div>
                <div className="flex justify-center gap-x-6 text-xs font-bold text-gray-800 mt-2 bg-gray-100 py-1 px-3 rounded inline-flex border border-gray-300">
                  <span>DL No: {settings.dlNumber}</span>
                  <span>GSTIN: {settings.gstin}</span>
                </div>
              </div>

              {/* Title & Memo Info */}
              <div className="flex justify-between items-center bg-gray-900 text-white px-3 py-1.5 rounded font-bold uppercase tracking-wider text-xs mb-3">
                <span>{settings.invoiceHeader || 'RETAIL TAX INVOICE / CASH MEMO'}</span>
                <span>ORIGINAL FOR RECIPIENT</span>
              </div>

              {/* Customer & Bill Details Grid */}
              <div className="grid grid-cols-2 gap-4 border border-gray-300 rounded p-3 mb-4 bg-gray-50/50">
                <div className="space-y-1">
                  <p><strong className="text-gray-600">Patient / Customer:</strong> <span className="text-gray-900 font-bold">{sale.customerName}</span></p>
                  {sale.customerPhone && <p><strong className="text-gray-600">Mobile No:</strong> {sale.customerPhone}</p>}
                  {sale.doctorName && <p><strong className="text-gray-600">Prescribed By:</strong> {sale.doctorName}</p>}
                </div>
                <div className="space-y-1 text-right">
                  <p><strong className="text-gray-600">Invoice No:</strong> <span className="text-gray-900 font-bold font-mono">{sale.invoiceNumber}</span></p>
                  <p><strong className="text-gray-600">Date & Time:</strong> {new Date(sale.createdAt).toLocaleString('en-IN')}</p>
                  <p><strong className="text-gray-600">Payment Mode:</strong> <span className="font-bold text-gray-900">{sale.paymentMode}</span></p>
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full border-collapse border border-gray-400 text-xs mb-4">
                <thead>
                  <tr className="bg-gray-200 text-gray-800 font-bold text-center border-b border-gray-400">
                    <th className="p-1.5 border-r border-gray-400 w-8">#</th>
                    <th className="p-1.5 border-r border-gray-400 text-left">Medicine Description</th>
                    <th className="p-1.5 border-r border-gray-400 w-16">HSN</th>
                    <th className="p-1.5 border-r border-gray-400 w-20">Batch</th>
                    <th className="p-1.5 border-r border-gray-400 w-16">Expiry</th>
                    <th className="p-1.5 border-r border-gray-400 w-12 text-center">Qty</th>
                    <th className="p-1.5 border-r border-gray-400 w-16 text-right">MRP (₹)</th>
                    <th className="p-1.5 border-r border-gray-400 w-16 text-right">Rate (₹)</th>
                    <th className="p-1.5 border-r border-gray-400 w-12 text-center">GST%</th>
                    <th className="p-1.5 text-right w-20">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {sale.items.map((item, idx) => (
                    <tr key={idx} className="border-b border-gray-300 text-gray-800 hover:bg-gray-50">
                      <td className="p-1.5 border-r border-gray-300 text-center font-mono">{idx + 1}</td>
                      <td className="p-1.5 border-r border-gray-300">
                        <div className="font-bold text-gray-900">{item.medicineName}</div>
                        {item.genericName && (
                          <div className="text-[10px] text-gray-500 italic">{item.genericName}</div>
                        )}
                      </td>
                      <td className="p-1.5 border-r border-gray-300 text-center font-mono">3004</td>
                      <td className="p-1.5 border-r border-gray-300 text-center font-mono font-medium">{item.batchNumber}</td>
                      <td className="p-1.5 border-r border-gray-300 text-center font-mono">{item.expiryDate}</td>
                      <td className="p-1.5 border-r border-gray-300 text-center font-bold">{item.quantity}</td>
                      <td className="p-1.5 border-r border-gray-300 text-right font-mono text-gray-600">₹{item.mrp.toFixed(2)}</td>
                      <td className="p-1.5 border-r border-gray-300 text-right font-mono font-semibold">₹{item.unitPrice.toFixed(2)}</td>
                      <td className="p-1.5 border-r border-gray-300 text-center font-mono">{item.gstPercent}%</td>
                      <td className="p-1.5 text-right font-mono font-bold text-gray-900">₹{item.subtotal.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Summary and Tax Breakdown */}
              <div className="grid grid-cols-12 gap-4 mb-4">
                {/* Left Side: Tax Breakdown & In-words */}
                <div className="col-span-7 space-y-3">
                  <div className="border border-gray-300 rounded p-2 bg-gray-50">
                    <p className="font-bold text-[10px] text-gray-600 uppercase mb-1">GST Tax Analysis</p>
                    <div className="grid grid-cols-4 gap-1 text-[11px] text-gray-700">
                      <div>Taxable: <strong>₹{totalTaxable.toFixed(2)}</strong></div>
                      <div>CGST: <strong>₹{cgst.toFixed(2)}</strong></div>
                      <div>SGST: <strong>₹{sgst.toFixed(2)}</strong></div>
                      <div>Total Tax: <strong>₹{totalGst.toFixed(2)}</strong></div>
                    </div>
                  </div>

                  <div className="border border-gray-300 rounded p-2">
                    <p className="text-gray-600 text-[10px] uppercase font-bold">Amount in Words:</p>
                    <p className="font-semibold text-gray-900 text-xs italic">{numberToWords(sale.netAmount)}</p>
                  </div>

                  {totalSavings > 0 && (
                    <div className="bg-emerald-50 border border-emerald-300 text-emerald-800 rounded p-2 flex items-center space-x-2">
                      <HeartHandshake className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-xs font-bold">You saved ₹{totalSavings.toFixed(2)} on this purchase!</span>
                    </div>
                  )}
                </div>

                {/* Right Side: Totals Card */}
                <div className="col-span-5 border border-gray-400 rounded bg-gray-50 p-3 space-y-1.5 text-xs font-medium">
                  <div className="flex justify-between text-gray-600">
                    <span>Gross Total:</span>
                    <span className="font-mono">₹{sale.totalAmount.toFixed(2)}</span>
                  </div>
                  {sale.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700 font-semibold">
                      <span>Discount:</span>
                      <span className="font-mono">-₹{sale.discountAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-black text-gray-900 border-t-2 border-b-2 border-gray-900 py-1 mt-1">
                    <span>NET PAYABLE:</span>
                    <span className="font-mono text-base">₹{sale.netAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-gray-700 pt-1">
                    <span>Paid Amount:</span>
                    <span className="font-mono font-bold">₹{sale.paidAmount.toFixed(2)}</span>
                  </div>
                  {sale.balanceDue > 0 && (
                    <div className="flex justify-between text-red-600 font-bold pt-0.5">
                      <span>Credit Balance Due (Udhar):</span>
                      <span className="font-mono">₹{sale.balanceDue.toFixed(2)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Invoice Bottom: Terms & Pharmacist Signature */}
            <div className="border-t-2 border-gray-400 pt-4 mt-6">
              <div className="grid grid-cols-2 gap-6 items-end">
                <div className="text-[10px] text-gray-600 space-y-1">
                  <p className="font-bold text-gray-800">Terms & Conditions:</p>
                  <p className="whitespace-pre-line leading-relaxed">{settings.termsConditions}</p>
                  <p className="text-gray-500 italic mt-2">{settings.invoiceFooter}</p>
                </div>

                <div className="text-right space-y-10">
                  <p className="text-xs font-bold text-gray-800 uppercase">For {settings.storeName}</p>
                  <div className="border-t border-gray-400 inline-block pt-1 min-w-[180px] text-center">
                    <p className="text-xs font-semibold text-gray-700">Authorised Signatory / Pharmacist</p>
                  </div>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
};
