import React, { useState, useEffect, useRef, useMemo, useCallback, useDeferredValue } from 'react';
import {
  ScanBarcode,
  Package,
  BarChart3,
  History,
  Settings,
  Sun,
  Moon,
  Camera,
  CameraOff,
  Flashlight,
  FlashlightOff,
  ZoomIn,
  Search,
  Plus,
  Minus,
  Trash2,
  Edit3,
  QrCode,
  ShoppingBasket,
  CheckCircle2,
  AlertTriangle,
  X,
  ArrowUpDown,
  LayoutList,
  LayoutGrid,
  RefreshCw,
  Receipt,
  BookOpen,
  Copy,
  Download,
  Upload,
  Volume2,
  VolumeX,
  Vibrate,
  Banknote,
  Calendar,
  Clock,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Sparkles,
  User,
  Check,
  Info,
  MessageSquare,
} from 'lucide-react';

// ============================================================================
// CONSTANTS, STORAGE KEYS & SAMPLE DATA
// ============================================================================

const STORAGE_KEYS = {
  PRODUCTS: 'tindahanpos_products_v23',
  SALES: 'tindahanpos_sales_v23',
  UTANG: 'tindahanpos_utang_v23',
  SETTINGS: 'tindahanpos_settings_v23',
  DARK_MODE: 'tindahanpos_darkmode_v23',
 };

  const LIST_CARD_PERF_STYLE = {
  contentVisibility: 'auto',
  containIntrinsicSize: '1px 168px',
  };

  const SCAN_COOLDOWN_SAME_MS = 2000; // Wait 2s before re-scanning the SAME barcode
  const SCAN_COOLDOWN_ANY_MS = 800;  // Wait 0.8s before scanning a DIFFERENT barcode

  // Decimal-safe math (prevents 9.750000000000001 bugs on 1/4, 1/2, 3/4)
const roundQty = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const roundMoney = (n) => Math.round((Number(n) || 0) * 100) / 100;
const formatQty = (n) => {
  const r = roundQty(n);
  return Number.isInteger(r) ? String(r) : r.toString();
};

const QTY_PRESETS_MAP = {
  egg: [
    { label: '1 pc', qty: 1 },
    { label: '6 pcs', qty: 6 },
    { label: '12 pcs', qty: 12 },
    { label: '1 Tray (30)', qty: 30 },
  ],
  rice: [
    { label: '1/4 kg', qty: 0.25 },
    { label: '1/2 kg', qty: 0.5 },
    { label: '3/4 kg', qty: 0.75 },
    { label: '1 kg', qty: 1 },
    { label: '2 kg', qty: 2 },
    { label: '5 kg', qty: 5 },
  ],
  oil: [
    { label: '1/4', qty: 0.25 },
    { label: '1/2', qty: 0.5 },
    { label: '3/4', qty: 0.75 },
    { label: '1', qty: 1 },
    { label: '2', qty: 2 },
  ],
};

// Pure lookup — returns null for regular items so their UI stays untouched
const getQtyPresets = (product) => {
  const text = `${product?.name || ''} ${product?.category || ''}`.toLowerCase();
  if (/\b(egg|eggs|itlog)\b/.test(text)) return QTY_PRESETS_MAP.egg;
  if (/\b(rice|bigas|sugar|asukal)\b/.test(text)) return QTY_PRESETS_MAP.rice;
  if (/\b(oil|mantika)\b/.test(text)) return QTY_PRESETS_MAP.oil;
  return null;
};

  const EMPTY_ANALYTICS = {
    txCount: 0,
    revenue: 0,
    profit: 0,
    days: [],
    maxDay: 100,
    topProducts: [],
    stockValue: 0,
  };


const CATEGORIES = [
  'All',
  'Noodles',
  'Beverages',
  'Canned Goods',
  'Snacks',
  'Coffee & Milk',
  'Bread & Biscuits',
  'Condiments',
  'Rice & Grains',
  'Frozen Goods',
  'Personal Care',
  'Laundry & Cleaning',
  'Medicine',
  'Others',
];

const DEFAULT_SETTINGS = {
  storeName: 'TindahanPOS',
  lowStockThreshold: 5,
  beepEnabled: true,
  vibrateEnabled: true,
  receiptFooter: 'Salamat po! Balik po kayo.',
};

const ALL_NATIVE_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'code_93',
  'codabar',
  'itf',
  'qr_code',
  'data_matrix',
  'pdf417',
  'aztec',
  'rss_14',
  'rss_expanded',
];

const FAST_NATIVE_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'qr_code',
];

