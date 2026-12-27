import { ALL_NATIVE_FORMATS, FAST_NATIVE_FORMATS } from '../constants/index.js';
import {
  ensureScanBuffers,
  reusableGrayBuf,
  reusableHBufMin,
  reusableHist,
  reusableLut,
  reusablePS,
} from './laserDecoder.js';

// ============================================================================
// HYBRID MULTI-PASS BARCODE SCANNER ENGINE
// Security fix: Uses the locally bundled `html5-qrcode` npm package instead of
// injecting an unverified external <script src="https://unpkg.com/..."> tag.
// ============================================================================

let cachedFastNativeDetector = null;
let cachedFastNativeChecked = false;
let cachedNativeDetector = null;
let cachedNativeDetectorChecked = false;

export const getFastNativeBarcodeDetector = async () => {
  if (cachedFastNativeChecked) return cachedFastNativeDetector;
  cachedFastNativeChecked = true;
  try {
    if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
      return null;
    }
    let formatsToUse = FAST_NATIVE_FORMATS;
    if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
      const supported = await window.BarcodeDetector.getSupportedFormats();
      if (Array.isArray(supported) && supported.length > 0) {
        const intersect = FAST_NATIVE_FORMATS.filter((f) => supported.includes(f));
        formatsToUse = intersect.length > 0 ? intersect : supported;
      }
    }
    cachedFastNativeDetector = new window.BarcodeDetector({ formats: formatsToUse });
    return cachedFastNativeDetector;
  } catch {
    return null;
  }
};

export const getNativeBarcodeDetector = async () => {
  // Also pre-warm the fast retail detector in parallel
  getFastNativeBarcodeDetector().catch(() => {});
  if (cachedNativeDetectorChecked) return cachedNativeDetector;
  cachedNativeDetectorChecked = true;
  try {
    if (typeof window === 'undefined' || !('BarcodeDetector' in window)) {
      return null;
    }
    let formatsToUse = ALL_NATIVE_FORMATS;
    if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
      const supported = await window.BarcodeDetector.getSupportedFormats();
      if (Array.isArray(supported) && supported.length > 0) {
        const intersect = ALL_NATIVE_FORMATS.filter((f) => supported.includes(f));
        formatsToUse = intersect.length > 0 ? intersect : supported;
      }
    }
    cachedNativeDetector = new window.BarcodeDetector({ formats: formatsToUse });
    return cachedNativeDetector;
  } catch {
    try {
      cachedNativeDetector = new window.BarcodeDetector();
      return cachedNativeDetector;
    } catch {
      return null;
    }
  }
};

let html5QrcodeModulePromise = null;
let cachedHtml5QrcodeModule = null;
let sharedZxingAuxInstance = null;

/**
 * Lazily import the locally bundled `html5-qrcode` package (100% offline, zero CDN).
 */
export const loadHtml5Qrcode = async () => {
  if (cachedHtml5QrcodeModule) return cachedHtml5QrcodeModule;
  if (!html5QrcodeModulePromise) {
    html5QrcodeModulePromise = import('html5-qrcode')
      .then((mod) => {
        cachedHtml5QrcodeModule = mod;
        return mod;
      })
      .catch(() => {
        html5QrcodeModulePromise = null;
        return null;
      });
  }
  return html5QrcodeModulePromise;
};

export const getAllHtml5QrcodeFormats = (mod = cachedHtml5QrcodeModule) => {
  const F = mod?.Html5QrcodeSupportedFormats;
  if (!F) return undefined;
  return [
    F.QR_CODE,
    F.AZTEC,
    F.CODABAR,
    F.CODE_39,
    F.CODE_93,
    F.CODE_128,
    F.DATA_MATRIX,
    F.MAXICODE,
    F.ITF,
    F.EAN_13,
    F.EAN_8,
    F.PDF_417,
    F.RSS_14,
    F.RSS_EXPANDED,
    F.UPC_A,
    F.UPC_E,
    F.UPC_EAN_EXTENSION,
  ].filter((v) => v !== undefined);
};

