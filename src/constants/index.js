import { ENV } from '../config/env.js';

const prefix = ENV.storagePrefix;

export const APP_VERSION = '2.4.5';
export const GITHUB_REPO = 'kulayd18/TindahanPOS';

export const STORAGE_KEYS = {
  PRODUCTS: `${prefix}_products_v23`,
  SALES: `${prefix}_sales_v23`,
  UTANG: `${prefix}_utang_v23`,
  SETTINGS: `${prefix}_settings_v23`,
  DARK_MODE: `${prefix}_darkmode_v23`,
};

export const LIST_CARD_PERF_STYLE = {
  contentVisibility: 'auto',
  containIntrinsicSize: '1px 168px',
};

export const SCAN_COOLDOWN_SAME_MS = 2000; // Wait 2s before re-scanning the SAME barcode
export const SCAN_COOLDOWN_ANY_MS = 800; // Wait 0.8s before scanning a DIFFERENT barcode

export const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MB safety limit for imported backups

export const QTY_PRESETS_MAP = {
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

export const EMPTY_ANALYTICS = {
  txCount: 0,
  revenue: 0,
  profit: 0,
  days: [],
  maxDay: 100,
  topProducts: [],
  stockValue: 0,
};

export const CATEGORIES = [
  'All',
  'Snacks & Biscuits',
  'Drinks & Beverages',
  'Coffee & Powdered',
  'Instant Noodles & Canned',
  'Candy & Sweets',
  'Dairy, Eggs & Bread',
  'Frozen & Ice',
  'Condiments & Cooking',
  'Grocery & Essentials',
  'Alcohol & Beer',
  'Cigarettes',
  'Laundry & Cleaning',
  'Personal Care',
  'Medicine & First Aid',
  'Load & E-Wallet',
  'School & Office',
  'Gas, LPG & Hardware',
  'Baby & Kids',
  'Pet Supplies',
  'Others',
];

export const DEFAULT_SETTINGS = {
  storeName: ENV.appName,
  lowStockThreshold: ENV.defaultLowStockThreshold,
  beepEnabled: true,
  vibrateEnabled: true,
  receiptFooter: 'Salamat po! Balik po kayo.',
};

export const ALL_NATIVE_FORMATS = [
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

export const FAST_NATIVE_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'qr_code',
];
