import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  HelpCircle,
  Package,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { formatPHP } from '../../utils/format.js';
import {
  computeTotalStock,
  getEffectiveMinStock,
  getLowestStockFlavor,
  getProductLowFlavors,
} from '../../utils/product.js';

const formatCompactPHP = (value) => {
  const n = Math.max(0, Number(value) || 0);
  if (n === 0) return '—';
  if (n >= 1000) {
    const k = n / 1000;
    return `₱${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return `₱${Math.round(n)}`;
};

export const AnalyticsTab = ({
  analyticsData,
  analyticsRange,
  cardCls,
  darkMode,
  lowStockLimit,
  lowStockProducts = [],
  products = [],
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
  const [showGuide, setShowGuide] = useState(false);

  const summary = useMemo(() => {
    const now = new Date();
    let periodLabel = 'Today';
    let borrowedLabel = 'New utang today';
    let startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    if (analyticsRange === '7d') {
      periodLabel = 'Last 7 Days';
      borrowedLabel = 'New utang (7 days)';
      startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
    } else if (analyticsRange === '30d') {
      periodLabel = 'Last 30 Days';
      borrowedLabel = 'New utang (30 days)';
      startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();
    } else if (analyticsRange === 'all') {
      periodLabel = 'All Time';
      borrowedLabel = 'Total utang given';
      startMs = null;
    }

    const isInRange = (rawDate) => {
      if (startMs === null) return true;
      const ms = new Date(rawDate).getTime();
      return Number.isFinite(ms) && ms >= startMs;
    };

    // Money received from cash buyers
    let cashSales = 0;
    sales.forEach((s) => {
      if (!isInRange(s.createdAt)) return;
      if (s.paymentMethod !== 'utang') {
        cashSales += Math.max(0, Number(s.total) || 0);
      }
    });

    // Money received from utang payments + new utang given + who owes most overall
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
    const txCount = Number(analyticsData?.txCount) || 0;
    const stockValue = Number(analyticsData?.stockValue) || 0;
    const profitPer100 = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;

    return {
      periodLabel,
      borrowedLabel,
      cashSales,
      utangCollected,
      cashInDrawer: cashSales + utangCollected,
      newUtang,
      newUtangCount,
      revenue,
      profit,
      txCount,
      stockValue,
      profitPer100,
      topDebtors,
    };
  }, [analyticsRange, sales, utangList, analyticsData]);

  // Pre-compute friendly 7-day chart stats
  const chartStats = useMemo(() => {
    const days = Array.isArray(analyticsData?.days) ? analyticsData.days : [];
    const maxDay = Math.max(1, Number(analyticsData?.maxDay) || 0);
    let weekTotal = 0;
    let bestDay = null;

    days.forEach((d) => {
      const amt = Number(d.total) || 0;
      weekTotal += amt;
      if (amt > 0 && (!bestDay || amt > bestDay.total)) {
        bestDay = { label: d.label, key: d.key, total: amt };
      }
    });

    const avgDay = days.length > 0 ? weekTotal / days.length : 0;
    return { days, maxDay, weekTotal, avgDay, bestDay };
  }, [analyticsData]);

  // Put completely out-of-stock items at the top of Buy Soon
  const sortedLowStock = useMemo(
    () =>
      [...lowStockProducts].sort(
        (a, b) => computeTotalStock(a) - computeTotalStock(b)
      ),
    [lowStockProducts]
  );

  const topProducts = Array.isArray(analyticsData?.topProducts)
    ? analyticsData.topProducts
    : [];
  const maxTopRevenue = Math.max(
    1,
    ...topProducts.map((tp) => Number(tp.revenue) || 0)
  );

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

  const profitNote =
    summary.revenue <= 0
      ? 'Make a sale to see profit'
      : summary.profit < 0
      ? 'Sold below item cost'
      : `You keep ~₱${summary.profitPer100} per ₱100 sold`;

  return (
    <div className="space-y-3.5">
      {/* Date Range + Quick Guide Toggle */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <p className={`text-[11px] font-bold ${subTextCls}`}>
            Showing: <span className={darkMode ? 'text-slate-100' : 'text-slate-900'}>{summary.periodLabel}</span>
          </p>
          <button
            type="button"
            onClick={() => setShowGuide((prev) => !prev)}
            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold border flex items-center gap-1 active:scale-95 ${
              showGuide
                ? 'bg-emerald-600 text-white border-emerald-600'
                : darkMode
                ? 'bg-slate-900 border-slate-700 text-slate-300'
                : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            <HelpCircle className="w-3 h-3" />
            {showGuide ? 'Hide Guide' : 'What do these mean?'}
          </button>
        </div>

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
              className={`py-2 rounded-xl text-[11px] font-extrabold border transition-all active:scale-95 ${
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

        {showGuide && (
          <div
            className={`rounded-2xl border p-3.5 text-[11px] leading-snug space-y-1.5 ${
              darkMode
                ? 'bg-slate-900 border-slate-700 text-slate-300'
                : 'bg-emerald-50/70 border-emerald-200 text-slate-700'
            }`}
          >
            <p className="font-black text-emerald-500 uppercase text-[10px] tracking-wider">
              Quick Guide
            </p>
            <p>
              <strong>Cash in Drawer:</strong> Actual money you should count (cash buyers + utang payments).
            </p>
            <p>
              <strong>Your Profit (Kita):</strong> What you earn after subtracting your item cost.
            </p>
            <p>
              <strong>Total Sales:</strong> Everything sold (cash and utang added together).
            </p>
            <p>
              <strong>Owed to You:</strong> All unpaid utang from every customer so far, no matter which date button is tapped.
            </p>
          </div>
        )}
      </div>

      {/* 1. Simple Money Card: Cash to Count + Profit + Total Sold */}
      <div className={`rounded-3xl border overflow-hidden shadow-lg shadow-emerald-600/10 ${cardCls}`}>
        <div className="p-4 bg-gradient-to-br from-emerald-500 to-teal-600 text-white space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold text-emerald-50 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5" /> Cash You Should Have
              </p>
              <p className="text-3xl font-black mt-0.5 tracking-tight">
                {formatPHP(summary.cashInDrawer)}
              </p>
            </div>
            <span className="text-[10px] font-extrabold bg-white/20 px-2.5 py-1 rounded-full shrink-0">
              {summary.periodLabel}
            </span>
          </div>

          <div className="bg-black/15 rounded-2xl px-3 py-2 text-[11px] font-bold text-emerald-50 flex items-center justify-between gap-2 flex-wrap">
            <span>Cash sales: {formatPHP(summary.cashSales)}</span>
            <span className="opacity-75">+</span>
            <span>Utang paid: {formatPHP(summary.utangCollected)}</span>
          </div>
        </div>

        {/* Two big, easy-to-scan numbers */}
        <div
          className={`grid grid-cols-2 divide-x ${
            darkMode ? 'divide-slate-800' : 'divide-slate-200'
          }`}
        >
          <div className="p-3.5">
            <p className={`text-[10px] font-black uppercase tracking-wide ${subTextCls}`}>
              Your Profit (Kita)
            </p>
            <p
              className={`text-lg font-black mt-0.5 ${
                summary.profit < 0 ? 'text-rose-500' : 'text-emerald-500'
              }`}
            >
              {formatPHP(summary.profit)}
            </p>
            <p className={`text-[10px] font-semibold mt-0.5 leading-snug ${subTextCls}`}>
              {profitNote}
            </p>
          </div>

          <div className="p-3.5">
            <p className={`text-[10px] font-black uppercase tracking-wide ${subTextCls}`}>
              Total Sales
            </p>
            <p className="text-lg font-black mt-0.5">{formatPHP(summary.revenue)}</p>
            <p className={`text-[10px] font-semibold mt-0.5 leading-snug ${subTextCls}`}>
              {summary.txCount} {summary.txCount === 1 ? 'sale' : 'sales'} (cash + utang)
            </p>
          </div>
        </div>
      </div>

      {/* 2. Separate, Crystal-Clear Utang Card */}
      <button
        type="button"
        onClick={() => {
          setHistorySubTab('utang');
          setActiveTab('history');
        }}
        className={`w-full rounded-3xl border p-4 text-left space-y-2.5 active:scale-[0.99] transition-all ${
          darkMode
            ? 'bg-amber-500/10 border-amber-500/30'
            : 'bg-amber-50 border-amber-200'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <p
                className={`text-[10px] font-black uppercase tracking-wide ${
                  darkMode ? 'text-amber-400' : 'text-amber-700'
                }`}
              >
                Money People Owe You (All Time)
              </p>
              <p className="text-xl font-black mt-0.5">
                {formatPHP(totalUnpaidPautang)}
              </p>
            </div>
          </div>

          <div
            className={`flex items-center gap-0.5 text-[11px] font-black shrink-0 pt-1 ${
              darkMode ? 'text-amber-400' : 'text-amber-700'
            }`}
          >
            <span>Open</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
          <span
            className={`px-2.5 py-0.5 rounded-full ${
              darkMode ? 'bg-slate-900/70 text-slate-200' : 'bg-white text-slate-700'
            }`}
          >
            {unpaidUtangCount} unpaid {unpaidUtangCount === 1 ? 'list' : 'lists'}
          </span>

          {overdueUtangCount > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-rose-500 text-white">
              {overdueUtangCount} overdue — remind them
            </span>
          )}

          <span
            className={`px-2.5 py-0.5 rounded-full ${
              darkMode ? 'bg-slate-900/70 text-amber-300' : 'bg-white text-amber-800'
            }`}
          >
            {summary.borrowedLabel}: {formatPHP(summary.newUtang)}
            {summary.newUtangCount > 0 ? ` (${summary.newUtangCount})` : ''}
          </span>
        </div>

        {summary.topDebtors.length > 0 ? (
          <div
            className={`pt-2 border-t space-y-1.5 ${
              darkMode ? 'border-amber-500/20' : 'border-amber-200/80'
            }`}
          >
            <p
              className={`text-[10px] font-black uppercase tracking-wide flex items-center gap-1 ${
                darkMode ? 'text-amber-400' : 'text-amber-700'
              }`}
            >
              <Users className="w-3 h-3" /> Owes the most
            </p>
            <div className="flex flex-wrap gap-1.5">
              {summary.topDebtors.map((d) => (
                <span
                  key={d.name}
                  className={`text-[11px] font-extrabold px-2.5 py-1 rounded-xl border ${
                    darkMode
                      ? 'bg-slate-900 border-slate-700 text-slate-100'
                      : 'bg-white border-amber-200 text-slate-800'
                  }`}
                >
                  {d.name}: {formatPHP(d.balance)}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <p
            className={`text-[11px] font-bold pt-1 ${
              darkMode ? 'text-emerald-400' : 'text-emerald-700'
            }`}
          >
            Everyone is paid up right now.
          </p>
        )}
      </button>

      {/* 3. Last 7 Days Chart (Numbers visible directly on bars) */}
      <div className={`rounded-3xl border p-4 space-y-3 ${cardCls}`}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-500" /> Last 7 Days Sales
            </h2>
            <p className={`text-[11px] font-semibold mt-0.5 ${subTextCls}`}>
              {chartStats.weekTotal <= 0
                ? 'No sales recorded this week yet.'
                : `Best day: ${chartStats.bestDay.label} (${formatPHP(
                    chartStats.bestDay.total
                  )}) • Avg ${formatPHP(chartStats.avgDay)}/day`}
            </p>
          </div>
        </div>

        <div className="flex items-end justify-between gap-1.5 pt-2">
          {chartStats.days.map((d, idx) => {
            const val = Number(d.total) || 0;
            const isBest = chartStats.bestDay && chartStats.bestDay.key === d.key;
            const isToday = idx === chartStats.days.length - 1;
            const barHeightPx =
              val > 0
                ? Math.max(12, Math.round((val / chartStats.maxDay) * 76))
                : 4;

            return (
              <div
                key={d.key}
                className="flex-1 flex flex-col items-center justify-end gap-1 min-w-0"
              >
                <span
                  className={`text-[9px] font-black leading-none truncate max-w-full ${
                    isBest
                      ? 'text-emerald-500'
                      : val > 0
                      ? darkMode
                        ? 'text-slate-300'
                        : 'text-slate-600'
                      : subTextCls
                  }`}
                >
                  {formatCompactPHP(val)}
                </span>

                <div
                  className={`w-full max-w-[34px] rounded-t-lg transition-all ${
                    isBest
                      ? 'bg-gradient-to-t from-emerald-600 to-teal-300'
                      : val > 0
                      ? 'bg-emerald-500/70'
                      : darkMode
                      ? 'bg-slate-800'
                      : 'bg-slate-200'
                  }`}
                  style={{ height: `${barHeightPx}px` }}
                />

                <span
                  className={`text-[10px] font-extrabold ${
                    isToday ? 'text-emerald-500' : subTextCls
                  }`}
                >
                  {isToday ? 'Now' : d.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Best Sellers (Easy visual bars) */}
      <div className={`rounded-3xl border p-4 space-y-3 ${cardCls}`}>
        <div>
          <h2 className="text-xs font-black uppercase tracking-wider">
            What Sells Most
          </h2>
          <p className={`text-[11px] font-semibold mt-0.5 ${subTextCls}`}>
            Top items bought in {summary.periodLabel.toLowerCase()}
          </p>
        </div>

        {topProducts.length === 0 ? (
          <p className={`text-xs py-1 ${subTextCls}`}>
            Complete a sale to see your best sellers here.
          </p>
        ) : (
          <div className="space-y-2.5">
            {topProducts.map((tp, i) => {
              const barPct = Math.max(
                10,
                Math.round(((Number(tp.revenue) || 0) / maxTopRevenue) * 100)
              );
              return (
                <div key={`${tp.name}-${i}`} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-lg bg-emerald-500/15 text-emerald-500 text-[10px] font-black flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <span className="font-extrabold truncate">{tp.name}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-black text-emerald-500">
                        {formatPHP(tp.revenue)}
                      </span>
                      <span className={`ml-1.5 text-[10px] font-bold ${subTextCls}`}>
                        ({tp.qty} sold)
                      </span>
                    </div>
                  </div>
                  <div
                    className={`h-1.5 rounded-full overflow-hidden ml-7 ${
                      darkMode ? 'bg-slate-800' : 'bg-slate-100'
                    }`}
                  >
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Items to Buy Soon (Low Stock) */}
      <div
        className={`rounded-3xl border p-4 space-y-2.5 ${
          darkMode
            ? 'bg-rose-500/10 border-rose-500/25'
            : 'bg-rose-50 border-rose-200'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2
              className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
                darkMode ? 'text-rose-400' : 'text-rose-600'
              }`}
            >
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              Buy Soon — Running Low ({sortedLowStock.length})
            </h2>
            <p className={`text-[11px] font-semibold mt-0.5 ${subTextCls}`}>
              Alerts when an item drops to {lowStockLimit} pcs or less
            </p>
          </div>
        </div>

        {sortedLowStock.length === 0 ? (
          <p
            className={`text-xs font-bold ${
              darkMode ? 'text-emerald-400' : 'text-emerald-600'
            }`}
          >
            All items have enough stock right now!
          </p>
        ) : (
          <div className="space-y-2">
            {sortedLowStock.map((p) => {
              const total = computeTotalStock(p);
              const minL = getEffectiveMinStock(p, lowStockLimit);
              const lowFls = getProductLowFlavors(p, minL);
              const isOut = total <= 0;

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
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-extrabold truncate">{p.name}</p>
                      <span
                        className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded shrink-0 ${
                          isOut
                            ? 'bg-rose-500 text-white'
                            : 'bg-amber-500/20 text-amber-500'
                        }`}
                      >
                        {isOut ? 'OUT' : 'LOW'}
                      </span>
                    </div>
                    <p className="text-[11px] font-bold text-rose-500 mt-0.5">
                      {isOut ? 'No stock left' : `${total} pcs left`}
                      {lowFls.length > 0 ? ` • ${lowFls.join(', ')}` : ''}
                    </p>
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

      {/* 6. Separate Shelf Value Card (No longer buried under Utang) */}
      <div
        className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${cardCls}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              darkMode
                ? 'bg-slate-800 text-emerald-400'
                : 'bg-emerald-50 text-emerald-600'
            }`}
          >
            <Package className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-black">Stock Left on Shelf</p>
            <p className={`text-[10px] font-semibold truncate ${subTextCls}`}>
              Cost of {products.length} products still unsold
            </p>
          </div>
        </div>
        <p className="text-sm font-black shrink-0">{formatPHP(summary.stockValue)}</p>
      </div>
    </div>
  );
};