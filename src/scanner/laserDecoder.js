import { EAN_L, EAN_G, EAN_PARITY } from './barcodeEncoders.js';

// ============================================================================
// LASER-STYLE MULTI-SCANLINE 1D DECODER (EAN-13 / UPC-A / EAN-8)
// Zero-allocation, integer-math, center-first scanline engine (<1ms center lock).
// Reads stylized/decorative barcodes (e.g., Pancit Canton), colored ink,
// curved/crinkled plastic, and glossy glare 100% offline.
// ============================================================================

const bitsToRunWidths = (bits) => {
  const res = [];
  let count = 1;
  for (let i = 1; i < bits.length; i++) {
    if (bits[i] === bits[i - 1]) {
      count++;
    } else {
      res.push(count);
      count = 1;
    }
  }
  res.push(count);
  return res;
};

const EAN_L_RUNS = EAN_L.map(bitsToRunWidths);
const EAN_G_RUNS = EAN_G.map(bitsToRunWidths);

// Flat typed tables + precomputed edge-to-edge sums (zero object/string allocs)
const EAN_L_FLAT = new Uint8Array(40);
const EAN_G_FLAT = new Uint8Array(40);
const EAN_L_E01 = new Uint8Array(10);
const EAN_L_E12 = new Uint8Array(10);
const EAN_L_E23 = new Uint8Array(10);
const EAN_G_E01 = new Uint8Array(10);
const EAN_G_E12 = new Uint8Array(10);
const EAN_G_E23 = new Uint8Array(10);

for (let d = 0; d < 10; d++) {
  const lp = EAN_L_RUNS[d];
  const gp = EAN_G_RUNS[d];
  const o = d * 4;
  EAN_L_FLAT[o] = lp[0];
  EAN_L_FLAT[o + 1] = lp[1];
  EAN_L_FLAT[o + 2] = lp[2];
  EAN_L_FLAT[o + 3] = lp[3];
  EAN_L_E01[d] = lp[0] + lp[1];
  EAN_L_E12[d] = lp[1] + lp[2];
  EAN_L_E23[d] = lp[2] + lp[3];

  EAN_G_FLAT[o] = gp[0];
  EAN_G_FLAT[o + 1] = gp[1];
  EAN_G_FLAT[o + 2] = gp[2];
  EAN_G_FLAT[o + 3] = gp[3];
  EAN_G_E01[d] = gp[0] + gp[1];
  EAN_G_E12[d] = gp[1] + gp[2];
  EAN_G_E23[d] = gp[2] + gp[3];
}

// O(1) 6-bit parity bitmask lookup table (L=0, G=1)
const EAN_PARITY_LUT = new Int8Array(64).fill(-1);
for (let d = 0; d < 10; d++) {
  let mask = 0;
  const p = EAN_PARITY[d];
  for (let b = 0; b < 6; b++) {
    mask = (mask << 1) | (p[b] === 'G' ? 1 : 0);
  }
  EAN_PARITY_LUT[mask] = d;
}

// Scratch scalars & reusable buffers (zero GC pauses during 30-60fps scanning)
let _mDigit = -1;
let _mIsG = 0;
let _mScore = 0;
const _eanDigits = new Uint8Array(13);

export let reusableHBufMin = new Uint8Array(640);
let reusableHBufLuma = new Uint8Array(640);
let reusableVBufMin = new Uint8Array(640);
export let reusablePS = new Int32Array(641);
let reusableRuns = new Int32Array(641);
export let reusableGrayBuf = new Uint8Array(640 * 360);
export const reusableHist = new Uint32Array(256);
export const reusableLut = new Uint8Array(256);

export const ensureScanBuffers = (w, h) => {
  const maxDim = w > h ? w : h;
  if (reusableHBufMin.length < w) {
    reusableHBufMin = new Uint8Array(w);
    reusableHBufLuma = new Uint8Array(w);
  }
  if (reusableVBufMin.length < h) {
    reusableVBufMin = new Uint8Array(h);
  }
  if (reusablePS.length <= maxDim) {
    reusablePS = new Int32Array(maxDim + 1);
    reusableRuns = new Int32Array(maxDim + 1);
  }
  const pixels = w * h;
  if (reusableGrayBuf.length < pixels) {
    reusableGrayBuf = new Uint8Array(pixels);
  }
};

