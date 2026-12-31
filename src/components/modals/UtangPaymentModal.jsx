import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { formatPHP, getRecordUtangDate, roundMoney } from '../../utils/format.js';

// ============================================================================
// UTANG PARTIAL PAYMENT (BAYAD) MODAL
// ============================================================================

export const UtangPaymentModal = ({ record, darkMode, onClose, onConfirmPayment }) => {
  const [cashStr, setCashStr] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (record) {
      setCashStr(String(record.balance ?? 0));
      setNote('');
    }
  }, [record]);

  if (!record) return null;
  const remaining = Math.max(0, Number(record.balance) || 0);
  const entered = Math.max(0, Number(cashStr) || 0);
  const appliedPayment = Math.min(remaining, entered);
  const sukli = Math.max(0, Number((entered - remaining).toFixed(2)));
  const newBalance = Math.max(0, Number((remaining - appliedPayment).toFixed(2)));

  const cardCls = darkMode
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subCls = darkMode ? 'text-slate-400' : 'text-slate-500';
  const inputCls = darkMode
    ? 'bg-slate-800 border-slate-700 text-slate-100'
    : 'bg-slate-50 border-slate-200 text-slate-900';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className={`animate-pos-slide-up w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-3xl border p-5 shadow-2xl space-y-4 ${cardCls}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-500">
              Record Payment (Bayad)
            </p>
            <h3 className="text-base font-black leading-tight mt-0.5">{record.customerName}</h3>
            <p className={`text-[11px] ${subCls}`}>
              Remaining Balance: <strong className="text-amber-500">{formatPHP(remaining)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-xl ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className={`text-[11px] font-bold block mb-1 ${subCls}`}>
            Cash Paid Today (₱)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            value={cashStr}
            onChange={(e) => setCashStr(e.target.value)}
            className={`w-full border rounded-2xl px-4 py-3 text-xl font-black focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
          />
          <div className="grid grid-cols-4 gap-1.5 mt-2">
            <button
              type="button"
              onClick={() => setCashStr(String(remaining))}
              className="py-1.5 rounded-xl text-[10px] font-extrabold bg-emerald-500/15 text-emerald-500"
            >
              Full
            </button>
            <button
              type="button"
              onClick={() => setCashStr(String(Math.round(remaining / 2)))}
              className={`py-1.5 rounded-xl text-[10px] font-extrabold border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            >
              50%
            </button>
            {[50, 100].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCashStr(String(v))}
                className={`py-1.5 rounded-xl text-[10px] font-extrabold border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                ₱{v}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={`text-[11px] font-bold block mb-1 ${subCls}`}>Note (Optional)</label>
          <input
            type="text"
            placeholder="e.g., Partial cash bayad"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`w-full border rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
          />
        </div>

        <div
          className={`rounded-2xl p-3 border text-xs space-y-1 ${
            darkMode ? 'bg-slate-800/70 border-slate-700' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex justify-between">
            <span className={subCls}>Applied to Utang</span>
            <span className="font-black text-emerald-500">{formatPHP(appliedPayment)}</span>
          </div>
          {sukli > 0 && (
            <div className="flex justify-between">
              <span className={subCls}>Sukli to Customer</span>
              <span className="font-black text-sky-500">{formatPHP(sukli)}</span>
            </div>
          )}
          <div className="flex justify-between pt-1 border-t border-slate-300/40">
            <span className="font-bold">New Balance</span>
            <span className={`font-black ${newBalance <= 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
              {newBalance <= 0 ? 'FULLY PAID' : formatPHP(newBalance)}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={appliedPayment <= 0}
          onClick={() => onConfirmPayment(record.id, appliedPayment, sukli, note.trim())}
          className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-extrabold shadow-lg active:scale-[0.98] transition-all"
        >
          Confirm Bayad ({formatPHP(appliedPayment)})
        </button>
      </div>
    </div>
  );
};

