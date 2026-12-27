const PIN_CONFIG_KEY = 'tindahanpos_pin_config_v1';
const LAST_BACKUP_KEY = 'tindahanpos_last_backup_v1';
const BACKUP_REMINDER_DAYS = 7;

export const DEFAULT_PIN_CONFIG = {
  enabled: false,
  pin: '',
  recoveryQuestion: '',
  recoveryAnswer: '',
};

export const PRESET_RECOVERY_QUESTIONS = [
  "What is your mother's maiden name?",
  "What was your first pet's name?",
  'What is your favorite food?',
  'What barangay were you born in?',
  'What is your store nickname?',
];

const normalizeAnswer = (text) =>
  String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

export function loadPinConfig() {
  try {
    const raw = localStorage.getItem(PIN_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_PIN_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed.enabled && parsed.pin),
      pin: String(parsed.pin || ''),
      recoveryQuestion: String(parsed.recoveryQuestion || ''),
      recoveryAnswer: String(parsed.recoveryAnswer || ''),
    };
  } catch {
    return { ...DEFAULT_PIN_CONFIG };
  }
}

export function savePinConfig(config) {
  const clean = {
    enabled: Boolean(config.enabled && config.pin),
    pin: String(config.pin || '').trim(),
    recoveryQuestion: String(config.recoveryQuestion || '').trim(),
    recoveryAnswer: normalizeAnswer(config.recoveryAnswer),
  };
  localStorage.setItem(PIN_CONFIG_KEY, JSON.stringify(clean));
  return clean;
}

export function verifyPin(inputPin, config) {
  return String(inputPin || '').trim() === String(config?.pin || '');
}

export function verifyRecoveryAnswer(inputAnswer, config) {
  if (!config?.recoveryAnswer) return false;
  return normalizeAnswer(inputAnswer) === normalizeAnswer(config.recoveryAnswer);
}

// --- 7-Day Backup Reminder Helpers ---

export function getLastBackupInfo() {
  const raw = localStorage.getItem(LAST_BACKUP_KEY);
  if (!raw) {
    return {
      lastBackupAt: null,
      daysSince: null,
      isOverdue: true,
      label: 'Never backed up',
    };
  }

  const ts = Number(raw);
  if (!Number.isFinite(ts) || ts <= 0) {
    return {
      lastBackupAt: null,
      daysSince: null,
      isOverdue: true,
      label: 'Never backed up',
    };
  }

  const diffMs = Math.max(0, Date.now() - ts);
  const daysSince = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const isOverdue = daysSince >= BACKUP_REMINDER_DAYS;

  let label = 'Today';
  if (daysSince === 1) label = '1 day ago';
  else if (daysSince > 1) label = `${daysSince} days ago`;

  return { lastBackupAt: ts, daysSince, isOverdue, label };
}

export function markBackupDone() {
  localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()));
  return getLastBackupInfo();
}

// --- One-Tap JSON Export & Import ---

export function buildBackupPayload() {
  const data = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    // Grab all TindahanPOS keys except the backup timestamp itself
    if (key && key.toLowerCase().includes('tindahanpos') && key !== LAST_BACKUP_KEY) {
      data[key] = localStorage.getItem(key);
    }
  }
  return {
    app: 'TindahanPOS',
    exportedAt: new Date().toISOString(),
    keyCount: Object.keys(data).length,
    data,
  };
}

export async function exportBackupJsonFile() {
  const payload = buildBackupPayload();
  const jsonText = JSON.stringify(payload, null, 2);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `tindahanpos-backup-${dateStamp}.json`;
  const blob = new Blob([jsonText], { type: 'application/json' });

  // 1. Try native Share Sheet first (best on Android phones/APKs)
  try {
    const file = new File([blob], filename, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: 'TindahanPOS Backup',
        text: `Store backup (${dateStamp})`,
        files: [file],
      });
      return { ok: true, method: 'share', filename, backupInfo: markBackupDone() };
    }
  } catch (err) {
    // If user cancelled the share sheet, don't force download
    if (err?.name === 'AbortError') {
      return { ok: false, cancelled: true };
    }
  }

  // 2. Fallback: Direct file download
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  return { ok: true, method: 'download', filename, backupInfo: markBackupDone() };
}

export async function importBackupJsonFile(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);

  if (!parsed || parsed.app !== 'TindahanPOS' || typeof parsed.data !== 'object') {
    throw new Error('Invalid TindahanPOS backup file.');
  }

  const entries = Object.entries(parsed.data);
  if (entries.length === 0) {
    throw new Error('Backup file is empty.');
  }

  for (const [key, value] of entries) {
    if (typeof value === 'string') {
      localStorage.setItem(key, value);
    }
  }

  markBackupDone();
  return { restoredKeys: entries.length };
}