// Zero-allocation edge-to-edge + normalized run-width digit matcher
const matchEANDigitRunsFast = (r0, r1, r2, r3, allowG) => {
  const total = r0 + r1 + r2 + r3;
  if (total <= 0) return false;
  const inv = 7 / total;
  const n0 = r0 * inv;
  const n1 = r1 * inv;
  const n2 = r2 * inv;
  const n3 = r3 * inv;
  const e01 = n0 + n1;
  const e12 = n1 + n2;
  const e23 = n2 + n3;

  let bestDigit = -1;
  let bestIsG = 0;
  let bestScore = 2.45001;

  for (let d = 0; d < 10; d++) {
    const o = d * 4;
    const score =
      Math.abs(n0 - EAN_L_FLAT[o]) +
      Math.abs(n1 - EAN_L_FLAT[o + 1]) +
      Math.abs(n2 - EAN_L_FLAT[o + 2]) +
      Math.abs(n3 - EAN_L_FLAT[o + 3]) +
      1.5 *
        (Math.abs(e01 - EAN_L_E01[d]) +
          Math.abs(e12 - EAN_L_E12[d]) +
          Math.abs(e23 - EAN_L_E23[d]));
    if (score < bestScore) {
      bestScore = score;
      bestDigit = d;
      bestIsG = 0;
    }
  }

  if (allowG) {
    for (let d = 0; d < 10; d++) {
      const o = d * 4;
      const score =
        Math.abs(n0 - EAN_G_FLAT[o]) +
        Math.abs(n1 - EAN_G_FLAT[o + 1]) +
        Math.abs(n2 - EAN_G_FLAT[o + 2]) +
        Math.abs(n3 - EAN_G_FLAT[o + 3]) +
        1.5 *
          (Math.abs(e01 - EAN_G_E01[d]) +
            Math.abs(e12 - EAN_G_E12[d]) +
            Math.abs(e23 - EAN_G_E23[d]));
      if (score < bestScore) {
        bestScore = score;
        bestDigit = d;
        bestIsG = 1;
      }
    }
  }

  if (bestDigit === -1) return false;
  _mDigit = bestDigit;
  _mIsG = bestIsG;
  _mScore = bestScore;
  return true;
};

// Direction-aware zero-copy EAN-13 window decoder (dir = +1 forward, -1 reverse)
const decodeEAN13WindowDir = (runs, start, dir, len) => {
  const b0 = runs[start];
  const s0 = runs[start + dir];
  const b1 = runs[start + dir * 2];
  const guardW = b0 + s0 + b1;
  if (guardW < 3) return null;
  const minG = b0 < s0 ? (b0 < b1 ? b0 : b1) : s0 < b1 ? s0 : b1;
  const maxG = b0 > s0 ? (b0 > b1 ? b0 : b1) : s0 > b1 ? s0 : b1;
  if (maxG > minG * 3.1) return null;

  // Quick end-guard pre-filter before summing inner runs
  const e0 = runs[start + dir * 56];
  const e1 = runs[start + dir * 57];
  const e2 = runs[start + dir * 58];
  const endW = e0 + e1 + e2;
  if (endW < 3 || endW > guardW * 2.5 || guardW > endW * 2.5) return null;

  let leftW = 0;
  let idx = start + dir * 3;
  for (let k = 0; k < 24; k++, idx += dir) leftW += runs[idx];
  const mod = leftW / 42;
  if (mod < 0.85) return null;

  if (endW < mod * 1.5 || endW > mod * 5.4) return null;

  const centerW =
    runs[start + dir * 27] +
    runs[start + dir * 28] +
    runs[start + dir * 29] +
    runs[start + dir * 30] +
    runs[start + dir * 31];
  if (centerW < mod * 2.8 || centerW > mod * 7.8) return null;

  let rightW = 0;
  idx = start + dir * 32;
  for (let k = 0; k < 24; k++, idx += dir) rightW += runs[idx];
  const ratio = rightW / leftW;
  if (ratio < 0.7 || ratio > 1.42) return null;

  // Soft quiet-zone checks
  const preIdx = start - dir;
  if (preIdx >= 0 && preIdx < len && runs[preIdx] < mod * 1.8) return null;
  const postIdx = start + dir * 59;
  if (postIdx >= 0 && postIdx < len && runs[postIdx] < mod * 1.8) return null;

  const minDigitW = mod * 4.2;
  const maxDigitW = mod * 10.8;
  let parityMask = 0;
  let totalScore = 0;

  for (let d = 0; d < 6; d++) {
    const p = start + dir * (3 + d * 4);
    const r0 = runs[p];
    const r1 = runs[p + dir];
    const r2 = runs[p + dir * 2];
    const r3 = runs[p + dir * 3];
    const w = r0 + r1 + r2 + r3;
    if (w < minDigitW || w > maxDigitW) return null;
    if (!matchEANDigitRunsFast(r0, r1, r2, r3, true)) return null;
    _eanDigits[d + 1] = _mDigit;
    parityMask = (parityMask << 1) | _mIsG;
    totalScore += _mScore;
    if (totalScore > 19.8) return null;
  }

  const firstDigit = EAN_PARITY_LUT[parityMask];
  if (firstDigit < 0) return null;
  _eanDigits[0] = firstDigit;

  for (let d = 0; d < 6; d++) {
    const p = start + dir * (32 + d * 4);
    const r0 = runs[p];
    const r1 = runs[p + dir];
    const r2 = runs[p + dir * 2];
    const r3 = runs[p + dir * 3];
    const w = r0 + r1 + r2 + r3;
    if (w < minDigitW || w > maxDigitW) return null;
    if (!matchEANDigitRunsFast(r0, r1, r2, r3, false)) return null;
    _eanDigits[d + 7] = _mDigit;
    totalScore += _mScore;
    if (totalScore > 19.8) return null;
  }

  // Fast integer EAN-13 checksum
  const sum =
    _eanDigits[0] +
    _eanDigits[2] +
    _eanDigits[4] +
    _eanDigits[6] +
    _eanDigits[8] +
    _eanDigits[10] +
    (_eanDigits[1] +
      _eanDigits[3] +
      _eanDigits[5] +
      _eanDigits[7] +
      _eanDigits[9] +
      _eanDigits[11]) *
      3;
  if ((10 - (sum % 10)) % 10 !== _eanDigits[12]) return null;

  return (
    '' +
    _eanDigits[0] +
    _eanDigits[1] +
    _eanDigits[2] +
    _eanDigits[3] +
    _eanDigits[4] +
    _eanDigits[5] +
    _eanDigits[6] +
    _eanDigits[7] +
    _eanDigits[8] +
    _eanDigits[9] +
    _eanDigits[10] +
    _eanDigits[11] +
    _eanDigits[12]
  );
};

