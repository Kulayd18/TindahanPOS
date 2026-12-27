import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

// ============================================================================
// BACKUP TEXT MODAL (GOOGLE KEEP / MESSENGER RESTORE)
// ============================================================================

export const BackupTextModal = ({ open, darkMode, onClose, onRestore }) => {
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

