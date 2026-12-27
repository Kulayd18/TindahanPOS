import React, { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBasket, X } from 'lucide-react';
import { formatPHP, formatQty, getQtyPresets, roundMoney, roundQty } from '../../utils/format.js';

// ============================================================================
// FLAVOR PICKER MODAL (Manual Add to Basket / Quick Select)
// ============================================================================

export const FlavorPickerModal = ({ product, darkMode, onClose, onConfirmAdd }) => {
  const flavors = product?.flavors?.length ? product.flavors : ['Regular'];
  const [selectedFlavor, setSelectedFlavor] = useState(flavors[0]);
  const qtyPresets = getQtyPresets(product);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (product) {
      const f = product.flavors?.length ? product.flavors : ['Regular'];
      setSelectedFlavor(f[0]);
      setQty(1);
    }
  }, [product]);

  if (!product) return null;
  const avail = Number(product.flavorStocks?.[selectedFlavor] ?? product.stock ?? 0);
  const flCode = product.flavorBarcodes?.[selectedFlavor] || product.barcode || '';
  const cardCls = darkMode
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subCls = darkMode ? 'text-slate-400' : 'text-slate-500';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-sm rounded-3xl border p-5 shadow-2xl space-y-4 ${cardCls}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-500">
              {product.category}
            </p>
            <h3 className="text-base font-black leading-tight mt-0.5">{product.name}</h3>
            <p className="text-sm font-black text-emerald-500 mt-0.5">{formatPHP(product.price)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-xl ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <p className={`text-[11px] font-extrabold uppercase tracking-wider ${subCls}`}>
            Select Flavor / Variant
          </p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
            {flavors.map((fl) => {
              const st = Number(product.flavorStocks?.[fl] ?? 0);
              const bc = product.flavorBarcodes?.[fl] || '';
              const active = selectedFlavor === fl;
              return (
                <button
                  key={fl}
                  type="button"
                  onClick={() => setSelectedFlavor(fl)}
                  className={`w-full p-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all active:scale-[0.99] ${
                    active
                      ? 'bg-emerald-500/15 border-emerald-500'
                      : darkMode
                      ? 'bg-slate-800/70 border-slate-700'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{fl}</p>
                    {bc && (
                      <p className={`text-[10px] font-mono truncate ${subCls}`}>
                        {bc}
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 ${
                      st <= 0
                        ? 'bg-rose-500/15 text-rose-500'
                        : st <= 3
                        ? 'bg-amber-500/15 text-amber-500'
                        : 'bg-emerald-500/15 text-emerald-500'
                    }`}
                  >
                    {st} left
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className={`text-[10px] font-bold uppercase ${subCls}`}>Quantity</p>
            {flCode && <p className="text-[10px] font-mono text-slate-400">{flCode}</p>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-black ${
                darkMode ? 'bg-slate-800 text-slate-100' : 'bg-slate-100 text-slate-800'
              }`}
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center text-sm font-black">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => q + 1)}
              className="w-9 h-9 rounded-xl flex items-center justify-center bg-emerald-600 text-white font-black"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {avail <= 0 && (
          <p className="text-[11px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
            Stock is currently 0 for {selectedFlavor}. You can still add it if needed.
          </p>
        )}

        <button
          type="button"
          onClick={() => onConfirmAdd(product, selectedFlavor, qty)}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-sm font-extrabold shadow-lg shadow-emerald-600/25 active:scale-[0.98] transition-all"
        >
          Add to Basket • {formatPHP(product.price * qty)}
        </button>




        {qtyPresets && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-black uppercase tracking-wide opacity-60">
              Quick Qty (shared stock)
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {qtyPresets.map((preset) => {
                const disabled = selectedStock < preset.qty;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onConfirmAdd(product, selectedFlavor, preset.qty);
                      onClose();
                    }}
                    className={`py-2 px-1.5 rounded-xl border text-center active:scale-95 transition ${
                      disabled
                        ? 'opacity-40 cursor-not-allowed border-slate-500/20'
                        : darkMode
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    }`}
                  >
                    <div className="text-[11px] font-black leading-tight">{preset.label}</div>
                    <div className="text-[9px] font-bold opacity-80">
                      {formatPHP(roundMoney(product.price * preset.qty))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}








      </div>
    </div>
  );
};



