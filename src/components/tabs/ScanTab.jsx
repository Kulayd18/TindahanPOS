import React from 'react';
import { Banknote, Camera, CameraOff, Flashlight, FlashlightOff, Minus, Plus, RefreshCw, ScanBarcode, ShoppingBasket, Trash2, X, ZoomIn } from 'lucide-react';
import { UNREGISTERED_SAMPLES } from '../../constants/sampleData.js';
import { nudgeCameraFocus } from '../../scanner/hybridScanner.js';
import { formatPHP, formatQty, getLocalDateISO, getQtyPresets } from '../../utils/format.js';
import { computeTotalStock, getLowestStockFlavor } from '../../utils/product.js';

export const ScanTab = ({
  activeRestockProduct,
  camCaps,
  cameraActive,
  cameraError,
  cardCls,
  cart,
  cartItemCount,
  cartTotal,
  darkMode,
  handleAddToCart,
  handleCycleZoom,
  handleQuickRestock,
  handleRemoveCartItem,
  handleResolvedScan,
  handleToggleTorch,
  handleUpdateCartQty,
  manualBarcodeInput,
  nativeStreamRef,
  nativeVideoRef,
  products,
  requestClearCart,
  restockTarget,
  scanMode,
  scanPassLabel,
  setActiveTab,
  setCashTendered,
  setCheckoutMode,
  setFlavorPickerProduct,
  setManualBarcodeInput,
  setRestockModalState,
  setRestockTarget,
  setScanMode,
  setShowCheckoutModal,
  setUtangCustomerName,
  setUtangDate,
  setUtangDownpayment,
  setUtangNote,
  startCameraScanner,
  stopCameraScanner,
  subTextCls,
  torchOn,
  usingNativeCam,
  zoomLevel,
}) => (
  <div className="space-y-3.5">
    {/* Dual-Mode Toggle */}
    <div
      className={`p-1 rounded-2xl grid grid-cols-2 gap-1 border ${
        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-200/80 border-slate-300/60'
      }`}
    >
      <button
        type="button"
        onClick={() => setScanMode('checkout')}
        className={`py-2 rounded-xl text-xs font-extrabold transition-all active:scale-95 ${
          scanMode === 'checkout'
            ? 'bg-emerald-600 text-white shadow-sm'
            : darkMode
            ? 'text-slate-400'
            : 'text-slate-600'
        }`}
      >
        Customer Checkout
      </button>
      <button
        type="button"
        onClick={() => setScanMode('restock')}
        className={`py-2 rounded-xl text-xs font-extrabold transition-all active:scale-95 ${
          scanMode === 'restock'
            ? 'bg-indigo-600 text-white shadow-sm'
            : darkMode
            ? 'text-slate-400'
            : 'text-slate-600'
        }`}
      >
        Add / Restock Item
      </button>
    </div>

    {/* Camera Barcode Scanner Card */}
    <div className="rounded-3xl bg-slate-900 border border-slate-800 p-3 text-white space-y-2.5 shadow-md">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              cameraActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
            }`}
          />
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-200 truncate">
            {cameraActive ? scanPassLabel : 'Instant Barcode Scanner'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {cameraActive && camCaps.torchSupported && (
            <button
              type="button"
              onClick={handleToggleTorch}
              className={`p-1.5 rounded-lg text-xs font-bold ${
                torchOn ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'
              }`}
              title="Toggle Flashlight"
            >
              {torchOn ? <FlashlightOff className="w-3.5 h-3.5" /> : <Flashlight className="w-3.5 h-3.5" />}
            </button>
          )}
          {cameraActive && camCaps.zoomSupported && (
            <button
              type="button"
              onClick={handleCycleZoom}
              className="px-2 py-1 rounded-lg bg-slate-800 text-slate-200 text-[10px] font-black flex items-center gap-0.5"
            >
              <ZoomIn className="w-3 h-3" /> {zoomLevel.toFixed(1)}×
            </button>
          )}
          <button
            type="button"
            onClick={() => (cameraActive ? stopCameraScanner() : startCameraScanner())}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 active:scale-95 transition-all ${
              cameraActive
                ? 'bg-rose-500 text-white'
                : 'bg-emerald-500 text-slate-950'
            }`}
          >
            {cameraActive ? (
              <>
                <CameraOff className="w-3 h-3" /> Stop
              </>
            ) : (
              <>
                <Camera className="w-3 h-3" /> Start Camera
              </>
            )}
          </button>
        </div>
      </div>

      {/* Scanner Viewport */}
      <div className="relative rounded-2xl bg-slate-950 border border-white/10 h-44 overflow-hidden flex items-center justify-center">
        {/* Native Video Stream */}
        <video
          ref={nativeVideoRef}
          onClick={() => nudgeCameraFocus(nativeStreamRef.current?.getVideoTracks?.()[0])}
          className={`w-full h-full object-cover ${
            cameraActive && usingNativeCam ? 'block' : 'hidden'
          }`}
          playsInline
          muted
        />
        {/* Html5Qrcode Fallback Stream */}
        <div
          id="html5-pos-scanner"
          className={`w-full h-full ${
            cameraActive && !usingNativeCam ? 'block' : 'hidden'
          }`}
        />

        {!cameraActive && (
          <div className="text-center px-5 space-y-2">
            <div className="mx-auto w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <ScanBarcode className="w-6 h-6" />
            </div>
            <p className="text-xs font-extrabold text-slate-200">
              Reads All 1D & 2D Barcodes
            </p>
            <p className="text-[10px] text-slate-400 leading-snug">
              5-Pass Smart Pipeline: glossy, colored, inverted & vertical cans + instant flavor match.
            </p>
          </div>
        )}

        {cameraActive && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="w-[82%] h-24 rounded-xl border-2 border-emerald-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.28)] flex items-center justify-center overflow-hidden">
              <div className="w-[92%] h-0.5 bg-lime-300 shadow-[0_0_12px_#bef264] rounded-full animate-pulse" />
            </div>
          </div>
        )}
      </div>

      {cameraError && (
        <p className="text-[11px] font-bold text-amber-300 bg-amber-500/15 border border-amber-400/30 rounded-xl px-3 py-2">
          {cameraError}
        </p>
      )}

      {/* Manual Barcode Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!manualBarcodeInput.trim()) return;
          handleResolvedScan(manualBarcodeInput, true);
          setManualBarcodeInput('');
        }}
        className="flex gap-1.5"
      >
        <input
          type="text"
          placeholder="Type barcode manually..."
          value={manualBarcodeInput}
          onChange={(e) => setManualBarcodeInput(e.target.value)}
          className="flex-1 min-w-0 rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-xs font-mono font-bold text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        <button
          type="submit"
          className="px-3.5 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black active:scale-95 shrink-0"
        >
          Enter
        </button>
      </form>

      {/* Quick Test Scan Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => handleResolvedScan(products[0]?.flavorBarcodes?.Chilimansi || '', true)}
          className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300 shrink-0 active:scale-95"
        >
          Test: Chilimansi
        </button>
        <button
          type="button"
          onClick={() => handleResolvedScan(products[0]?.flavorBarcodes?.Original || '', true)}
          className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300 shrink-0 active:scale-95"
        >
          Test: Original
        </button>
        <button
          type="button"
          onClick={() => handleResolvedScan(UNREGISTERED_SAMPLES[0].barcode, true)}
          className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[10px] font-bold text-amber-300 shrink-0 active:scale-95"
        >
          Test: New Item
        </button>
      </div>
    </div>

    {/* CHECKOUT MODE: CUSTOMER BASKET */}
    {scanMode === 'checkout' ? (
      <div className={`rounded-3xl border p-3.5 space-y-3 ${cardCls}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBasket className="w-4 h-4 text-emerald-500" />
            <h2 className="text-sm font-black">Customer Basket</h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/15 text-emerald-500">
              {cartItemCount} items
            </span>
          </div>
          {cart.length > 0 && (
            <button
              type="button"
              onClick={requestClearCart}
              className="text-[11px] font-extrabold text-rose-500 active:scale-95"
            >
              Clear
            </button>
          )}
        </div>

        {cart.length === 0 ? (
          <div className={`rounded-2xl py-6 px-3 text-center border border-dashed ${darkMode ? 'border-slate-700 text-slate-400' : 'border-slate-300 text-slate-500'}`}>
            <p className="text-xs font-bold">Basket is empty</p>
            <p className="text-[10px] mt-0.5">Scan a barcode or tap Quick Add below.</p>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {cart.map((item, idx) => (
                <div
                  key={`${item.productId}-${item.flavor}`}
                  className={`rounded-2xl p-2.5 border flex items-center justify-between gap-2 ${
                    darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200/80'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{item.name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500">
                        {item.flavor}
                      </span>
                      <span className={`text-[10px] font-semibold ${subTextCls}`}>
                        {formatPHP(item.price)} ea
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleUpdateCartQty(idx, -1)}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                        darkMode ? 'bg-slate-700 text-slate-100' : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-5 text-center text-xs font-black">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => handleUpdateCartQty(idx, 1)}
                      className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveCartItem(idx)}
                      className="p-1.5 text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className={`pt-2.5 border-t space-y-2.5 ${darkMode ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-bold ${subTextCls}`}>Total Due</span>
                <span className="text-xl font-black text-emerald-500">
                  {formatPHP(cartTotal)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCheckoutMode('cash');
                  setCashTendered(String(cartTotal));
                  setUtangCustomerName('');
                  setUtangDownpayment('');
                  setUtangDate(getLocalDateISO(0));
                  setUtangNote('');
                  setShowCheckoutModal(true);
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-extrabold text-sm shadow-lg shadow-emerald-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <Banknote className="w-4 h-4" /> Checkout ({formatPHP(cartTotal)})
              </button>
            </div>
          </>
        )}
      </div>
    ) : (
      /* RESTOCK MODE: FLAVOR-SPECIFIC RESTOCK CARD */
      <div className={`rounded-3xl border p-3.5 space-y-3 ${cardCls}`}>
        <div className="flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-indigo-500" />
          <h2 className="text-sm font-black">Add / Restock Item</h2>
        </div>

        {!activeRestockProduct ? (
          <div className={`rounded-2xl py-6 px-3 text-center border border-dashed ${darkMode ? 'border-slate-700 text-slate-400' : 'border-slate-300 text-slate-500'}`}>
            <p className="text-xs font-bold">Scan a flavor barcode to restock</p>
            <p className="text-[10px] mt-0.5">
              Or tap any item in the Quick Strip below to pick the exact flavor.
            </p>
          </div>
        ) : (
          (() => {
            const flavors = activeRestockProduct.flavors || ['Regular'];
            const selectedFl =
              restockTarget?.flavor && flavors.includes(restockTarget.flavor)
                ? restockTarget.flavor
                : getLowestStockFlavor(activeRestockProduct);
            const flStock = Number(activeRestockProduct.flavorStocks?.[selectedFl] ?? 0);
            const flBarcode =
              activeRestockProduct.flavorBarcodes?.[selectedFl] ||
              activeRestockProduct.barcode ||
              '';

            return (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black">{activeRestockProduct.name}</h3>
                    <p className={`text-[10px] font-semibold ${subTextCls}`}>
                      Unified Total Stock: {computeTotalStock(activeRestockProduct)} pcs
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRestockTarget(null)}
                    className={`p-1 rounded-lg ${darkMode ? 'bg-slate-800' : 'bg-slate-100'}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Flavor Picker Pills */}
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {flavors.map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      onClick={() =>
                        setRestockTarget({ productId: activeRestockProduct.id, flavor: fl })
                      }
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border shrink-0 transition-all ${
                        selectedFl === fl
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : darkMode
                          ? 'bg-slate-800 border-slate-700 text-slate-300'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      {fl} ({activeRestockProduct.flavorStocks?.[fl] ?? 0})
                    </button>
                  ))}
                </div>

                <div
                  className={`rounded-2xl p-2.5 border flex items-center justify-between text-xs ${
                    darkMode ? 'bg-slate-800/70 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div>
                    <p className={`text-[10px] font-bold uppercase ${subTextCls}`}>
                      Unique Barcode
                    </p>
                    <p className="font-mono font-black">{flBarcode || 'None'}</p>
                  </div>
                  <div className="text-right">
                    <p className={`text-[10px] font-bold uppercase ${subTextCls}`}>
                      {selectedFl}
                    </p>
                    <p className="text-sm font-black text-indigo-500">{flStock} pcs</p>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 6, 12, 24].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleQuickRestock(activeRestockProduct.id, selectedFl, q)}
                      className="py-2 rounded-xl bg-indigo-600 text-white text-[11px] font-extrabold active:scale-95"
                    >
                      +{q}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setRestockModalState({
                        product: activeRestockProduct,
                        flavor: selectedFl,
                      })
                    }
                    className={`py-2 rounded-xl text-[10px] font-extrabold border active:scale-95 ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-200'
                        : 'bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                  >
                    Custom
                  </button>
                </div>
              </div>
            );
          })()
        )}
      </div>
    )}

    {/* Manual Quick Add Strip */}
    <div className={`rounded-3xl border p-3.5 space-y-2.5 ${cardCls}`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-black">Manual Quick Add</span>
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className="text-[11px] font-extrabold text-emerald-500"
        >
          See All
        </button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {products.slice(0, 8).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              if (scanMode === 'restock') {
                setRestockTarget({
                  productId: p.id,
                  flavor: getLowestStockFlavor(p),
                });
              } else if ((p.flavors?.length || 0) > 1) {
                setFlavorPickerProduct(p);
              } else {
                handleAddToCart(p, p.flavors?.[0] || 'Regular', 1);
              }
            }}
            className={`min-w-[125px] rounded-2xl p-2.5 border text-left shrink-0 active:scale-95 transition-all ${
              darkMode
                ? 'bg-slate-800/70 border-slate-700'
                : 'bg-slate-50 border-slate-200/80'
            }`}
          >
            <p className="text-[11px] font-extrabold truncate">{p.name}</p>
            <p className={`text-[9px] font-semibold mt-0.5 ${subTextCls}`}>
              {p.flavors?.length > 1 ? `${p.flavors.length} flavors` : p.flavors?.[0]} • {computeTotalStock(p)} pcs
            </p>
            <p className="text-xs font-black text-emerald-500 mt-1">
              {formatPHP(p.price)}
            </p>
          </button>
        ))}
      </div>
    </div>
  </div>
);