const makeEAN13 = (prefix12) => {
  const clean = String(prefix12).replace(/\D/g, '').padStart(12, '0').slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(clean[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return `${clean}${check}`;
};

const computeTotalStock = (product) => {
  if (product && product.flavors && product.flavors.length > 0 && product.flavorStocks) {
    return product.flavors.reduce(
      (sum, fl) => sum + Math.max(0, Number(product.flavorStocks[fl] ?? 0)),
      0
    );
  }
  return Math.max(0, Number(product?.stock ?? 0));
};

const normalizeProduct = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const flavors =
    Array.isArray(raw.flavors) && raw.flavors.length > 0
      ? raw.flavors.map((f) => String(f).trim()).filter(Boolean)
      : ['Regular'];
  const uniqueFlavors = Array.from(new Set(flavors));
  const flavorBarcodes = {};
  const flavorStocks = {};
  const fallbackBarcode = String(raw.barcode || '').trim();
  const baseStock = Math.max(0, Number(raw.stock ?? 0));

  uniqueFlavors.forEach((fl, idx) => {
    const existingCode = raw.flavorBarcodes?.[fl];
    flavorBarcodes[fl] = String(
      existingCode !== undefined && existingCode !== null && existingCode !== ''
        ? existingCode
        : idx === 0
        ? fallbackBarcode
        : ''
    ).trim();

    if (raw.flavorStocks && raw.flavorStocks[fl] !== undefined && raw.flavorStocks[fl] !== null) {
      flavorStocks[fl] = Math.max(0, Number(raw.flavorStocks[fl]) || 0);
    } else if (uniqueFlavors.length === 1) {
      flavorStocks[fl] = baseStock;
    } else {
      const share = Math.floor(baseStock / uniqueFlavors.length);
      const rem = baseStock % uniqueFlavors.length;
      flavorStocks[fl] = share + (idx < rem ? 1 : 0);
    }
  });

  const primaryBarcode = flavorBarcodes[uniqueFlavors[0]] || fallbackBarcode;
  const totalStock = uniqueFlavors.reduce((s, fl) => s + (flavorStocks[fl] || 0), 0);

  return {
    id: String(raw.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    name: String(raw.name || 'Unnamed Item').trim(),
    category: CATEGORIES.includes(raw.category) && raw.category !== 'All' ? raw.category : 'Others',
    price: Math.max(0, Number(raw.price) || 0),
    cost: Math.max(0, Number(raw.cost) || 0),
    barcode: primaryBarcode,
    stock: totalStock,
    minStock:
      raw.minStock !== undefined && raw.minStock !== null && raw.minStock !== ''
        ? Math.max(0, Number(raw.minStock))
        : null,
    flavors: uniqueFlavors,
    flavorBarcodes,
    flavorStocks,
  };
};

const STARTER_PRODUCTS = [
  {
    id: 'p-canton',
    name: 'Lucky Me! Pancit Canton',
    category: 'Noodles',
    price: 16,
    cost: 13.5,
    flavors: ['Chilimansi', 'Original', 'Sweet & Spicy', 'Extra Hot Chili'],
    flavorBarcodes: {
      Chilimansi: makeEAN13('480777027001'),
      Original: makeEAN13('480777027002'),
      'Sweet & Spicy': makeEAN13('480777027003'),
      'Extra Hot Chili': makeEAN13('480777027004'),
    },
    flavorStocks: {
      Chilimansi: 8,
      Original: 6,
      'Sweet & Spicy': 5,
      'Extra Hot Chili': 5,
    },
  },
  {
    id: 'p-piattos',
    name: 'Piattos 40g',
    category: 'Snacks',
    price: 18,
    cost: 14.5,
    flavors: ['Cheese', 'Sour Cream', 'Roadhouse BBQ'],
    flavorBarcodes: {
      Cheese: makeEAN13('480001664001'),
      'Sour Cream': makeEAN13('480001664002'),
      'Roadhouse BBQ': makeEAN13('480001664003'),
    },
    flavorStocks: {
      Cheese: 9,
      'Sour Cream': 7,
      'Roadhouse BBQ': 4,
    },
  },
  {
    id: 'p-coke',
    name: 'Coca-Cola 295ml Mismo',
    category: 'Beverages',
    price: 20,
    cost: 15.8,
    flavors: ['Regular', 'Zero Sugar'],
    flavorBarcodes: {
      Regular: makeEAN13('480198111001'),
      'Zero Sugar': makeEAN13('480198111002'),
    },
    flavorStocks: {
      Regular: 14,
      'Zero Sugar': 6,
    },
  },
  {
    id: 'p-kopiko',
    name: 'Kopiko Twin Pack',
    category: 'Coffee & Milk',
    price: 14,
    cost: 11.2,
    flavors: ['Black 3-in-1', 'Blanca', 'Brown Coffee'],
    flavorBarcodes: {
      'Black 3-in-1': makeEAN13('480650272001'),
      Blanca: makeEAN13('480650272002'),
      'Brown Coffee': makeEAN13('480650272003'),
    },
    flavorStocks: {
      'Black 3-in-1': 12,
      Blanca: 14,
      'Brown Coffee': 10,
    },
  },
  {
    id: 'p-century',
    name: 'Century Tuna 155g',
    category: 'Canned Goods',
    price: 38,
    cost: 32.5,
    flavors: ['Hot & Spicy', 'Flakes in Oil', 'Calamansi'],
    flavorBarcodes: {
      'Hot & Spicy': makeEAN13('480036139001'),
      'Flakes in Oil': makeEAN13('480036139002'),
      Calamansi: makeEAN13('480036139003'),
    },
    flavorStocks: {
      'Hot & Spicy': 4,
      'Flakes in Oil': 3,
      Calamansi: 5,
    },
  },
  {
    id: 'p-argentina',
    name: 'Argentina Corned Beef 175g',
    category: 'Canned Goods',
    price: 42,
    cost: 36.0,
    minStock: 6,
    flavors: ['Original'],
    flavorBarcodes: {
      Original: makeEAN13('480036140001'),
    },
    flavorStocks: {
      Original: 3,
    },
  },
  {
    id: 'p-c2',
    name: 'C2 Solo 230ml',
    category: 'Beverages',
    price: 15,
    cost: 11.5,
    flavors: ['Apple', 'Lemon', 'Peach'],
    flavorBarcodes: {
      Apple: makeEAN13('480001610001'),
      Lemon: makeEAN13('480001610002'),
      Peach: makeEAN13('480001610003'),
    },
    flavorStocks: {
      Apple: 8,
      Lemon: 5,
      Peach: 0,
    },
  },
  {
    id: 'p-skyflakes',
    name: 'SkyFlakes Crackers 25g',
    category: 'Bread & Biscuits',
    price: 9,
    cost: 6.9,
    flavors: ['Plain', 'Garlic'],
    flavorBarcodes: {
      Plain: makeEAN13('480009211001'),
      Garlic: makeEAN13('480009211002'),
    },
    flavorStocks: {
      Plain: 18,
      Garlic: 10,
    },
  },
  {
    id: 'p-bearbrand',
    name: 'Bear Brand Swak 33g',
    category: 'Coffee & Milk',
    price: 14,
    cost: 11.4,
    flavors: ['Original'],
    flavorBarcodes: {
      Original: makeEAN13('480036155001'),
    },
    flavorStocks: {
      Original: 15,
    },
  },
  {
    id: 'p-safeguard',
    name: 'Safeguard Soap 60g',
    category: 'Personal Care',
    price: 26,
    cost: 21.5,
    flavors: ['Pure White', 'Floral Pink', 'Lemon Fresh'],
    flavorBarcodes: {
      'Pure White': makeEAN13('490243055001'),
      'Floral Pink': makeEAN13('490243055002'),
      'Lemon Fresh': makeEAN13('490243055003'),
    },
    flavorStocks: {
      'Pure White': 5,
      'Floral Pink': 4,
      'Lemon Fresh': 3,
    },
  },
  {
    id: 'p-surf',
    name: 'Surf Powder 65g',
    category: 'Laundry & Cleaning',
    price: 10,
    cost: 7.5,
    flavors: ['Cherry Blossom', 'Sun Fresh', 'Kalamansi'],
    flavorBarcodes: {
      'Cherry Blossom': makeEAN13('480088820001'),
      'Sun Fresh': makeEAN13('480088820002'),
      Kalamansi: makeEAN13('480088820003'),
    },
    flavorStocks: {
      'Cherry Blossom': 10,
      'Sun Fresh': 8,
      Kalamansi: 6,
    },
  },
  {
    id: 'p-biogesic',
    name: 'Biogesic 500mg Tablet',
    category: 'Medicine',
    price: 5,
    cost: 3.7,
    minStock: 10,
    flavors: ['Single Tablet'],
    flavorBarcodes: {
      'Single Tablet': makeEAN13('480048811001'),
    },
    flavorStocks: {
      'Single Tablet': 24,
    },
  },
].map(normalizeProduct);

const UNREGISTERED_SAMPLES = [
  {
    barcode: makeEAN13('480999888001'),
    name: 'Milo Sachet 24g',
    category: 'Coffee & Milk',
    price: 12,
    cost: 9.5,
  },
  {
    barcode: makeEAN13('480999888002'),
    name: 'Datu Puti Toyo 100ml',
    category: 'Condiments',
    price: 13,
    cost: 10.2,
  },
  {
    barcode: makeEAN13('480999888003'),
    name: 'Nova Country Cheddar 40g',
    category: 'Snacks',
    price: 19,
    cost: 15.0,
  },
];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

const formatPHP = (value) => {
  const num = Number(value) || 0;
  return `₱${num.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const safeReadJSON = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed !== null && parsed !== undefined ? parsed : fallback;
  } catch {
    return fallback;
  }
};

const safeReadArray = (key, fallback = []) => {
  const val = safeReadJSON(key, fallback);
  return Array.isArray(val) ? val : fallback;
};

const getEffectiveMinStock = (product, globalThreshold = 5) => {
  if (
    product &&
    product.minStock !== undefined &&
    product.minStock !== null &&
    product.minStock !== '' &&
    !Number.isNaN(Number(product.minStock))
  ) {
    return Math.max(0, Number(product.minStock));
  }
  return Math.max(1, Number(globalThreshold) || 5);
};

const getFutureDateISO = (daysFromNow = 7) => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getLocalDateISO = (daysOffset = 0) => getFutureDateISO(daysOffset);

const getRecordUtangDate = (record) => {
  if (!record) return '';
  if (record.utangDate) return String(record.utangDate);
  if (record.dueDate) return String(record.dueDate);
  if (record.createdAt) {
    const d = new Date(record.createdAt);
    if (!isNaN(d.getTime())) {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  }
  return '';
};

const isUtangOverdue = (record) => {
  if (!record || Number(record.balance) <= 0 || record.status === 'paid') return false;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const recordedDate = getRecordUtangDate(record);
  if (recordedDate) {
    const parts = String(recordedDate).split('-').map(Number);
    if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
      const utangStart = new Date(parts[0], parts[1] - 1, parts[2]).getTime();
      return todayStart - utangStart > 7 * 24 * 60 * 60 * 1000;
    }
  }
  const createdMs = new Date(record.createdAt).getTime();
  if (!isNaN(createdMs)) {
    return now.getTime() - createdMs > 7 * 24 * 60 * 60 * 1000;
  }
  return false;
};

const copyTextSafe = async (text) => {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
};

// Pre-warmed singleton AudioContext for <5ms zero-latency scan beep
let sharedAudioCtx = null;

const warmAudioContext = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
};

const playScanBeep = (enabled = true, isError = false) => {
  if (!enabled) return;
  try {
    const ctx = warmAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isError ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isError ? 320 : 1240, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isError ? 0.2 : 0.085));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isError ? 0.21 : 0.095));
  } catch {
    // Audio unavailable
  }
};

const triggerVibrate = (enabled = true, pattern = 40) => {
  if (!enabled) return;
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    // Ignore vibration errors
  }
};

// Barcode normalization, AIM prefix strip, UPC-E expansion, and EAN add-on matching
const normalizeBarcode = (raw) => {
  if (!raw) return '';
  let code = String(raw).trim();
  // Strip AIM symbology identifier prefixes like ]E0, ]C1, ]e0, ]Q1
  code = code.replace(/^\][A-Za-z][0-9]/, '');
  // Remove invisible control chars & whitespace
  code = code.replace(/[\x00-\x1F\x7F\s]+/g, '');
  return code;
};

const expandUpcE = (upce) => {
  const digits = String(upce).replace(/\D/g, '');
  if (digits.length !== 8 && digits.length !== 7 && digits.length !== 6) return null;
  let core = digits;
  let numSystem = '0';
  let checkDigit = '';
  if (digits.length === 8) {
    numSystem = digits[0];
    core = digits.slice(1, 7);
    checkDigit = digits[7];
  } else if (digits.length === 7) {
    core = digits.slice(0, 6);
    checkDigit = digits[6];
  }
  const last = core[5];
  let expanded = '';
  if (last === '0' || last === '1' || last === '2') {
    expanded = `${numSystem}${core.slice(0, 2)}${last}0000${core.slice(2, 5)}`;
  } else if (last === '3') {
    expanded = `${numSystem}${core.slice(0, 3)}00000${core.slice(3, 5)}`;
  } else if (last === '4') {
    expanded = `${numSystem}${core.slice(0, 4)}00000${core[4]}`;
  } else {
    expanded = `${numSystem}${core.slice(0, 5)}0000${last}`;
  }
  if (!checkDigit) {
    let sum = 0;
    for (let i = 0; i < 11; i++) {
      sum += Number(expanded[i]) * (i % 2 === 0 ? 3 : 1);
    }
    checkDigit = String((10 - (sum % 10)) % 10);
  }
  return `${expanded}${checkDigit}`;
};

const getBarcodeCandidates = (raw) => {
  const norm = normalizeBarcode(raw);
  if (!norm) return [];
  const set = new Set([norm, norm.toUpperCase()]);
  const digitsOnly = norm.replace(/\D/g, '');
  if (digitsOnly) {
    set.add(digitsOnly);
    // Strip EAN-2 / EAN-5 add-on extensions
    if (digitsOnly.length === 15 || digitsOnly.length === 18) {
      set.add(digitsOnly.slice(0, 13));
    }
    if (digitsOnly.length === 14 || digitsOnly.length === 17) {
      set.add(digitsOnly.slice(0, 12));
    }
    // UPC-A <-> EAN-13 leading zero equivalence
    if (digitsOnly.length === 12) set.add(`0${digitsOnly}`);
    if (digitsOnly.length === 13 && digitsOnly.startsWith('0')) set.add(digitsOnly.slice(1));
    // Strip leading zeros on GTIN-14
    if (digitsOnly.length === 14 && digitsOnly.startsWith('0')) {
      set.add(digitsOnly.slice(1));
      if (digitsOnly.startsWith('00')) set.add(digitsOnly.slice(2));
    }
    // UPC-E expansion
    if (digitsOnly.length === 6 || digitsOnly.length === 7 || digitsOnly.length === 8) {
      const upca = expandUpcE(digitsOnly);
      if (upca) {
        set.add(upca);
        set.add(`0${upca}`);
      }
    }
  }
  return Array.from(set);
};

const findProductByBarcode = (products, rawCode) => {
  const candidates = getBarcodeCandidates(rawCode);
  if (candidates.length === 0) return null;
  const candSet = new Set(candidates.map((c) => c.toUpperCase()));

  // Pass 1: exact per-flavor barcode match
  for (const product of products) {
    const flavors = Array.isArray(product.flavors) ? product.flavors : ['Regular'];
    for (const fl of flavors) {
      const flCode = product.flavorBarcodes?.[fl];
      if (!flCode) continue;
      const flCands = getBarcodeCandidates(flCode);
      if (flCands.some((c) => candSet.has(c.toUpperCase()))) {
        return { product, matchedFlavor: fl };
      }
    }
  }

  // Pass 2: primary product barcode fallback
  for (const product of products) {
    if (!product.barcode) continue;
    const pCands = getBarcodeCandidates(product.barcode);
    if (pCands.some((c) => candSet.has(c.toUpperCase()))) {
      const defaultFlavor = (product.flavors && product.flavors[0]) || 'Regular';
      return { product, matchedFlavor: defaultFlavor };
    }
  }
  return null;
};

// Precompute O(1) lookup Map for instant zero-latency barcode -> { product, matchedFlavor } resolution
const buildBarcodeLookupMap = (products) => {
  const map = new Map();
  if (!Array.isArray(products)) return map;

  // Pass 1: per-flavor unique barcodes take priority
  for (const product of products) {
    const flavors = Array.isArray(product.flavors) && product.flavors.length > 0 ? product.flavors : ['Regular'];
    for (const fl of flavors) {
      const flCode = product.flavorBarcodes?.[fl];
      if (!flCode) continue;
      const cands = getBarcodeCandidates(flCode);
      for (const c of cands) {
        const key = c.toUpperCase();
        if (!map.has(key)) {
          map.set(key, { product, matchedFlavor: fl });
        }
      }
    }
  }

  // Pass 2: primary product barcode fallback
  for (const product of products) {
    if (!product.barcode) continue;
    const defaultFlavor = (product.flavors && product.flavors[0]) || 'Regular';
    const cands = getBarcodeCandidates(product.barcode);
    for (const c of cands) {
      const key = c.toUpperCase();
      if (!map.has(key)) {
        map.set(key, { product, matchedFlavor: defaultFlavor });
      }
    }
  }
  return map;
};

const lookupProductInMap = (lookupMap, rawCode) => {
  if (!lookupMap || lookupMap.size === 0) return null;
  const candidates = getBarcodeCandidates(rawCode);
  for (let i = 0; i < candidates.length; i++) {
    const hit = lookupMap.get(candidates[i].toUpperCase());
    if (hit) return hit;
  }
  return null;
};

const isBarcodeDuplicate = (products, rawCode, excludeProductId = null, excludeFlavor = null) => {
  const candidates = getBarcodeCandidates(rawCode).map((c) => c.toUpperCase());
  if (candidates.length === 0) return null;
  const candSet = new Set(candidates);

  for (const p of products) {
    const flavors = Array.isArray(p.flavors) ? p.flavors : ['Regular'];
    for (const fl of flavors) {
      if (p.id === excludeProductId && (excludeFlavor === null || fl === excludeFlavor)) continue;
      const flCode = p.flavorBarcodes?.[fl];
      if (!flCode) continue;
      const flCands = getBarcodeCandidates(flCode);
      if (flCands.some((c) => candSet.has(c.toUpperCase()))) {
        return { product: p, flavor: fl };
      }
    }
  }
  return null;
};

const getLowestStockFlavor = (product) => {
  const flavors = Array.isArray(product?.flavors) && product.flavors.length > 0 ? product.flavors : ['Regular'];
  let best = flavors[0];
  let bestQty = Number(product?.flavorStocks?.[best] ?? 0);
  for (const fl of flavors) {
    const qty = Number(product?.flavorStocks?.[fl] ?? 0);
    if (qty < bestQty) {
      best = fl;
      bestQty = qty;
    }
  }
  return best;
};

const getProductLowFlavors = (product, minStock) => {
  if (!product?.flavors || product.flavors.length <= 1) return [];
  return product.flavors.filter((fl) => Number(product.flavorStocks?.[fl] ?? 0) <= Math.min(2, minStock));
};

// ============================================================================
// PURE OFFLINE 1D BARCODE ENCODERS (EAN-13 & CODE-39)
// ============================================================================

const EAN_L = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];
const EAN_G = [
  '0100111',
  '0110011',
  '0011011',
  '0100001',
  '0011101',
  '0111001',
  '0000101',
  '0010001',
  '0001001',
  '0010111',
];
const EAN_R = EAN_L.map((bits) =>
  bits
    .split('')
    .map((b) => (b === '1' ? '0' : '1'))
    .join('')
);
const EAN_PARITY = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];

const isValidEAN13 = (code) => {
  const s = String(code || '').trim();
  if (!/^\d{13}$/.test(s)) return false;
  return makeEAN13(s.slice(0, 12)) === s;
};

const encodeEAN13Bits = (code) => {
  const first = Number(code[0]);
  const parity = EAN_PARITY[first];
  let bits = '101';
  for (let i = 1; i <= 6; i++) {
    const d = Number(code[i]);
    bits += parity[i - 1] === 'L' ? EAN_L[d] : EAN_G[d];
  }
  bits += '01010';
  for (let i = 7; i <= 12; i++) {
    bits += EAN_R[Number(code[i])];
  }
  bits += '101';
  return bits;
};

const CODE39_MAP = {
  '0': '000110100',
  '1': '100100001',
  '2': '001100001',
  '3': '101100000',
  '4': '000110001',
  '5': '100110000',
  '6': '001110000',
  '7': '000100101',
  '8': '100100100',
  '9': '001100100',
  A: '100001001',
  B: '001001001',
  C: '101001000',
  D: '000011001',
  E: '100011000',
  F: '001011000',
  G: '000001101',
  H: '100001100',
  I: '001001100',
  J: '000011100',
  K: '100000011',
  L: '001000011',
  M: '101000010',
  N: '000010011',
  O: '100010010',
  P: '001010010',
  Q: '000000111',
  R: '100000110',
  S: '001000110',
  T: '000010110',
  U: '110000001',
  V: '011000001',
  W: '111000000',
  X: '010010001',
  Y: '110010000',
  Z: '011010000',
  '-': '010000101',
  '.': '110000100',
  ' ': '011000100',
  '*': '010010100',
};

const encodeCode39Bits = (text) => {
  const sanitized = String(text || '000000')
    .toUpperCase()
    .replace(/[^0-9A-Z\-. ]/g, '-');
  const full = `*${sanitized}*`;
  let bits = '';
  for (let i = 0; i < full.length; i++) {
    const pattern = CODE39_MAP[full[i]] || CODE39_MAP['-'];
    for (let j = 0; j < pattern.length; j++) {
      const width = pattern[j] === '1' ? 2 : 1;
      const color = j % 2 === 0 ? '1' : '0';
      bits += color.repeat(width);
    }
    if (i < full.length - 1) bits += '0';
  }
  return bits;
};

// ============================================================================
// LASER-STYLE MULTI-SCANLINE 1D DECODER (EAN-13 / UPC-A / EAN-8)
// Zero-allocation, integer-math, center-first scanline engine (<1ms center lock).
// Reads stylized/decorative barcodes (e.g., Pancit Canton), colored ink,
// curved/crinkled plastic, and glossy glare 100% offline.
// ============================================================================

const bitsToRunWidths = (bits) => {
  const res = [];
  let count = 1;
  for (let i = 1; i < bits.length; i++) {
    if (bits[i] === bits[i - 1]) {
      count++;
    } else {
      res.push(count);
      count = 1;
    }
  }
  res.push(count);
  return res;
};

const EAN_L_RUNS = EAN_L.map(bitsToRunWidths);
const EAN_G_RUNS = EAN_G.map(bitsToRunWidths);

// Flat typed tables + precomputed edge-to-edge sums (zero object/string allocs)
const EAN_L_FLAT = new Uint8Array(40);
const EAN_G_FLAT = new Uint8Array(40);
const EAN_L_E01 = new Uint8Array(10);
const EAN_L_E12 = new Uint8Array(10);
const EAN_L_E23 = new Uint8Array(10);
const EAN_G_E01 = new Uint8Array(10);
const EAN_G_E12 = new Uint8Array(10);
const EAN_G_E23 = new Uint8Array(10);

for (let d = 0; d < 10; d++) {
  const lp = EAN_L_RUNS[d];
  const gp = EAN_G_RUNS[d];
  const o = d * 4;
  EAN_L_FLAT[o] = lp[0];
  EAN_L_FLAT[o + 1] = lp[1];
  EAN_L_FLAT[o + 2] = lp[2];
  EAN_L_FLAT[o + 3] = lp[3];
  EAN_L_E01[d] = lp[0] + lp[1];
  EAN_L_E12[d] = lp[1] + lp[2];
  EAN_L_E23[d] = lp[2] + lp[3];

  EAN_G_FLAT[o] = gp[0];
  EAN_G_FLAT[o + 1] = gp[1];
  EAN_G_FLAT[o + 2] = gp[2];
  EAN_G_FLAT[o + 3] = gp[3];
  EAN_G_E01[d] = gp[0] + gp[1];
  EAN_G_E12[d] = gp[1] + gp[2];
  EAN_G_E23[d] = gp[2] + gp[3];
}

// O(1) 6-bit parity bitmask lookup table (L=0, G=1)
const EAN_PARITY_LUT = new Int8Array(64).fill(-1);
for (let d = 0; d < 10; d++) {
  let mask = 0;
  const p = EAN_PARITY[d];
  for (let b = 0; b < 6; b++) {
    mask = (mask << 1) | (p[b] === 'G' ? 1 : 0);
  }
  EAN_PARITY_LUT[mask] = d;
}

// Scratch scalars & reusable buffers (zero GC pauses during 30-60fps scanning)
let _mDigit = -1;
let _mIsG = 0;
let _mScore = 0;
const _eanDigits = new Uint8Array(13);

let reusableHBufMin = new Uint8Array(640);
let reusableHBufLuma = new Uint8Array(640);
let reusableVBufMin = new Uint8Array(640);
let reusablePS = new Int32Array(641);
let reusableRuns = new Int32Array(641);
let reusableGrayBuf = new Uint8Array(640 * 360);
const reusableHist = new Uint32Array(256);
const reusableLut = new Uint8Array(256);

const ensureScanBuffers = (w, h) => {
  const maxDim = w > h ? w : h;
  if (reusableHBufMin.length < w) {
    reusableHBufMin = new Uint8Array(w);
    reusableHBufLuma = new Uint8Array(w);
  }
  if (reusableVBufMin.length < h) {
    reusableVBufMin = new Uint8Array(h);
  }
  if (reusablePS.length <= maxDim) {
    reusablePS = new Int32Array(maxDim + 1);
    reusableRuns = new Int32Array(maxDim + 1);
  }
  const pixels = w * h;
  if (reusableGrayBuf.length < pixels) {
    reusableGrayBuf = new Uint8Array(pixels);
  }
};

// Zero-allocation edge-to-edge + normalized run-width digit matcher
const matchEANDigitRunsFast = (r0, r1, r2, r3, allowG) => {
  const total = r0 + r1 + r2 + r3;
  if (total <= 0) return false;
  const inv = 7 / total;
  const n0 = r0 * inv;
  const n1 = r1 * inv;
  const n2 = r2 * inv;
  const n3 = r3 * inv;
  const e01 = n0 + n1;
  const e12 = n1 + n2;
  const e23 = n2 + n3;

  let bestDigit = -1;
  let bestIsG = 0;
  let bestScore = 2.45001;

  for (let d = 0; d < 10; d++) {
    const o = d * 4;
    const score =
      Math.abs(n0 - EAN_L_FLAT[o]) +
      Math.abs(n1 - EAN_L_FLAT[o + 1]) +
      Math.abs(n2 - EAN_L_FLAT[o + 2]) +
      Math.abs(n3 - EAN_L_FLAT[o + 3]) +
      1.5 *
        (Math.abs(e01 - EAN_L_E01[d]) +
          Math.abs(e12 - EAN_L_E12[d]) +
          Math.abs(e23 - EAN_L_E23[d]));
    if (score < bestScore) {
      bestScore = score;
      bestDigit = d;
      bestIsG = 0;
    }
  }

  if (allowG) {
    for (let d = 0; d < 10; d++) {
      const o = d * 4;
      const score =
        Math.abs(n0 - EAN_G_FLAT[o]) +
        Math.abs(n1 - EAN_G_FLAT[o + 1]) +
        Math.abs(n2 - EAN_G_FLAT[o + 2]) +
        Math.abs(n3 - EAN_G_FLAT[o + 3]) +
        1.5 *
          (Math.abs(e01 - EAN_G_E01[d]) +
            Math.abs(e12 - EAN_G_E12[d]) +
            Math.abs(e23 - EAN_G_E23[d]));
      if (score < bestScore) {
        bestScore = score;
        bestDigit = d;
        bestIsG = 1;
      }
    }
  }

  if (bestDigit === -1) return false;
  _mDigit = bestDigit;
  _mIsG = bestIsG;
  _mScore = bestScore;
  return true;
};

// Direction-aware zero-copy EAN-13 window decoder (dir = +1 forward, -1 reverse)
const decodeEAN13WindowDir = (runs, start, dir, len) => {
  const b0 = runs[start];
  const s0 = runs[start + dir];
  const b1 = runs[start + dir * 2];
  const guardW = b0 + s0 + b1;
  if (guardW < 3) return null;
  const minG = b0 < s0 ? (b0 < b1 ? b0 : b1) : s0 < b1 ? s0 : b1;
  const maxG = b0 > s0 ? (b0 > b1 ? b0 : b1) : s0 > b1 ? s0 : b1;
  if (maxG > minG * 3.1) return null;

  // Quick end-guard pre-filter before summing inner runs
  const e0 = runs[start + dir * 56];
  const e1 = runs[start + dir * 57];
  const e2 = runs[start + dir * 58];
  const endW = e0 + e1 + e2;
  if (endW < 3 || endW > guardW * 2.5 || guardW > endW * 2.5) return null;

  let leftW = 0;
  let idx = start + dir * 3;
  for (let k = 0; k < 24; k++, idx += dir) leftW += runs[idx];
  const mod = leftW / 42;
  if (mod < 0.85) return null;

  if (endW < mod * 1.5 || endW > mod * 5.4) return null;

  const centerW =
    runs[start + dir * 27] +
    runs[start + dir * 28] +
    runs[start + dir * 29] +
    runs[start + dir * 30] +
    runs[start + dir * 31];
  if (centerW < mod * 2.8 || centerW > mod * 7.8) return null;

  let rightW = 0;
  idx = start + dir * 32;
  for (let k = 0; k < 24; k++, idx += dir) rightW += runs[idx];
  const ratio = rightW / leftW;
  if (ratio < 0.7 || ratio > 1.42) return null;

  // Soft quiet-zone checks
  const preIdx = start - dir;
  if (preIdx >= 0 && preIdx < len && runs[preIdx] < mod * 1.8) return null;
  const postIdx = start + dir * 59;
  if (postIdx >= 0 && postIdx < len && runs[postIdx] < mod * 1.8) return null;

  const minDigitW = mod * 4.2;
  const maxDigitW = mod * 10.8;
  let parityMask = 0;
  let totalScore = 0;

  for (let d = 0; d < 6; d++) {
    const p = start + dir * (3 + d * 4);
    const r0 = runs[p];
    const r1 = runs[p + dir];
    const r2 = runs[p + dir * 2];
    const r3 = runs[p + dir * 3];
    const w = r0 + r1 + r2 + r3;
    if (w < minDigitW || w > maxDigitW) return null;
    if (!matchEANDigitRunsFast(r0, r1, r2, r3, true)) return null;
    _eanDigits[d + 1] = _mDigit;
    parityMask = (parityMask << 1) | _mIsG;
    totalScore += _mScore;
    if (totalScore > 19.8) return null;
  }

  const firstDigit = EAN_PARITY_LUT[parityMask];
  if (firstDigit < 0) return null;
  _eanDigits[0] = firstDigit;

  for (let d = 0; d < 6; d++) {
    const p = start + dir * (32 + d * 4);
    const r0 = runs[p];
    const r1 = runs[p + dir];
    const r2 = runs[p + dir * 2];
    const r3 = runs[p + dir * 3];
    const w = r0 + r1 + r2 + r3;
    if (w < minDigitW || w > maxDigitW) return null;
    if (!matchEANDigitRunsFast(r0, r1, r2, r3, false)) return null;
    _eanDigits[d + 7] = _mDigit;
    totalScore += _mScore;
    if (totalScore > 19.8) return null;
  }

  // Fast integer EAN-13 checksum
  const sum =
    _eanDigits[0] +
    _eanDigits[2] +
    _eanDigits[4] +
    _eanDigits[6] +
    _eanDigits[8] +
    _eanDigits[10] +
    (_eanDigits[1] +
      _eanDigits[3] +
      _eanDigits[5] +
      _eanDigits[7] +
      _eanDigits[9] +
      _eanDigits[11]) *
      3;
  if ((10 - (sum % 10)) % 10 !== _eanDigits[12]) return null;

  return (
    '' +
    _eanDigits[0] +
    _eanDigits[1] +
    _eanDigits[2] +
    _eanDigits[3] +
    _eanDigits[4] +
    _eanDigits[5] +
    _eanDigits[6] +
    _eanDigits[7] +
    _eanDigits[8] +
    _eanDigits[9] +
    _eanDigits[10] +
    _eanDigits[11] +
    _eanDigits[12]
  );
};

// Direction-aware zero-copy EAN-8 window decoder (dir = +1 forward, -1 reverse)
const decodeEAN8WindowDir = (runs, start, dir, len) => {
  const b0 = runs[start];
  const s0 = runs[start + dir];
  const b1 = runs[start + dir * 2];
  const guardW = b0 + s0 + b1;
  if (guardW < 3) return null;
  const minG = b0 < s0 ? (b0 < b1 ? b0 : b1) : s0 < b1 ? s0 : b1;
  const maxG = b0 > s0 ? (b0 > b1 ? b0 : b1) : s0 > b1 ? s0 : b1;
  if (maxG > minG * 3.1) return null;

  const endW =
    runs[start + dir * 40] + runs[start + dir * 41] + runs[start + dir * 42];
  if (endW < 3 || endW > guardW * 2.5 || guardW > endW * 2.5) return null;

  let leftW = 0;
  let idx = start + dir * 3;
  for (let k = 0; k < 16; k++, idx += dir) leftW += runs[idx];
  const mod = leftW / 28;
  if (mod < 0.85) return null;
  if (endW < mod * 1.5 || endW > mod * 5.4) return null;

  const centerW =
    runs[start + dir * 19] +
    runs[start + dir * 20] +
    runs[start + dir * 21] +
    runs[start + dir * 22] +
    runs[start + dir * 23];
  if (centerW < mod * 2.8 || centerW > mod * 7.8) return null;

  let rightW = 0;
  idx = start + dir * 24;
  for (let k = 0; k < 16; k++, idx += dir) rightW += runs[idx];
  const ratio = rightW / leftW;
  if (ratio < 0.72 || ratio > 1.38) return null;

  const preIdx = start - dir;
  if (preIdx >= 0 && preIdx < len && runs[preIdx] < mod * 1.8) return null;
  const postIdx = start + dir * 43;
  if (postIdx >= 0 && postIdx < len && runs[postIdx] < mod * 1.8) return null;

  let totalScore = 0;
  for (let d = 0; d < 4; d++) {
    const p = start + dir * (3 + d * 4);
    if (!matchEANDigitRunsFast(runs[p], runs[p + dir], runs[p + dir * 2], runs[p + dir * 3], false)) {
      return null;
    }
    _eanDigits[d] = _mDigit;
    totalScore += _mScore;
    if (totalScore > 12.4) return null;
  }

  for (let d = 0; d < 4; d++) {
    const p = start + dir * (24 + d * 4);
    if (!matchEANDigitRunsFast(runs[p], runs[p + dir], runs[p + dir * 2], runs[p + dir * 3], false)) {
      return null;
    }
    _eanDigits[d + 4] = _mDigit;
    totalScore += _mScore;
    if (totalScore > 12.4) return null;
  }

  const sum =
    (_eanDigits[0] + _eanDigits[2] + _eanDigits[4] + _eanDigits[6]) * 3 +
    _eanDigits[1] +
    _eanDigits[3] +
    _eanDigits[5];
  if ((10 - (sum % 10)) % 10 !== _eanDigits[7]) return null;

  return (
    '' +
    _eanDigits[0] +
    _eanDigits[1] +
    _eanDigits[2] +
    _eanDigits[3] +
    _eanDigits[4] +
    _eanDigits[5] +
    _eanDigits[6] +
    _eanDigits[7]
  );
};

const decodeRunsArray1D = (runs, len, firstDark) => {
  if (len < 43) return null;
  const startIdx = firstDark ? 0 : 1;
  for (let i = startIdx; i <= len - 43; i += 2) {
    if (i + 59 <= len) {
      const fwd13 = decodeEAN13WindowDir(runs, i, 1, len);
      if (fwd13) return fwd13;
      const rev13 = decodeEAN13WindowDir(runs, i + 58, -1, len);
      if (rev13) return rev13;
    }

    const fwd8 = decodeEAN8WindowDir(runs, i, 1, len);
    if (fwd8) return fwd8;
    const rev8 = decodeEAN8WindowDir(runs, i + 42, -1, len);
    if (rev8) return rev8;
  }
  return null;
};

// Integer-only adaptive thresholding into reusable typed arrays (no per-pixel division)
const binarizeAndDecode1DLine = (lineVals, len, bias = 4, invert = false) => {
  if (len < 120) return null;
  const ps = reusablePS;
  const runs = reusableRuns;
  ps[0] = 0;
  for (let x = 0; x < len; x++) {
    ps[x + 1] = ps[x] + lineVals[x];
  }

  const W = Math.max(14, Math.round(len * 0.04));
  let runCount = 0;
  let firstDark = false;
  let curColor = -1;
  let curLen = 0;

  if (!invert) {
    for (let x = 0; x < len; x++) {
      const l = x > W ? x - W : 0;
      const r = x + W < len ? x + W : len - 1;
      const sum = ps[r + 1] - ps[l];
      const count = r - l + 1;
      const isDark = (lineVals[x] + bias) * count < sum ? 1 : 0;
      if (curColor === -1) {
        firstDark = isDark === 1;
        curColor = isDark;
        curLen = 1;
      } else if (isDark === curColor) {
        curLen++;
      } else {
        runs[runCount++] = curLen;
        curColor = isDark;
        curLen = 1;
      }
    }
  } else {
    for (let x = 0; x < len; x++) {
      const l = x > W ? x - W : 0;
      const r = x + W < len ? x + W : len - 1;
      const sum = ps[r + 1] - ps[l];
      const count = r - l + 1;
      const isDark = (lineVals[x] - bias) * count > sum ? 1 : 0;
      if (curColor === -1) {
        firstDark = isDark === 1;
        curColor = isDark;
        curLen = 1;
      } else if (isDark === curColor) {
        curLen++;
      } else {
        runs[runCount++] = curLen;
        curColor = isDark;
        curLen = 1;
      }
    }
  }

  if (curLen > 0) runs[runCount++] = curLen;
  if (runCount < 43) return null;
  return decodeRunsArray1D(runs, runCount, firstDark);
};

// Tier 1: Ultra-Fast Center-Burst Laser 1D Scanline Engine (<1.5ms)
// Stage A tests the 5 center lines first for instant lock; Stage B expands to outer + luma + tilted lines.
const decode1DScanlinesFromCanvas = (canvas, invertOnly = false) => {
  if (!canvas || !canvas.width || !canvas.height) return null;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  let imgData;
  try {
    imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch {
    return null;
  }

  const data = imgData.data;
  const w = canvas.width;
  const h = canvas.height;
  ensureScanBuffers(w, h);
  const hBufMin = reusableHBufMin;
  const hBufLuma = reusableHBufLuma;

  const centerFractions = [0.5, 0.44, 0.56, 0.38, 0.62];
  const outerFractions = [0.3, 0.7, 0.22, 0.78, 0.14, 0.86];

  if (invertOnly) {
    const allFractions = [0.5, 0.42, 0.58, 0.34, 0.66, 0.24, 0.76, 0.14, 0.86];
    for (let s = 0; s < allFractions.length; s++) {
      const y = Math.min(h - 1, Math.max(0, Math.round(h * allFractions[s])));
      const rowOff = y * w * 4;
      for (let x = 0, p = rowOff; x < w; x++, p += 4) {
        hBufLuma[x] = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
      }
      const hitInv = binarizeAndDecode1DLine(hBufLuma, w, 5, true);
      if (hitInv) return hitInv;
    }
    return null;
  }

  // Stage A: Center 5 lines using min(R,G,B) only (instant lock for centered packs)
  for (let s = 0; s < centerFractions.length; s++) {
    const y = Math.min(h - 1, Math.max(0, Math.round(h * centerFractions[s])));
    const rowOff = y * w * 4;
    for (let x = 0, p = rowOff; x < w; x++, p += 4) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      hBufMin[x] = r < g ? (r < b ? r : b) : g < b ? g : b;
    }
    const hitMin = binarizeAndDecode1DLine(hBufMin, w, 4, false);
    if (hitMin) return hitMin;
  }

  // Stage B1: Outer 6 lines using min(R,G,B)
  for (let s = 0; s < outerFractions.length; s++) {
    const y = Math.min(h - 1, Math.max(0, Math.round(h * outerFractions[s])));
    const rowOff = y * w * 4;
    for (let x = 0, p = rowOff; x < w; x++, p += 4) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      hBufMin[x] = r < g ? (r < b ? r : b) : g < b ? g : b;
    }
    const hitMin = binarizeAndDecode1DLine(hBufMin, w, 4, false);
    if (hitMin) return hitMin;
  }

  // Stage B2: Center 5 lines using true luma (helps on colored backgrounds)
  for (let s = 0; s < centerFractions.length; s++) {
    const y = Math.min(h - 1, Math.max(0, Math.round(h * centerFractions[s])));
    const rowOff = y * w * 4;
    for (let x = 0, p = rowOff; x < w; x++, p += 4) {
      hBufLuma[x] = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
    }
    const hitLuma = binarizeAndDecode1DLine(hBufLuma, w, 4, false);
    if (hitLuma) return hitLuma;
  }

  // Stage B3: Slight-tilt (±5°) center scanlines for angled handheld packs
  const slopes = [-0.085, 0.085];
  const midY = h * 0.5;
  const halfW = w * 0.5;
  for (let si = 0; si < slopes.length; si++) {
    const slope = slopes[si];
    for (let x = 0; x < w; x++) {
      const y = Math.max(0, Math.min(h - 1, Math.round(midY + (x - halfW) * slope)));
      const p = (y * w + x) * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      hBufMin[x] = r < g ? (r < b ? r : b) : g < b ? g : b;
    }
    const hitTilt = binarizeAndDecode1DLine(hBufMin, w, 4, false);
    if (hitTilt) return hitTilt;
  }

  return null;
};

// Tier 2 Vertical Strip Laser Scanlines (for 90° rotated barcodes on cans, bottles & sachets)
const decodeVertical1DFromCanvas = (canvas) => {
  if (!canvas || !canvas.width || !canvas.height) return null;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  let imgData;
  try {
    imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch {
    return null;
  }

  const data = imgData.data;
  const w = canvas.width;
  const h = canvas.height;
  ensureScanBuffers(w, h);
  const vBufMin = reusableVBufMin;

  const xFractions = [0.5, 0.38, 0.62, 0.26, 0.74, 0.16, 0.84];
  const stride = w * 4;
  for (let s = 0; s < xFractions.length; s++) {
    const x = Math.min(w - 1, Math.max(0, Math.round(w * xFractions[s])));
    for (let y = 0, p = x * 4; y < h; y++, p += stride) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      vBufMin[y] = r < g ? (r < b ? r : b) : g < b ? g : b;
    }
    const hitVert = binarizeAndDecode1DLine(vBufMin, h, 4, false);
    if (hitVert) return hitVert;
  }

  return null;
};

// ============================================================================
// HYBRID MULTI-PASS BARCODE SCANNER ENGINE
// ============================================================================

let cachedFastNativeDetector = null;
let cachedFastNativeChecked = false;
let cachedNativeDetector = null;
let cachedNativeDetectorChecked = false;

const getFastNativeBarcodeDetector = async () => {
  if (cachedFastNativeChecked) return cachedFastNativeDetector;
  cachedFastNativeChecked = true;
  try {
    if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
      return null;
    }
    let formatsToUse = FAST_NATIVE_FORMATS;
    if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
      const supported = await window.BarcodeDetector.getSupportedFormats();
      if (Array.isArray(supported) && supported.length > 0) {
        const intersect = FAST_NATIVE_FORMATS.filter((f) => supported.includes(f));
        formatsToUse = intersect.length > 0 ? intersect : supported;
      }
    }
    cachedFastNativeDetector = new window.BarcodeDetector({ formats: formatsToUse });
    return cachedFastNativeDetector;
  } catch {
    return null;
  }
};

const getNativeBarcodeDetector = async () => {
  // Also pre-warm the fast retail detector in parallel
  getFastNativeBarcodeDetector().catch(() => {});
  if (cachedNativeDetectorChecked) return cachedNativeDetector;
  cachedNativeDetectorChecked = true;
  try {
    if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
      return null;
    }
    let formatsToUse = ALL_NATIVE_FORMATS;
    if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
      const supported = await window.BarcodeDetector.getSupportedFormats();
      if (Array.isArray(supported) && supported.length > 0) {
        const intersect = ALL_NATIVE_FORMATS.filter((f) => supported.includes(f));
        formatsToUse = intersect.length > 0 ? intersect : supported;
      }
    }
    cachedNativeDetector = new window.BarcodeDetector({ formats: formatsToUse });
    return cachedNativeDetector;
  } catch {
    try {
      cachedNativeDetector = new window.BarcodeDetector();
      return cachedNativeDetector;
    } catch {
      return null;
    }
  }
};

let html5QrcodeLoadPromise = null;
let sharedZxingAuxInstance = null;

const loadHtml5QrcodeScript = () => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.Html5Qrcode) return Promise.resolve(window.Html5Qrcode);
  if (html5QrcodeLoadPromise) return html5QrcodeLoadPromise;

  html5QrcodeLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[data-html5-qrcode]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Html5Qrcode || null), { once: true });
      existing.addEventListener('error', () => resolve(null), { once: true });
      setTimeout(() => resolve(window.Html5Qrcode || null), 2500);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.setAttribute('data-html5-qrcode', '1');
    const timeout = setTimeout(() => resolve(window.Html5Qrcode || null), 7000);
    script.onload = () => {
      clearTimeout(timeout);
      resolve(window.Html5Qrcode || null);
    };
    script.onerror = () => {
      clearTimeout(timeout);
      resolve(null);
    };
    document.head.appendChild(script);
  });

  return html5QrcodeLoadPromise;
};

const getAllHtml5QrcodeFormats = () => {
  const F = typeof window !== 'undefined' ? window.Html5QrcodeSupportedFormats : null;
  if (!F) return undefined;
  return [
    F.QR_CODE,
    F.AZTEC,
    F.CODABAR,
    F.CODE_39,
    F.CODE_93,
    F.CODE_128,
    F.DATA_MATRIX,
    F.MAXICODE,
    F.ITF,
    F.EAN_13,
    F.EAN_8,
    F.PDF_417,
    F.RSS_14,
    F.RSS_EXPANDED,
    F.UPC_A,
    F.UPC_E,
    F.UPC_EAN_EXTENSION,
  ].filter((v) => v !== undefined);
};

const getSharedZxingAux = async () => {
  if (sharedZxingAuxInstance) return sharedZxingAuxInstance;
  const H5 = await loadHtml5QrcodeScript();
  if (H5 && typeof document !== 'undefined' && document.getElementById('zxing-aux-node')) {
    try {
      sharedZxingAuxInstance = new H5('zxing-aux-node', {
        formatsToSupport: getAllHtml5QrcodeFormats(),
        verbose: false,
      });
    } catch {
      sharedZxingAuxInstance = null;
    }
  }
  return sharedZxingAuxInstance;
};

// Apply autofocus, continuous exposure, and center metering concurrently (non-blocking)
const applyCameraEnhancements = async (track) => {
  const fallbackCaps = { torchSupported: false, zoomSupported: false, minZoom: 1, maxZoom: 1 };
  if (!track || typeof track.getCapabilities !== 'function') return fallbackCaps;
  let caps = {};
  try {
    caps = track.getCapabilities() || {};
  } catch {
    return fallbackCaps;
  }

  const independentConstraints = [
    caps.focusMode && Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')
      ? { advanced: [{ focusMode: 'continuous' }] }
      : null,
    caps.exposureMode && Array.isArray(caps.exposureMode) && caps.exposureMode.includes('continuous')
      ? { advanced: [{ exposureMode: 'continuous' }] }
      : null,
    caps.whiteBalanceMode &&
    Array.isArray(caps.whiteBalanceMode) &&
    caps.whiteBalanceMode.includes('continuous')
      ? { advanced: [{ whiteBalanceMode: 'continuous' }] }
      : null,
    caps.pointsOfInterest
      ? { advanced: [{ pointsOfInterest: [{ x: 0.5, y: 0.5 }] }] }
      : null,
  ].filter(Boolean);

  if (independentConstraints.length > 0) {
    await Promise.allSettled(independentConstraints.map((c) => track.applyConstraints(c)));
  }

  const hasZoom = Boolean(
    caps.zoom && typeof caps.zoom === 'object' && Number(caps.zoom.max) > 1
  );

  return {
    torchSupported: Boolean(caps.torch),
    zoomSupported: hasZoom,
    minZoom: hasZoom ? Math.max(1, Number(caps.zoom.min) || 1) : 1,
    maxZoom: hasZoom ? Math.min(3, Number(caps.zoom.max) || 1) : 1,
  };
};

// Tap-to-refocus nudge without restarting the camera stream
const nudgeCameraFocus = async (track) => {
  if (!track || typeof track.getCapabilities !== 'function') return;
  try {
    const caps = track.getCapabilities() || {};
    if (caps.focusMode && Array.isArray(caps.focusMode)) {
      if (caps.focusMode.includes('single-shot')) {
        await track.applyConstraints({ advanced: [{ focusMode: 'single-shot' }] });
      }
      if (caps.focusMode.includes('continuous')) {
        setTimeout(() => {
          track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        }, 250);
      }
    } else if (caps.pointsOfInterest) {
      await track.applyConstraints({ advanced: [{ pointsOfInterest: [{ x: 0.5, y: 0.5 }] }] });
    }
  } catch {
    // Ignore unsupported focus nudge
  }
};

// Frame-synced camera loop helpers (requestVideoFrameCallback with rAF fallback)
const scheduleVideoFrame = (video, cb) => {
  if (video && typeof video.requestVideoFrameCallback === 'function') {
    const id = video.requestVideoFrameCallback((now) => cb(now));
    return { type: 'vfc', id };
  }
  const id = requestAnimationFrame((now) => cb(now));
  return { type: 'raf', id };
};

const cancelVideoFrame = (video, handle) => {
  if (!handle) return;
  try {
    if (handle.type === 'vfc' && video && typeof video.cancelVideoFrameCallback === 'function') {
      video.cancelVideoFrameCallback(handle.id);
    } else if (handle.type === 'raf') {
      cancelAnimationFrame(handle.id);
    }
  } catch {
    // Ignore cancel errors
  }
};

// Crisp tight ROI extractor for Tier 1 Laser-Style 1D Engine (max 640px wide = ~40% faster DMA)
const extractLaserROICanvas = (video, targetCanvas) => {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const canvas = targetCanvas || document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const cropW = Math.round(vw * 0.84);
  const cropH = Math.round(vh * 0.44);
  const sx = Math.round((vw - cropW) / 2);
  const sy = Math.round((vh - cropH) / 2);
  const scale = Math.min(1, 640 / Math.max(cropW, cropH));
  const dw = Math.max(1, Math.round(cropW * scale));
  const dh = Math.max(1, Math.round(cropH * scale));
  if (canvas.width !== dw) canvas.width = dw;
  if (canvas.height !== dh) canvas.height = dh;
  ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, dw, dh);
  return canvas;
};

// High-Detail ROI Crop + Color-Aware Night/Tricky-Packaging Multi-Pass (max 640px, zero-alloc)
const createProcessedCanvas = (video, passIndex, targetCanvas) => {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const canvas = targetCanvas || document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  // Pass 2: Min-RGB Color-Ink Booster + Night Luminance Auto-Contrast + Gamma Lift
  // Pass 3: Inverted Dark-Pack ROI (white/light bars printed on dark/glossy wrappers)
  if (passIndex === 2 || passIndex === 3) {
    const cropW = Math.round(vw * 0.84);
    const cropH = Math.round(vh * 0.46);
    const sx = Math.round((vw - cropW) / 2);
    const sy = Math.round((vh - cropH) / 2);
    const scale = Math.min(1, 640 / Math.max(cropW, cropH));
    const dw = Math.max(1, Math.round(cropW * scale));
    const dh = Math.max(1, Math.round(cropH * scale));
    if (canvas.width !== dw) canvas.width = dw;
    if (canvas.height !== dh) canvas.height = dh;
    ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, dw, dh);
    try {
      const img = ctx.getImageData(0, 0, dw, dh);
      const data = img.data;
      const pixelCount = dw * dh;
      ensureScanBuffers(dw, dh);
      const grayBuf = reusableGrayBuf;
      reusableHist.fill(0);

      let lumaSum = 0;
      let histSamples = 0;
      const useMinRGB = passIndex === 2;

      for (let p = 0, i = 0; p < pixelCount; p++, i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const val = useMinRGB
          ? r < g
            ? r < b
              ? r
              : b
            : g < b
            ? g
            : b
          : (r * 77 + g * 150 + b * 29) >> 8;
        grayBuf[p] = val;
        if ((p & 1) === 0) {
          reusableHist[val]++;
          lumaSum += val;
          histSamples++;
        }
      }

      const avgLuma = lumaSum / Math.max(1, histSamples);
      const isLowLight = avgLuma < 105;

      let lowCut = 0;
      let highCut = 255;
      let acc = 0;
      const lowTarget = histSamples * 0.03;
      const highTarget = histSamples * 0.97;
      for (let v = 0; v < 256; v++) {
        acc += reusableHist[v];
        if (acc >= lowTarget && lowCut === 0) lowCut = v;
        if (acc >= highTarget) {
          highCut = v;
          break;
        }
      }

      const range = Math.max(18, highCut - lowCut);
      const invert = passIndex === 3;
      const gammaInv = isLowLight ? 0.68 : 1.0;

      for (let v = 0; v < 256; v++) {
        let norm = (v - lowCut) / range;
        if (norm < 0) norm = 0;
        else if (norm > 1) norm = 1;
        if (isLowLight) norm = Math.pow(norm, gammaInv);
        const out = Math.round(norm * 255);
        reusableLut[v] = invert ? 255 - out : out;
      }

      for (let p = 0, i = 0; p < pixelCount; p++, i += 4) {
        const out = reusableLut[grayBuf[p]];
        data[i] = out;
        data[i + 1] = out;
        data[i + 2] = out;
      }
      ctx.putImageData(img, 0, 0);
    } catch {
      return canvas;
    }
    return canvas;
  }

  // Pass 4: 90-degree Rotated Vertical ROI (full 640px width for vertical bottles & sachets)
  if (passIndex === 4) {
    const cropW = Math.round(vw * 0.52);
    const cropH = Math.round(vh * 0.86);
    const sx = Math.round((vw - cropW) / 2);
    const sy = Math.round((vh - cropH) / 2);
    const scale = Math.min(1, 640 / Math.max(cropW, cropH));
    const dw = Math.max(1, Math.round(cropW * scale));
    const dh = Math.max(1, Math.round(cropH * scale));
    if (canvas.width !== dh) canvas.width = dh;
    if (canvas.height !== dw) canvas.height = dw;
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(video, sx, sy, cropW, cropH, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    return canvas;
  }

  // Pass 5: Integer-Only Local Adaptive Binarized ROI (slices through glossy glare & crinkled foil)
  if (passIndex === 5) {
    const cropW = Math.round(vw * 0.84);
    const cropH = Math.round(vh * 0.44);
    const sx = Math.round((vw - cropW) / 2);
    const sy = Math.round((vh - cropH) / 2);
    const scale = Math.min(1, 600 / Math.max(cropW, cropH));
    const dw = Math.max(1, Math.round(cropW * scale));
    const dh = Math.max(1, Math.round(cropH * scale));
    if (canvas.width !== dw) canvas.width = dw;
    if (canvas.height !== dh) canvas.height = dh;
    ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, dw, dh);
    try {
      const img = ctx.getImageData(0, 0, dw, dh);
      const data = img.data;
      ensureScanBuffers(dw, dh);
      const win = Math.max(14, Math.round(dw * 0.04));
      const rowVals = reusableHBufMin;
      const ps = reusablePS;

      for (let y = 0; y < dh; y++) {
        const rowOff = y * dw * 4;
        ps[0] = 0;
        for (let x = 0, p = rowOff; x < dw; x++, p += 4) {
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const mv = r < g ? (r < b ? r : b) : g < b ? g : b;
          rowVals[x] = mv;
          ps[x + 1] = ps[x] + mv;
        }
        for (let x = 0, p = rowOff; x < dw; x++, p += 4) {
          const l = x > win ? x - win : 0;
          const r = x + win < dw ? x + win : dw - 1;
          const out = (rowVals[x] + 5) * (r - l + 1) < ps[r + 1] - ps[l] ? 0 : 255;
          data[p] = out;
          data[p + 1] = out;
          data[p + 2] = out;
        }
      }
      ctx.putImageData(img, 0, 0);
    } catch {
      return canvas;
    }
    return canvas;
  }

  return null;
};

// Fast non-blocking ZXing frame decode (compact JPEG avoids slow PNG stalls)
const decodeCanvasWithZXing = (sourceCanvas, zxingInstance) => {
  if (!sourceCanvas || !zxingInstance || typeof sourceCanvas.toBlob !== 'function') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      sourceCanvas.toBlob(
        async (blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          try {
            const file = new File([blob], 'frame.jpg', { type: 'image/jpeg' });
            const text = await zxingInstance.scanFile(file, false);
            resolve(text || null);
          } catch {
            resolve(null);
          }
        },
        'image/jpeg',
        0.78
      );
    } catch {
      resolve(null);
    }
  });
};

// ============================================================================
// UI SUBCOMPONENTS
// ============================================================================

const AppLogo = React.memo(({ size = 38 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="rounded-xl shadow-md shadow-emerald-600/20 shrink-0"
    aria-label="TindahanPOS Logo"
  >
    <defs>
      <linearGradient id="tpLogoGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#10b981" />
        <stop offset="55%" stopColor="#059669" />
        <stop offset="100%" stopColor="#0f766e" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="16" fill="url(#tpLogoGrad)" />
    <rect x="2" y="2" width="60" height="60" rx="14" stroke="white" strokeOpacity="0.18" strokeWidth="1.5" />
    <path
      d="M15 22L19 13H45L49 22C49 24.8 46.8 27 44 27C41.8 27 40 25.6 39.3 23.7C38.6 25.6 36.8 27 34.6 27C32.4 27 30.6 25.6 29.9 23.7C29.2 25.6 27.4 27 25.2 27C23 27 21.2 25.6 20.5 23.7C19.8 25.6 18 27 15.8 27C15.3 27 15 24.8 15 22Z"
      fill="white"
    />
    <path d="M18 39V33H24" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M46 39V33H40" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M18 46V52H24" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M46 46V52H40" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="25" y="36" width="5" height="5" rx="1.2" fill="white" fillOpacity="0.9" />
    <rect x="34" y="36" width="5" height="5" rx="1.2" fill="white" fillOpacity="0.9" />
    <rect x="25" y="45" width="5" height="4" rx="1.2" fill="white" fillOpacity="0.65" />
    <rect x="34" y="45" width="5" height="4" rx="1.2" fill="white" fillOpacity="0.65" />
    <rect x="13" y="41.5" width="38" height="3" rx="1.5" fill="#bef264" />
  </svg>
));

const Barcode1DSVG = React.memo(({ value, height = 64 }) => {
  const clean = String(value || '').trim() || '000000';
  const useEAN = isValidEAN13(clean);
  const bits = useMemo(
    () => (useEAN ? encodeEAN13Bits(clean) : encodeCode39Bits(clean)),
    [clean, useEAN]
  );

  // Convert consecutive 1-bits to compact SVG rects
  const bars = useMemo(() => {
    const rects = [];
    let i = 0;
    while (i < bits.length) {
      if (bits[i] === '1') {
        let j = i;
        while (j < bits.length && bits[j] === '1') j++;
        rects.push({ x: i, w: j - i });
        i = j;
      } else {
        i++;
      }
    }
    return rects;
  }, [bits]);

  const quietZone = 8;
  const totalW = bits.length + quietZone * 2;

  return (
    <div className="bg-white rounded-2xl p-3 flex flex-col items-center border border-slate-200">
      <svg
        viewBox={`0 0 ${totalW} ${height}`}
        className="w-full max-w-[260px]"
        style={{ height }}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Barcode ${clean}`}
      >
        <rect x="0" y="0" width={totalW} height={height} fill="#ffffff" />
        {bars.map((b, idx) => (
          <rect key={idx} x={quietZone + b.x} y="2" width={b.w} height={height - 4} fill="#0f172a" />
        ))}
      </svg>
      <p className="font-mono text-xs font-black tracking-[0.18em] text-slate-900 mt-1.5 select-all">
        {clean}
      </p>
      <p className="text-[10px] font-bold text-slate-400">
        {useEAN ? 'EAN-13 (Offline Vector)' : 'Code-39 (Offline Vector)'}
      </p>
    </div>
  );
});

