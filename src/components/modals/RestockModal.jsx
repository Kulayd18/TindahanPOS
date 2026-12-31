import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { formatPHP } from '../../utils/format.js';
import { computeTotalStock, getEffectiveMinStock, getLowestStockFlavor } from '../../utils/product.js';

// ============================================================================
// FLAVOR-SPECIFIC RESTOCK MODAL
// ============================================================================

export const RestockModal = ({ product, initialFlavor, lowStockLimit, darkMode, onClose, onConfirm }) => {
  const flavors = product?.flavors?.length ? product.flavors : ['Regular'];
  const [selectedFlavor, setSelectedFlavor] = useState(
    initialFlavor && flavors.includes(initialFlavor) ? initialFlavor : getLowestStockFlavor(product)
  );
  const [qtyStr, setQtyStr] = useState('12');

  useEffect(() => {
    if (product) {
      const f = product.flavors?.length ? product.flavors : ['Regular'];
      setSelectedFlavor(
        initialFlavor && f.includes(initialFlavor) ? initialFlavor : getLowestStockFlavor(product)
      );
      setQtyStr('12');
    }
  }, [product, initialFlavor]);

  if (!product) return null;
  const qty = Math.max(0, parseInt(qtyStr, 10) || 0);
  const currentFlavorStock = Number(product.flavorStocks?.[selectedFlavor] ?? 0);
  const currentBarcode = product.flavorBarcodes?.[selectedFlavor] || product.barcode || 'No barcode';
  const estCapital = qty * (Number(product.cost) || 0);
  const minLimit = getEffectiveMinStock(product, lowStockLimit);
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
            <p className="text-[10px] font-black uppercase tracking-wider text-indigo-500">
              Flavor-Specific Restock
            </p>
            <h3 className="text-base font-black leading-tight mt-0.5">{product.name}</h3>
            <p className={`text-[11px] font-semibold mt-0.5 ${subCls}`}>
              Total Unified Stock: <strong className="text-emerald-500">{computeTotalStock(product)}</strong> • Alert ≤ {minLimit}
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

        {/* Select Flavor */}
        <div className="space-y-1.5">
          <label className={`text-[11px] font-extrabold uppercase tracking-wider block ${subCls}`}>
            Which Flavor to Restock?
          </label>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
            {flavors.map((fl) => {
              const st = Number(product.flavorStocks?.[fl] ?? 0);
              const bc = product.flavorBarcodes?.[fl] || '';
              const active = selectedFlavor === fl;
              return (
                <button
                  key={fl}
                  type="button"
                  onClick={() => setSelectedFlavor(fl)}
                  className={`w-full p-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all ${
                    active
                      ? 'bg-indigo-500/15 border-indigo-500'
                      : darkMode
                      ? 'bg-slate-800/60 border-slate-700'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{fl}</p>
                    <p className={`text-[10px] font-mono truncate ${subCls}`}>{bc || 'No barcode'}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 ${
                      st <= 0
                        ? 'bg-rose-500/15 text-rose-500'
                        : st <= minLimit
                        ? 'bg-amber-500/15 text-amber-500'
                        : 'bg-emerald-500/15 text-emerald-500'
                    }`}
                  >
                    {st} pcs
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Flavor Barcode Banner */}
        <div
          className={`rounded-2xl p-3 border text-xs flex items-center justify-between ${
            darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="min-w-0">
            <p className={`text-[10px] font-bold uppercase ${subCls}`}>Selected Barcode</p>
            <p className="font-mono font-black truncate">{currentBarcode}</p>
          </div>
          <div className="text-right shrink-0">
            <p className={`text-[10px] font-bold uppercase ${subCls}`}>After Add</p>
            <p className="text-sm font-black text-emerald-500">
              {currentFlavorStock} → {currentFlavorStock + qty}
            </p>
          </div>
        </div>

        {/* Quick Quantity Presets */}
        <div className="grid grid-cols-4 gap-1.5">
          {[
            { label: '+1 pc', val: '1' },
            { label: '+6 Half', val: '6' },
            { label: '+12 Dz', val: '12' },
            { label: '+24 Case', val: '24' },
          ].map((preset) => (
            <button
              key={preset.val}
              type="button"
              onClick={() => setQtyStr(preset.val)}
              className={`py-2 rounded-xl text-[11px] font-extrabold active:scale-95 transition-all border ${
                qtyStr === preset.val
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-200'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 items-end">
          <div>
            <label className={`text-[11px] font-bold block mb-1 ${subCls}`}>Quantity to Add</label>
            <input
              type="number"
              min="1"
              inputMode="numeric"
              value={qtyStr}
              onChange={(e) => setQtyStr(e.target.value)}
              className={`w-full border rounded-xl px-3 py-2.5 text-sm font-black focus:outline-none focus:ring-2 focus:ring-indigo-500 ${inputCls}`}
            />
          </div>
          <div className={`rounded-xl p-2.5 border text-right ${darkMode ? 'bg-slate-800/70 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
            <p className={`text-[10px] font-bold uppercase ${subCls}`}>Est. Capital Cost</p>
            <p className="text-sm font-black text-indigo-500">{formatPHP(estCapital)}</p>
          </div>
        </div>

        <button
          type="button"
          disabled={qty <= 0}
          onClick={() => onConfirm(product.id, selectedFlavor, qty)}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-emerald-600 disabled:opacity-40 text-white text-sm font-extrabold shadow-lg active:scale-[0.98] transition-all"
        >
          Add +{qty} to {selectedFlavor}
        </button>
      </div>
    </div>
  );
};

