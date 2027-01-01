import React from 'react';
import { AlertTriangle } from 'lucide-react';

export const ConfirmModal = ({ config, darkMode, onCancel, onConfirm }) => {
  if (!config) return null;
  const { title, message, confirmLabel = 'Confirm', tone = 'danger' } = config;
  const btnCls =
    tone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-500 text-white'
      : 'bg-emerald-600 hover:bg-emerald-500 text-white';

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className={`animate-pos-pop w-full max-w-sm rounded-3xl border p-5 shadow-2xl space-y-4 ${
          darkMode
            ? 'bg-slate-900 border-slate-800 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              tone === 'danger'
                ? 'bg-rose-500/15 text-rose-500 animate-pos-shake'
                : 'bg-emerald-500/15 text-emerald-500 animate-pos-badge'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-extrabold">{title}</h3>
            <p className={`text-xs mt-1 leading-relaxed ${darkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              {message}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 mt-5">
          <button
            type="button"
            onClick={onCancel}
            className={`py-2.5 rounded-xl text-xs font-bold transition-colors active:scale-95 ${
              darkMode
                ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`py-2.5 rounded-xl text-xs font-extrabold transition-colors active:scale-95 ${btnCls}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};