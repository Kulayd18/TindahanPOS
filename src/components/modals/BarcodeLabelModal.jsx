import React, { useEffect, useState } from 'react';
import { Copy, QrCode, X } from 'lucide-react';
import { buildSafeQrImageUrl } from '../../config/env.js';
import { formatPHP } from '../../utils/format.js';
import { Barcode1DSVG } from '../common/Barcode1DSVG.jsx';

// ============================================================================
// BARCODE & QR LABEL MODAL (PER-FLAVOR SWITCHING)
// ============================================================================

export const BarcodeLabelModal = ({ product, darkMode, onClose, onCopy }) => {
  const flavors = product?.flavors?.length ? product.flavors : ['Regular'];
  const [selectedFlavor, setSelectedFlavor] = useState(flavors[0]);
  const [qrFailed, setQrFailed] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedFlavor(product.flavors?.[0] || 'Regular');
      setQrFailed(false);
    }
  }, [product]);

  if (!product) return null;
  const activeBarcode = product.flavorBarcodes?.[selectedFlavor] || product.barcode || '';
  const activeStock = Number(product.flavorStocks?.[selectedFlavor] ?? 0);
  const qrUrl = buildSafeQrImageUrl(activeBarcode);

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
              Product Barcode & QR Label
            </p>
            <h3 className="text-base font-black leading-tight mt-0.5">{product.name}</h3>
            <p className="text-xs font-extrabold text-emerald-500 mt-0.5">{formatPHP(product.price)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-xl ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Per-Flavor Switcher */}
        {flavors.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {flavors.map((fl) => (
              <button
                key={fl}
                type="button"
                onClick={() => {
                  setSelectedFlavor(fl);
                  setQrFailed(false);
                }}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 transition-all border ${
                  selectedFlavor === fl
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-300'
                    : 'bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {fl}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between text-xs font-bold px-1">
          <span>
            Flavor: <strong className="text-emerald-500">{selectedFlavor}</strong>
          </span>
          <span className={subCls}>Stock: {activeStock} pcs</span>
        </div>

        {activeBarcode ? (
          <div className="space-y-3">
            {/* Offline Vector 1D Barcode */}
            <Barcode1DSVG value={activeBarcode} height={68} />

            {/* QR Code Visual with graceful offline fallback */}
            <div className="bg-white rounded-2xl p-3 border border-slate-200 flex flex-col items-center gap-1.5">
              {qrUrl && !qrFailed ? (
                <img
                  src={qrUrl}
                  alt={`QR ${activeBarcode}`}
                  className="w-32 h-32 object-contain"
                  referrerPolicy="no-referrer"
                  crossOrigin="anonymous"
                  onError={() => setQrFailed(true)}
                />
              ) : (
                <div className="w-32 h-20 flex flex-col items-center justify-center text-center text-slate-500 text-[10px] font-bold">
                  <QrCode className="w-7 h-7 mb-1 text-slate-400" />
                  <span>Offline — use the 1D barcode above!</span>
                </div>
              )}
              <span className="text-[10px] font-bold text-slate-500">
                Scan either 1D barcode or QR code
              </span>
            </div>

            <button
              type="button"
              onClick={() => onCopy(activeBarcode)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-95 transition-all"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Barcode ({activeBarcode})
            </button>
          </div>
        ) : (
          <div className={`rounded-2xl p-6 text-center text-xs font-bold ${darkMode ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-500'}`}>
            No barcode assigned to <strong>{selectedFlavor}</strong> yet. Tap Edit on this product to assign one.
          </div>
        )}
      </div>
    </div>
  );
};

