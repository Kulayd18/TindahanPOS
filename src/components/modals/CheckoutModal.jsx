import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  BookOpen,
  Check,
  Users,
  X,
} from 'lucide-react';
import { formatPHP, getLocalDateISO } from '../../utils/format.js';

// ============================================================================
// NAME NORMALIZATION & TYPO MATCHING HELPERS
// ============================================================================

const normalizeName = (val) =>
  String(val || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

const HONORIFIC_REGEX =
  /^(ate|kuya|mang|aling|tita|tito|nanay|tatay|lola|lolo|maam|ma'am|sir|mr\.?|mrs\.?|ms\.?|boss|kap)\s+/i;

const splitHonorific = (norm) => {
  const match = norm.match(HONORIFIC_REGEX);
  if (!match) return { honorific: '', core: norm };
  return {
    honorific: match[1].replace(/\./g, '').toLowerCase(),
    core: norm.slice(match[0].length).trim(),
  };
};

const extractDigits = (str) => str.replace(/\D+/g, '');

// Damerau-Levenshtein (optimal string alignment): adjacent swaps like "marai" <-> "maria" = 1 edit
const editDistance = (a, b) => {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
};

const getTypoThreshold = (len) => {
  if (len < 3) return 0;
  if (len <= 5) return 1;
  return 2;
};

const findSimilarCustomers = (rawTyped, customers) => {
  const typedNorm = normalizeName(rawTyped);
  if (typedNorm.length < 2) return [];

  const typedSplit = splitHonorific(typedNorm);
  const typedDigits = extractDigits(typedNorm);
  const matches = [];

  customers.forEach((cust) => {
    const existingNorm = cust.key;
    if (!existingNorm || existingNorm === typedNorm) return;

    // Avoid nagging on intentionally numbered labels like "Person 1" vs "Person 2"
    const existingDigits = extractDigits(existingNorm);
    if (typedDigits && existingDigits && typedDigits !== existingDigits) return;

    const existingSplit = splitHonorific(existingNorm);
    let score = null;

    // 1. Direct typo match on full name (e.g., "Ate Marai" vs "Ate Maria")
    const fullMaxLen = Math.max(typedNorm.length, existingNorm.length);
    const fullThreshold = getTypoThreshold(fullMaxLen);
    if (fullThreshold > 0) {
      const fullDist = editDistance(typedNorm, existingNorm);
      if (fullDist <= fullThreshold) {
        score = fullDist;
      }
    }

    // 2. Missing/added honorific match (e.g., "Maria" vs "Ate Maria" or "Marai" vs "Ate Maria")
    const oneHasHonorificOnly =
      Boolean(typedSplit.honorific) !== Boolean(existingSplit.honorific);
    if (oneHasHonorificOnly && typedSplit.core && existingSplit.core) {
      if (typedSplit.core === existingSplit.core) {
        score = score === null ? 0.5 : Math.min(score, 0.5);
      } else {
        const coreMaxLen = Math.max(typedSplit.core.length, existingSplit.core.length);
        const coreThreshold = getTypoThreshold(coreMaxLen);
        if (coreThreshold > 0) {
          const coreDist = editDistance(typedSplit.core, existingSplit.core);
          if (coreDist <= coreThreshold) {
            const weighted = coreDist + 0.5;
            score = score === null ? weighted : Math.min(score, weighted);
          }
        }
      }
    }

    if (score !== null) {
      matches.push({ ...cust, score });
    }
  });

  return matches
    .sort((a, b) => {
      if (a.score !== b.score) return a.score - b.score;
      if (b.unpaidBalance !== a.unpaidBalance) return b.unpaidBalance - a.unpaidBalance;
      return a.name.localeCompare(b.name);
    })
    .slice(0, 3);
};

// ============================================================================
// CHECKOUT MODAL (CASH / UTANG SWITCH + TYPO GUARD + UTANG DATE)
// ============================================================================

export const CheckoutModal = ({
  open,
  cart,
  cartTotal,
  checkoutMode,
  setCheckoutMode,
  cashTendered,
  setCashTendered,
  utangCustomerName,
  setUtangCustomerName,
  utangDownpayment,
  setUtangDownpayment,
  utangDate,
  setUtangDate,
  utangNote,
  setUtangNote,
  recentCustomers = [],
  utangList = [],
  darkMode,
  onClose,
  onConfirm,
}) => {
  const [typoMatches, setTypoMatches] = useState([]);
  const [switchedToName, setSwitchedToName] = useState('');
  const warningRef = useRef(null);

  useEffect(() => {
    if (!open || checkoutMode !== 'utang') {
      setTypoMatches([]);
      setSwitchedToName('');
    }
  }, [open, checkoutMode]);

  useEffect(() => {
    if (typoMatches.length > 0) {
      warningRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [typoMatches]);

  // Build unified directory from recentCustomers + utangList (case-insensitive)
  const existingCustomers = useMemo(() => {
    const map = new Map();

    // Seed with recentCustomers order first so empty-input chips stay familiar
    recentCustomers.forEach((raw) => {
      const displayName = String(raw || '').trim().replace(/\s+/g, ' ');
      const key = normalizeName(displayName);
      if (!key || map.has(key)) return;
      map.set(key, {
        key,
        name: displayName,
        unpaidBalance: 0,
        unpaidCount: 0,
        totalRecords: 0,
        fromUtangList: false,
      });
    });

    utangList.forEach((u) => {
      const displayName = String(u?.customerName || '').trim().replace(/\s+/g, ' ');
      const key = normalizeName(displayName);
      if (!key) return;

      if (!map.has(key)) {
        map.set(key, {
          key,
          name: displayName,
          unpaidBalance: 0,
          unpaidCount: 0,
          totalRecords: 0,
          fromUtangList: true,
        });
      }

      const entry = map.get(key);
      entry.fromUtangList = true;
      entry.totalRecords += 1;

      const isPaid = u?.status === 'paid' || Number(u?.balance) <= 0;
      if (!isPaid) {
        entry.unpaidBalance += Math.max(0, Number(u?.balance) || 0);
        entry.unpaidCount += 1;
      }
    });

    return Array.from(map.values()).map((c) => ({
      ...c,
      unpaidBalance: Number(c.unpaidBalance.toFixed(2)),
    }));
  }, [recentCustomers, utangList]);

  const typedNorm = normalizeName(utangCustomerName);
  const exactCustomer = useMemo(
    () => (typedNorm ? existingCustomers.find((c) => c.key === typedNorm) || null : null),
    [existingCustomers, typedNorm]
  );

  // Quick-pick chips prioritize live substring/typo matches while typing
  const suggestionChips = useMemo(() => {
    if (!typedNorm) return existingCustomers.slice(0, 8);
    const partialMatches = existingCustomers.filter((c) => c.key.includes(typedNorm));
    const fuzzyMatches = findSimilarCustomers(utangCustomerName, existingCustomers);
    const seen = new Set();
    const combined = [];

    [...partialMatches, ...fuzzyMatches].forEach((c) => {
      if (!seen.has(c.key)) {
        seen.add(c.key);
        combined.push(c);
      }
    });

    return combined.slice(0, 8);
  }, [existingCustomers, typedNorm, utangCustomerName]);

  if (!open) return null;

  const isUtangMode = checkoutMode === 'utang';
  const tenderedNum = Math.max(0, Number(cashTendered) || 0);
  const changeDue = Math.max(0, Number((tenderedNum - cartTotal).toFixed(2)));
  const cashInsufficient = !isUtangMode && tenderedNum < cartTotal;

  const downNum = Math.min(cartTotal, Math.max(0, Number(utangDownpayment) || 0));
  const remainingUtang = Math.max(0, Number((cartTotal - downNum).toFixed(2)));
  const cleanTypedName = utangCustomerName.trim().replace(/\s+/g, ' ');
  const utangInvalid = isUtangMode && !cleanTypedName;

  const showSwitchedNotice =
    Boolean(switchedToName) && normalizeName(switchedToName) === typedNorm;

  const handleSaveClick = () => {
    if (!isUtangMode) {
      onConfirm();
      return;
    }

    if (!exactCustomer) {
      const similar = findSimilarCustomers(utangCustomerName, existingCustomers);
      if (similar.length > 0) {
        setTypoMatches(similar);
        return;
      }
    }

    onConfirm();
  };

  const handleUseExisting = (existingName) => {
    setUtangCustomerName(existingName);
    setTypoMatches([]);
    setSwitchedToName(existingName);
  };

  const handleProceedAsTyped = () => {
    setTypoMatches([]);
    onConfirm();
  };

  const cardCls = darkMode
    ? 'bg-slate-900 border-slate-800 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const subTextCls = darkMode ? 'text-slate-400' : 'text-slate-500';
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
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-500">
              Complete Transaction
            </p>
            <h3 className="text-base font-black leading-tight mt-0.5">
              Total Due: <span className="text-emerald-500">{formatPHP(cartTotal)}</span>
            </h3>
            <p className={`text-[11px] ${subTextCls}`}>
              {cart.reduce((s, i) => s + i.qty, 0)} items in basket
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-xl ${
              darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cash / Utang Mode Switch */}
        <div
          className={`p-1 rounded-2xl grid grid-cols-2 gap-1 border ${
            darkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
          }`}
        >
          <button
            type="button"
            onClick={() => setCheckoutMode('cash')}
            className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
              !isUtangMode
                ? 'bg-emerald-600 text-white shadow-sm'
                : darkMode
                ? 'text-slate-400'
                : 'text-slate-600'
            }`}
          >
            <Banknote className="w-3.5 h-3.5" /> Cash Payment
          </button>
          <button
            type="button"
            onClick={() => {
              setCheckoutMode('utang');
              setUtangDate(getLocalDateISO(0));
            }}
            className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
              isUtangMode
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : darkMode
                ? 'text-slate-400'
                : 'text-slate-600'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Utang (Lista)
          </button>
        </div>

        {!isUtangMode ? (
          <div className="space-y-3">
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                Cash Received (₱)
              </label>
              <input
                type="number"
                step="0.01"
                inputMode="decimal"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                className={`w-full border rounded-2xl px-4 py-3 text-xl font-black focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => setCashTendered(String(cartTotal))}
                className="py-2 rounded-xl text-[11px] font-extrabold bg-emerald-500/15 text-emerald-500 active:scale-95"
              >
                Exact
              </button>
              {[20, 50, 100, 200, 500, 1000].map((bill) => (
                <button
                  key={bill}
                  type="button"
                  onClick={() => setCashTendered(String(bill))}
                  className={`py-2 rounded-xl text-[11px] font-extrabold active:scale-95 border ${
                    darkMode
                      ? 'bg-slate-800 border-slate-700 text-slate-200'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  ₱{bill}
                </button>
              ))}
            </div>

            <div
              className={`rounded-2xl p-3.5 border flex items-center justify-between ${
                cashInsufficient
                  ? 'bg-rose-500/10 border-rose-500/30'
                  : 'bg-emerald-500/10 border-emerald-500/30'
              }`}
            >
              <span className="text-xs font-extrabold">
                {cashInsufficient ? 'Short by' : 'Sukli (Change)'}
              </span>
              <span
                className={`text-xl font-black ${
                  cashInsufficient ? 'text-rose-500' : 'text-emerald-500'
                }`}
              >
                {cashInsufficient
                  ? formatPHP(cartTotal - tenderedNum)
                  : formatPHP(changeDue)}
              </span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                Customer Name (Suki) *
              </label>
              <input
                type="text"
                placeholder="e.g., Ate Maria, Kuya Jun"
                value={utangCustomerName}
                onChange={(e) => {
                  setUtangCustomerName(e.target.value);
                  setTypoMatches([]);
                  setSwitchedToName('');
                }}
                className={`w-full border rounded-xl px-3 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 ${inputCls}`}
              />

              {/* Exact match / switched confirmation badge */}
              {showSwitchedNotice ? (
                <p
                  className={`mt-1.5 text-[10px] font-extrabold flex items-center gap-1 ${
                    darkMode ? 'text-emerald-400' : 'text-emerald-600'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  Updated to &ldquo;{switchedToName}&rdquo; — tap Save to confirm.
                </p>
              ) : (
                exactCustomer && (
                  <p
                    className={`mt-1.5 text-[10px] font-bold flex items-center gap-1 ${
                      darkMode ? 'text-emerald-400' : 'text-emerald-600'
                    }`}
                  >
                    <Users className="w-3 h-3 shrink-0" />
                    Groups with {exactCustomer.name}
                    {exactCustomer.fromUtangList
                      ? exactCustomer.unpaidBalance > 0
                        ? ` (${formatPHP(exactCustomer.unpaidBalance)} unpaid • ${exactCustomer.unpaidCount} open)`
                        : ' (All paid history)'
                      : ' (existing suki)'}
                  </p>
                )
              )}

              {/* Quick-pick chips (smart-filtered while typing) */}
              {suggestionChips.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto pt-2 pb-0.5">
                  {suggestionChips.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => {
                        setUtangCustomerName(c.name);
                        setTypoMatches([]);
                        setSwitchedToName('');
                      }}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 border ${
                        typedNorm === c.key
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : darkMode
                          ? 'bg-slate-800 border-slate-700 text-slate-300'
                          : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                Initial Downpayment (Optional ₱)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max={cartTotal}
                inputMode="decimal"
                placeholder="0.00"
                value={utangDownpayment}
                onChange={(e) => setUtangDownpayment(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2.5 text-sm font-black focus:outline-none focus:ring-2 focus:ring-amber-500 ${inputCls}`}
              />
            </div>

            {/* Utang Date + Quick Presets */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                  Utang Date
                </label>
                <input
                  type="date"
                  value={utangDate}
                  onChange={(e) => setUtangDate(e.target.value)}
                  className={`w-full border rounded-xl px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${inputCls}`}
                />
              </div>
              <div>
                <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                  Quick Date Preset
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setUtangDate(getLocalDateISO(0))}
                    className={`py-2 rounded-xl text-[11px] font-extrabold active:scale-95 transition-all ${
                      darkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => setUtangDate(getLocalDateISO(-1))}
                    className={`py-2 rounded-xl text-[11px] font-extrabold active:scale-95 transition-all ${
                      darkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Yesterday
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                Note (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g., Bayaran sa sweldo / Anak bumili"
                value={utangNote}
                onChange={(e) => setUtangNote(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 ${inputCls}`}
              />
            </div>

            <div className="rounded-2xl p-3 bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
              <div>
                <p
                  className={`text-[11px] font-extrabold ${
                    darkMode ? 'text-amber-400' : 'text-amber-600'
                  }`}
                >
                  Remaining Utang Balance
                </p>
                <p className={`text-[10px] ${subTextCls}`}>
                  Stock deducts immediately
                </p>
              </div>
              <span className="text-lg font-black text-amber-500">
                {formatPHP(remainingUtang)}
              </span>
            </div>

            {/* Similar-Name / Typo Confirmation Card */}
            {typoMatches.length > 0 && (
              <div
                ref={warningRef}
                className={`animate-pos-pop rounded-2xl p-3.5 border space-y-2.5 ${
                  darkMode
                    ? 'bg-amber-950/90 border-amber-500/50 text-amber-100'
                    : 'bg-amber-50 border-amber-300 text-amber-950'
                }`}
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-black">Similar name found!</p>
                    <p
                      className={`text-[11px] leading-snug mt-0.5 ${
                        darkMode ? 'text-amber-200/90' : 'text-amber-900/80'
                      }`}
                    >
                      You typed <strong>&ldquo;{cleanTypedName}&rdquo;</strong>. Did you mean an
                      existing suki below?
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {typoMatches.map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => handleUseExisting(m.name)}
                      className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-left flex items-center justify-between gap-2 active:scale-[0.98] transition-all"
                    >
                      <span className="text-xs font-black truncate">
                        Use &ldquo;{m.name}&rdquo;
                      </span>
                      <span className="text-[10px] font-bold shrink-0 opacity-85">
                        {m.fromUtangList
                          ? m.unpaidBalance > 0
                            ? `${formatPHP(m.unpaidBalance)} unpaid`
                            : 'Paid history'
                          : 'Existing'}
                      </span>
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={handleProceedAsTyped}
                    className={`w-full py-2 px-3 rounded-xl border text-xs font-extrabold active:scale-[0.98] transition-all ${
                      darkMode
                        ? 'bg-slate-900 border-slate-700 text-slate-200'
                        : 'bg-white border-amber-300 text-slate-800'
                    }`}
                  >
                    Proceed as &ldquo;{cleanTypedName}&rdquo; (New person)
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {typoMatches.length === 0 && (
          <button
            type="button"
            disabled={cashInsufficient || utangInvalid}
            onClick={handleSaveClick}
            className={`w-full py-3.5 rounded-2xl disabled:opacity-40 text-sm font-extrabold shadow-lg active:scale-[0.98] transition-all ${
              isUtangMode
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
                : 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-emerald-600/25'
            }`}
          >
            {isUtangMode ? 'Save to Utang Listahan' : 'Complete Cash Sale'}
          </button>
        )}
      </div>
    </div>
  );
};