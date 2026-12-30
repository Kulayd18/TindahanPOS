import React from 'react';
import { BookOpen, Copy, Download, Moon, Sun, Upload, Vibrate, Volume2, VolumeX } from 'lucide-react';
import { STARTER_PRODUCTS } from '../../constants/sampleData.js';

export const SettingsTab = ({
  cardCls,
  darkMode,
  handleCopyBackupText,
  handleExportJSON,
  importFileRef,
  inputCls,
  sales,
  setCart,
  setConfirmState,
  setDarkMode,
  setProducts,
  setSales,
  setSettings,
  setShowBackupPasteModal,
  setUtangList,
  settings,
  showToast,
  subTextCls,

  // pin & backup
  pinConfig,
  isOwnerAllowed = true,
  backupInfo,
  onRequestPinSetup,
  onRequestPinUnlock,
  onRequestPinDisable,
  onLockBantayMode,
  onExportBackupFile,
  onImportBackupFile,
}) => (
  <div className="space-y-3.5">
    {/* Owner Controls & Safety */}
    <div className={`rounded-3xl border p-4 space-y-3.5 ${cardCls}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-black uppercase tracking-wider text-emerald-500">
            Owner Controls & Safety
          </h2>
          <p className={`text-[11px] ${subTextCls}`}>
            Optional Bantay PIN lock & offline JSON backup
          </p>
        </div>
        {pinConfig?.enabled && (
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${
              isOwnerAllowed
                ? 'bg-emerald-500/15 text-emerald-500'
                : 'bg-amber-500/15 text-amber-500'
            }`}
          >
            {isOwnerAllowed ? '🔓 Owner' : '🔒 Bantay Mode'}
          </span>
        )}
      </div>

      {/* 1. 7-Day Backup Reminder + One-Tap Export/Import */}
      <div
        className={`rounded-2xl border p-3 space-y-2.5 ${
          backupInfo?.isOverdue
            ? 'border-amber-500/40 bg-amber-500/10'
            : 'border-emerald-500/30 bg-emerald-500/10'
        }`}
      >
        <div>
          <div className="text-xs font-black">
            {backupInfo?.isOverdue ? '⚠ Backup Recommended' : '✓ Store Backup Up to Date'}
          </div>
          <div className="text-[11px] opacity-80">
            Last backup: <strong>{backupInfo?.label || 'Never backed up'}</strong>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExportBackupFile}
            className="rounded-xl bg-emerald-600 py-2 px-3 text-xs font-black text-white active:scale-95"
          >
            Export .JSON
          </button>

          {isOwnerAllowed ? (
            <label
              className={`cursor-pointer rounded-xl border py-2 px-3 text-center text-xs font-extrabold active:scale-95 ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-slate-200'
                  : 'bg-slate-100 border-slate-200 text-slate-800'
              }`}
            >
              Import .JSON
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportBackupFile(file);
                  e.target.value = '';
                }}
              />
            </label>
          ) : (
            <button
              type="button"
              onClick={onRequestPinUnlock}
              className="rounded-xl border border-amber-500/40 py-2 px-3 text-xs font-bold text-amber-500 active:scale-95"
            >
              🔒 Unlock to Import
            </button>
          )}
        </div>
      </div>

      {/* 2. Optional Owner PIN Toggle (OFF by default) */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div>
          <div className="text-xs font-black">Owner PIN Lock (Bantay Mode)</div>
          <div className={`text-[11px] ${subTextCls}`}>
            {pinConfig?.enabled
              ? 'Protects Analytics, Cost Prices, Deletes & Settings'
              : 'Off — full access without password'}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (pinConfig?.enabled) onRequestPinDisable();
            else onRequestPinSetup();
          }}
          className={`relative h-7 w-12 shrink-0 rounded-full transition ${
            pinConfig?.enabled ? 'bg-emerald-600' : 'bg-slate-400/50'
          }`}
          aria-label="Toggle Owner PIN Lock"
        >
          <span
            className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${
              pinConfig?.enabled ? 'left-6' : 'left-1'
            }`}
          />
        </button>
      </div>

      {/* Action Buttons When PIN Is Enabled */}
      {pinConfig?.enabled && (
        <div className="flex gap-2 pt-1">
          {isOwnerAllowed ? (
            <>
              <button
                type="button"
                onClick={onLockBantayMode}
                className="flex-1 rounded-xl bg-amber-500 py-2 text-xs font-black text-slate-950 active:scale-95"
              >
                🔒 Lock Now (Bantay Mode)
              </button>
              <button
                type="button"
                onClick={onRequestPinSetup}
                className={`rounded-xl border px-3 py-2 text-xs font-extrabold active:scale-95 ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-slate-200'
                    : 'bg-slate-100 border-slate-200 text-slate-800'
                }`}
              >
                Change PIN
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onRequestPinUnlock}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-black text-white active:scale-95"
            >
              🔓 Enter Owner PIN to Unlock Settings
            </button>
          )}
        </div>
      )}
    </div>

    {/* Store Profile */}
    <div className={`rounded-3xl border p-4 space-y-3 ${cardCls}`}>
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-black uppercase tracking-wider text-emerald-500">
          Store Profile
        </h2>
        {!isOwnerAllowed && (
          <span className="text-[10px] font-bold text-amber-500">🔒 Read-only</span>
        )}
      </div>
      <div>
        <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
          Store Name
        </label>
        <input
          type="text"
          disabled={!isOwnerAllowed}
          value={settings.storeName}
          onChange={(e) => setSettings((s) => ({ ...s, storeName: e.target.value }))}
          className={`w-full border rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60 ${inputCls}`}
        />
      </div>
      <div>
        <label className={`text-[11px] font-bold block mb-1 ${subTextCls}`}>
          Receipt Footer Message
        </label>
        <input
          type="text"
          disabled={!isOwnerAllowed}
          value={settings.receiptFooter}
          onChange={(e) => setSettings((s) => ({ ...s, receiptFooter: e.target.value }))}
          className={`w-full border rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60 ${inputCls}`}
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
          disabled={!isOwnerAllowed}
          value={settings.lowStockThreshold}
          onChange={(e) =>
            setSettings((s) => ({
              ...s,
              lowStockThreshold: Math.max(1, parseInt(e.target.value, 10) || 1),
            }))
          }
          className={`w-full border rounded-xl px-3 py-2 text-xs font-black focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-60 ${inputCls}`}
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
          onClick={() =>
            isOwnerAllowed ? setShowBackupPasteModal(true) : onRequestPinUnlock?.()
          }
          className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border active:scale-95 ${
            darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-800'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" /> {isOwnerAllowed ? 'Paste Text' : '🔒 Paste'}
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
          onClick={() =>
            isOwnerAllowed ? importFileRef.current?.click() : onRequestPinUnlock?.()
          }
          className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 border active:scale-95 ${
            darkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-slate-100 border-slate-200 text-slate-800'
          }`}
        >
          <Upload className="w-3.5 h-3.5" /> {isOwnerAllowed ? 'Import JSON' : '🔒 Import'}
        </button>
      </div>
    </div>

    {/* Danger Zone — Owner Only */}
    {isOwnerAllowed && (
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
    )}

    <p className={`text-center text-[10px] font-semibold pb-2 ${subTextCls}`}>
      TindahanPOS v2.4.3 • 100% Offline-First Sari-Sari Store POS
    </p>
  </div>
);