import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Plus, QrCode, Trash2, X } from 'lucide-react';
import { CATEGORIES } from '../../constants/index.js';
import { isBarcodeDuplicate, normalizeBarcode } from '../../utils/barcode.js';
import { playScanBeep, triggerVibrate, warmAudioContext } from '../../utils/device.js';
import { normalizeProduct } from '../../utils/product.js';
import {
  applyCameraEnhancements,
  cancelVideoFrame,
  createProcessedCanvas,
  decodeCanvasWithZXing,
  extractLaserROICanvas,
  getAllHtml5QrcodeFormats,
  getFastNativeBarcodeDetector,
  getNativeBarcodeDetector,
  getSharedZxingAux,
  loadHtml5Qrcode,
  nudgeCameraFocus,
  scheduleVideoFrame,
} from '../../scanner/hybridScanner.js';
import { decode1DScanlinesFromCanvas } from '../../scanner/laserDecoder.js';

// ============================================================================
// ADD / EDIT PRODUCT MODAL (PER-FLAVOR BARCODES + INLINE CAMERA SCANNER)
// ============================================================================

export const ProductFormModal = ({
  open,
  editingProduct,
  prefillData,
  products,
  lowStockLimit,
  darkMode,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Snacks');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [minStock, setMinStock] = useState('');
  const [flavorRows, setFlavorRows] = useState([{ flavor: 'Regular', barcode: '', stock: '0' }]);
  const [formError, setFormError] = useState('');
  const [scanRowIndex, setScanRowIndex] = useState(null);

  const modalVideoRef = useRef(null);
  const modalStreamRef = useRef(null);
  const modalRafRef = useRef(null);
  const modalHtml5Ref = useRef(null);
  const prevOpenRef = useRef(false);

  const stopModalScanner = useCallback(async () => {
    if (modalRafRef.current) {
      cancelVideoFrame(modalVideoRef.current, modalRafRef.current);
      modalRafRef.current = null;
    }
    if (modalStreamRef.current) {
      try {
        modalStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch {
        // Ignore
      }
      modalStreamRef.current = null;
    }
    if (modalHtml5Ref.current) {
      try {
        if (modalHtml5Ref.current.isScanning) {
          await modalHtml5Ref.current.stop();
        }
        await modalHtml5Ref.current.clear();
      } catch {
        // Ignore
      }
      modalHtml5Ref.current = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      prevOpenRef.current = false;
      stopModalScanner();
      setScanRowIndex(null);
      return;
    }

    const prefillBarcode = normalizeBarcode(prefillData?.barcode || '');

    // If modal is already open and a new prefill barcode arrives, fill Regular's barcode without wiping typed fields
    if (prevOpenRef.current) {
      if (!editingProduct && prefillBarcode) {
        setFlavorRows((prev) =>
          prev.map((row, idx) =>
            idx === 0 && !row.barcode ? { ...row, barcode: prefillBarcode } : row
          )
        );
      }
      return;
    }

    prevOpenRef.current = true;
    setFormError('');
    if (editingProduct) {
      setName(editingProduct.name || '');
      setCategory(editingProduct.category || 'Others');
      setPrice(String(editingProduct.price ?? ''));
      setCost(String(editingProduct.cost ?? ''));
      setMinStock(
        editingProduct.minStock !== null && editingProduct.minStock !== undefined
          ? String(editingProduct.minStock)
          : ''
      );
      const fls = editingProduct.flavors?.length ? editingProduct.flavors : ['Regular'];
      setFlavorRows(
        fls.map((fl) => ({
          flavor: fl,
          barcode: String(editingProduct.flavorBarcodes?.[fl] || ''),
          stock: String(editingProduct.flavorStocks?.[fl] ?? 0),
        }))
      );
    } else {
      setName(prefillData?.name || '');
      setCategory(prefillData?.category || 'Snacks');
      setPrice(prefillData?.price ? String(prefillData.price) : '');
      setCost(prefillData?.cost ? String(prefillData.cost) : '');
      setMinStock('');
      setFlavorRows([
        {
          flavor: 'Regular',
          barcode: prefillBarcode,
          stock: '12',
        },
      ]);
    }
  }, [open, editingProduct, prefillData, stopModalScanner]);

  useEffect(() => {
    if (scanRowIndex === null) {
      stopModalScanner();
      return;
    }
    let cancelled = false;
    let detected = false;

    const handleDetected = (code) => {
      if (cancelled || detected || !code) return;
      const cleaned = normalizeBarcode(code);
      if (!cleaned) return;
      detected = true;
      setFlavorRows((prev) =>
        prev.map((row, idx) => (idx === scanRowIndex ? { ...row, barcode: cleaned } : row))
      );
      playScanBeep(true, false);
      triggerVibrate(true, 35);
      setScanRowIndex(null);
    };

    const boot = async () => {
      warmAudioContext();
      const [fastDetector, fullDetector] = await Promise.all([
        getFastNativeBarcodeDetector(),
        getNativeBarcodeDetector(),
      ]);
      const primaryDetector = fastDetector || fullDetector;

      if (navigator.mediaDevices?.getUserMedia) {
        const modalConstraints = [
          {
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 },
              frameRate: { ideal: 30, min: 24 },
            },
            audio: false,
          },
          {
            video: {
              facingMode: { ideal: 'environment' },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          },
          { video: { facingMode: 'environment' }, audio: false },
          { video: true, audio: false },
        ];

        let stream = null;
        for (const c of modalConstraints) {
          try {
            stream = await navigator.mediaDevices.getUserMedia(c);
            break;
          } catch {
            // Try next constraint
          }
        }

        if (stream) {
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          modalStreamRef.current = stream;
          const video = modalVideoRef.current;
          if (video) {
            video.srcObject = stream;
            video.setAttribute('playsinline', 'true');
            video.muted = true;
            await video.play();
          }
          const track = stream.getVideoTracks?.()[0];
          if (track) applyCameraEnhancements(track).catch(() => {});

          let zxingAux = null;
          getSharedZxingAux().then((inst) => {
            zxingAux = inst;
          });

          let inFlight = false;
          let frameMod = 0;
          let zxingBusy = false;
          const laserCanvas = document.createElement('canvas');
          const scratch = document.createElement('canvas');
          const zxingCanvas = document.createElement('canvas');

          const fireZxing = (src) => {
            if (zxingBusy || !zxingAux || !src) return;
            zxingBusy = true;
            if (zxingCanvas.width !== src.width) zxingCanvas.width = src.width;
            if (zxingCanvas.height !== src.height) zxingCanvas.height = src.height;
            const zCtx = zxingCanvas.getContext('2d');
            if (zCtx) zCtx.drawImage(src, 0, 0);
            decodeCanvasWithZXing(zxingCanvas, zxingAux)
              .then((text) => {
                if (text) handleDetected(text);
              })
              .finally(() => {
                zxingBusy = false;
              });
          };

          const tick = () => {
            if (cancelled || detected) return;
            const v = modalVideoRef.current;
            modalRafRef.current = scheduleVideoFrame(v, tick);
            if (inFlight || !v || v.readyState < 2 || !v.videoWidth) return;
            inFlight = true;

            (async () => {
              try {
                // Parallel Tier 0 (fast native) + Tier 1 (center-burst laser 1D)
                const nativePromise = primaryDetector
                  ? primaryDetector.detect(v).catch(() => null)
                  : null;

                const roi = extractLaserROICanvas(v, laserCanvas);
                if (roi) {
                  const code1D = decode1DScanlinesFromCanvas(roi, false);
                  if (code1D) {
                    handleDetected(code1D);
                    return;
                  }
                }

                if (nativePromise) {
                  const direct = await nativePromise;
                  if (direct && direct.length > 0 && direct[0].rawValue) {
                    handleDetected(direct[0].rawValue);
                    return;
                  }
                } else if (roi) {
                  // On browsers without BarcodeDetector, keep ZXing fed on clean ROI
                  fireZxing(roi);
                }

                // Tier 2: Staggered 1-pass-per-frame enhancement
                const mod = frameMod & 3;
                frameMod++;
                if (mod === 0) {
                  const roiNativePromise =
                    primaryDetector && roi ? primaryDetector.detect(roi).catch(() => null) : null;
                  const target = createProcessedCanvas(v, 2, scratch);
                  if (target) {
                    const c1d = decode1DScanlinesFromCanvas(target, false);
                    if (c1d) {
                      handleDetected(c1d);
                      return;
                    }
                  }
                  if (roiNativePromise) {
                    const roiRes = await roiNativePromise;
                    if (roiRes && roiRes.length > 0 && roiRes[0].rawValue) {
                      handleDetected(roiRes[0].rawValue);
                      return;
                    }
                  }
                  if (target && primaryDetector) {
                    const res = await primaryDetector.detect(target);
                    if (res && res.length > 0 && res[0].rawValue) {
                      handleDetected(res[0].rawValue);
                      return;
                    }
                  }
                } else if (mod === 1) {
                  const target = createProcessedCanvas(v, 3, scratch);
                  if (target) {
                    const invNative = primaryDetector
                      ? primaryDetector.detect(target).catch(() => null)
                      : null;
                    const c1d = decode1DScanlinesFromCanvas(target, true);
                    if (c1d) {
                      handleDetected(c1d);
                      return;
                    }
                    if (invNative) {
                      const res = await invNative;
                      if (res && res.length > 0 && res[0].rawValue) {
                        handleDetected(res[0].rawValue);
                        return;
                      }
                    }
                  }
                } else if (mod === 2) {
                  const target = createProcessedCanvas(v, 4, scratch);
                  if (target) {
                    const rotNative = primaryDetector
                      ? primaryDetector.detect(target).catch(() => null)
                      : null;
                    const vCode = decode1DScanlinesFromCanvas(target, false);
                    if (vCode) {
                      handleDetected(vCode);
                      return;
                    }
                    if (rotNative) {
                      const res = await rotNative;
                      if (res && res.length > 0 && res[0].rawValue) {
                        handleDetected(res[0].rawValue);
                        return;
                      }
                    }
                  }
                } else {
                  const fullPromise =
                    fullDetector && fullDetector !== primaryDetector
                      ? fullDetector.detect(v).catch(() => null)
                      : null;
                  const target = createProcessedCanvas(v, 5, scratch);
                  if (target && primaryDetector) {
                    const res = await primaryDetector.detect(target);
                    if (res && res.length > 0 && res[0].rawValue) {
                      handleDetected(res[0].rawValue);
                      return;
                    }
                  }
                  if (fullPromise) {
                    const fullRes = await fullPromise;
                    if (fullRes && fullRes.length > 0 && fullRes[0].rawValue) {
                      handleDetected(fullRes[0].rawValue);
                      return;
                    }
                  }
                  if (target) fireZxing(target);
                }
              } catch {
                // Ignore single-frame error
              } finally {
                inFlight = false;
              }
            })();
          };
          modalRafRef.current = scheduleVideoFrame(modalVideoRef.current, tick);
          return;
        }
      }

      const mod = await loadHtml5Qrcode();
      const H5 = mod?.Html5Qrcode;
      if (!H5 || cancelled) return;
      try {
        const scanner = new H5('modal-barcode-reader', {
          formatsToSupport: getAllHtml5QrcodeFormats(mod),
          verbose: false,
        });
        modalHtml5Ref.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 24, disableFlip: false },
          (decodedText) => handleDetected(decodedText),
          () => {}
        );
      } catch {
        // Ignore startup error
      }
    };

    boot();
    return () => {
      cancelled = true;
      stopModalScanner();
    };
  }, [scanRowIndex, stopModalScanner]);

  if (!open) return null;

  const updateRow = (index, field, value) => {
    setFlavorRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  };

  const addRow = () => {
    setFlavorRows((prev) => [...prev, { flavor: '', barcode: '', stock: '6' }]);
  };

  const removeRow = (index) => {
    setFlavorRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError('');
    const cleanName = name.trim();
    if (!cleanName) {
      setFormError('Please enter a product name.');
      return;
    }
    const cleanPrice = Number(price);
    if (Number.isNaN(cleanPrice) || cleanPrice <= 0) {
      setFormError('Please enter a valid selling price greater than ₱0.');
      return;
    }
    const cleanCost = Math.max(0, Number(cost) || 0);

    const flavors = [];
    const flavorBarcodes = {};
    const flavorStocks = {};
    const seenFlavors = new Set();
    const seenLocalBarcodes = new Set();

    for (let i = 0; i < flavorRows.length; i++) {
      const flName = flavorRows[i].flavor.trim() || `Variant ${i + 1}`;
      const flKey = flName.toLowerCase();
      if (seenFlavors.has(flKey)) {
        setFormError(`Duplicate flavor name "${flName}". Please give each flavor a unique name.`);
        return;
      }
      seenFlavors.add(flKey);

      const flBarcode = normalizeBarcode(flavorRows[i].barcode);
      if (flBarcode) {
        const up = flBarcode.toUpperCase();
        if (seenLocalBarcodes.has(up)) {
          setFormError(`Duplicate barcode "${flBarcode}" used on multiple flavors in this form.`);
          return;
        }
        seenLocalBarcodes.add(up);

        const dup = isBarcodeDuplicate(products, flBarcode, editingProduct?.id || null, null);
        if (dup) {
          setFormError(
            `Barcode "${flBarcode}" is already used by ${dup.product.name} (${dup.flavor}).`
          );
          return;
        }
      }

      flavors.push(flName);
      flavorBarcodes[flName] = flBarcode;
      flavorStocks[flName] = Math.max(0, parseInt(flavorRows[i].stock, 10) || 0);
    }

    onSave({
      id: editingProduct?.id || null,
      name: cleanName,
      category,
      price: cleanPrice,
      cost: cleanCost,
      minStock: minStock.trim() === '' ? null : Math.max(0, parseInt(minStock, 10) || 0),
      flavors,
      flavorBarcodes,
      flavorStocks,
    });
  };

  const cardCls = darkMode
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subCls = darkMode ? 'text-slate-400' : 'text-slate-500';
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
        <div className="flex items-start justify-between gap-2 sticky top-0 z-10 pb-2 -mx-1 px-1" style={{ background: 'inherit' }}>
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-500">
              {editingProduct ? 'Edit Unified Product' : 'Add / Unify Product'}
            </p>
            <h3 className="text-base font-black leading-tight mt-0.5">
              {editingProduct ? editingProduct.name : 'Register Product & Flavors'}
            </h3>
            {!editingProduct && (
              <p className={`text-[10px] mt-0.5 ${subCls}`}>
                Tip: Using an existing product name auto-merges new flavors under one card.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-xl shrink-0 ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Inline Camera Scanner for Per-Flavor Barcode */}
        {scanRowIndex !== null && (
          <div className="rounded-2xl bg-slate-950 border border-emerald-500/40 p-2.5 space-y-2">
            <div className="flex items-center justify-between text-white text-[11px] font-bold px-1">
              <span>Scanning barcode for flavor #{scanRowIndex + 1}...</span>
              <button
                type="button"
                onClick={() => setScanRowIndex(null)}
                className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-200 text-[10px]"
              >
                Close
              </button>
            </div>
            <div className="relative rounded-xl overflow-hidden bg-black h-40">
              <video
                ref={modalVideoRef}
                onClick={() => nudgeCameraFocus(modalStreamRef.current?.getVideoTracks?.()[0])}
                className="w-full h-full object-cover"
                playsInline
                muted
              />
              <div id="modal-barcode-reader" className="absolute inset-0" />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-4/5 h-16 border-2 border-emerald-400 rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.3)]" />
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className={`text-[11px] font-bold block mb-1 ${subCls}`}>Product Name *</label>
            <input
              type="text"
              placeholder="e.g., Lucky Me! Pancit Canton"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`w-full border rounded-xl px-3 py-2.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subCls}`}>Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={`w-full border rounded-xl px-2.5 py-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subCls}`}>
                Low Alert (Global: {lowStockLimit})
              </label>
              <input
                type="number"
                min="0"
                placeholder="Optional"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subCls}`}>Selling Price (₱) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                placeholder="16.00"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2.5 text-sm font-black focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
              />
            </div>
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subCls}`}>Capital / Cost (₱)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                placeholder="13.50"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
              />
            </div>
          </div>

          {/* Per-Flavor Unique Barcodes & Stock */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <label className={`text-[11px] font-extrabold uppercase tracking-wider ${subCls}`}>
                Flavors & Unique Barcodes ({flavorRows.length})
              </label>
              <button
                type="button"
                onClick={addRow}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 text-[11px] font-extrabold flex items-center gap-1 active:scale-95"
              >
                <Plus className="w-3 h-3" /> Add Flavor
              </button>
            </div>

            <div className="space-y-2">
              {flavorRows.map((row, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl p-2.5 border space-y-2 ${
                    darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Flavor (e.g. Chilimansi)"
                      value={row.flavor}
                      onChange={(e) => updateRow(idx, 'flavor', e.target.value)}
                      className={`flex-1 min-w-0 border rounded-xl px-2.5 py-1.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
                    />
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      placeholder="Qty"
                      value={row.stock}
                      onChange={(e) => updateRow(idx, 'stock', e.target.value)}
                      className={`w-16 border rounded-xl px-2 py-1.5 text-xs font-black text-center focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
                    />
                    {flavorRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(idx)}
                        className="p-1.5 rounded-xl bg-rose-500/15 text-rose-500 active:scale-95 shrink-0"
                        title="Remove flavor"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="Unique barcode for this flavor"
                      value={row.barcode}
                      onChange={(e) => updateRow(idx, 'barcode', e.target.value)}
                      className={`flex-1 min-w-0 border rounded-xl px-2.5 py-1.5 text-[11px] font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
                    />
                    <button
                      type="button"
                      onClick={() => setScanRowIndex(idx)}
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-extrabold flex items-center gap-1 active:scale-95 shrink-0"
                    >
                      <Camera className="w-3.5 h-3.5" /> Scan
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {formError && (
            <div className="rounded-xl p-2.5 bg-rose-500/15 border border-rose-500/30 text-rose-500 text-xs font-bold">
              {formError}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-sm font-extrabold shadow-lg shadow-emerald-600/25 active:scale-[0.98] transition-all"
          >
            {editingProduct ? 'Save Product Changes' : 'Save Product'}
          </button>
        </form>
      </div>
    </div>
  );
};