export const getSharedZxingAux = async () => {
  if (sharedZxingAuxInstance) return sharedZxingAuxInstance;
  const mod = await loadHtml5Qrcode();
  const H5 = mod?.Html5Qrcode;
  if (H5 && typeof document !== 'undefined' && document.getElementById('zxing-aux-node')) {
    try {
      sharedZxingAuxInstance = new H5('zxing-aux-node', {
        formatsToSupport: getAllHtml5QrcodeFormats(mod),
        verbose: false,
      });
    } catch {
      sharedZxingAuxInstance = null;
    }
  }
  return sharedZxingAuxInstance;
};

// Apply autofocus, continuous exposure, and center metering concurrently (non-blocking)
export const applyCameraEnhancements = async (track) => {
  const fallbackCaps = { torchSupported: false, zoomSupported: false, minZoom: 1, maxZoom: 1 };
  if (!track || typeof track.getCapabilities !== 'function') return fallbackCaps;
  let caps = {};
  try {
    caps = track.getCapabilities() || {};
  } catch {
    return fallbackCaps;
  }

  const independentConstraints = [
    caps.focusMode && Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')
      ? { advanced: [{ focusMode: 'continuous' }] }
      : null,
    caps.exposureMode && Array.isArray(caps.exposureMode) && caps.exposureMode.includes('continuous')
      ? { advanced: [{ exposureMode: 'continuous' }] }
      : null,
    caps.whiteBalanceMode &&
    Array.isArray(caps.whiteBalanceMode) &&
    caps.whiteBalanceMode.includes('continuous')
      ? { advanced: [{ whiteBalanceMode: 'continuous' }] }
      : null,
    caps.pointsOfInterest
      ? { advanced: [{ pointsOfInterest: [{ x: 0.5, y: 0.5 }] }] }
      : null,
  ].filter(Boolean);

  if (independentConstraints.length > 0) {
    await Promise.allSettled(independentConstraints.map((c) => track.applyConstraints(c)));
  }

  const hasZoom = Boolean(
    caps.zoom && typeof caps.zoom === 'object' && Number(caps.zoom.max) > 1
  );

  return {
    torchSupported: Boolean(caps.torch),
    zoomSupported: hasZoom,
    minZoom: hasZoom ? Math.max(1, Number(caps.zoom.min) || 1) : 1,
    maxZoom: hasZoom ? Math.min(3, Number(caps.zoom.max) || 1) : 1,
  };
};

// Tap-to-refocus nudge without restarting the camera stream
export const nudgeCameraFocus = async (track) => {
  if (!track || typeof track.getCapabilities !== 'function') return;
  try {
    const caps = track.getCapabilities() || {};
    if (caps.focusMode && Array.isArray(caps.focusMode)) {
      if (caps.focusMode.includes('single-shot')) {
        await track.applyConstraints({ advanced: [{ focusMode: 'single-shot' }] });
      }
      if (caps.focusMode.includes('continuous')) {
        setTimeout(() => {
          track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
        }, 250);
      }
    } else if (caps.pointsOfInterest) {
      await track.applyConstraints({ advanced: [{ pointsOfInterest: [{ x: 0.5, y: 0.5 }] }] });
    }
  } catch {
    // Ignore unsupported focus nudge
  }
};

// Frame-synced camera loop helpers (requestVideoFrameCallback with rAF fallback)
export const scheduleVideoFrame = (video, cb) => {
  if (video && typeof video.requestVideoFrameCallback === 'function') {
    const id = video.requestVideoFrameCallback((now) => cb(now));
    return { type: 'vfc', id };
  }
  const id = requestAnimationFrame((now) => cb(now));
  return { type: 'raf', id };
};