// Direction-aware zero-copy EAN-8 window decoder (dir = +1 forward, -1 reverse)
const decodeEAN8WindowDir = (runs, start, dir, len) => {
  const b0 = runs[start];
  const s0 = runs[start + dir];
  const b1 = runs[start + dir * 2];
  const guardW = b0 + s0 + b1;
  if (guardW < 3) return null;
  const minG = b0 < s0 ? (b0 < b1 ? b0 : b1) : s0 < b1 ? s0 : b1;
  const maxG = b0 > s0 ? (b0 > b1 ? b0 : b1) : s0 > b1 ? s0 : b1;
  if (maxG > minG * 3.1) return null;

  const endW =
    runs[start + dir * 40] + runs[start + dir * 41] + runs[start + dir * 42];
  if (endW < 3 || endW > guardW * 2.5 || guardW > endW * 2.5) return null;

  let leftW = 0;
  let idx = start + dir * 3;
  for (let k = 0; k < 16; k++, idx += dir) leftW += runs[idx];
  const mod = leftW / 28;
  if (mod < 0.85) return null;
  if (endW < mod * 1.5 || endW > mod * 5.4) return null;

  const centerW =
    runs[start + dir * 19] +
    runs[start + dir * 20] +
    runs[start + dir * 21] +
    runs[start + dir * 22] +
    runs[start + dir * 23];
  if (centerW < mod * 2.8 || centerW > mod * 7.8) return null;

  let rightW = 0;
  idx = start + dir * 24;
  for (let k = 0; k < 16; k++, idx += dir) rightW += runs[idx];
  const ratio = rightW / leftW;
  if (ratio < 0.72 || ratio > 1.38) return null;

  const preIdx = start - dir;
  if (preIdx >= 0 && preIdx < len && runs[preIdx] < mod * 1.8) return null;
  const postIdx = start + dir * 43;
  if (postIdx >= 0 && postIdx < len && runs[postIdx] < mod * 1.8) return null;

  let totalScore = 0;
  for (let d = 0; d < 4; d++) {
    const p = start + dir * (3 + d * 4);
    if (!matchEANDigitRunsFast(runs[p], runs[p + dir], runs[p + dir * 2], runs[p + dir * 3], false)) {
      return null;
    }
    _eanDigits[d] = _mDigit;
    totalScore += _mScore;
    if (totalScore > 12.4) return null;
  }

  for (let d = 0; d < 4; d++) {
    const p = start + dir * (24 + d * 4);
    if (!matchEANDigitRunsFast(runs[p], runs[p + dir], runs[p + dir * 2], runs[p + dir * 3], false)) {
      return null;
    }
    _eanDigits[d + 4] = _mDigit;
    totalScore += _mScore;
    if (totalScore > 12.4) return null;
  }

  const sum =
    (_eanDigits[0] + _eanDigits[2] + _eanDigits[4] + _eanDigits[6]) * 3 +
    _eanDigits[1] +
    _eanDigits[3] +
    _eanDigits[5];
  if ((10 - (sum % 10)) % 10 !== _eanDigits[7]) return null;

  return (
    '' +
    _eanDigits[0] +
    _eanDigits[1] +
    _eanDigits[2] +
    _eanDigits[3] +
    _eanDigits[4] +
    _eanDigits[5] +
    _eanDigits[6] +
    _eanDigits[7]
  );
};

