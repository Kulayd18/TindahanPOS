import { MAX_BACKUP_BYTES } from '../constants/index.js';
import { normalizeProduct } from './product.js';

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Recursively strip prototype-pollution keys from parsed JSON values.
 */
export const sanitizeJsonValue = (value, depth = 0) => {
  if (depth > 12) return null;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item, depth + 1));
  }
  const out = {};
  for (const key of Object.keys(value)) {
    if (DANGEROUS_KEYS.has(key)) continue;
    out[key] = sanitizeJsonValue(value[key], depth + 1);
  }
  return out;
};

export const safeParseJSON = (rawText) => {
  const text = String(rawText ?? '').trim();
  if (!text || text.length > MAX_BACKUP_BYTES) return { ok: false, value: null };
  try {
    const parsed = JSON.parse(text);
    return { ok: true, value: sanitizeJsonValue(parsed) };
  } catch {
    return { ok: false, value: null };
  }
};

export const safeReadJSON = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const { ok, value } = safeParseJSON(raw);
    return ok && value !== null && value !== undefined ? value : fallback;
  } catch {
    return fallback;
  }
};

export const safeReadArray = (key, fallback = []) => {
  const val = safeReadJSON(key, fallback);
  return Array.isArray(val) ? val : fallback;
};

export const safeWriteJSON = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // Storage quota reached or unavailable
    return false;
  }
};

/**
 * Whitelist and type-check settings imported from local backups so unexpected
 * keys or malformed types cannot corrupt app behavior.
 */
export const sanitizeSettings = (raw, fallback) => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = { ...fallback };
  if (typeof raw.storeName === 'string' && raw.storeName.trim()) {
    out.storeName = raw.storeName.trim().slice(0, 60);
  }
  if (raw.lowStockThreshold !== undefined) {
    const n = Number(raw.lowStockThreshold);
    if (Number.isFinite(n)) out.lowStockThreshold = Math.min(1000, Math.max(1, Math.round(n)));
  }
  if (typeof raw.beepEnabled === 'boolean') out.beepEnabled = raw.beepEnabled;
  if (typeof raw.vibrateEnabled === 'boolean') out.vibrateEnabled = raw.vibrateEnabled;
  if (typeof raw.receiptFooter === 'string') {
    out.receiptFooter = raw.receiptFooter.trim().slice(0, 140);
  }
  return out;
};

/**
 * Validate and sanitize a full TindahanPOS JSON backup string before restoring.
 */
export const validateAndSanitizeBackup = (rawText, currentSettings) => {
  const { ok, value: parsed } = safeParseJSON(rawText);
  if (!ok || !parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  // Reject unrelated JSON blobs that carry a different app identifier
  if (parsed.app !== undefined && parsed.app !== 'TindahanPOS') {
    return null;
  }

  const hasValidSection =
    Array.isArray(parsed.products) ||
    Array.isArray(parsed.sales) ||
    Array.isArray(parsed.utangList) ||
    (parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings));

  if (!hasValidSection) return null;

  const result = {};

  if (Array.isArray(parsed.products)) {
    result.products = parsed.products.map(normalizeProduct).filter(Boolean);
  }
  if (Array.isArray(parsed.sales)) {
    result.sales = parsed.sales.filter((s) => s && typeof s === 'object' && !Array.isArray(s));
  }
  if (Array.isArray(parsed.utangList)) {
    result.utangList = parsed.utangList.filter((u) => u && typeof u === 'object' && !Array.isArray(u));
  }
  if (parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)) {
    const cleanSettings = sanitizeSettings(parsed.settings, currentSettings);
    if (cleanSettings) result.settings = cleanSettings;
  }

  return result;
};
