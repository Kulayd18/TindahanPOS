import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const Pagination = ({
  page,
  totalItems,
  pageSize = 10,
  onPageChange,
  darkMode,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  const btnCls = `px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1 border active:scale-95 disabled:opacity-40 transition-colors ${
    darkMode
      ? 'bg-slate-800 border-slate-700 text-slate-200'
      : 'bg-white border-slate-200 text-slate-700'
  }`;

  return (
    <div className="flex items-center justify-between gap-2 pt-2">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(Math.max(1, page - 1))}
        className={btnCls}
      >
        <ChevronLeft className="w-3.5 h-3.5" /> Prev
      </button>

      <div className="text-center">
        <p className="text-[11px] font-black">
          Page {page} of {totalPages}
        </p>
        <p className={`text-[10px] font-semibold ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>
          {start}–{end} of {totalItems}
        </p>
      </div>

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(Math.min(totalPages, page + 1))}
        className={btnCls}
      >
        Next <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};