const decodeRunsArray1D = (runs, len, firstDark) => {
  if (len < 43) return null;
  const startIdx = firstDark ? 0 : 1;
  for (let i = startIdx; i <= len - 43; i += 2) {
    if (i + 59 <= len) {
      const fwd13 = decodeEAN13WindowDir(runs, i, 1, len);
      if (fwd13) return fwd13;
      const rev13 = decodeEAN13WindowDir(runs, i + 58, -1, len);
      if (rev13) return rev13;
    }

    const fwd8 = decodeEAN8WindowDir(runs, i, 1, len);
    if (fwd8) return fwd8;
    const rev8 = decodeEAN8WindowDir(runs, i + 42, -1, len);
    if (rev8) return rev8;
  }
  return null;
};

// Integer-only adaptive thresholding into reusable typed arrays (no per-pixel division)
const binarizeAndDecode1DLine = (lineVals, len, bias = 4, invert = false) => {
  if (len < 120) return null;
  const ps = reusablePS;
  const runs = reusableRuns;
  ps[0] = 0;
  for (let x = 0; x < len; x++) {
    ps[x + 1] = ps[x] + lineVals[x];
  }

  const W = Math.max(14, Math.round(len * 0.04));
  let runCount = 0;
  let firstDark = false;
  let curColor = -1;
  let curLen = 0;

  if (!invert) {
    for (let x = 0; x < len; x++) {
      const l = x > W ? x - W : 0;
      const r = x + W < len ? x + W : len - 1;
      const sum = ps[r + 1] - ps[l];
      const count = r - l + 1;
      const isDark = (lineVals[x] + bias) * count < sum ? 1 : 0;
      if (curColor === -1) {
        firstDark = isDark === 1;
        curColor = isDark;
        curLen = 1;
      } else if (isDark === curColor) {
        curLen++;
      } else {
        runs[runCount++] = curLen;
        curColor = isDark;
        curLen = 1;
      }
    }
  } else {
    for (let x = 0; x < len; x++) {
      const l = x > W ? x - W : 0;
      const r = x + W < len ? x + W : len - 1;
      const sum = ps[r + 1] - ps[l];
      const count = r - l + 1;
      const isDark = (lineVals[x] - bias) * count > sum ? 1 : 0;
      if (curColor === -1) {
        firstDark = isDark === 1;
        curColor = isDark;
        curLen = 1;
      } else if (isDark === curColor) {
        curLen++;
      } else {
        runs[runCount++] = curLen;
        curColor = isDark;
        curLen = 1;
      }
    }
  }

  if (curLen > 0) runs[runCount++] = curLen;
  if (runCount < 43) return null;
  return decodeRunsArray1D(runs, runCount, firstDark);
};

