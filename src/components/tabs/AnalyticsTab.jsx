import React from 'react';
import { AlertTriangle, BookOpen, ChevronRight } from 'lucide-react';
import { formatPHP } from '../../utils/format.js';
import {
  computeTotalStock,
  getEffectiveMinStock,
  getLowestStockFlavor,
  getProductLowFlavors,
} from '../../utils/product.js';

export const AnalyticsTab = ({
  analyticsData,
  analyticsRange,
  cardCls,
  darkMode,
  lowStockLimit,
  lowStockProducts,
  products,
  setActiveTab,
  setAnalyticsRange,
  setHistorySubTab,
  setRestockModalState,
  subTextCls,
  totalUnpaidPautang = 0,
  unpaidUtangCount = 0,

  isOwnerAllowed = true,
  onRequestPinUnlock,
}) => {
  if (!isOwnerAllowed) {
    return (
      <div className="p-4">
        <div
          className={`rounded-3xl border p-6 text-center space-y-3 ${
            darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
          }`}
        >
          <div className="text-3xl">🔒</div>
          <h3 className="text-base font-black">Analytics Locked (Bantay Mode)</h3>
          <p className="text-xs opacity-70">
            Sales profit and store earnings are hidden. Enter your Owner PIN to view.
          </p>
          <button
            type="button"
            onClick={onRequestPinUnlock}
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-black text-white active:scale-95"
          >
            Unlock Owner Mode
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* Date Range Pills */}
      <div className="grid grid-cols-4 gap-1.5">
        {[
          { id: 'today', label: 'Today' },
          { id: '7d', label: '7 Days' },
          { id: '30d', label: '30 Days' },
          { id: 'all', label: 'All' },
        ].map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setAnalyticsRange(r.id)}
            className={`py-2 rounded-xl text-[11px] font-extrabold border transition-all ${
              analyticsRange === r.id
                ? 'bg-emerald-600 text-white border-emerald-600'
                : darkMode
                ? 'bg-slate-900 border-slate-800 text-slate-400'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* KPI Hero Cards */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-3xl p-4 bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-600/20">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-100">
            Sales Revenue
          </p>
          <p className="text-xl font-black mt-1">{formatPHP(analyticsData.revenue)}</p>
          <p className="text-[10px] font-bold text-emerald-100 mt-1">
            {analyticsData.txCount} transactions
          </p>
        </div>

        <div className={`rounded-3xl p-4 border ${cardCls}`}>
          <p className={`text-[10px] font-extrabold uppercase tracking-wider ${subTextCls}`}>
            Net Profit
          </p>
          <p className="text-xl font-black mt-1 text-emerald-500">
            {formatPHP(analyticsData.profit)}
          </p>
          <p className={`text-[10px] font-bold mt-1 ${subTextCls}`}>
            Inv. Cost: {formatPHP(analyticsData.stockValue)}
          </p>
        </div>
      </div>

      {/* Pautang Quick Summary Strip */}
      <button
        type="button"
        onClick={() => {
          setHistorySubTab('utang');
          setActiveTab('history');
        }}
        className={`w-full rounded-2xl p-3 border flex items-center justify-between text-left active:scale-[0.99] transition-all ${
          darkMode
            ? 'bg-amber-500/10 border-amber-500/30'
            : 'bg-amber-50 border-amber-200'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase text-amber-600 dark:text-amber-400">
              Unpaid Pautang
            </p>
            <p className="text-sm font-black">{formatPHP(totalUnpaidPautang)}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 text-xs font-extrabold text-amber-600 dark:text-amber-400">
          <span>{unpaidUtangCount} open</span>
          <ChevronRight className="w-4 h-4" />
        </div>
      </button>

      {/* 7-Day Live Trend Bar Chart */}
      <div className={`rounded-3xl border p-4 space-y-3 ${cardCls}`}>
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-black uppercase tracking-wider">7-Day Sales Trend</h2>
          <span className="text-[10px] font-bold text-emerald-500">Live</span>
        </div>
        <div className="flex items-end justify-between gap-2 h-28 pt-2">
          {analyticsData.days.map((d) => {
            const pct = d.total > 0 ? Math.max(8, (d.total / analyticsData.maxDay) * 100) : 4;
            return (
              <div key={d.key} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <div
                  className={`w-full rounded-t-lg transition-all ${
                    d.total > 0
                      ? 'bg-gradient-to-t from-emerald-600 to-teal-400'
                      : darkMode
                      ? 'bg-slate-800'
                      : 'bg-slate-200'
                  }`}
                  style={{ height: `${pct}%` }}
                  title={`${d.label}: ${formatPHP(d.total)}`}
                />
                <span className={`text-[9px] font-bold ${subTextCls}`}>{d.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Top Selling Products */}
      <div className={`rounded-3xl border p-4 space-y-2.5 ${cardCls}`}>
        <h2 className="text-xs font-black uppercase tracking-wider">Top Sellers</h2>
        {analyticsData.topProducts.length === 0 ? (
          <p className={`text-xs py-2 ${subTextCls}`}>
            Complete a sale to see top-selling products here.
          </p>
        ) : (
          <div className="space-y-2">
            {analyticsData.topProducts.map((tp, i) => (
              <div key={tp.name} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-5 h-5 rounded-lg bg-emerald-500/15 text-emerald-500 text-[10px] font-black flex items-center justify-center shrink-0">
                    {i + 1}
                  </span>
                  <span className="font-bold truncate">{tp.name}</span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-black text-emerald-500">{formatPHP(tp.revenue)}</span>
                  <span className={`block text-[9px] font-semibold ${subTextCls}`}>
                    {tp.qty} sold
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Low Stock Alerts Card */}
      <div
        className={`rounded-3xl border p-4 space-y-2.5 ${
          darkMode
            ? 'bg-rose-500/10 border-rose-500/25'
            : 'bg-rose-50 border-rose-200'
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-rose-500" />
            <h2 className="text-xs font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
              Low Stock Alerts ({lowStockProducts.length})
            </h2>
          </div>
          <span className="text-[10px] font-bold text-rose-500">Global ≤ {lowStockLimit}</span>
        </div>

        {lowStockProducts.length === 0 ? (
          <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
            All products are well stocked!
          </p>
        ) : (
          <div className="space-y-2">
            {lowStockProducts.map((p) => {
              const total = computeTotalStock(p);
              const minL = getEffectiveMinStock(p, lowStockLimit);
              const lowFls = getProductLowFlavors(p, minL);
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl p-2.5 border flex items-center justify-between gap-2 ${
                    darkMode
                      ? 'bg-slate-900 border-slate-800'
                      : 'bg-white border-rose-200/70'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{p.name}</p>
                    <p className="text-[10px] font-bold text-rose-500">
                      {total} left (alert ≤ {minL})
                    </p>
                    {lowFls.length > 0 && (
                      <p className={`text-[9px] truncate ${subTextCls}`}>
                        Low flavors: {lowFls.join(', ')}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setRestockModalState({
                        product: p,
                        flavor: getLowestStockFlavor(p),
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[10px] font-extrabold shrink-0 active:scale-95"
                  >
                    + Restock
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};