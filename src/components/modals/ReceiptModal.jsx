import React from 'react';
import { Copy } from 'lucide-react';
import { formatPHP, getRecordUtangDate } from '../../utils/format.js';

// ============================================================================
// DIGITAL RECEIPT MODAL
// ============================================================================

export const ReceiptModal = ({ receipt, settings, darkMode, onClose, onCopyText }) => {
  if (!receipt) return null;
  const isUtang = receipt.paymentMethod === 'utang';
  const utangBalance = Number(receipt.utangBalance ?? 0);
  const dt = new Date(receipt.createdAt);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className={`animate-pos-pop w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-3xl border p-5 shadow-2xl space-y-4 ${
          darkMode
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center space-y-1">
          <div className="animate-pos-pop mx-auto w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center mb-1">
            <svg
              className="w-7 h-7"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path className="pos-check-path" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h3 className="text-base font-black">{settings.storeName || 'TindahanPOS'}</h3>
          <p className={`text-[11px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {receipt.id} •{' '}
            {dt.toLocaleString('en-PH', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })}
          </p>
          <span
            className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
              isUtang
                ? 'bg-amber-500/20 text-amber-500'
                : 'bg-emerald-500/20 text-emerald-500'
            }`}
          >
            {isUtang ? `Utang • ${receipt.customerName || 'Customer'}` : 'Cash Paid'}
          </span>
        </div>

        <div
          className={`border-y border-dashed py-3 space-y-2 text-xs ${
            darkMode ? 'border-slate-700' : 'border-slate-300'
          }`}
        >
          {(receipt.items || []).map((item, idx) => (
            <div key={idx} className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold truncate">{item.name}</p>
                <p className={`text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {item.flavor ? `${item.flavor} • ` : ''}
                  {item.qty} × {formatPHP(item.price)}
                </p>
              </div>
              <span className="font-black shrink-0">{formatPHP(item.qty * item.price)}</span>
            </div>
          ))}
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between font-black text-sm">
            <span>Total</span>
            <span>{formatPHP(receipt.total)}</span>
          </div>

          {isUtang ? (
            <>
              <div className="flex justify-between font-semibold">
                <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
                  Initial Downpayment
                </span>
                <span>{formatPHP(receipt.paidAmount || 0)}</span>
              </div>
              <div
                className={`flex justify-between font-extrabold ${
                  utangBalance > 0 ? 'text-amber-500' : 'text-emerald-500'
                }`}
              >
                <span>Remaining Utang</span>
                <span>{utangBalance > 0 ? formatPHP(utangBalance) : 'FULLY PAID'}</span>
              </div>
              {getRecordUtangDate(receipt) && (
                <div className={`flex justify-between text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  <span>Utang Date</span>
                  <span>{getRecordUtangDate(receipt)}</span>
                </div>
              )}
              {receipt.utangNote && (
                <div className={`text-[11px] pt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  Note: {receipt.utangNote}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex justify-between font-semibold">
                <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>Cash Paid</span>
                <span>{formatPHP(receipt.cashTendered || receipt.total)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-emerald-500">
                <span>Sukli (Change)</span>
                <span>{formatPHP(receipt.change || 0)}</span>
              </div>
            </>
          )}
        </div>

        {settings.receiptFooter && (
          <p className={`text-center text-[11px] italic ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {settings.receiptFooter}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onCopyText(receipt)}
            className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-95 ${
              darkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-800'
            }`}
          >
            <Copy className="w-3.5 h-3.5" /> Copy Text
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold active:scale-95"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};