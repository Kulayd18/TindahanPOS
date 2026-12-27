// Centralized, validated client environment configuration.
// IMPORTANT: Vite exposes only `VITE_*` variables to browser/APK code.
// Never store private secrets, tokens, or passwords in frontend env vars.

const rawEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};

const parseBoolean = (value, fallback) => {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return fallback;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
  if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  return fallback;
};

const parsePositiveInt = (value, fallback, min = 1, max = 9999) => {
  const num = Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
};

const sanitizeHttpsUrl = (value, fallback) => {
  if (typeof value !== 'string' || !value.trim()) return fallback;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:') return fallback;
    return parsed.toString();
  } catch {
    return fallback;
  }
};

const sanitizePrefix = (value, fallback) => {
  const cleaned = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return cleaned || fallback;
};

const sanitizeLabel = (value, fallback) => {
  const cleaned = String(value ?? '').trim().slice(0, 60);
  return cleaned || fallback;
};

const DEFAULT_QR_API_URL = 'https://api.qrserver.com/v1/create-qr-code/';

export const ENV = Object.freeze({
  appName: sanitizeLabel(rawEnv.VITE_APP_NAME, 'TindahanPOS'),
  enableExternalQr: parseBoolean(rawEnv.VITE_ENABLE_EXTERNAL_QR, true),
  qrApiBaseUrl: sanitizeHttpsUrl(rawEnv.VITE_QR_API_BASE_URL, DEFAULT_QR_API_URL),
  defaultLowStockThreshold: parsePositiveInt(rawEnv.VITE_DEFAULT_LOW_STOCK_THRESHOLD, 5, 1, 1000),
  storagePrefix: sanitizePrefix(rawEnv.VITE_STORAGE_PREFIX, 'tindahanpos'),
  isDev: Boolean(rawEnv.DEV),
});

/**
 * Build a validated HTTPS QR image URL for a barcode value, or return '' if
 * external QR generation is disabled or the base URL fails validation.
 */
export const buildSafeQrImageUrl = (barcodeValue) => {
  if (!ENV.enableExternalQr) return '';
  const cleaned = String(barcodeValue ?? '').trim();
  if (!cleaned) return '';
  try {
    const url = new URL(ENV.qrApiBaseUrl);
    if (url.protocol !== 'https:') return '';
    url.searchParams.set('size', '180x180');
    url.searchParams.set('margin', '6');
    url.searchParams.set('data', cleaned);
    return url.toString();
  } catch {
    return '';
  }
};
