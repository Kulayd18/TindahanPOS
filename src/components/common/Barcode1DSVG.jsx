import React, { useMemo } from 'react';
import {
  encodeCode39Bits,
  encodeEAN13Bits,
  isValidEAN13,
} from '../../scanner/barcodeEncoders.js';

export const Barcode1DSVG = React.memo(({ value, height = 64 }) => {
  const { bits, label } = useMemo(() => {
    const clean = String(value || '').trim();
    if (isValidEAN13(clean)) {
      return { bits: encodeEAN13Bits(clean), label: clean };
    }
    return { bits: encodeCode39Bits(clean), label: clean };
  }, [value]);

  const bars = useMemo(() => {
    const rects = [];
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] === '1') {
        let j = i;
        while (j < bits.length && bits[j] === '1') j++;
        rects.push({ x: i, w: j - i });
        i = j - 1;
      }
    }
    return rects;
  }, [bits]);

  const quiet = 10;
  const totalWidth = bits.length + quiet * 2;

  return (
    <div className="bg-white rounded-2xl p-3 flex flex-col items-center justify-center border border-slate-200">
      <svg
        viewBox={`0 0 ${totalWidth} ${height}`}
        className="w-full max-w-[260px] h-16"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Barcode ${label}`}
      >
        <rect width={totalWidth} height={height} fill="#FFFFFF" />
        {bars.map((bar, idx) => (
          <rect
            key={idx}
            x={bar.x + quiet}
            y={4}
            width={bar.w}
            height={height - 8}
            fill="#0F172A"
          />
        ))}
      </svg>
      <span className="mt-1.5 text-xs font-mono font-bold tracking-[0.2em] text-slate-800">
        {label || 'NO BARCODE'}
      </span>
    </div>
  );
});

Barcode1DSVG.displayName = 'Barcode1DSVG';
