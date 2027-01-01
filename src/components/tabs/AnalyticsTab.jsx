import React, { useMemo } from 'react';
import { AlertTriangle, BookOpen, ChevronRight, Users, Wallet } from 'lucide-react';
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
  sales = [],
  setActiveTab,
  setAnalyticsRange,
  setHistorySubTab,
  setRestockModalState,
  subTextCls,
  totalUnpaidPautang = 0,
  unpaidUtangCount = 0,
  overdueUtangCount = 0,
  utangList = [],

  isOwnerAllowed = true,
  onRequestPinUnlock,
}) => {
  const moneySummary = useMemo(() => {
    const now = new Date();
    let title = 'My Money Today';
    let startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    if (analyticsRange === '7d') {
      title = 'My Money (7 Days)';
      startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
    } else if (analyticsRange === '30d') {
      title = 'My Money (30 Days)';
      startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();
    } else if (analyticsRange === 'all') {
      title = 'My Money (All Time)';
      startMs = null;
    }

    const isInRange = (rawDate) => {
      if (startMs === null) return true;
      const ms = new Date(rawDate).getTime();
      return Number.isFinite(ms) && ms >= startMs;
    };

    // 1. Cash sales within selected range
    let cashSales = 0;
    sales.forEach((s) => {
      if (!isInRange(s.createdAt)) return;
      if (s.paymentMethod !== 'utang') {
        cashSales += Math.max(0, Number(s.total) || 0);
      }
    });

    // 2. Utang payments collected & new credit issued within range + all-time top debtors
    let utangCollected = 0;
    let newUtang = 0;
    let newUtangCount = 0;
    const unpaidByCustomer = new Map();

    utangList.forEach((u) => {
      if (Array.isArray(u.payments)) {
        u.payments.forEach((pay) => {
          if (isInRange(pay.date)) {
            utangCollected += Math.max(0, Number(pay.amount) || 0);
          }
        });
      }

      if (isInRange(u.createdAt)) {
        newUtang += Math.max(0, Number(u.totalAmount ?? u.balance ?? 0) || 0);
        newUtangCount += 1;
      }

      const isPaid = u.status === 'paid' || Number(u.balance) <= 0;
      const bal = Math.max(0, Number(u.balance) || 0);
      if (!isPaid && bal > 0) {
        const displayName = String(u.customerName || 'Suki').trim() || 'Suki';
        const key = displayName.toLowerCase();
        const prev = unpaidByCustomer.get(key) || { name: displayName, balance: 0, count: 0 };
        prev.balance += bal;
        prev.count += 1;
        unpaidByCustomer.set(key, prev);
      }
    });

    const topDebtors = Array.from(unpaidByCustomer.values())
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 3);

    const revenue = Number(analyticsData?.revenue) || 0;
    const profit = Number(analyticsData?.profit) || 0;
    const marginPct = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;

    return {
      title,
      cashSales,
      utangCollected,
      cashInDrawer: cashSales + utangCollected,
      newUtang,
      newUtangCount,
      revenue,
      profit,
      marginPct,
      topDebtors,
    };
  }, [analyticsRange, sales, utangList, analyticsData]);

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

      {/* Card 1: Combined "My Money Today" Dashboard Card */}
      <div className={`rounded-3xl border overflow-hidden shadow-lg shadow-emerald-600/10 ${cardCls}`}>
        {/* Top Hero: Real Cash in Drawer */}
        <div className="p-4 bg-gradient-to-br from-emerald-500 to-teal-600 text-white space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-emerald-100 flex items-center gap-1">
                <Wallet className="w-3.5 h-3.5" /> {moneySummary.title} • Cash in Drawer
              </p>
              <p className="text-2xl font-black mt-0.5 tracking-tight">
                {formatPHP(moneySummary.cashInDrawer)}
              </p>
            </div>
            <div className="text-right bg-white/15 rounded-2xl px-2.5 py-1.5 shrink-0">
              <p className="text-[9px] font-bold uppercase text-emerald-100">Total Sales</p>
              <p className="text-xs font-black">{formatPHP(moneySummary.revenue)}</p>
              <p className="text-[9px] font-semibold text-emerald-100">
                {analyticsData.txCount} tx
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap text-[10px] font-bold text-emerald-50">
            <span className="bg-black/15 px-2 py-0.5 rounded-lg">
              Cash Sales: {formatPHP(moneySummary.cashSales)}
            </span>
            <span className="bg-black/15 px-2 py-0.5 rounded-lg">
              Utang Paid: {formatPHP(moneySummary.utangCollected)}
            </span>
          </div>
        </div>

        {/* Middle Row: 3 Mini-Stats (Kita, New Utang, Total Unpaid) */}
        <div
          className={`grid grid-cols-3 divide-x ${
            darkMode ? 'divide-slate-800' : 'divide-slate-200'
          }`}
        >
          <div className="p-3">
            <p className={`text-[9px] font-black uppercase tracking-wide ${subTextCls}`}>
              Kita (Profit)
            </p>
            <p className="text-xs font-black text-emerald-500 mt-0.5">
              {formatPHP(moneySummary.profit)}
            </p>
            <p className={`text-[9px] font-semibold mt-0.5 ${subTextCls}`}>
              {moneySummary.marginPct}% margin
            </p>
          </div>

          <div className="p-3">
            <p className={`text-[9px] font-black uppercase tracking-wide ${subTextCls}`}>
              New Utang
            </p>
            <p className="text-xs font-black text-amber-500 mt-0.5">
              {formatPHP(moneySummary.newUtang)}
            </p>
            <p className={`text-[9px] font-semibold mt-0.5 ${subTextCls}`}>
              {moneySummary.newUtangCount} listed
            </p>
          </div>

          <div className="p-3">
            <p className={`text-[9px] font-black uppercase tracking-wide ${subTextCls}`}>
              Total Unpaid
            </p>
            <p
              className={`text-xs font-black mt-0.5 ${
                darkMode ? 'text-amber-400' : 'text-amber-600'
              }`}
            >
              {formatPHP(totalUnpaidPautang)}
            </p>
            <p
              className={`text-[9px] font-semibold mt-0.5 ${
                overdueUtangCount > 0 ? 'text-rose-500 font-bold' : subTextCls
              }`}
            >
              {unpaidUtangCount} open
              {overdueUtangCount > 0 ? ` • ${overdueUtangCount} due` : ''}
            </p>
          </div>
        </div>

        {/* Bottom Strip: Top Unpaid Customers + Quick Link to Utang Tab */}
        <button
          type="button"
          onClick={() => {
            setHistorySubTab('utang');
            setActiveTab('history');
          }}
          className={`w-full px-3.5 py-2.5 border-t text-left transition-colors active:opacity-80 ${
            darkMode
              ? 'border-slate-800 bg-amber-500/5 hover:bg-amber-500/10'
              : 'border-slate-200 bg-amber-50/70 hover:bg-amber-50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                {moneySummary.topDebtors.length > 0 ? (
                  <Users className="w-3.5 h-3.5" />
                ) : (
                  <BookOpen className="w-3.5 h-3.5" />
                )}
              </div>
              <div className="min-w-0">
                <p
                  className={`text-[9px] font-black uppercase tracking-wide ${
                    darkMode ? 'text-amber-400' : 'text-amber-700'
                  }`}
                >
                  {moneySummary.topDebtors.length > 0 ? 'Top Unpaid Utang' : 'Pautang Listahan'}
                </p>
                <p className="text-[11px] font-extrabold truncate">
                  {moneySummary.topDebtors.length > 0
                    ? `${moneySummary.topDebtors[0].name} (${formatPHP(
                        moneySummary.topDebtors[0].balance
                      )})`
                    : 'No unpaid utang right now'}
                </p>
              </div>
            </div>

            <div
              className={`flex items-center gap-0.5 text-[10px] font-black shrink-0 ${
                darkMode ? 'text-amber-400' : 'text-amber-700'
              }`}
            >
              <span>View</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </div>
          </div>

          {moneySummary.topDebtors.length > 1 && (
            <div className="flex flex-wrap gap-1.5 mt-2 pl-9">
              {moneySummary.topDebtors.slice(1).map((d) => (
                <span
                  key={d.name}
                  className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                    darkMode
                      ? 'bg-slate-900 border-slate-700 text-slate-300'
                      : 'bg-white border-amber-200 text-slate-700'
                  }`}
                >
                  {d.name}: {formatPHP(d.balance)}
                </span>
              ))}
            </div>
          )}

          <p className={`text-[9px] font-semibold mt-1.5 pl-9 ${subTextCls}`}>
            Inventory Cost on Shelf: {formatPHP(analyticsData.stockValue)}
          </p>
        </button>
      </div>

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
            <h2
              className={`text-xs font-black uppercase tracking-wider ${
                darkMode ? 'text-rose-400' : 'text-rose-600'
              }`}
            >
              Low Stock Alerts ({lowStockProducts.length})
            </h2>
          </div>
          <span className="text-[10px] font-bold text-rose-500">Global ≤ {lowStockLimit}</span>
        </div>

        {lowStockProducts.length === 0 ? (
          <p
            className={`text-xs font-bold ${
              darkMode ? 'text-emerald-400' : 'text-emerald-600'
            }`}
          >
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