import React from 'react';
import { ArrowUpDown, Edit3, LayoutGrid, LayoutList, Package, Plus, QrCode, RefreshCw, Search, Trash2 } from 'lucide-react';
import { CATEGORIES, LIST_CARD_PERF_STYLE } from '../../constants/index.js';
import { formatPHP, formatQty, getQtyPresets } from '../../utils/format.js';
import { computeTotalStock, getEffectiveMinStock, getLowestStockFlavor } from '../../utils/product.js';

export const ProductsTab = ({
  cardCls,
  darkMode,
  filteredProducts,
  handleAddToCart,
  inputCls,
  lowStockLimit,
  productCategory,
  productSearch,
  productSort,
  productViewMode,
  products,
  requestDeleteProduct,
  setFlavorPickerProduct,
  setLabelProduct,
  setProductCategory,
  setProductFormState,
  setProductSearch,
  setProductSort,
  setProductViewMode,
  setRestockModalState,
  subTextCls,

  isOwnerAllowed = true,
}) => (
  <div className="space-y-3">
    {/* Search + Add Button */}
    <div className="flex items-center gap-2">
      <div className="relative flex-1 min-w-0">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Search name, flavor, or barcode..."
          value={productSearch}
          onChange={(e) => setProductSearch(e.target.value)}
          className={`w-full border rounded-2xl pl-9 pr-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
        />
      </div>
      {isOwnerAllowed && (
        <button
          type="button"
          onClick={() => setProductFormState({ open: true, editing: null, prefill: null })}
          className="px-3.5 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1 shrink-0 shadow-sm active:scale-95"
        >
          <Plus className="w-4 h-4" /> Add
        </button>
      )}
    </div>

    {/* 14 Category Filter Pills */}
    <div className="flex gap-1.5 overflow-x-auto pb-1">
      {CATEGORIES.map((cat) => (
        <button
          key={cat}
          type="button"
          onClick={() => setProductCategory(cat)}
          className={`px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 border transition-all ${
            productCategory === cat
              ? 'bg-emerald-600 text-white border-emerald-600'
              : darkMode
              ? 'bg-slate-900 border-slate-800 text-slate-300'
              : 'bg-white border-slate-200 text-slate-600'
          }`}
        >
          {cat}
        </button>
      ))}
    </div>

    {/* Sort & View Toggle Bar */}
    <div className="flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5">
        <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
        <select
          value={productSort}
          onChange={(e) => setProductSort(e.target.value)}
          className={`rounded-xl border px-2 py-1 text-[11px] font-bold focus:outline-none ${inputCls}`}
        >
          <option value="name">Sort: A–Z</option>
          <option value="low_stock">Sort: Lowest Stock</option>
          <option value="price_high">Sort: Highest Price</option>
        </select>
      </div>

      <div className={`p-0.5 rounded-xl border flex ${darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
        <button
          type="button"
          onClick={() => setProductViewMode('list')}
          className={`p-1.5 rounded-lg ${
            productViewMode === 'list' ? 'bg-emerald-600 text-white' : 'text-slate-400'
          }`}
        >
          <LayoutList className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setProductViewMode('grid')}
          className={`p-1.5 rounded-lg ${
            productViewMode === 'grid' ? 'bg-emerald-600 text-white' : 'text-slate-400'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    {filteredProducts.length === 0 ? (
      <div className={`rounded-3xl border p-8 text-center ${cardCls}`}>
        <Package className="w-8 h-8 mx-auto text-slate-400 mb-2" />
        <p className="text-xs font-extrabold">No matching products found</p>
      </div>
    ) : productViewMode === 'list' ? (
      <div className="space-y-2.5">
        {filteredProducts.map((product) => {
          const totalStock = computeTotalStock(product);
          const minL = getEffectiveMinStock(product, lowStockLimit);
          const isLow = totalStock <= minL;
          const flavors = product.flavors || ['Regular'];

          return (
            <div key={product.id} style={LIST_CARD_PERF_STYLE} className={`rounded-3xl border p-3.5 space-y-2.5 ${cardCls}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}>
                      {product.category}
                    </span>
                    <span
                      className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                        totalStock <= 0
                          ? 'bg-rose-500/15 text-rose-500'
                          : isLow
                          ? 'bg-amber-500/15 text-amber-500'
                          : 'bg-emerald-500/15 text-emerald-500'
                      }`}
                    >
                      Total: {totalStock} pcs
                    </span>
                  </div>
                  <h3 className="text-sm font-black mt-1 leading-tight">{product.name}</h3>
                  <p className="text-[11px] font-semibold mt-0.5 flex items-center gap-2">
                    <span className="font-black text-emerald-500 text-sm">
                      {formatPHP(product.price)}
                    </span>
                    {isOwnerAllowed && (
                      <span className={subTextCls}>Cost: {formatPHP(product.cost)}</span>
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    flavors.length > 1 || getQtyPresets(product)
                      ? setFlavorPickerProduct(product)
                      : handleAddToCart(product, flavors[0], 1)
                  }
                  className="px-3 py-2 rounded-xl bg-emerald-600 text-white text-[11px] font-extrabold shrink-0 active:scale-95"
                >
                  + Cart
                </button>
              </div>

              {/* VISIBLE PER-FLAVOR UNIQUE BARCODES & STOCK */}
              <div
                className={`rounded-2xl p-2 border space-y-1.5 ${
                  darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200/70'
                }`}
              >
                {flavors.map((fl) => {
                  const flCode = product.flavorBarcodes?.[fl] || '';
                  const flStock = Number(product.flavorStocks?.[fl] ?? 0);
                  return (
                    <div
                      key={fl}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <span className="font-extrabold">{fl}</span>
                        <span className={`ml-1.5 font-mono text-[10px] ${subTextCls}`}>
                          {flCode || 'no barcode'}
                        </span>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded font-black text-[10px] shrink-0 ${
                          flStock <= 0
                            ? 'bg-rose-500/15 text-rose-500'
                            : flStock <= 2
                            ? 'bg-amber-500/15 text-amber-500'
                            : darkMode
                            ? 'bg-slate-800 text-slate-300'
                            : 'bg-white text-slate-700 border border-slate-200'
                        }`}
                      >
                        {flStock}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div
                className={`grid gap-1.5 pt-0.5 ${
                  isOwnerAllowed ? 'grid-cols-4' : 'grid-cols-2'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setRestockModalState({
                      product,
                      flavor: getLowestStockFlavor(product),
                    })
                  }
                  className={`py-1.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1 border active:scale-95 ${
                    darkMode
                      ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  }`}
                >
                  <RefreshCw className="w-3 h-3" /> Restock
                </button>
                <button
                  type="button"
                  onClick={() => setLabelProduct(product)}
                  className={`py-1.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1 border active:scale-95 ${
                    darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-200'
                      : 'bg-slate-100 border-slate-200 text-slate-700'
                  }`}
                >
                  <QrCode className="w-3 h-3" /> QR
                </button>
                {isOwnerAllowed && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setProductFormState({ open: true, editing: product, prefill: null })
                      }
                      className={`py-1.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1 border active:scale-95 ${
                        darkMode
                          ? 'bg-slate-800 border-slate-700 text-slate-200'
                          : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      <Edit3 className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteProduct(product)}
                      className="py-1.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1 bg-rose-500/10 border border-rose-500/20 text-rose-500 active:scale-95"
                    >
                      <Trash2 className="w-3 h-3" /> Del
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    ) : (
      /* GRID VIEW */
      <div className="grid grid-cols-2 gap-2.5">
        {filteredProducts.map((product) => {
          const totalStock = computeTotalStock(product);
          const minL = getEffectiveMinStock(product, lowStockLimit);
          const isLow = totalStock <= minL;
          const flavors = product.flavors || ['Regular'];

          return (
            <div
              key={product.id}
              style={LIST_CARD_PERF_STYLE}
              className={`rounded-2xl border p-2.5 flex flex-col justify-between gap-2 ${cardCls}`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-[9px] font-black px-1.5 py-0.5 rounded ${
                      totalStock <= 0
                        ? 'bg-rose-500/15 text-rose-500'
                        : isLow
                        ? 'bg-amber-500/15 text-amber-500'
                        : 'bg-emerald-500/15 text-emerald-500'
                    }`}
                  >
                    {totalStock} pcs
                  </span>
                  <button
                    type="button"
                    onClick={() => setLabelProduct(product)}
                    className={`p-1 rounded-lg ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}
                  >
                    <QrCode className="w-3 h-3" />
                  </button>
                </div>
                <h3 className="text-xs font-black leading-tight line-clamp-2">
                  {product.name}
                </h3>
                <p className="text-sm font-black text-emerald-500">
                  {formatPHP(product.price)}
                </p>

                {/* Per-flavor barcodes compact */}
                <div className="space-y-1 pt-0.5 max-h-24 overflow-y-auto">
                  {flavors.map((fl) => (
                    <div
                      key={fl}
                      className={`rounded-lg px-1.5 py-1 text-[9px] ${
                        darkMode ? 'bg-slate-950/70' : 'bg-slate-50 border border-slate-100'
                      }`}
                    >
                      <div className="flex justify-between font-bold">
                        <span className="truncate">{fl}</span>
                        <span className="text-emerald-500 shrink-0 ml-1">
                          {product.flavorStocks?.[fl] ?? 0}
                        </span>
                      </div>
                      <p className={`font-mono text-[8px] truncate ${subTextCls}`}>
                        {product.flavorBarcodes?.[fl] || 'no code'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setRestockModalState({
                      product,
                      flavor: getLowestStockFlavor(product),
                    })
                  }
                  className={`py-1.5 rounded-xl text-[10px] font-extrabold border ${
                    darkMode
                      ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  }`}
                >
                  Restock
                </button>
                <button
                  type="button"
                  onClick={() =>
                    flavors.length > 1 || getQtyPresets(product)
                      ? setFlavorPickerProduct(product)
                      : handleAddToCart(product, flavors[0], 1)
                  }
                  className="py-1.5 rounded-xl bg-emerald-600 text-white text-[10px] font-extrabold"
                >
                  + Cart
                </button>
              </div>
            </div>
          );
        })}
      </div>
    )}
  </div>
);