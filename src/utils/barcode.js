// Barcode normalization, AIM prefix strip, UPC-E expansion, and EAN add-on matching
export const normalizeBarcode = (raw) => {
  if (!raw) return '';
  let code = String(raw).trim();
  // Strip AIM symbology identifier prefixes like ]E0, ]C1, ]e0, ]Q1
  code = code.replace(/^\][A-Za-z][0-9]/, '');
  // Remove invisible control chars & whitespace
  code = code.replace(/[\x00-\x1F\x7F\s]+/g, '');
  return code;
};

export const expandUpcE = (upce) => {
  const digits = String(upce).replace(/\D/g, '');
  if (digits.length !== 8 && digits.length !== 7 && digits.length !== 6) return null;
  let core = digits;
  let numSystem = '0';
  let checkDigit = '';
  if (digits.length === 8) {
    numSystem = digits[0];
    core = digits.slice(1, 7);
    checkDigit = digits[7];
  } else if (digits.length === 7) {
    core = digits.slice(0, 6);
    checkDigit = digits[6];
  }
  const last = core[5];
  let expanded = '';
  if (last === '0' || last === '1' || last === '2') {
    expanded = `${numSystem}${core.slice(0, 2)}${last}0000${core.slice(2, 5)}`;
  } else if (last === '3') {
    expanded = `${numSystem}${core.slice(0, 3)}00000${core.slice(3, 5)}`;
  } else if (last === '4') {
    expanded = `${numSystem}${core.slice(0, 4)}00000${core[4]}`;
  } else {
    expanded = `${numSystem}${core.slice(0, 5)}0000${last}`;
  }
  if (!checkDigit) {
    let sum = 0;
    for (let i = 0; i < 11; i++) {
      sum += Number(expanded[i]) * (i % 2 === 0 ? 3 : 1);
    }
    checkDigit = String((10 - (sum % 10)) % 10);
  }
  return `${expanded}${checkDigit}`;
};

export const getBarcodeCandidates = (raw) => {
  const norm = normalizeBarcode(raw);
  if (!norm) return [];
  const set = new Set([norm, norm.toUpperCase()]);
  const digitsOnly = norm.replace(/\D/g, '');
  if (digitsOnly) {
    set.add(digitsOnly);
    // Strip EAN-2 / EAN-5 add-on extensions
    if (digitsOnly.length === 15 || digitsOnly.length === 18) {
      set.add(digitsOnly.slice(0, 13));
    }
    if (digitsOnly.length === 14 || digitsOnly.length === 17) {
      set.add(digitsOnly.slice(0, 12));
    }
    // UPC-A <-> EAN-13 leading zero equivalence
    if (digitsOnly.length === 12) set.add(`0${digitsOnly}`);
    if (digitsOnly.length === 13 && digitsOnly.startsWith('0')) set.add(digitsOnly.slice(1));
    // Strip leading zeros on GTIN-14
    if (digitsOnly.length === 14 && digitsOnly.startsWith('0')) {
      set.add(digitsOnly.slice(1));
      if (digitsOnly.startsWith('00')) set.add(digitsOnly.slice(2));
    }
    // UPC-E expansion
    if (digitsOnly.length === 6 || digitsOnly.length === 7 || digitsOnly.length === 8) {
      const upca = expandUpcE(digitsOnly);
      if (upca) {
        set.add(upca);
        set.add(`0${upca}`);
      }
    }
  }
  return Array.from(set);
};

export const findProductByBarcode = (products, rawCode) => {
  const candidates = getBarcodeCandidates(rawCode);
  if (candidates.length === 0) return null;
  const candSet = new Set(candidates.map((c) => c.toUpperCase()));

  // Pass 1: exact per-flavor barcode match
  for (const product of products) {
    const flavors = Array.isArray(product.flavors) ? product.flavors : ['Regular'];
    for (const fl of flavors) {
      const flCode = product.flavorBarcodes?.[fl];
      if (!flCode) continue;
      const flCands = getBarcodeCandidates(flCode);
      if (flCands.some((c) => candSet.has(c.toUpperCase()))) {
        return { product, matchedFlavor: fl };
      }
    }
  }

  // Pass 2: primary product barcode fallback
  for (const product of products) {
    if (!product.barcode) continue;
    const pCands = getBarcodeCandidates(product.barcode);
    if (pCands.some((c) => candSet.has(c.toUpperCase()))) {
      const defaultFlavor = (product.flavors && product.flavors[0]) || 'Regular';
      return { product, matchedFlavor: defaultFlavor };
    }
  }
  return null;
};

// Precompute O(1) lookup Map for instant zero-latency barcode -> { product, matchedFlavor } resolution
export const buildBarcodeLookupMap = (products) => {
  const map = new Map();
  if (!Array.isArray(products)) return map;

  // Pass 1: per-flavor unique barcodes take priority
  for (const product of products) {
    const flavors =
      Array.isArray(product.flavors) && product.flavors.length > 0 ? product.flavors : ['Regular'];
    for (const fl of flavors) {
      const flCode = product.flavorBarcodes?.[fl];
      if (!flCode) continue;
      const cands = getBarcodeCandidates(flCode);
      for (const c of cands) {
        const key = c.toUpperCase();
        if (!map.has(key)) {
          map.set(key, { product, matchedFlavor: fl });
        }
      }
    }
  }

  // Pass 2: primary product barcode fallback
  for (const product of products) {
    if (!product.barcode) continue;
    const defaultFlavor = (product.flavors && product.flavors[0]) || 'Regular';
    const cands = getBarcodeCandidates(product.barcode);
    for (const c of cands) {
      const key = c.toUpperCase();
      if (!map.has(key)) {
        map.set(key, { product, matchedFlavor: defaultFlavor });
      }
    }
  }
  return map;
};

export const lookupProductInMap = (lookupMap, rawCode) => {
  if (!lookupMap || lookupMap.size === 0) return null;
  const candidates = getBarcodeCandidates(rawCode);
  for (let i = 0; i < candidates.length; i++) {
    const hit = lookupMap.get(candidates[i].toUpperCase());
    if (hit) return hit;
  }
  return null;
};

export const isBarcodeDuplicate = (products, rawCode, excludeProductId = null, excludeFlavor = null) => {
  const candidates = getBarcodeCandidates(rawCode).map((c) => c.toUpperCase());
  if (candidates.length === 0) return null;
  const candSet = new Set(candidates);

  for (const p of products) {
    const flavors = Array.isArray(p.flavors) ? p.flavors : ['Regular'];
    for (const fl of flavors) {
      if (p.id === excludeProductId && (excludeFlavor === null || fl === excludeFlavor)) continue;
      const flCode = p.flavorBarcodes?.[fl];
      if (!flCode) continue;
      const flCands = getBarcodeCandidates(flCode);
      if (flCands.some((c) => candSet.has(c.toUpperCase()))) {
        return { product: p, flavor: fl };
      }
    }
  }
  return null;
};