const ConfirmModal = ({ config, darkMode, onCancel, onConfirm }) => {
  if (!config) return null;
  const { title, message, confirmLabel = 'Confirm', tone = 'danger' } = config;
  const btnCls =
    tone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-500 text-white'
      : 'bg-emerald-600 hover:bg-emerald-500 text-white';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className={`w-full max-w-xs rounded-3xl p-5 border shadow-2xl space-y-4 ${
          darkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              tone === 'danger'
                ? 'bg-rose-500/15 text-rose-500'
                : 'bg-emerald-500/15 text-emerald-500'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black">{title}</h3>
            <p className={`text-xs mt-1 leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              {message}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCancel}
            className={`py-2.5 rounded-xl text-xs font-extrabold active:scale-95 transition-all ${
              darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`py-2.5 rounded-xl text-xs font-extrabold active:scale-95 transition-all ${btnCls}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// FLAVOR PICKER MODAL (Manual Add to Basket / Quick Select)
// ============================================================================

const FlavorPickerModal = ({ product, darkMode, onClose, onConfirmAdd }) => {
  const flavors = product?.flavors?.length ? product.flavors : ['Regular'];
  const [selectedFlavor, setSelectedFlavor] = useState(flavors[0]);
  const qtyPresets = getQtyPresets(product);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (product) {
      const f = product.flavors?.length ? product.flavors : ['Regular'];
      setSelectedFlavor(f[0]);
      setQty(1);
    }
  }, [product]);

  if (!product) return null;
  const avail = Number(product.flavorStocks?.[selectedFlavor] ?? product.stock ?? 0);
  const flCode = product.flavorBarcodes?.[selectedFlavor] || product.barcode || '';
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
              {product.category}
            </p>
            <h3 className="text-base font-black leading-tight mt-0.5">{product.name}</h3>
            <p className="text-sm font-black text-emerald-500 mt-0.5">{formatPHP(product.price)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-xl ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <p className={`text-[11px] font-extrabold uppercase tracking-wider ${subCls}`}>
            Select Flavor / Variant
          </p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
            {flavors.map((fl) => {
              const st = Number(product.flavorStocks?.[fl] ?? 0);
              const bc = product.flavorBarcodes?.[fl] || '';
              const active = selectedFlavor === fl;
              return (
                <button
                  key={fl}
                  type="button"
                  onClick={() => setSelectedFlavor(fl)}
                  className={`w-full p-2.5 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all active:scale-[0.99] ${
                    active
                      ? 'bg-emerald-500/15 border-emerald-500'
                      : darkMode
                      ? 'bg-slate-800/70 border-slate-700'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{fl}</p>
                    {bc && (
                      <p className={`text-[10px] font-mono truncate ${subCls}`}>
                        {bc}
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-black shrink-0 ${
                      st <= 0
                        ? 'bg-rose-500/15 text-rose-500'
                        : st <= 3
                        ? 'bg-amber-500/15 text-amber-500'
                        : 'bg-emerald-500/15 text-emerald-500'
                    }`}
                  >
                    {st} left
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className={`text-[10px] font-bold uppercase ${subCls}`}>Quantity</p>
            {flCode && <p className="text-[10px] font-mono text-slate-400">{flCode}</p>}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className={`w-9 h-9 rounded-xl flex items-center justify-center font-black ${
                darkMode ? 'bg-slate-800 text-slate-100' : 'bg-slate-100 text-slate-800'
              }`}
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-8 text-center text-sm font-black">{qty}</span>
            <button
              type="button"
              onClick={() => setQty((q) => q + 1)}
              className="w-9 h-9 rounded-xl flex items-center justify-center bg-emerald-600 text-white font-black"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        {avail <= 0 && (
          <p className="text-[11px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
            Stock is currently 0 for {selectedFlavor}. You can still add it if needed.
          </p>
        )}

        <button
          type="button"
          onClick={() => onConfirmAdd(product, selectedFlavor, qty)}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-sm font-extrabold shadow-lg shadow-emerald-600/25 active:scale-[0.98] transition-all"
        >
          Add to Basket • {formatPHP(product.price * qty)}
        </button>




        {qtyPresets && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-black uppercase tracking-wide opacity-60">
              Quick Qty (shared stock)
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {qtyPresets.map((preset) => {
                const disabled = selectedStock < preset.qty;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      onConfirmAdd(product, selectedFlavor, preset.qty);
                      onClose();
                    }}
                    className={`py-2 px-1.5 rounded-xl border text-center active:scale-95 transition ${
                      disabled
                        ? 'opacity-40 cursor-not-allowed border-slate-500/20'
                        : darkMode
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    }`}
                  >
                    <div className="text-[11px] font-black leading-tight">{preset.label}</div>
                    <div className="text-[9px] font-bold opacity-80">
                      {formatPHP(roundMoney(product.price * preset.qty))}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}








      </div>
    </div>
  );
};



// ============================================================================
// FLAVOR-SPECIFIC RESTOCK MODAL
// ============================================================================

const RestockModal = ({ product, initialFlavor, lowStockLimit, darkMode, onClose, onConfirm }) => {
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
        className={`w-full max-w-sm rounded-3xl border p-5 shadow-2xl space-y-4 ${cardCls}`}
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

// ============================================================================
// BARCODE & QR LABEL MODAL (PER-FLAVOR SWITCHING)
// ============================================================================

const BarcodeLabelModal = ({ product, darkMode, onClose, onCopy }) => {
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
  const qrUrl = activeBarcode
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&data=${encodeURIComponent(
        activeBarcode
      )}`
    : '';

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
              {!qrFailed ? (
                <img
                  src={qrUrl}
                  alt={`QR ${activeBarcode}`}
                  className="w-32 h-32 object-contain"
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

// ============================================================================
// ADD / EDIT PRODUCT MODAL (PER-FLAVOR BARCODES + INLINE CAMERA SCANNER)
// ============================================================================

const ProductFormModal = ({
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

      const H5 = await loadHtml5QrcodeScript();
      if (!H5 || cancelled) return;
      try {
        const scanner = new H5('modal-barcode-reader', {
          formatsToSupport: getAllHtml5QrcodeFormats(),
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
        className={`w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border p-5 shadow-2xl space-y-4 ${cardCls}`}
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

// ============================================================================
// CHECKOUT MODAL (CASH / UTANG SWITCH + UTANG DATE + TODAY / YESTERDAY)
// ============================================================================

const CheckoutModal = ({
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
  recentCustomers,
  darkMode,
  onClose,
  onConfirm,
}) => {
  if (!open) return null;
  const isUtangMode = checkoutMode === 'utang';
  const tenderedNum = Math.max(0, Number(cashTendered) || 0);
  const changeDue = Math.max(0, Number((tenderedNum - cartTotal).toFixed(2)));
  const cashInsufficient = !isUtangMode && tenderedNum < cartTotal;

  const downNum = Math.min(cartTotal, Math.max(0, Number(utangDownpayment) || 0));
  const remainingUtang = Math.max(0, Number((cartTotal - downNum).toFixed(2)));
  const utangInvalid = isUtangMode && !utangCustomerName.trim();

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
        className={`w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border p-5 shadow-2xl space-y-4 ${cardCls}`}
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
            className={`p-1.5 rounded-xl ${darkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'}`}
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
                onChange={(e) => setUtangCustomerName(e.target.value)}
                className={`w-full border rounded-xl px-3 py-2.5 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-amber-500 ${inputCls}`}
              />
              {recentCustomers.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto pt-2 pb-0.5">
                  {recentCustomers.slice(0, 8).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setUtangCustomerName(c)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 border ${
                        utangCustomerName.trim().toLowerCase() === c.toLowerCase()
                          ? 'bg-amber-500 text-slate-950 border-amber-500'
                          : darkMode
                          ? 'bg-slate-800 border-slate-700 text-slate-300'
                          : 'bg-slate-100 border-slate-200 text-slate-700'
                      }`}
                    >
                      {c}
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
                <p className="text-[11px] font-extrabold text-amber-600 dark:text-amber-400">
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
          </div>
        )}

        <button
          type="button"
          disabled={cashInsufficient || utangInvalid}
          onClick={onConfirm}
          className={`w-full py-3.5 rounded-2xl disabled:opacity-40 text-sm font-extrabold shadow-lg active:scale-[0.98] transition-all ${
            isUtangMode
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20'
              : 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-emerald-600/25'
          }`}
        >
          {isUtangMode ? 'Save to Utang Listahan' : 'Complete Cash Sale'}
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// DIGITAL RECEIPT MODAL
// ============================================================================

const ReceiptModal = ({ receipt, settings, darkMode, onClose, onCopyText }) => {
  if (!receipt) return null;
  const isUtang = receipt.paymentMethod === 'utang';
  const utangBalance = Number(receipt.utangBalance ?? 0);
  const dt = new Date(receipt.createdAt);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-3xl border p-5 shadow-2xl space-y-4 ${
          darkMode
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center space-y-1">
          <div className="mx-auto w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center mb-1">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-black">{settings.storeName || 'TindahanPOS'}</h3>
          <p className={`text-[11px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {receipt.id} •{' '}
            {dt.toLocaleString('en-PH', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            })}
          </p>
          <span
            className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
              isUtang
                ? 'bg-amber-500/20 text-amber-500'
                : 'bg-emerald-500/20 text-emerald-500'
            }`}
          >
            {isUtang ? `Utang • ${receipt.customerName || 'Customer'}` : 'Cash Paid'}
          </span>
        </div>

        <div
          className={`border-y border-dashed py-3 space-y-2 text-xs ${
            darkMode ? 'border-slate-700' : 'border-slate-300'
          }`}
        >
          {(receipt.items || []).map((item, idx) => (
            <div key={idx} className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold truncate">{item.name}</p>
                <p className={`text-[10px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  {item.flavor ? `${item.flavor} • ` : ''}
                  {item.qty} × {formatPHP(item.price)}
                </p>
              </div>
              <span className="font-black shrink-0">{formatPHP(item.qty * item.price)}</span>
            </div>
          ))}
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between font-black text-sm">
            <span>Total</span>
            <span>{formatPHP(receipt.total)}</span>
          </div>

          {isUtang ? (
            <>
              <div className="flex justify-between font-semibold">
                <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>
                  Initial Downpayment
                </span>
                <span>{formatPHP(receipt.paidAmount || 0)}</span>
              </div>
              <div
                className={`flex justify-between font-extrabold ${
                  utangBalance > 0 ? 'text-amber-500' : 'text-emerald-500'
                }`}
              >
                <span>Remaining Utang</span>
                <span>{utangBalance > 0 ? formatPHP(utangBalance) : 'FULLY PAID'}</span>
              </div>
              {getRecordUtangDate(receipt) && (
                <div className={`flex justify-between text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  <span>Utang Date</span>
                  <span>{getRecordUtangDate(receipt)}</span>
                </div>
              )}
              {receipt.utangNote && (
                <div className={`text-[11px] pt-1 ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  Note: {receipt.utangNote}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex justify-between font-semibold">
                <span className={darkMode ? 'text-slate-400' : 'text-slate-500'}>Cash Paid</span>
                <span>{formatPHP(receipt.cashTendered || receipt.total)}</span>
              </div>
              <div className="flex justify-between font-extrabold text-emerald-500">
                <span>Sukli (Change)</span>
                <span>{formatPHP(receipt.change || 0)}</span>
              </div>
            </>
          )}
        </div>

        {settings.receiptFooter && (
          <p className={`text-center text-[11px] italic ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {settings.receiptFooter}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onCopyText(receipt)}
            className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-95 ${
              darkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-800'
            }`}
          >
            <Copy className="w-3.5 h-3.5" /> Copy Text
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold active:scale-95"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// UTANG PARTIAL PAYMENT (BAYAD) MODAL
// ============================================================================

const UtangPaymentModal = ({ record, darkMode, onClose, onConfirmPayment }) => {
  const [cashStr, setCashStr] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (record) {
      setCashStr(String(record.balance ?? 0));
      setNote('');
    }
  }, [record]);

  if (!record) return null;
  const remaining = Math.max(0, Number(record.balance) || 0);
  const entered = Math.max(0, Number(cashStr) || 0);
  const appliedPayment = Math.min(remaining, entered);
  const sukli = Math.max(0, Number((entered - remaining).toFixed(2)));
  const newBalance = Math.max(0, Number((remaining - appliedPayment).toFixed(2)));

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
        className={`w-full max-w-sm rounded-3xl border p-5 shadow-2xl space-y-4 ${cardCls}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-500">
              Record Payment (Bayad)
            </p>
            <h3 className="text-base font-black leading-tight mt-0.5">{record.customerName}</h3>
            <p className={`text-[11px] ${subCls}`}>
              Remaining Balance: <strong className="text-amber-500">{formatPHP(remaining)}</strong>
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

        <div>
          <label className={`text-[11px] font-bold block mb-1 ${subCls}`}>
            Cash Paid Today (₱)
          </label>
          <input
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            value={cashStr}
            onChange={(e) => setCashStr(e.target.value)}
            className={`w-full border rounded-2xl px-4 py-3 text-xl font-black focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
          />
          <div className="grid grid-cols-4 gap-1.5 mt-2">
            <button
              type="button"
              onClick={() => setCashStr(String(remaining))}
              className="py-1.5 rounded-xl text-[10px] font-extrabold bg-emerald-500/15 text-emerald-500"
            >
              Full
            </button>
            <button
              type="button"
              onClick={() => setCashStr(String(Math.round(remaining / 2)))}
              className={`py-1.5 rounded-xl text-[10px] font-extrabold border ${
                darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
              }`}
            >
              50%
            </button>
            {[50, 100].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setCashStr(String(v))}
                className={`py-1.5 rounded-xl text-[10px] font-extrabold border ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'
                }`}
              >
                ₱{v}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={`text-[11px] font-bold block mb-1 ${subCls}`}>Note (Optional)</label>
          <input
            type="text"
            placeholder="e.g., Partial cash bayad"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={`w-full border rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
          />
        </div>

        <div
          className={`rounded-2xl p-3 border text-xs space-y-1 ${
            darkMode ? 'bg-slate-800/70 border-slate-700' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex justify-between">
            <span className={subCls}>Applied to Utang</span>
            <span className="font-black text-emerald-500">{formatPHP(appliedPayment)}</span>
          </div>
          {sukli > 0 && (
            <div className="flex justify-between">
              <span className={subCls}>Sukli to Customer</span>
              <span className="font-black text-sky-500">{formatPHP(sukli)}</span>
            </div>
          )}
          <div className="flex justify-between pt-1 border-t border-slate-300/40">
            <span className="font-bold">New Balance</span>
            <span className={`font-black ${newBalance <= 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
              {newBalance <= 0 ? 'FULLY PAID' : formatPHP(newBalance)}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={appliedPayment <= 0}
          onClick={() => onConfirmPayment(record.id, appliedPayment, sukli, note.trim())}
          className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-extrabold shadow-lg active:scale-[0.98] transition-all"
        >
          Confirm Bayad ({formatPHP(appliedPayment)})
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// BACKUP TEXT MODAL (GOOGLE KEEP / MESSENGER RESTORE)
// ============================================================================

const BackupTextModal = ({ open, darkMode, onClose, onRestore }) => {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    if (open) {
      setText('');
      setErr('');
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = () => {
    setErr('');
    const ok = onRestore(text);
    if (!ok) {
      setErr('Invalid backup text. Please paste the exact JSON text copied from TindahanPOS.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-3xl border p-5 shadow-2xl space-y-3 ${
          darkMode
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-base font-black">Paste Backup Text</h3>
            <p className={`text-[11px] ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Paste your saved backup from Google Keep or Messenger.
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
        <textarea
          rows={6}
          placeholder='{"app":"TindahanPOS", ...}'
          value={text}
          onChange={(e) => setText(e.target.value)}
          className={`w-full rounded-2xl border p-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-100'
              : 'bg-slate-50 border-slate-200 text-slate-900'
          }`}
        />
        {err && <p className="text-xs font-bold text-rose-500">{err}</p>}
        <button
          type="button"
          disabled={!text.trim()}
          onClick={handleSubmit}
          className="w-full py-3 rounded-2xl bg-emerald-600 disabled:opacity-40 text-white text-xs font-extrabold"
        >
          Restore Store Data
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function TindahanPOSApp() {
  // Persistent Store State
  const [darkMode, setDarkMode] = useState(() => {
    const saved = safeReadJSON(STORAGE_KEYS.DARK_MODE, null);
    if (typeof saved === 'boolean') return saved;
    return false;
  });

  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_SETTINGS,
    ...safeReadJSON(STORAGE_KEYS.SETTINGS, {}),
  }));

  const [products, setProducts] = useState(() => {
    const saved = safeReadArray(STORAGE_KEYS.PRODUCTS, null);
    if (saved && saved.length > 0) {
      return saved.map(normalizeProduct).filter(Boolean);
    }
    return STARTER_PRODUCTS;
  });

  const [sales, setSales] = useState(() => safeReadArray(STORAGE_KEYS.SALES, []));
  const [utangList, setUtangList] = useState(() => safeReadArray(STORAGE_KEYS.UTANG, []));

  // Navigation & Scanner Mode
  const [activeTab, setActiveTab] = useState('scan'); // 'scan' | 'products' | 'analytics' | 'history' | 'settings'
  const [scanMode, setScanMode] = useState('checkout'); // 'checkout' | 'restock'
  const [historySubTab, setHistorySubTab] = useState('receipts'); // 'receipts' | 'utang'

  // Cart & Restock Target
  const [cart, setCart] = useState([]);
  const [manualBarcodeInput, setManualBarcodeInput] = useState('');
  const [restockTarget, setRestockTarget] = useState(null); // { productId, flavor }

  // Camera Scanner State & Refs
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [usingNativeCam, setUsingNativeCam] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [camCaps, setCamCaps] = useState({ torchSupported: false, zoomSupported: false, minZoom: 1, maxZoom: 1 });
  const [zoomLevel, setZoomLevel] = useState(1);
  const [scanPassLabel, setScanPassLabel] = useState('Pass 1: Full Frame');

  const nativeVideoRef = useRef(null);
  const nativeStreamRef = useRef(null);
  const nativeRafRef = useRef(null);
  const html5ScannerRef = useRef(null);
  const zxingAuxRef = useRef(null);
  const lastScanRef = useRef({ code: '', ts: 0, lastSeenTs: 0 });
  const importFileRef = useRef(null);

  // Products Tab Filters
  const [productSearch, setProductSearch] = useState('');
  const [productCategory, setProductCategory] = useState('All');
  const [productSort, setProductSort] = useState('name'); // 'name' | 'low_stock' | 'price_high'
  const [productViewMode, setProductViewMode] = useState('list'); // 'list' | 'grid'

  // Analytics Filters
  const [analyticsRange, setAnalyticsRange] = useState('7d'); // 'today' | '7d' | '30d' | 'all'

  // History & Utang Filters
  const [historySearch, setHistorySearch] = useState('');
  const [utangFilter, setUtangFilter] = useState('unpaid'); // 'unpaid' | 'overdue' | 'paid' | 'all'
  const [expandedUtangId, setExpandedUtangId] = useState(null);

  // Checkout & Receipts
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutMode, setCheckoutMode] = useState('cash'); // 'cash' | 'utang'
  const [cashTendered, setCashTendered] = useState('');
  const [utangCustomerName, setUtangCustomerName] = useState('');
  const [utangDownpayment, setUtangDownpayment] = useState('');
  const [utangDate, setUtangDate] = useState(() => getLocalDateISO(0));
  const [utangNote, setUtangNote] = useState('');
  const [completedReceipt, setCompletedReceipt] = useState(null);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  // Other Modals
  const [flavorPickerProduct, setFlavorPickerProduct] = useState(null);
  const [restockModalState, setRestockModalState] = useState(null); // { product, flavor }
  const [productFormState, setProductFormState] = useState({ open: false, editing: null, prefill: null });

  const productFormOpenRef = useRef(false);
  useEffect(() => {
    productFormOpenRef.current = productFormState.open;
  }, [productFormState.open]);

  const [labelProduct, setLabelProduct] = useState(null);
  const [paymentModalRecord, setPaymentModalRecord] = useState(null);
  const [showBackupPasteModal, setShowBackupPasteModal] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  

  // Toast Notification
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // Debounced non-blocking localStorage persistence (flushes immediately if app is closed/backgrounded)
  const latestStoreRef = useRef({ darkMode, settings, products, sales, utangList });
  const dirtyKeysRef = useRef(new Set());
  latestStoreRef.current = { darkMode, settings, products, sales, utangList };

  const flushDirtyStorage = useCallback(() => {
    if (dirtyKeysRef.current.size === 0) return;
    const snap = latestStoreRef.current;
    const map = {
      [STORAGE_KEYS.DARK_MODE]: snap.darkMode,
      [STORAGE_KEYS.SETTINGS]: snap.settings,
      [STORAGE_KEYS.PRODUCTS]: snap.products,
      [STORAGE_KEYS.SALES]: snap.sales,
      [STORAGE_KEYS.UTANG]: snap.utangList,
    };
    dirtyKeysRef.current.forEach((key) => {
      try {
        localStorage.setItem(key, JSON.stringify(map[key]));
      } catch {
        // Ignore storage quota errors
      }
    });
    dirtyKeysRef.current.clear();
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushDirtyStorage();
    };
    window.addEventListener('pagehide', flushDirtyStorage);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      flushDirtyStorage();
      window.removeEventListener('pagehide', flushDirtyStorage);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flushDirtyStorage]);

  useEffect(() => {
    dirtyKeysRef.current.add(STORAGE_KEYS.DARK_MODE);
    const id = setTimeout(flushDirtyStorage, 250);
    return () => clearTimeout(id);
  }, [darkMode, flushDirtyStorage]);

  useEffect(() => {
    dirtyKeysRef.current.add(STORAGE_KEYS.SETTINGS);
    const id = setTimeout(flushDirtyStorage, 250);
    return () => clearTimeout(id);
  }, [settings, flushDirtyStorage]);

  useEffect(() => {
    dirtyKeysRef.current.add(STORAGE_KEYS.PRODUCTS);
    const id = setTimeout(flushDirtyStorage, 250);
    return () => clearTimeout(id);
  }, [products, flushDirtyStorage]);

  useEffect(() => {
    dirtyKeysRef.current.add(STORAGE_KEYS.SALES);
    const id = setTimeout(flushDirtyStorage, 250);
    return () => clearTimeout(id);
  }, [sales, flushDirtyStorage]);

  useEffect(() => {
    dirtyKeysRef.current.add(STORAGE_KEYS.UTANG);
    const id = setTimeout(flushDirtyStorage, 250);
    return () => clearTimeout(id);
  }, [utangList, flushDirtyStorage]);

  // Pre-warm lightweight native detector only; ZXing script lazy-loads only when camera starts
  useEffect(() => {
    getNativeBarcodeDetector().catch(() => {});
  }, []);



  // Derived Global Values
  const lowStockLimit = Math.max(1, Number(settings.lowStockThreshold) || 5);

  const barcodeLookupMap = useMemo(() => buildBarcodeLookupMap(products), [products]);
  const barcodeLookupMapRef = useRef(barcodeLookupMap);
  useEffect(() => {
    barcodeLookupMapRef.current = barcodeLookupMap;
  }, [barcodeLookupMap]);

  const cartTotal = useMemo(
    () => Number(cart.reduce((sum, item) => sum + item.price * item.qty, 0).toFixed(2)),
    [cart]
  );

  const cartItemCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);

  const recentCustomers = useMemo(() => {
    const names = [];
    const seen = new Set();
    utangList.forEach((u) => {
      const n = String(u.customerName || '').trim();
      const k = n.toLowerCase();
      if (n && !seen.has(k)) {
        seen.add(k);
        names.push(n);
      }
    });
    return names;
  }, [utangList]);

  const { totalUnpaidPautang, unpaidUtangCount, overdueUtangCount } = useMemo(() => {
    let total = 0;
    let unpaid = 0;
    let overdue = 0;
    for (let i = 0; i < utangList.length; i++) {
      const u = utangList[i];
      const bal = Number(u.balance) || 0;
      if (u.status !== 'paid' && bal > 0) {
        total += bal;
        unpaid++;
        if (isUtangOverdue(u)) overdue++;
      }
    }
    return {
      totalUnpaidPautang: Number(total.toFixed(2)),
      unpaidUtangCount: unpaid,
      overdueUtangCount: overdue,
    };
  }, [utangList]);




  const lowStockProducts = useMemo(
    () =>
      products.filter((p) => {
        const minL = getEffectiveMinStock(p, lowStockLimit);
        return computeTotalStock(p) <= minL;
      }),
    [products, lowStockLimit]
  );

  // ==========================================================================
  // CAMERA SCANNER STOP / START (INSTANT ZERO-DELAY TIERED ENGINE)
  // ==========================================================================

  const stopCameraScanner = useCallback(async () => {
    if (nativeRafRef.current) {
      cancelVideoFrame(nativeVideoRef.current, nativeRafRef.current);
      nativeRafRef.current = null;
    }
    if (nativeStreamRef.current) {
      try {
        nativeStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch {
        // Ignore
      }
      nativeStreamRef.current = null;
    }
    if (nativeVideoRef.current) {
      try {
        nativeVideoRef.current.srcObject = null;
      } catch {
        // Ignore
      }
    }
    if (html5ScannerRef.current) {
      try {
        if (html5ScannerRef.current.isScanning) {
          await html5ScannerRef.current.stop();
        }
        await html5ScannerRef.current.clear();
      } catch {
        // Ignore
      }
      html5ScannerRef.current = null;
    }
    setTorchOn(false);
    setZoomLevel(1);
    setUsingNativeCam(false);
    setCameraActive(false);
  }, []);

  // Stop scanner cleanly when switching tabs away from Scan or unmounting
  useEffect(() => {
    if (activeTab !== 'scan' && cameraActive) {

      // Stop main camera whenever Add/Edit Product modal opens so it can't overwrite the form or block modal Scan
      useEffect(() => {
        if (productFormState.open && cameraActive) {
          stopCameraScanner();
        }
  }, [productFormState.open, cameraActive, stopCameraScanner]);

      stopCameraScanner();
    }
  }, [activeTab, cameraActive, stopCameraScanner]);

  useEffect(() => {
    return () => {
      stopCameraScanner();
    };
  }, [stopCameraScanner]);

  // Add item to customer basket
  const handleAddToCart = useCallback(
    (product, flavor, qty = 1) => {
      const fl = flavor || product.flavors?.[0] || 'Regular';
      const flBarcode = product.flavorBarcodes?.[fl] || product.barcode || '';
      const addQty = Math.max(1, Number(qty) || 1);

      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === product.id && i.flavor === fl
        );
        if (idx >= 0) {
          return prev.map((item, i) =>
            i === idx ? { ...item, qty: item.qty + addQty } : item
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            flavor: fl,
            barcode: flBarcode,
            price: Number(product.price) || 0,
            cost: Number(product.cost) || 0,
            qty: addQty,
          },
        ];
      });
      setFlavorPickerProduct(null);
      showToast(`Added ${product.name} (${fl}) ×${addQty}`);
    },
    [showToast]
  );

  // Process resolved barcode from camera or manual input
  const handleResolvedScanRef = useRef(null);

  const handleResolvedScan = useCallback(
    (rawCode, bypassCooldown = false) => {
      if (productFormOpenRef.current) return;
      const cleaned = normalizeBarcode(rawCode);
      if (!cleaned) return;
      const now = Date.now();

      // Instant Smart Anti-Bounce Cooldown:
      // - Different barcode -> 0ms cooldown (scans immediately!)
      // - Same barcode held in frame -> 900ms repeat guard (or instant reset after 200ms out of frame)
      if (!bypassCooldown && lastScanRef.current.code === cleaned) {
        lastScanRef.current.lastSeenTs = now;
        if (now - lastScanRef.current.ts < 900) {
          return;
        }
      }
      lastScanRef.current = { code: cleaned, ts: now, lastSeenTs: now };

      const match =
        lookupProductInMap(barcodeLookupMapRef.current, cleaned) ||
        findProductByBarcode(products, cleaned);
      if (!match) {
        stopCameraScanner();
        playScanBeep(settings.beepEnabled, scanMode !== 'restock');
        triggerVibrate(settings.vibrateEnabled, scanMode === 'restock' ? 45 : [40, 40, 40]);
        showToast(
          scanMode === 'restock'
            ? `New barcode scanned: ${cleaned}`
            : `Unregistered barcode: ${cleaned}`,
          scanMode === 'restock' ? 'success' : 'warn'
        );
        setProductFormState({
          open: true,
          editing: null,
          prefill: { barcode: cleaned },
        });
        return;
      }

      playScanBeep(settings.beepEnabled, false);
      triggerVibrate(settings.vibrateEnabled, 45);

      const { product, matchedFlavor } = match;
      if (scanMode === 'checkout') {
        handleAddToCart(product, matchedFlavor, 1);
      } else {
        const targetFlavor = matchedFlavor || getLowestStockFlavor(product);
        setRestockTarget({ productId: product.id, flavor: targetFlavor });
        showToast(`Selected ${product.name} — ${targetFlavor}`);
      }
    },
    [
      products,
      scanMode,
      settings.beepEnabled,
      settings.vibrateEnabled,
      handleAddToCart,
      stopCameraScanner,
      showToast,
    ]
  );

  useEffect(() => {
    handleResolvedScanRef.current = handleResolvedScan;
  }, [handleResolvedScan]);

  const startCameraScanner = useCallback(async () => {
    setCameraError('');
    warmAudioContext();
    await stopCameraScanner();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not available in this browser or WebView.');
      return;
    }

    const [fastDetector, fullDetector] = await Promise.all([
      getFastNativeBarcodeDetector(),
      getNativeBarcodeDetector(),
    ]);
    const primaryDetector = fastDetector || fullDetector;

    // Fast 720p@30fps constraints for instant autofocus lock and crisp low-light exposure
    const constraintsList = [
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
    for (const constraints of constraintsList) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch {
        // Try fallback constraint
      }
    }

    if (stream) {
      nativeStreamRef.current = stream;
      setUsingNativeCam(true);
      setCameraActive(true);

      const video = nativeVideoRef.current;
      if (video) {
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.muted = true;
        try {
          await video.play();
        } catch {
          // Autoplay will settle shortly
        }
      }

      // Apply camera enhancements concurrently without blocking scanLoop startup
      const track = stream.getVideoTracks?.()[0];
      if (track) {
        applyCameraEnhancements(track)
          .then((caps) => {
            if (nativeStreamRef.current === stream) setCamCaps(caps);
          })
          .catch(() => {});
      }

      // Background ZXing pre-init for non-blocking Tier 2 assist
      getSharedZxingAux()
        .then((inst) => {
          if (inst) zxingAuxRef.current = inst;
        })
        .catch(() => {});

      const passLabels = [
        'Instant Native + Laser 1D',
        'Night & Color-Ink Boost',
        'Inverted Dark-Pack',
        '90° Vertical ROI',
        'Anti-Glare Adaptive',
      ];
      const laserCanvas = document.createElement('canvas');
      const scratchCanvas = document.createElement('canvas');
      const zxingCanvas = document.createElement('canvas');
      let inFlight = false;
      let frameMod = 0;
      let zxingBusy = false;
      let lastLabelUpdate = 0;
      let currentPassLabel = '';

      const updatePassLabel = (nextLabel, now) => {
        if (nextLabel === currentPassLabel || now - lastLabelUpdate < 650) return;
        currentPassLabel = nextLabel;
        lastLabelUpdate = now;
        setScanPassLabel(nextLabel);
      };

      const fireZxing = (src) => {
        if (zxingBusy || !zxingAuxRef.current || !src) return;
        zxingBusy = true;
        if (zxingCanvas.width !== src.width) zxingCanvas.width = src.width;
        if (zxingCanvas.height !== src.height) zxingCanvas.height = src.height;
        const zCtx = zxingCanvas.getContext('2d');
        if (zCtx) zCtx.drawImage(src, 0, 0);
        decodeCanvasWithZXing(zxingCanvas, zxingAuxRef.current)
          .then((text) => {
            if (text && nativeStreamRef.current === stream) {
              handleResolvedScanRef.current?.(text);
            }
          })
          .finally(() => {
            zxingBusy = false;
          });
      };

      const scanLoop = (now) => {
        if (nativeStreamRef.current !== stream) return;
        const v = nativeVideoRef.current;
        nativeRafRef.current = scheduleVideoFrame(v, scanLoop);

        // Reset repeat guard immediately once barcode leaves frame for 200ms
        if (lastScanRef.current.code && Date.now() - lastScanRef.current.lastSeenTs > 200) {
          lastScanRef.current.code = '';
        }

        if (inFlight || !v || v.readyState < 2 || !v.videoWidth) return;
        inFlight = true;

        (async () => {
          try {
            // PARALLEL TIER 0 (Fast Retail Native) + TIER 1 (Zero-Alloc Laser 1D)
            const nativePromise = primaryDetector
              ? primaryDetector.detect(v).catch(() => null)
              : null;

            const laserRoi = extractLaserROICanvas(v, laserCanvas);
            if (laserRoi) {
              const code1D = decode1DScanlinesFromCanvas(laserRoi, false);
              if (code1D) {
                updatePassLabel(passLabels[0], now);
                handleResolvedScanRef.current?.(code1D);
                return;
              }
            }

            if (nativePromise) {
              const directResults = await nativePromise;
              if (directResults && directResults.length > 0 && directResults[0].rawValue) {
                updatePassLabel(passLabels[0], now);
                handleResolvedScanRef.current?.(directResults[0].rawValue);
                return;
              }
            } else if (laserRoi) {
              // On browsers without BarcodeDetector, keep ZXing fed on clean ROI
              fireZxing(laserRoi);
            }

            // TIER 2: Staggered 1-pass-per-missed-frame enhancement (keeps 30fps locked)
            const mod = frameMod & 3;
            frameMod++;
            updatePassLabel(passLabels[mod + 1], now);

            if (mod === 0) {
              // Zoomed Center ROI native pass in parallel with Night/Color-Ink Boost
              const roiNativePromise =
                primaryDetector && laserRoi
                  ? primaryDetector.detect(laserRoi).catch(() => null)
                  : null;
              const target = createProcessedCanvas(v, 2, scratchCanvas);
              if (target) {
                const c1d = decode1DScanlinesFromCanvas(target, false);
                if (c1d) {
                  handleResolvedScanRef.current?.(c1d);
                  return;
                }
              }
              if (roiNativePromise) {
                const roiRes = await roiNativePromise;
                if (roiRes && roiRes.length > 0 && roiRes[0].rawValue) {
                  handleResolvedScanRef.current?.(roiRes[0].rawValue);
                  return;
                }
              }
              if (target && primaryDetector) {
                const res = await primaryDetector.detect(target);
                if (res && res.length > 0 && res[0].rawValue) {
                  handleResolvedScanRef.current?.(res[0].rawValue);
                  return;
                }
              }
            } else if (mod === 1) {
              // Inverted dark-pack pass (parallel native + inverted laser 1D)
              const target = createProcessedCanvas(v, 3, scratchCanvas);
              if (target) {
                const invNativePromise = primaryDetector
                  ? primaryDetector.detect(target).catch(() => null)
                  : null;
                const c1d = decode1DScanlinesFromCanvas(target, true);
                if (c1d) {
                  handleResolvedScanRef.current?.(c1d);
                  return;
                }
                if (invNativePromise) {
                  const res = await invNativePromise;
                  if (res && res.length > 0 && res[0].rawValue) {
                    handleResolvedScanRef.current?.(res[0].rawValue);
                    return;
                  }
                }
              }
            } else if (mod === 2) {
              // Full 640px 90° rotated vertical ROI (parallel native + horizontal laser 1D)
              const target = createProcessedCanvas(v, 4, scratchCanvas);
              if (target) {
                const rotNativePromise = primaryDetector
                  ? primaryDetector.detect(target).catch(() => null)
                  : null;
                const vCode = decode1DScanlinesFromCanvas(target, false);
                if (vCode) {
                  handleResolvedScanRef.current?.(vCode);
                  return;
                }
                if (rotNativePromise) {
                  const res = await rotNativePromise;
                  if (res && res.length > 0 && res[0].rawValue) {
                    handleResolvedScanRef.current?.(res[0].rawValue);
                    return;
                  }
                }
              }
            } else {
              // Anti-glare local adaptive binarization + all-15-format fallback + non-blocking ZXing
              const fullNativePromise =
                fullDetector && fullDetector !== primaryDetector
                  ? fullDetector.detect(v).catch(() => null)
                  : null;
              const target = createProcessedCanvas(v, 5, scratchCanvas);
              if (target && primaryDetector) {
                const res = await primaryDetector.detect(target);
                if (res && res.length > 0 && res[0].rawValue) {
                  handleResolvedScanRef.current?.(res[0].rawValue);
                  return;
                }
              }
              if (fullNativePromise) {
                const fullRes = await fullNativePromise;
                if (fullRes && fullRes.length > 0 && fullRes[0].rawValue) {
                  handleResolvedScanRef.current?.(fullRes[0].rawValue);
                  return;
                }
              }
              if (target) fireZxing(target);
            }
          } catch {
            // Skip single frame error silently
          } finally {
            inFlight = false;
          }
        })();
      };

      nativeRafRef.current = scheduleVideoFrame(nativeVideoRef.current, scanLoop);
      return;
    }

    // Fallback: Live Html5Qrcode / ZXing engine (all 17 formats, high FPS)
    const H5 = await loadHtml5QrcodeScript();
    if (!H5) {
      setCameraError(
        'Could not start camera scanner. Allow Camera permission or use manual barcode entry below.'
      );
      return;
    }

    try {
      setUsingNativeCam(false);
      setCameraActive(true);
      const scanner = new H5('html5-pos-scanner', {
        formatsToSupport: getAllHtml5QrcodeFormats(),
        verbose: false,
      });
      html5ScannerRef.current = scanner;
      setScanPassLabel('ZXing Multi-Format');
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 24, disableFlip: false },
        (decodedText) => {
          handleResolvedScanRef.current?.(decodedText);
        },
        () => {}
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err?.message || 'Camera permission denied. Enable Camera access in Android Settings.'
      );
    }
  }, [stopCameraScanner]);

  const handleToggleTorch = async () => {
    const track = nativeStreamRef.current?.getVideoTracks?.()[0];
    if (!track || !camCaps.torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {
      showToast('Flashlight unavailable on this camera', 'warn');
    }
  };

  const handleCycleZoom = async () => {
    const track = nativeStreamRef.current?.getVideoTracks?.()[0];
    if (!track || !camCaps.zoomSupported) return;
    const next = zoomLevel < 1.5 ? Math.min(2, camCaps.maxZoom) : zoomLevel < 2.2 ? camCaps.maxZoom : 1;
    try {
      await track.applyConstraints({ advanced: [{ zoom: next }] });
      setZoomLevel(next);
    } catch {
      // Ignore zoom constraint error
    }
  };

  // ==========================================================================
  // CART, CHECKOUT, RESTOCK & CRUD HANDLERS
  // ==========================================================================

  const handleUpdateCartQty = (idx, delta) => {
    setCart((prev) =>
      prev
        .map((item, i) => (i === idx ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const handleRemoveCartItem = (idx) => {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  };

  const requestClearCart = () => {
    if (cart.length === 0) return;
    setConfirmState({
      title: 'Clear Customer Basket?',
      message: `Remove all ${cartItemCount} items currently in the basket?`,
      confirmLabel: 'Clear Basket',
      tone: 'danger',
      onConfirm: () => {
        setCart([]);
        setConfirmState(null);
        showToast('Basket cleared');
      },
    });
  };

  const handleCompleteSale = () => {
    if (cart.length === 0) return;
    const isUtangCheckout = checkoutMode === 'utang';
    const cleanCustomer = utangCustomerName.trim();
    if (isUtangCheckout && !cleanCustomer) {
      showToast('Please enter the customer name for Utang', 'warn');
      return;
    }

    const rawDownpayment = isUtangCheckout
      ? Math.min(cartTotal, Math.max(0, Number(utangDownpayment) || 0))
      : 0;
    const tenderedNum = Math.max(0, Number(cashTendered) || 0);
    if (!isUtangCheckout && tenderedNum < cartTotal) {
      showToast('Cash received is less than total due', 'warn');
      return;
    }

    const nowIso = new Date().toISOString();
    const txId = `TX-${String(Date.now()).slice(-6)}`;
    const utangId = isUtangCheckout ? `UT-${String(Date.now()).slice(-6)}` : null;
    const selectedUtangDate = isUtangCheckout ? utangDate || getLocalDateISO(0) : '';
    const remainingBalance = isUtangCheckout
      ? Math.max(0, Number((cartTotal - rawDownpayment).toFixed(2)))
      : 0;

    const saleItems = cart.map((item) => ({
      productId: item.productId,
      name: item.name,
      flavor: item.flavor,
      barcode: item.barcode,
      price: item.price,
      cost: item.cost,
      qty: item.qty,
    }));

    const profit = Number(
      saleItems
        .reduce((sum, item) => sum + (item.price - item.cost) * item.qty, 0)
        .toFixed(2)
    );

    const newTx = {
      id: txId,
      createdAt: nowIso,
      items: saleItems,
      total: cartTotal,
      profit,
      paymentMethod: isUtangCheckout ? 'utang' : 'cash',
      cashTendered: isUtangCheckout ? rawDownpayment : tenderedNum,
      change: isUtangCheckout
        ? 0
        : Math.max(0, Number((tenderedNum - cartTotal).toFixed(2))),
      ...(isUtangCheckout
        ? {
            utangId,
            customerName: cleanCustomer,
            paidAmount: rawDownpayment,
            utangBalance: remainingBalance,
            utangDate: selectedUtangDate,
            utangNote: utangNote.trim(),
          }
        : {}),
    };

    // Deduct exact per-flavor stock and resync unified total stock
    setProducts((prev) =>
      prev.map((p) => {
        const matchingItems = saleItems.filter((i) => i.productId === p.id);
        if (matchingItems.length === 0) return p;
        const nextFlavorStocks = { ...(p.flavorStocks || {}) };
        matchingItems.forEach((mi) => {
          const fl = mi.flavor || p.flavors?.[0] || 'Regular';
          const prevStock = Number(nextFlavorStocks[fl] ?? 0);
          nextFlavorStocks[fl] = Math.max(0, prevStock - mi.qty);
        });
        const nextTotal = (p.flavors || ['Regular']).reduce(
          (sum, fl) => sum + Math.max(0, Number(nextFlavorStocks[fl] ?? 0)),
          0
        );
        return { ...p, flavorStocks: nextFlavorStocks, stock: nextTotal };
      })
    );

    if (isUtangCheckout) {
      const newUtangRecord = {
        id: utangId,
        saleId: txId,
        customerName: cleanCustomer,
        note: utangNote.trim(),
        utangDate: selectedUtangDate,
        createdAt: nowIso,
        items: saleItems,
        totalAmount: cartTotal,
        paidAmount: rawDownpayment,
        balance: remainingBalance,
        status: remainingBalance <= 0 ? 'paid' : 'unpaid',
        payments:
          rawDownpayment > 0
            ? [
                {
                  id: `PAY-${Date.now()}`,
                  amount: rawDownpayment,
                  date: nowIso,
                  note: 'Initial downpayment',
                },
              ]
            : [],
      };
      setUtangList((prev) => [newUtangRecord, ...prev]);
    }

    setSales((prev) => [newTx, ...prev]);
    setCart([]);
    setShowCheckoutModal(false);
    setCheckoutMode('cash');
    setCashTendered('');
    setUtangCustomerName('');
    setUtangDownpayment('');
    setUtangDate(getLocalDateISO(0));
    setUtangNote('');
    setCompletedReceipt(newTx);
    playScanBeep(settings.beepEnabled, false);
    showToast(isUtangCheckout ? `Utang saved for ${cleanCustomer}` : 'Cash sale completed!');
  };

  // Flavor-specific restock handlers
  const handleQuickRestock = useCallback(
    (productId, flavor, qty) => {
      const addQty = Math.max(1, parseInt(qty, 10) || 0);
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== productId) return p;
          const fl = flavor || p.flavors?.[0] || 'Regular';
          const nextFlavorStocks = { ...(p.flavorStocks || {}) };
          nextFlavorStocks[fl] = Math.max(0, Number(nextFlavorStocks[fl] ?? 0) + addQty);
          const nextFlavors = p.flavors?.includes(fl) ? p.flavors : [...(p.flavors || []), fl];
          const nextTotal = nextFlavors.reduce(
            (s, k) => s + Math.max(0, Number(nextFlavorStocks[k] ?? 0)),
            0
          );
          return { ...p, flavors: nextFlavors, flavorStocks: nextFlavorStocks, stock: nextTotal };
        })
      );
      showToast(`Restocked +${addQty} (${flavor})`);
    },
    [showToast]
  );

  const handleConfirmCustomRestock = (productId, flavor, qty) => {
    handleQuickRestock(productId, flavor, qty);
    setRestockModalState(null);
  };

  // Save product with auto-unification when product name matches existing unified card
  const handleSaveProduct = (formData) => {
    if (formData.id) {
      setProducts((prev) =>
        prev.map((p) => (p.id === formData.id ? normalizeProduct(formData) : p))
      );
      setProductFormState({ open: false, editing: null, prefill: null });
      showToast(`Updated ${formData.name}`);
      return;
    }

    const matchIdx = products.findIndex(
      (p) => p.name.trim().toLowerCase() === formData.name.trim().toLowerCase()
    );
    if (matchIdx >= 0) {
      setProducts((prev) =>
        prev.map((p, idx) => {
          if (idx !== matchIdx) return p;
          const mergedFlavors = Array.from(new Set([...p.flavors, ...formData.flavors]));
          const mergedBarcodes = { ...p.flavorBarcodes };
          const mergedStocks = { ...p.flavorStocks };
          formData.flavors.forEach((fl) => {
            if (formData.flavorBarcodes[fl]) mergedBarcodes[fl] = formData.flavorBarcodes[fl];
            mergedStocks[fl] = (Number(mergedStocks[fl]) || 0) + (Number(formData.flavorStocks[fl]) || 0);
          });
          return normalizeProduct({
            ...p,
            price: formData.price,
            cost: formData.cost,
            category: formData.category,
            minStock: formData.minStock !== null ? formData.minStock : p.minStock,
            flavors: mergedFlavors,
            flavorBarcodes: mergedBarcodes,
            flavorStocks: mergedStocks,
          });
        })
      );
      setProductFormState({ open: false, editing: null, prefill: null });
      showToast(`Merged flavors into ${products[matchIdx].name}!`);
      return;
    }

    const created = normalizeProduct({
      ...formData,
      id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    });
    setProducts((prev) => [created, ...prev]);
    setProductFormState({ open: false, editing: null, prefill: null });
    showToast(`Added ${created.name}`);
  };

  const requestDeleteProduct = (product) => {
    setConfirmState({
      title: 'Delete Product?',
      message: `Remove "${product.name}" and all its flavors from your inventory?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: () => {
        setProducts((prev) => prev.filter((p) => p.id !== product.id));
        setCart((prev) => prev.filter((i) => i.productId !== product.id));
        if (restockTarget?.productId === product.id) setRestockTarget(null);
        setConfirmState(null);
        showToast(`Deleted ${product.name}`);
      },
    });
  };

  const requestDeleteSale = (sale) => {
    setConfirmState({
      title: 'Delete Receipt?',
      message: `Delete receipt ${sale.id} (${formatPHP(sale.total)}) from sales history?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: () => {
        setSales((prev) => prev.filter((s) => s.id !== sale.id));
        setConfirmState(null);
        showToast(`Deleted receipt ${sale.id}`);
      },
    });
  };

  const requestDeleteUtang = (record) => {
    setConfirmState({
      title: 'Delete Utang Record?',
      message: `Remove ${record.customerName}'s utang record (${formatPHP(record.balance)} remaining)?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: () => {
        setUtangList((prev) => prev.filter((u) => u.id !== record.id));
        setConfirmState(null);
        showToast('Utang record deleted');
      },
    });
  };

  const handleRecordUtangPayment = (utangId, appliedAmount, sukli, note) => {
    const nowIso = new Date().toISOString();
    let targetSaleId = null;
    let nextBalanceValue = 0;

    setUtangList((prev) =>
      prev.map((u) => {
        if (u.id !== utangId) return u;
        targetSaleId = u.saleId;
        const paid = Number(((Number(u.paidAmount) || 0) + appliedAmount).toFixed(2));
        const bal = Math.max(0, Number(((Number(u.totalAmount) || 0) - paid).toFixed(2)));
        nextBalanceValue = bal;
        return {
          ...u,
          paidAmount: paid,
          balance: bal,
          status: bal <= 0 ? 'paid' : 'unpaid',
          payments: [
            ...(Array.isArray(u.payments) ? u.payments : []),
            {
              id: `PAY-${Date.now()}`,
              amount: appliedAmount,
              date: nowIso,
              note: note || (bal <= 0 ? 'Full settlement' : 'Partial payment'),
            },
          ],
        };
      })
    );

    if (targetSaleId) {
      setSales((prev) =>
        prev.map((s) =>
          s.id === targetSaleId
            ? {
                ...s,
                paidAmount: Number(((Number(s.paidAmount) || 0) + appliedAmount).toFixed(2)),
                utangBalance: nextBalanceValue,
              }
            : s
        )
      );
    }

    setPaymentModalRecord(null);
    showToast(
      sukli > 0
        ? `Bayad recorded! Sukli: ${formatPHP(sukli)}`
        : nextBalanceValue <= 0
        ? 'Utang fully paid!'
        : `Bayad recorded (${formatPHP(appliedAmount)})`
    );
  };

  const handleCopyUtangReminder = async (record) => {
    if (!record) return;
    const storeTitle = settings.storeName || 'TindahanPOS';
    const recordedUtangDate = getRecordUtangDate(record);
    const createdDate = new Date(record.createdAt).toLocaleDateString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const itemLines = Array.isArray(record.items)
      ? record.items.map(
          (i) => `• ${i.name}${i.flavor ? ` (${i.flavor})` : ''} ×${i.qty} = ${formatPHP(i.qty * i.price)}`
        )
      : [];
    const sameCustomerTotal = utangList
      .filter(
        (u) =>
          u.status !== 'paid' &&
          Number(u.balance) > 0 &&
          String(u.customerName || '').trim().toLowerCase() ===
            String(record.customerName || '').trim().toLowerCase()
      )
      .reduce((sum, u) => sum + (Number(u.balance) || 0), 0);

    const lines = [
      `Magandang araw po ${record.customerName}!`,
      `Paalala lang po para sa inyong listahan sa ${storeTitle} (${createdDate}):`,
      '',
      ...itemLines,
      '',
      `Total: ${formatPHP(record.totalAmount)}`,
      `Bayad na: ${formatPHP(record.paidAmount || 0)}`,
      `Natitirang Balance: ${formatPHP(record.balance)}`,
      ...(sameCustomerTotal > Number(record.balance) + 0.01
        ? [`Kabuuang Unpaid Balance (lahat ng listahan): ${formatPHP(sameCustomerTotal)}`]
        : []),
      ...(recordedUtangDate ? [`Utang Date: ${recordedUtangDate}`] : []),
      '',
      `Maraming salamat po! - ${storeTitle}`,
    ];

    const ok = await copyTextSafe(lines.join('\n'));
    showToast(ok ? 'Reminder text copied! Ready for Messenger/SMS.' : 'Could not copy text', ok ? 'success' : 'warn');
  };

  const handleCopyReceiptText = async (receipt) => {
    if (!receipt) return;
    const storeTitle = settings.storeName || 'TindahanPOS';
    const isUtang = receipt.paymentMethod === 'utang';
    const lines = [
      `=== ${storeTitle} ===`,
      `Receipt: ${receipt.id}`,
      new Date(receipt.createdAt).toLocaleString('en-PH'),
      '',
      ...(receipt.items || []).map(
        (i) => `${i.name}${i.flavor ? ` (${i.flavor})` : ''} x${i.qty} — ${formatPHP(i.qty * i.price)}`
      ),
      '',
      `TOTAL: ${formatPHP(receipt.total)}`,
      ...(isUtang
        ? [
            `Mode: UTANG (${receipt.customerName || 'Customer'})`,
            `Downpayment: ${formatPHP(receipt.paidAmount || 0)}`,
            `Balance: ${formatPHP(receipt.utangBalance || 0)}`,
            ...(getRecordUtangDate(receipt) ? [`Utang Date: ${getRecordUtangDate(receipt)}`] : []),
          ]
        : [
            `Cash Paid: ${formatPHP(receipt.cashTendered || receipt.total)}`,
            `Sukli: ${formatPHP(receipt.change || 0)}`,
          ]),
      '',
      settings.receiptFooter || 'Salamat po!',
    ];
    const ok = await copyTextSafe(lines.join('\n'));
    showToast(ok ? 'Receipt text copied!' : 'Could not copy receipt', ok ? 'success' : 'warn');
  };

  // Backup & Restore Helpers
  const buildBackupPayload = () =>
    JSON.stringify({
      app: 'TindahanPOS',
      version: '2.3',
      exportedAt: new Date().toISOString(),
      settings,
      products,
      sales,
      utangList,
    });

  const applyBackupPayload = (rawText) => {
    try {
      const parsed = JSON.parse(String(rawText || '').trim());
      if (!parsed || typeof parsed !== 'object') return false;
      if (Array.isArray(parsed.products)) {
        setProducts(parsed.products.map(normalizeProduct).filter(Boolean));
      }
      if (Array.isArray(parsed.sales)) setSales(parsed.sales);
      if (Array.isArray(parsed.utangList)) setUtangList(parsed.utangList);
      if (parsed.settings && typeof parsed.settings === 'object') {
        setSettings((prev) => ({ ...prev, ...parsed.settings }));
      }
      setShowBackupPasteModal(false);
      showToast('Store backup restored!');
      return true;
    } catch {
      return false;
    }
  };

  const handleCopyBackupText = async () => {
    const ok = await copyTextSafe(buildBackupPayload());
    showToast(
      ok ? 'Backup text copied! Paste into Keep or Messenger.' : 'Could not copy backup text',
      ok ? 'success' : 'warn'
    );
  };

  const handleExportJSON = () => {
    try {
      const blob = new Blob([buildBackupPayload()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TindahanPOS-Backup-${getLocalDateISO(0)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Backup JSON downloaded!');
    } catch {
      showToast('Export failed — use Copy Backup Text instead', 'warn');
    }
  };

  const handleImportJSONFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = applyBackupPayload(reader.result);
      if (!ok) showToast('Invalid JSON backup file', 'warn');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // ==========================================================================
  // FILTERED LISTS & ANALYTICS COMPUTATIONS
  // ==========================================================================

const deferredProductSearch = useDeferredValue(productSearch);
  const deferredHistorySearch = useDeferredValue(historySearch);

  const filteredProducts = useMemo(() => {
    if (activeTab !== 'products') return [];
    const q = deferredProductSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      if (productCategory !== 'All' && p.category !== productCategory) return false;
      if (!q) return true;
      if (p.name.toLowerCase().includes(q)) return true;
      if (p.category.toLowerCase().includes(q)) return true;
      if (String(p.barcode || '').toLowerCase().includes(q)) return true;
      if (
        (p.flavors || []).some(
          (fl) =>
            fl.toLowerCase().includes(q) ||
            String(p.flavorBarcodes?.[fl] || '').toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      return false;
    });

    const sorted = [...list];
    if (productSort === 'low_stock') {
      sorted.sort((a, b) => computeTotalStock(a) - computeTotalStock(b));
    } else if (productSort === 'price_high') {
      sorted.sort((a, b) => b.price - a.price);
    } else {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    }
    return sorted;
  }, [activeTab, products, deferredProductSearch, productCategory, productSort]);

  const analyticsData = useMemo(() => {
    if (activeTab !== 'analytics') return EMPTY_ANALYTICS;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const cutoff =
      analyticsRange === 'today'
        ? startOfToday
        : analyticsRange === '7d'
        ? startOfToday - 6 * 24 * 60 * 60 * 1000
        : analyticsRange === '30d'
        ? startOfToday - 29 * 24 * 60 * 60 * 1000
        : 0;

    // Build 7-day O(1) lookup map
    const days = [];
    const dayMap = new Map();
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const label = d.toLocaleDateString('en-PH', { weekday: 'short' }).slice(0, 3);
      const slot = { key, label, total: 0 };
      days.push(slot);
      dayMap.set(key, slot);
    }

    let txCount = 0;
    let revenue = 0;
    let profit = 0;
    const productStats = {};

    for (let i = 0; i < sales.length; i++) {
      const s = sales[i];
      const d = new Date(s.createdAt);
      const ms = d.getTime();
      const sTotal = Number(s.total) || 0;

      const daySlot = dayMap.get(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
      if (daySlot) daySlot.total += sTotal;

      if (ms >= cutoff) {
        txCount++;
        revenue += sTotal;
        profit += Number(s.profit) || 0;
        const items = s.items || [];
        for (let j = 0; j < items.length; j++) {
          const item = items[j];
          const k = item.name;
          if (!productStats[k]) productStats[k] = { name: k, qty: 0, revenue: 0 };
          const qty = Number(item.qty) || 0;
          productStats[k].qty += qty;
          productStats[k].revenue += (Number(item.price) || 0) * qty;
        }
      }
    }

    const maxDay = Math.max(100, ...days.map((d) => d.total));
    const topProducts = Object.values(productStats)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    let stockValue = 0;
    for (let i = 0; i < products.length; i++) {
      stockValue += computeTotalStock(products[i]) * (Number(products[i].cost) || 0);
    }

    return {
      txCount,
      revenue,
      profit,
      days,
      maxDay,
      topProducts,
      stockValue,
    };
  }, [activeTab, sales, products, analyticsRange]);

  const filteredSales = useMemo(() => {
    if (activeTab !== 'history' || historySubTab !== 'receipts') return [];
    const q = deferredHistorySearch.trim().toLowerCase();
    if (!q) return sales;
    return sales.filter(
      (s) =>
        String(s.id || '').toLowerCase().includes(q) ||
        String(s.customerName || '').toLowerCase().includes(q) ||
        (s.items || []).some((i) => String(i.name || '').toLowerCase().includes(q))
    );
  }, [activeTab, historySubTab, sales, deferredHistorySearch]);

  const filteredUtang = useMemo(() => {
    if (activeTab !== 'history' || historySubTab !== 'utang') return [];
    const q = deferredHistorySearch.trim().toLowerCase();
    return utangList.filter((u) => {
      const unpaid = u.status !== 'paid' && Number(u.balance) > 0;
      const overdue = isUtangOverdue(u);
      if (utangFilter === 'unpaid' && !unpaid) return false;
      if (utangFilter === 'overdue' && !overdue) return false;
      if (utangFilter === 'paid' && unpaid) return false;
      if (!q) return true;
      return (
        String(u.customerName || '').toLowerCase().includes(q) ||
        String(u.note || '').toLowerCase().includes(q) ||
        (u.items || []).some((i) => String(i.name || '').toLowerCase().includes(q))
      );
    });
  }, [activeTab, historySubTab, utangList, utangFilter, deferredHistorySearch]);



  const activeRestockProduct = useMemo(
    () => (restockTarget ? products.find((p) => p.id === restockTarget.productId) || null : null),
    [products, restockTarget]
  );

  // Theme Helper Classes
  const bgCls = darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900';
  const headerCls = darkMode
    ? 'bg-slate-900/95 border-slate-800'
    : 'bg-white/95 border-slate-200/80';
  const cardCls = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';
  const subTextCls = darkMode ? 'text-slate-400' : 'text-slate-500';
  const inputCls = darkMode
    ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500'
    : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400';

  const navItems = [
    { id: 'scan', label: 'Scan', icon: ScanBarcode, badge: cartItemCount > 0 ? cartItemCount : null },
    { id: 'products', label: 'Products', icon: Package, badge: null },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, badge: lowStockProducts.length > 0 ? lowStockProducts.length : null, badgeTone: 'rose' },
    { id: 'history', label: 'History', icon: History, badge: unpaidUtangCount > 0 ? unpaidUtangCount : null, badgeTone: 'amber' },
    { id: 'settings', label: 'Settings', icon: Settings, badge: null },
  ];

  const handleTabSwitch = (nextTabId) => {
    if (nextTabId === activeTab) return;

    const isCameraRunning = Array.from(document.querySelectorAll('video')).some(
      (v) =>
        v.srcObject &&
        typeof v.srcObject.getTracks === 'function' &&
        v.srcObject.getTracks().some((track) => track.readyState === 'live')
    );

    if (isCameraRunning) {
      showToast('Please turn off the camera first', 'warn');
      return;
    }

    setActiveTab(nextTabId);
  };

  // ==========================================================================
  // RENDER (PINNED 5-TAB MOBILE VIEWPORT SHELL)
  // ==========================================================================

  return (
    <div
      className={`fixed inset-0 flex items-center justify-center sm:p-4 overflow-hidden select-none ${
        darkMode ? 'bg-slate-950' : 'bg-slate-200/70'
      }`}
    >
      {/* Hidden offscreen node for background ZXing frame decoding */}
      <div
        id="zxing-aux-node"
        className="fixed -left-[9999px] top-0 w-1 h-1 opacity-0 pointer-events-none overflow-hidden"
        aria-hidden="true"
      />
      {/* Hidden JSON import input */}
      <input
        ref={importFileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleImportJSONFile}
      />

      {/* Mobile App Frame (Locked height so bottom 5 tabs are ALWAYS visible) */}
      <div
        className={`relative w-full h-full sm:max-w-md sm:h-[min(860px,calc(100dvh-2rem))] sm:rounded-[2.2rem] sm:border sm:shadow-2xl flex flex-col overflow-hidden ${bgCls} ${
          darkMode ? 'sm:border-slate-800' : 'sm:border-slate-300/80'
        }`}
      >
        {/* Floating Toast */}
        {toast && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-xs">
            <div
              className={`px-3.5 py-2.5 rounded-2xl shadow-xl text-xs font-extrabold flex items-center gap-2 border ${
                toast.tone === 'warn'
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-900 text-white border-slate-700'
              }`}
            >
              {toast.tone === 'warn' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span className="truncate">{toast.message}</span>
            </div>
          </div>
        )}

        {/* PINNED HEADER */}
        <header
          className={`shrink-0 px-4 py-3 border-b backdrop-blur-md flex items-center justify-between gap-2 z-20 ${headerCls}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AppLogo size={36} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-black tracking-tight truncate">
                  {settings.storeName || 'TindahanPOS'}
                </h1>
                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 shrink-0">
                  v2.3
                </span>
              </div>
              <p className={`text-[10px] font-semibold leading-none mt-0.5 truncate ${subTextCls}`}>
                {activeTab === 'scan'
                  ? scanMode === 'checkout'
                    ? 'Fast Customer Checkout'
                    : 'Add / Restock Inventory'
                  : activeTab === 'products'
                  ? `${products.length} Unified Products`
                  : activeTab === 'analytics'
                  ? 'Real-Time Store Analytics'
                  : activeTab === 'history'
                  ? historySubTab === 'utang'
                    ? `${unpaidUtangCount} Unpaid Pautang`
                    : `${sales.length} Sales Receipts`
                  : 'Store Settings & Backup'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className={`p-2 rounded-xl active:scale-95 transition-all shrink-0 ${
              darkMode
                ? 'bg-slate-800 text-amber-400'
                : 'bg-slate-100 text-slate-700'
            }`}
            title="Toggle Light / Night Mode"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        {/* INTERNAL SCROLLING CONTENT ONLY */}
        <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-3.5 select-text">
          {/* ============================================================== */}
          {/* TAB 1: SCANNER & BASKET / RESTOCK                              */}
          {/* ============================================================== */}
          {activeTab === 'scan' && (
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
          )}

          {/* ============================================================== */}
          {/* TAB 2: PRODUCTS (UNIFIED CARDS WITH PER-FLAVOR BARCODES)       */}
          {/* ============================================================== */}
          {activeTab === 'products' && (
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
                <button
                  type="button"
                  onClick={() => setProductFormState({ open: true, editing: null, prefill: null })}
                  className="px-3.5 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold flex items-center gap-1 shrink-0 shadow-sm active:scale-95"
                >
                  <Plus className="w-4 h-4" /> Add
                </button>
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
                              <span className={subTextCls}>Cost: {formatPHP(product.cost)}</span>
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
                        <div className="grid grid-cols-4 gap-1.5 pt-0.5">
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
                              flavors.length > 1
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
          )}

          {/* ============================================================== */}
          {/* TAB 3: ANALYTICS & LOW STOCK ALERTS                            */}
          {/* ============================================================== */}
          {activeTab === 'analytics' && (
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
          )}

          {/* ============================================================== */}
          {/* TAB 4: HISTORY (RECEIPTS | UTANG TRACKER)                      */}
          {/* ============================================================== */}
          {activeTab === 'history' && (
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
                    {filteredSales.map((s) => {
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
                      {filteredUtang.map((u) => {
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
                                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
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
                                    isPaid ? 'text-emerald-500' : 'text-amber-500'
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
                                  type="button"
                                  onClick={() => setPaymentModalRecord(u)}
                                  className="py-1.5 rounded-xl bg-emerald-600 text-white text-[10px] font-extrabold flex items-center justify-center gap-1 active:scale-95"
                                >
                                  <Banknote className="w-3 h-3" /> Bayad
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled
                                  className="py-1.5 rounded-xl bg-emerald-500/15 text-emerald-500 text-[10px] font-extrabold flex items-center justify-center gap-1"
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
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 5: SETTINGS & BACKUP                                       */}
          {/* ============================================================== */}
          {activeTab === 'settings' && (
            <div className="space-y-3.5">
              {/* Store Profile */}
              <div className={`rounded-3xl border p-4 space-y-3 ${cardCls}`}>
                <h2 className="text-xs font-black uppercase tracking-wider text-emerald-500">
                  Store Profile
                </h2>
                <div>
                  <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                    Store Name
                  </label>
                  <input
                    type="text"
                    value={settings.storeName}
                    onChange={(e) => setSettings((s) => ({ ...s, storeName: e.target.value }))}
                    className={`w-full border rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                    Receipt Footer Message
                  </label>
                  <input
                    type="text"
                    value={settings.receiptFooter}
                    onChange={(e) => setSettings((s) => ({ ...s, receiptFooter: e.target.value }))}
                    className={`w-full border rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
                  />
                </div>
                <div>
                  <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
                    Global Low-Stock Alert Limit
                  </label>
                  <input
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={settings.lowStockThreshold}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        lowStockThreshold: Math.max(1, parseInt(e.target.value, 10) || 1),
                      }))
                    }
                    className={`w-full border rounded-xl px-3 py-2 text-xs font-black focus:outline-none focus:ring-2 focus:ring-emerald-500 ${inputCls}`}
                  />
                </div>
              </div>

              {/* Preferences */}
              <div className={`rounded-3xl border p-4 space-y-2.5 ${cardCls}`}>
                <h2 className="text-xs font-black uppercase tracking-wider text-emerald-500">
                  App Preferences
                </h2>

                <button
                  type="button"
                  onClick={() => setDarkMode((d) => !d)}
                  className={`w-full p-2.5 rounded-2xl border flex items-center justify-between text-xs font-bold ${
                    darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {darkMode ? <Moon className="w-4 h-4 text-amber-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
                    Night Mode
                  </span>
                  <span className={darkMode ? 'text-emerald-400 font-black' : 'text-slate-400'}>
                    {darkMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, beepEnabled: !s.beepEnabled }))}
                  className={`w-full p-2.5 rounded-2xl border flex items-center justify-between text-xs font-bold ${
                    darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {settings.beepEnabled ? (
                      <Volume2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-slate-400" />
                    )}
                    Scan Beep Sound
                  </span>
                  <span className={settings.beepEnabled ? 'text-emerald-500 font-black' : 'text-slate-400'}>
                    {settings.beepEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, vibrateEnabled: !s.vibrateEnabled }))}
                  className={`w-full p-2.5 rounded-2xl border flex items-center justify-between text-xs font-bold ${
                    darkMode ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Vibrate className="w-4 h-4 text-emerald-500" />
                    Haptic Vibration on Scan
                  </span>
                  <span className={settings.vibrateEnabled ? 'text-emerald-500 font-black' : 'text-slate-400'}>
                    {settings.vibrateEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>

              {/* Offline Backup & Restore */}
              <div className={`rounded-3xl border p-4 space-y-2.5 ${cardCls}`}>
                <h2 className="text-xs font-black uppercase tracking-wider text-emerald-500">
                  Backup & Restore (Includes Utang)
                </h2>
                <p className={`text-[11px] leading-relaxed ${subTextCls}`}>
                  Save your store catalog, sales receipts, and Utang listahan to Google Keep, Messenger, or a local JSON file.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyBackupText}
                    className="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Text
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowBackupPasteModal(true)}
                    className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border active:scale-95 ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" /> Paste Text
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJSON}
                    className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border active:scale-95 ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                  >
                    <Download className="w-3.5 h-3.5" /> Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => importFileRef.current?.click()}
                    className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border active:scale-95 ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" /> Import JSON
                  </button>
                </div>
              </div>

              {/* Danger Zone */}
              <div className={`rounded-3xl border p-4 space-y-2.5 ${cardCls}`}>
                <h2 className="text-xs font-black uppercase tracking-wider text-rose-500">
                  Reset Data
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: 'Restore Starter Catalog?',
                        message: 'Reset products back to the default Filipino sari-sari store sample list?',
                        confirmLabel: 'Reset Catalog',
                        tone: 'danger',
                        onConfirm: () => {
                          setProducts(STARTER_PRODUCTS);
                          setConfirmState(null);
                          showToast('Starter catalog restored');
                        },
                      })
                    }
                    className={`py-2.5 rounded-xl text-[11px] font-extrabold border active:scale-95 ${
                      darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-700'
                    }`}
                  >
                    Reset Catalog
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: 'Clear All Store Data?',
                        message: 'Erase all products, sales receipts, and Utang records permanently?',
                        confirmLabel: 'Erase All',
                        tone: 'danger',
                        onConfirm: () => {
                          setProducts([]);
                          setSales([]);
                          setUtangList([]);
                          setCart([]);
                          setConfirmState(null);
                          showToast('All store data cleared');
                        },
                      })
                    }
                    className="py-2.5 rounded-xl text-[11px] font-extrabold bg-rose-500/15 border border-rose-500/30 text-rose-500 active:scale-95"
                  >
                    Erase All Data
                  </button>
                </div>
              </div>

              <p className={`text-center text-[10px] font-semibold pb-2 ${subTextCls}`}>
                TindahanPOS v2.3 • 100% Offline-First Sari-Sari Store POS
              </p>
            </div>
          )}
        </main>

        {/* PINNED 5-TAB BOTTOM NAVIGATION (ALWAYS VISIBLE, NO SCROLL REQUIRED) */}
        <nav
          className={`shrink-0 border-t backdrop-blur-md px-1.5 pt-1.5 grid grid-cols-5 gap-1 z-20 ${headerCls}`}
          style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }}
        >
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badgeBg =
              tab.badgeTone === 'rose'
                ? 'bg-rose-500 text-white'
                : tab.badgeTone === 'amber'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-emerald-600 text-white';

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabSwitch(tab.id)}
                className={`relative py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 ${
                  active
                    ? darkMode
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-emerald-50 text-emerald-700'
                    : darkMode
                    ? 'text-slate-400'
                    : 'text-slate-500'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 2} />
                  {tab.badge !== null && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black flex items-center justify-center ${badgeBg}`}
                    >
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-extrabold leading-none">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* MODALS */}
        {flavorPickerProduct && (
          <FlavorPickerModal
            product={flavorPickerProduct}
            darkMode={darkMode}
            onClose={() => setFlavorPickerProduct(null)}
            onConfirmAdd={handleAddToCart}
          />
        )}

        {restockModalState && (
          <RestockModal
            product={restockModalState.product}
            initialFlavor={restockModalState.flavor}
            lowStockLimit={lowStockLimit}
            darkMode={darkMode}
            onClose={() => setRestockModalState(null)}
            onConfirm={handleConfirmCustomRestock}
          />
        )}

        {productFormState.open && (
          <ProductFormModal
            open={productFormState.open}
            editingProduct={productFormState.editing}
            prefillData={productFormState.prefill}
            products={products}
            lowStockLimit={lowStockLimit}
            darkMode={darkMode}
            onClose={() => setProductFormState({ open: false, editing: null, prefill: null })}
            onSave={handleSaveProduct}
          />
        )}

        {labelProduct && (
          <BarcodeLabelModal
            product={labelProduct}
            darkMode={darkMode}
            onClose={() => setLabelProduct(null)}
            onCopy={async (code) => {
              const ok = await copyTextSafe(code);
              showToast(ok ? `Copied ${code}` : 'Copy failed', ok ? 'success' : 'warn');
            }}
          />
        )}

        {showCheckoutModal && (
          <CheckoutModal
            open={showCheckoutModal}
            cart={cart}
            cartTotal={cartTotal}
            checkoutMode={checkoutMode}
            setCheckoutMode={setCheckoutMode}
            cashTendered={cashTendered}
            setCashTendered={setCashTendered}
            utangCustomerName={utangCustomerName}
            setUtangCustomerName={setUtangCustomerName}
            utangDownpayment={utangDownpayment}
            setUtangDownpayment={setUtangDownpayment}
            utangDate={utangDate}
            setUtangDate={setUtangDate}
            utangNote={utangNote}
            setUtangNote={setUtangNote}
            recentCustomers={recentCustomers}
            darkMode={darkMode}
            onClose={() => setShowCheckoutModal(false)}
            onConfirm={handleCompleteSale}
          />
        )}

        {(completedReceipt || selectedReceipt) && (
          <ReceiptModal
            receipt={completedReceipt || selectedReceipt}
            settings={settings}
            darkMode={darkMode}
            onClose={() => {
              setCompletedReceipt(null);
              setSelectedReceipt(null);
            }}
            onCopyText={handleCopyReceiptText}
          />
        )}

        {paymentModalRecord && (
          <UtangPaymentModal
            record={paymentModalRecord}
            darkMode={darkMode}
            onClose={() => setPaymentModalRecord(null)}
            onConfirmPayment={handleRecordUtangPayment}
          />
        )}

        {showBackupPasteModal && (
          <BackupTextModal
            open={showBackupPasteModal}
            darkMode={darkMode}
            onClose={() => setShowBackupPasteModal(false)}
            onRestore={applyBackupPayload}
          />
        )}

        {confirmState && (
          <ConfirmModal
            config={confirmState}
            darkMode={darkMode}
            onCancel={() => setConfirmState(null)}
            onConfirm={() => confirmState?.onConfirm?.()}
          />
        )}
      </div>
    </div>
  );
}