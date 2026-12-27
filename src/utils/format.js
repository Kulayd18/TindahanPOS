import { QTY_PRESETS_MAP } from '../constants/index.js';

// Decimal-safe math (prevents 9.750000000000001 bugs on 1/4, 1/2, 3/4)
export const roundQty = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
export const roundMoney = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const formatQty = (n) => {
  const r = roundQty(n);
  return Number.isInteger(r) ? String(r) : r.toString();
};

// Pure lookup — returns null for regular items so their UI stays untouched
export const getQtyPresets = (product) => {
  const text = `${product?.name || ''} ${product?.category || ''}`.toLowerCase();
  if (/\b(egg|eggs|itlog)\b/.test(text)) return QTY_PRESETS_MAP.egg;
  if (/\b(rice|bigas|sugar|asukal)\b/.test(text)) return QTY_PRESETS_MAP.rice;
  if (/\b(oil|mantika)\b/.test(text)) return QTY_PRESETS_MAP.oil;
  return null;
};

export const formatPHP = (value) => {
  const num = Number(value) || 0;
  return `₱${num.toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const getFutureDateISO = (daysFromNow = 7) => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getLocalDateISO = (daysOffset = 0) => getFutureDateISO(daysOffset);

export const getRecordUtangDate = (record) => {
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

export const isUtangOverdue = (record) => {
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