export const cancelVideoFrame = (video, handle) => {
  if (!handle) return;
  try {
    if (handle.type === 'vfc' && video && typeof video.cancelVideoFrameCallback === 'function') {
      video.cancelVideoFrameCallback(handle.id);
    } else if (handle.type === 'raf') {
      cancelAnimationFrame(handle.id);
    }
  } catch {
    // Ignore cancel errors
  }
};

// Crisp tight ROI extractor for Tier 1 Laser-Style 1D Engine (max 640px wide = ~40% faster DMA)
export const extractLaserROICanvas = (video, targetCanvas) => {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const canvas = targetCanvas || document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const cropW = Math.round(vw * 0.84);
  const cropH = Math.round(vh * 0.44);
  const sx = Math.round((vw - cropW) / 2);
  const sy = Math.round((vh - cropH) / 2);
  const scale = Math.min(1, 640 / Math.max(cropW, cropH));
  const dw = Math.max(1, Math.round(cropW * scale));
  const dh = Math.max(1, Math.round(cropH * scale));
  if (canvas.width !== dw) canvas.width = dw;
  if (canvas.height !== dh) canvas.height = dh;
  ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, dw, dh);
  return canvas;
};

// High-Detail ROI Crop + Color-Aware Night/Tricky-Packaging Multi-Pass (max 640px, zero-alloc)
export const createProcessedCanvas = (video, passIndex, targetCanvas) => {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const canvas = targetCanvas || document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  // Pass 2: Min-RGB Color-Ink Booster + Night Luminance Auto-Contrast + Gamma Lift
  // Pass 3: Inverted Dark-Pack ROI (white/light bars printed on dark/glossy wrappers)
  if (passIndex === 2 || passIndex === 3) {
    const cropW = Math.round(vw * 0.84);
    const cropH = Math.round(vh * 0.46);
    const sx = Math.round((vw - cropW) / 2);
    const sy = Math.round((vh - cropH) / 2);
    const scale = Math.min(1, 640 / Math.max(cropW, cropH));
    const dw = Math.max(1, Math.round(cropW * scale));
    const dh = Math.max(1, Math.round(cropH * scale));
    if (canvas.width !== dw) canvas.width = dw;
    if (canvas.height !== dh) canvas.height = dh;
    ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, dw, dh);
    try {
      const img = ctx.getImageData(0, 0, dw, dh);
      const data = img.data;
      const pixelCount = dw * dh;
      ensureScanBuffers(dw, dh);
      const grayBuf = reusableGrayBuf;
      reusableHist.fill(0);

      let lumaSum = 0;
      let histSamples = 0;
      const useMinRGB = passIndex === 2;

      for (let p = 0, i = 0; p < pixelCount; p++, i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const val = useMinRGB
          ? r < g
            ? r < b
              ? r
              : b
            : g < b
            ? g
            : b
          : (r * 77 + g * 150 + b * 29) >> 8;
        grayBuf[p] = val;
        if ((p & 1) === 0) {
          reusableHist[val]++;
          lumaSum += val;
          histSamples++;
        }
      }

      const avgLuma = lumaSum / Math.max(1, histSamples);
      const isLowLight = avgLuma < 105;

      let lowCut = 0;
      let highCut = 255;
      let acc = 0;
      const lowTarget = histSamples * 0.03;
      const highTarget = histSamples * 0.97;
      for (let v = 0; v < 256; v++) {
        acc += reusableHist[v];
        if (acc >= lowTarget && lowCut === 0) lowCut = v;
        if (acc >= highTarget) {
          highCut = v;
          break;
        }
      }

      const range = Math.max(18, highCut - lowCut);
      const invert = passIndex === 3;
      const gammaInv = isLowLight ? 0.68 : 1.0;

      for (let v = 0; v < 256; v++) {
        let norm = (v - lowCut) / range;
        if (norm < 0) norm = 0;
        else if (norm > 1) norm = 1;
        if (isLowLight) norm = Math.pow(norm, gammaInv);
        const out = Math.round(norm * 255);
        reusableLut[v] = invert ? 255 - out : out;
      }

      for (let p = 0, i = 0; p < pixelCount; p++, i += 4) {
        const out = reusableLut[grayBuf[p]];
        data[i] = out;
        data[i + 1] = out;
        data[i + 2] = out;
      }
      ctx.putImageData(img, 0, 0);
    } catch {
      return canvas;
    }
    return canvas;
  }

  // Pass 4: 90-degree Rotated Vertical ROI (full 640px width for vertical bottles & sachets)
  if (passIndex === 4) {
    const cropW = Math.round(vw * 0.52);
    const cropH = Math.round(vh * 0.86);
    const sx = Math.round((vw - cropW) / 2);
    const sy = Math.round((vh - cropH) / 2);
    const scale = Math.min(1, 640 / Math.max(cropW, cropH));
    const dw = Math.max(1, Math.round(cropW * scale));
    const dh = Math.max(1, Math.round(cropH * scale));
    if (canvas.width !== dh) canvas.width = dh;
    if (canvas.height !== dw) canvas.height = dw;
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(video, sx, sy, cropW, cropH, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    return canvas;
  }

  // Pass 5: Integer-Only Local Adaptive Binarized ROI (slices through glossy glare & crinkled foil)
  if (passIndex === 5) {
    const cropW = Math.round(vw * 0.84);
    const cropH = Math.round(vh * 0.44);
    const sx = Math.round((vw - cropW) / 2);
    const sy = Math.round((vh - cropH) / 2);
    const scale = Math.min(1, 600 / Math.max(cropW, cropH));
    const dw = Math.max(1, Math.round(cropW * scale));
    const dh = Math.max(1, Math.round(cropH * scale));
    if (canvas.width !== dw) canvas.width = dw;
    if (canvas.height !== dh) canvas.height = dh;
    ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, dw, dh);
    try {
      const img = ctx.getImageData(0, 0, dw, dh);
      const data = img.data;
      ensureScanBuffers(dw, dh);
      const win = Math.max(14, Math.round(dw * 0.04));
      const rowVals = reusableHBufMin;
      const ps = reusablePS;

      for (let y = 0; y < dh; y++) {
        const rowOff = y * dw * 4;
        ps[0] = 0;
        for (let x = 0, p = rowOff; x < dw; x++, p += 4) {
          const r = data[p];
          const g = data[p + 1];
          const b = data[p + 2];
          const mv = r < g ? (r < b ? r : b) : g < b ? g : b;
          rowVals[x] = mv;
          ps[x + 1] = ps[x] + mv;
        }
        for (let x = 0, p = rowOff; x < dw; x++, p += 4) {
          const l = x > win ? x - win : 0;
          const r = x + win < dw ? x + win : dw - 1;
          const out = (rowVals[x] + 5) * (r - l + 1) < ps[r + 1] - ps[l] ? 0 : 255;
          data[p] = out;
          data[p + 1] = out;
          data[p + 2] = out;
        }
      }
      ctx.putImageData(img, 0, 0);
    } catch {
      return canvas;
    }
    return canvas;
  }

  return null;
};

// Fast non-blocking ZXing frame decode (compact JPEG avoids slow PNG stalls)
export const decodeCanvasWithZXing = (sourceCanvas, zxingInstance) => {
  if (!sourceCanvas || !zxingInstance || typeof sourceCanvas.toBlob !== 'function') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      sourceCanvas.toBlob(
        async (blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          try {
            const file = new File([blob], 'frame.jpg', { type: 'image/jpeg' });
            const text = await zxingInstance.scanFile(file, false);
            resolve(text || null);
          } catch {
            resolve(null);
          }
        },
        'image/jpeg',
        0.78
      );
    } catch {
      resolve(null);
    }
  });
};