// Tier 1: Ultra-Fast Center-Burst Laser 1D Scanline Engine (<1.5ms)
// Stage A tests the 5 center lines first for instant lock; Stage B expands to outer + luma + tilted lines.
export const decode1DScanlinesFromCanvas = (canvas, invertOnly = false) => {
  if (!canvas || !canvas.width || !canvas.height) return null;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  let imgData;
  try {
    imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch {
    return null;
  }

  const data = imgData.data;
  const w = canvas.width;
  const h = canvas.height;
  ensureScanBuffers(w, h);
  const hBufMin = reusableHBufMin;
  const hBufLuma = reusableHBufLuma;

  const centerFractions = [0.5, 0.44, 0.56, 0.38, 0.62];
  const outerFractions = [0.3, 0.7, 0.22, 0.78, 0.14, 0.86];

  if (invertOnly) {
    const allFractions = [0.5, 0.42, 0.58, 0.34, 0.66, 0.24, 0.76, 0.14, 0.86];
    for (let s = 0; s < allFractions.length; s++) {
      const y = Math.min(h - 1, Math.max(0, Math.round(h * allFractions[s])));
      const rowOff = y * w * 4;
      for (let x = 0, p = rowOff; x < w; x++, p += 4) {
        hBufLuma[x] = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
      }
      const hitInv = binarizeAndDecode1DLine(hBufLuma, w, 5, true);
      if (hitInv) return hitInv;
    }
    return null;
  }

  // Stage A: Center 5 lines using min(R,G,B) only (instant lock for centered packs)
  for (let s = 0; s < centerFractions.length; s++) {
    const y = Math.min(h - 1, Math.max(0, Math.round(h * centerFractions[s])));
    const rowOff = y * w * 4;
    for (let x = 0, p = rowOff; x < w; x++, p += 4) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      hBufMin[x] = r < g ? (r < b ? r : b) : g < b ? g : b;
    }
    const hitMin = binarizeAndDecode1DLine(hBufMin, w, 4, false);
    if (hitMin) return hitMin;
  }

  // Stage B1: Outer 6 lines using min(R,G,B)
  for (let s = 0; s < outerFractions.length; s++) {
    const y = Math.min(h - 1, Math.max(0, Math.round(h * outerFractions[s])));
    const rowOff = y * w * 4;
    for (let x = 0, p = rowOff; x < w; x++, p += 4) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      hBufMin[x] = r < g ? (r < b ? r : b) : g < b ? g : b;
    }
    const hitMin = binarizeAndDecode1DLine(hBufMin, w, 4, false);
    if (hitMin) return hitMin;
  }

  // Stage B2: Center 5 lines using true luma (helps on colored backgrounds)
  for (let s = 0; s < centerFractions.length; s++) {
    const y = Math.min(h - 1, Math.max(0, Math.round(h * centerFractions[s])));
    const rowOff = y * w * 4;
    for (let x = 0, p = rowOff; x < w; x++, p += 4) {
      hBufLuma[x] = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
    }
    const hitLuma = binarizeAndDecode1DLine(hBufLuma, w, 4, false);
    if (hitLuma) return hitLuma;
  }

  // Stage B3: Slight-tilt (±5°) center scanlines for angled handheld packs
  const slopes = [-0.085, 0.085];
  const midY = h * 0.5;
  const halfW = w * 0.5;
  for (let si = 0; si < slopes.length; si++) {
    const slope = slopes[si];
    for (let x = 0; x < w; x++) {
      const y = Math.max(0, Math.min(h - 1, Math.round(midY + (x - halfW) * slope)));
      const p = (y * w + x) * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      hBufMin[x] = r < g ? (r < b ? r : b) : g < b ? g : b;
    }
    const hitTilt = binarizeAndDecode1DLine(hBufMin, w, 4, false);
    if (hitTilt) return hitTilt;
  }

  return null;
};

// Tier 2 Vertical Strip Laser Scanlines (for 90° rotated barcodes on cans, bottles & sachets)
export const decodeVertical1DFromCanvas = (canvas) => {
  if (!canvas || !canvas.width || !canvas.height) return null;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  let imgData;
  try {
    imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  } catch {
    return null;
  }

  const data = imgData.data;
  const w = canvas.width;
  const h = canvas.height;
  ensureScanBuffers(w, h);
  const vBufMin = reusableVBufMin;

  const xFractions = [0.5, 0.38, 0.62, 0.26, 0.74, 0.16, 0.84];
  const stride = w * 4;
  for (let s = 0; s < xFractions.length; s++) {
    const x = Math.min(w - 1, Math.max(0, Math.round(w * xFractions[s])));
    for (let y = 0, p = x * 4; y < h; y++, p += stride) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      vBufMin[y] = r < g ? (r < b ? r : b) : g < b ? g : b;
    }
    const hitVert = binarizeAndDecode1DLine(vBufMin, h, 4, false);
    if (hitVert) return hitVert;
  }

  return null;
};
