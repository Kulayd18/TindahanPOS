import React, { useEffect, useState } from 'react';
import { Banknote, BookOpen, Check, ChevronDown, ChevronUp, MessageSquare, Receipt, Search, Trash2 } from 'lucide-react';
import { LIST_CARD_PERF_STYLE } from '../../constants/index.js';
import { formatPHP, getRecordUtangDate, isUtangOverdue } from '../../utils/format.js';
import { Pagination } from '../common/Pagination.jsx';

const PAGE_SIZE = 10;

export const HistoryTab = ({
  cardCls,
  darkMode,
  expandedUtangId,
  filteredSales,
  filteredUtang,
  handleCopyUtangReminder,
  historySearch,
  historySubTab,
  inputCls,
  overdueUtangCount = 0,
  requestDeleteSale,
  requestDeleteUtang,
  sales,
  setExpandedUtangId,
  setHistorySearch,
  setHistorySubTab,
  setPaymentModalRecord,
  setSelectedReceipt,
  setUtangFilter,
  subTextCls,
  totalUnpaidPautang = 0,
  unpaidUtangCount = 0,
  utangFilter,
}) => {
  const [salesPage, setSalesPage] = useState(1);
  const [utangPage, setUtangPage] = useState(1);

  // Reset to page 1 on search, tab switch, or filter change
  useEffect(() => {
    setSalesPage(1);
    setUtangPage(1);
  }, [historySearch, historySubTab, utangFilter]);

  const maxSalesPage = Math.max(1, Math.ceil(filteredSales.length / PAGE_SIZE));
  const maxUtangPage = Math.max(1, Math.ceil(filteredUtang.length / PAGE_SIZE));
  const safeSalesPage = Math.min(salesPage, maxSalesPage);
  const safeUtangPage = Math.min(utangPage, maxUtangPage);

  const pagedSales = filteredSales.slice(
    (safeSalesPage - 1) * PAGE_SIZE,
    safeSalesPage * PAGE_SIZE
  );
  const pagedUtang = filteredUtang.slice(
    (safeUtangPage - 1) * PAGE_SIZE,
    safeUtangPage * PAGE_SIZE
  );

  return (
    <div className="space-y-3">
      {/* Receipts | Utang Segmented Toggle */}
      <div
        className={`p-1 rounded-2xl grid grid-cols-2 gap-1 border ${
          darkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-200/80 border-slate-300/60'
        }`}
      >
        <button
          type="button"
          onClick={() => setHistorySubTab('receipts')}
          className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
            historySubTab === 'receipts'
              ? 'bg-emerald-600 text-white shadow-sm'
              : darkMode
              ? 'text-slate-400'
              : 'text-slate-600'
          }`}
        >
          <Receipt className="w-3.5 h-3.5" /> Receipts ({sales.length})
        </button>
        <button
          type="button"
          onClick={() => setHistorySubTab('utang')}
          className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
            historySubTab === 'utang'
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : darkMode
              ? 'text-slate-400'
              : 'text-slate-600'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" /> Utang ({unpaidUtangCount})
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder={
            historySubTab === 'utang'
              ? 'Search customer name, item, or note...'
              : 'Search receipt #, customer, or item...'
          }
          value={historySearch}
          onChange={(e) => setHistorySearch(e.target.value)}
          className={`w-full border rounded-2xl pl-9 pr-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
        />
      </div>

      {historySubTab === 'receipts' ? (
        /* RECEIPTS LIST */
        filteredSales.length === 0 ? (
          <div className={`rounded-3xl border p-8 text-center ${cardCls}`}>
            <Receipt className="w-8 h-8 mx-auto text-slate-400 mb-2" />
            <p className="text-xs font-extrabold">No sales receipts yet</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {pagedSales.map((s) => {
              const isUtang = s.paymentMethod === 'utang';
              const d = new Date(s.createdAt);
              return (
                <div
                  key={s.id}
                  style={LIST_CARD_PERF_STYLE}
                  className={`rounded-2xl border p-3 flex items-center justify-between gap-2 ${cardCls}`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedReceipt(s)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-black">{s.id}</span>
                      <span
                        className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                          isUtang
                            ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isUtang ? `Utang: ${s.customerName || 'Suki'}` : 'Cash'}
                      </span>
                    </div>
                    <p className={`text-[10px] mt-0.5 ${subTextCls}`}>
                      {d.toLocaleString('en-PH', {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}{' '}
                      • {(s.items || []).reduce((acc, i) => acc + i.qty, 0)} items
                    </p>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-black text-emerald-500">
                      {formatPHP(s.total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => requestDeleteSale(s)}
                      className="p-1.5 rounded-xl bg-rose-500/10 text-rose-500 active:scale-95"
                      title="Delete receipt"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            <Pagination
              page={safeSalesPage}
              totalItems={filteredSales.length}
              pageSize={PAGE_SIZE}
              onPageChange={setSalesPage}
              darkMode={darkMode}
            />
          </div>
        )
      ) : (
        /* UTANG / LISTAHAN TRACKER */
        <div className="space-y-3">
          {/* Pautang Summary Card */}
          <div className="rounded-3xl p-4 bg-gradient-to-br from-amber-500 to-orange-500 text-slate-950 shadow-lg shadow-amber-500/20 flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider opacity-80">
                Total Unpaid Pautang
              </p>
              <p className="text-2xl font-black mt-0.5">{formatPHP(totalUnpaidPautang)}</p>
            </div>
            <div className="text-right text-[11px] font-extrabold space-y-0.5">
              <p>{unpaidUtangCount} Unpaid</p>
              <p className={overdueUtangCount > 0 ? 'text-rose-950 underline' : 'opacity-80'}>
                {overdueUtangCount} Overdue (7d+)
              </p>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { id: 'unpaid', label: 'Unpaid' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'paid', label: 'Paid' },
              { id: 'all', label: 'All' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setUtangFilter(f.id)}
                className={`py-1.5 rounded-xl text-[11px] font-extrabold border transition-all ${
                  utangFilter === f.id
                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                    : darkMode
                    ? 'bg-slate-900 border-slate-800 text-slate-400'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredUtang.length === 0 ? (
            <div className={`rounded-3xl border p-8 text-center ${cardCls}`}>
              <BookOpen className="w-8 h-8 mx-auto text-slate-400 mb-2" />
              <p className="text-xs font-extrabold">No utang records in this filter</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {pagedUtang.map((u) => {
                const isPaid = u.status === 'paid' || Number(u.balance) <= 0;
                const overdue = isUtangOverdue(u);
                const dateObj = new Date(u.createdAt);
                const daysAgo = Math.max(
                  0,
                  Math.floor((Date.now() - dateObj.getTime()) / (24 * 60 * 60 * 1000))
                );
                const expanded = expandedUtangId === u.id;
                const linkedReceipt = sales.find((s) => s.id === u.saleId);

                return (
                  <div
                    key={u.id}
                    style={LIST_CARD_PERF_STYLE}
                    className={`rounded-3xl border p-3.5 space-y-2.5 ${cardCls}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-black truncate">
                            {u.customerName}
                          </span>
                          <span
                            className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                              isPaid
                                ? 'animate-pos-badge bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                : overdue
                                ? 'bg-rose-500/15 text-rose-500'
                                : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {isPaid ? 'PAID' : overdue ? 'OVERDUE' : 'UNPAID'}
                          </span>
                        </div>

                        <p className={`text-[10px] mt-0.5 flex items-center gap-1 flex-wrap ${subTextCls}`}>
                          <span>
                            {dateObj.toLocaleDateString('en-PH', {
                              month: 'short',
                              day: 'numeric',
                            })}
                            {daysAgo > 0 ? ` (${daysAgo}d ago)` : ' (Today)'}
                          </span>
                          {getRecordUtangDate(u) && (
                            <span className={`font-bold ${overdue ? 'text-rose-500' : ''}`}>
                              • Utang Date: {getRecordUtangDate(u)}
                            </span>
                          )}
                        </p>
                        {u.note && (
                          <p className={`text-[10px] italic mt-0.5 ${subTextCls}`}>
                            "{u.note}"
                          </p>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`text-sm font-black ${
                            isPaid ? 'animate-pos-badge text-emerald-500' : 'text-amber-500'
                          }`}
                        >
                          {isPaid ? 'PAID' : formatPHP(u.balance)}
                        </p>
                        <p className={`text-[10px] font-semibold ${subTextCls}`}>
                          of {formatPHP(u.totalAmount)}
                        </p>
                      </div>
                    </div>

                    {/* Items Summary */}
                    <p className={`text-[11px] leading-snug ${darkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                      {(u.items || [])
                        .map((i) => `${i.name}${i.flavor ? ` (${i.flavor})` : ''} ×${i.qty}`)
                        .join(', ')}
                    </p>

                    {/* Expandable Payment History */}
                    {Array.isArray(u.payments) && u.payments.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setExpandedUtangId(expanded ? null : u.id)}
                          className={`text-[10px] font-extrabold flex items-center gap-1 ${subTextCls}`}
                        >
                          {expanded ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                          Payment History ({u.payments.length} • Paid {formatPHP(u.paidAmount || 0)})
                        </button>
                        {expanded && (
                          <div
                            className={`mt-1.5 rounded-2xl p-2 border space-y-1 text-[10px] ${
                              darkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            {u.payments.map((pay) => (
                              <div key={pay.id} className="flex justify-between gap-2">
                                <span className={subTextCls}>
                                  {new Date(pay.date).toLocaleDateString('en-PH', {
                                    month: 'short',
                                    day: 'numeric',
                                  })}{' '}
                                  — {pay.note || 'Payment'}
                                </span>
                                <span className="font-black text-emerald-500">
                                  +{formatPHP(pay.amount)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="grid grid-cols-4 gap-1.5 pt-0.5">
                      {!isPaid ? (
                        <button
                          key="bayad"
                          type="button"
                          onClick={() => setPaymentModalRecord(u)}
                          className="py-1.5 rounded-xl bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center gap-1 active:scale-95"
                        >
                          <Banknote className="w-3 h-3" /> Bayad
                        </button>
                      ) : (
                        <button
                          key="settled"
                          type="button"
                          disabled
                          className="animate-pos-badge py-1.5 rounded-xl bg-emerald-500/15 text-emerald-500 text-[10px] font-extrabold flex items-center justify-center gap-1"
                        >
                          <Check className="w-3 h-3" /> Settled
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleCopyUtangReminder(u)}
                        className={`py-1.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1 border active:scale-95 ${
                          darkMode
                            ? 'bg-sky-500/15 border-sky-500/30 text-sky-300'
                            : 'bg-sky-50 border-sky-200 text-sky-700'
                        }`}
                      >
                        <MessageSquare className="w-3 h-3" /> Remind
                      </button>

                      <button
                        type="button"
                        onClick={() => linkedReceipt && setSelectedReceipt(linkedReceipt)}
                        disabled={!linkedReceipt}
                        className={`py-1.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1 border disabled:opacity-40 active:scale-95 ${
                          darkMode
                            ? 'bg-slate-800 border-slate-700 text-slate-200'
                            : 'bg-slate-100 border-slate-200 text-slate-700'
                        }`}
                      >
                        <Receipt className="w-3 h-3" /> Receipt
                      </button>

                      <button
                        type="button"
                        onClick={() => requestDeleteUtang(u)}
                        className="py-1.5 rounded-xl text-[10px] font-extrabold flex items-center justify-center gap-1 bg-rose-500/10 border border-rose-500/20 text-rose-500 active:scale-95"
                      >
                        <Trash2 className="w-3 h-3" /> Del
                      </button>
                    </div>
                  </div>
                );
              })}

              <Pagination
                page={safeUtangPage}
                totalItems={filteredUtang.length}
                pageSize={PAGE_SIZE}
                onPageChange={setUtangPage}
                darkMode={darkMode}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};