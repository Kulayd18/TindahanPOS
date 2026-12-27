import { CATEGORIES } from '../constants/index.js';

export const computeTotalStock = (product) => {
  if (product && product.flavors && product.flavors.length > 0 && product.flavorStocks) {
    return product.flavors.reduce(
      (sum, fl) => sum + Math.max(0, Number(product.flavorStocks[fl] ?? 0)),
      0
    );
  }
  return Math.max(0, Number(product?.stock ?? 0));
};

export const normalizeProduct = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const flavors =
    Array.isArray(raw.flavors) && raw.flavors.length > 0
      ? raw.flavors.map((f) => String(f).trim()).filter(Boolean)
      : ['Regular'];
  const uniqueFlavors = Array.from(new Set(flavors));
  const flavorBarcodes = {};
  const flavorStocks = {};
  const fallbackBarcode = String(raw.barcode || '').trim();
  const baseStock = Math.max(0, Number(raw.stock ?? 0));

  uniqueFlavors.forEach((fl, idx) => {
    const existingCode = raw.flavorBarcodes?.[fl];
    flavorBarcodes[fl] = String(
      existingCode !== undefined && existingCode !== null && existingCode !== ''
        ? existingCode
        : idx === 0
        ? fallbackBarcode
        : ''
    ).trim();

    if (raw.flavorStocks && raw.flavorStocks[fl] !== undefined && raw.flavorStocks[fl] !== null) {
      flavorStocks[fl] = Math.max(0, Number(raw.flavorStocks[fl]) || 0);
    } else if (uniqueFlavors.length === 1) {
      flavorStocks[fl] = baseStock;
    } else {
      const share = Math.floor(baseStock / uniqueFlavors.length);
      const rem = baseStock % uniqueFlavors.length;
      flavorStocks[fl] = share + (idx < rem ? 1 : 0);
    }
  });

  const primaryBarcode = flavorBarcodes[uniqueFlavors[0]] || fallbackBarcode;
  const totalStock = uniqueFlavors.reduce((s, fl) => s + (flavorStocks[fl] || 0), 0);

  return {
    id: String(raw.id || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
    name: String(raw.name || 'Unnamed Item').trim(),
    category: CATEGORIES.includes(raw.category) && raw.category !== 'All' ? raw.category : 'Others',
    price: Math.max(0, Number(raw.price) || 0),
    cost: Math.max(0, Number(raw.cost) || 0),
    barcode: primaryBarcode,
    stock: totalStock,
    minStock:
      raw.minStock !== undefined && raw.minStock !== null && raw.minStock !== ''
        ? Math.max(0, Number(raw.minStock))
        : null,
    flavors: uniqueFlavors,
    flavorBarcodes,
    flavorStocks,
  };
};

export const getEffectiveMinStock = (product, globalThreshold = 5) => {
  if (
    product &&
    product.minStock !== undefined &&
    product.minStock !== null &&
    product.minStock !== '' &&
    !Number.isNaN(Number(product.minStock))
  ) {
    return Math.max(0, Number(product.minStock));
  }
  return Math.max(1, Number(globalThreshold) || 5);
};

export const getLowestStockFlavor = (product) => {
  const flavors =
    Array.isArray(product?.flavors) && product.flavors.length > 0 ? product.flavors : ['Regular'];
  let best = flavors[0];
  let bestQty = Number(product?.flavorStocks?.[best] ?? 0);
  for (const fl of flavors) {
    const qty = Number(product?.flavorStocks?.[fl] ?? 0);
    if (qty < bestQty) {
      best = fl;
      bestQty = qty;
    }
  }
  return best;
};

export const getProductLowFlavors = (product, minStock) => {
  if (!product?.flavors || product.flavors.length <= 1) return [];
  return product.flavors.filter(
    (fl) => Number(product.flavorStocks?.[fl] ?? 0) <= Math.min(2, minStock)
  );
};
