import React, { useEffect, useState } from 'react';
import { Banknote, BookOpen, Calendar, CheckCircle2, User, X } from 'lucide-react';
import { formatPHP, formatQty, getLocalDateISO, roundMoney } from '../../utils/format.js';

// ============================================================================
// CHECKOUT MODAL (CASH / UTANG SWITCH + UTANG DATE + TODAY / YESTERDAY)
// ============================================================================

export const CheckoutModal = ({
  open,
  cart,
  cartTotal,
  checkoutMode,
  setCheckoutMode,
  cashTendered,
  setCashTendered,
  utangCustomerName,
  setUtangCustomerName,
  utangDownpayment,
  setUtangDownpayment,
  utangDate,
  setUtangDate,
  utangNote,
  setUtangNote,
  recentCustomers,
  darkMode,
  onClose,
  onConfirm,
}) => {
  if (!open) return null;
  const isUtangMode = checkoutMode === 'utang';
  const tenderedNum = Math.max(0, Number(cashTendered) || 0);
  const changeDue = Math.max(0, Number((tenderedNum - cartTotal).toFixed(2)));
  const cashInsufficient = !isUtangMode && tenderedNum < cartTotal;

  const downNum = Math.min(cartTotal, Math.max(0, Number(utangDownpayment) || 0));
  const remainingUtang = Math.max(0, Number((cartTotal - downNum).toFixed(2)));
  const utangInvalid = isUtangMode && !utangCustomerName.trim();

  const cardCls = darkMode
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subTextCls = darkMode ? 'text-slate-400' : 'text-slate-500';
  const inputCls = darkMode
    ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-2.5"
      onClick={onClose}
    >
       <div
          className={`animate-pos-slide-up w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-3xl border p-5 shadow-2xl space-y-4 ${cardCls}`}
          onClick={(e) => e.stopPropagation()}
        >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-500">
              Complete Transaction
            </p>
            <h3 className="text-base font-black leading-tight mt-0.5">
              Total Due: <span className="text-emerald-500">{formatPHP(cartTotal)}</span>
            </h3>
            <p className={`text-[11px] ${subTextCls}`}>
              {cart.reduce((s, i) => s + i.qty, 0)} items in basket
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

        {/* Cash / Utang Mode Switch */}
        <div
          className={`p-1 rounded-2xl grid grid-cols-2 gap-1 border ${
            darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => setCheckoutMode('cash')}
            className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
              !isUtangMode
                ? 'bg-emerald-600 text-white shadow-sm'
                : darkMode
                ? 'text-slate-400'
                : 'text-slate-600'
            }`}
          >
            <Banknote className="w-3.5 h-3.5" /> Cash Payment
          </button>
          <button
            type="button"
            onClick={() => {
              setCheckoutMode('utang');
              setUtangDate(getLocalDateISO(0));
            }}
            className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
              isUtangMode
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : darkMode
                ? 'text-slate-400'
                : 'text-slate-600'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Utang (Lista)
          </button>
        </div>

        {!isUtangMode ? (
          <div className="space-y-3">
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                Cash Received (₱)
              </label>
              <input
                type="number"
                step="0.01"
                inputMode="decimal"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                className={`w-full border rounded-2xl px-4 py-3 text-xl font-black focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => setCashTendered(String(cartTotal))}
                className="py-2 rounded-xl text-[11px] font-extrabold bg-emerald-500/15 text-emerald-500 active:scale-95"
              >
                Exact
              </button>
              {[20, 50, 100, 200, 500, 1000].map((bill) => (
                <button
                  key={bill}
                  type="button"
                  onClick={() => setCashTendered(String(bill))}
                  className={`py-2 rounded-xl text-[11px] font-extrabold active:scale-95 border ${
                    darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-200'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  ₱{bill}
                </button>
              ))}
            </div>

            <div
              className={`rounded-2xl p-3.5 border flex items-center justify-between ${
                cashInsufficient
                  ? 'bg-rose-500/10 border-rose-500/30'
                  : 'bg-emerald-500/10 border-emerald-500/30'
              }`}
            >
              <span className="text-xs font-extrabold">
                {cashInsufficient ? 'Short by' : 'Sukli (Change)'}
              </span>
              <span
                className={`text-xl font-black ${
                  cashInsufficient ? 'text-rose-500' : 'text-emerald-500'
                }`}
              >
                {cashInsufficient
                  ? formatPHP(cartTotal - tenderedNum)
                  : formatPHP(changeDue)}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                Customer Name (Suki) *
              </label>
              <input
                type="text"
                placeholder="e.g., Ate Maria, Kuya Jun"
                value={utangCustomerName}
                onChange={(e) => setUtangCustomerName(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 ${inputCls}`}
              />
              {recentCustomers.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto pt-2 pb-0.5">
                  {recentCustomers.slice(0, 8).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setUtangCustomerName(c)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 border ${
                        utangCustomerName.trim().toLowerCase() === c.toLowerCase()
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : darkMode
                          ? 'bg-slate-800 border-slate-700 text-slate-300'
                          : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                Initial Downpayment (Optional ₱)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max={cartTotal}
                inputMode="decimal"
                placeholder="0.00"
                value={utangDownpayment}
                onChange={(e) => setUtangDownpayment(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2.5 text-sm font-black focus:outline-none focus:ring-2 focus:ring-amber-500 ${inputCls}`}
              />
            </div>

            {/* Utang Date + Quick Presets */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                  Utang Date
                </label>
                <input
                  type="date"
                  value={utangDate}
                  onChange={(e) => setUtangDate(e.target.value)}
                  className={`w-full border rounded-xl px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${inputCls}`}
                />
              </div>
              <div>
                <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                  Quick Date Preset
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setUtangDate(getLocalDateISO(0))}
                    className={`py-2 rounded-xl text-[11px] font-extrabold active:scale-95 transition-all ${
                      darkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setUtangDate(getLocalDateISO(-1))}
                    className={`py-2 rounded-xl text-[11px] font-extrabold active:scale-95 transition-all ${
                      darkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Yesterday
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                Note (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Bayaran sa sweldo / Anak bumili"
                value={utangNote}
                onChange={(e) => setUtangNote(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${inputCls}`}
              />
            </div>

            <div className="rounded-2xl p-3 bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-extrabold text-amber-600 dark:text-amber-400">
                  Remaining Utang Balance
                </p>
                <p className={`text-[10px] ${subTextCls}`}>
                  Stock deducts immediately
                </p>
              </div>
              <span className="text-lg font-black text-amber-500">
                {formatPHP(remainingUtang)}
              </span>
            </div>
          </div>
        )}

        <button
          type="button"
          disabled={cashInsufficient || utangInvalid}
          onClick={onConfirm}
          className={`w-full py-3.5 rounded-2xl disabled:opacity-40 text-sm font-extrabold shadow-lg active:scale-[0.98] transition-all ${
            isUtangMode
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
              : 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-emerald-600/25'
          }`}
        >
          {isUtangMode ? 'Save to Utang Listahan' : 'Complete Cash Sale'}
        </button>
      </div>
    </div>
  );
};

