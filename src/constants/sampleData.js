import { normalizeProduct } from '../utils/product.js';

export const makeEAN13 = (prefix12) => {
  const clean = String(prefix12).replace(/\D/g, '').padStart(12, '0').slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(clean[i]) * (i % 2 === 0 ? 1 : 3);
  }
  const check = (10 - (sum % 10)) % 10;
  return `${clean}${check}`;
};

export const STARTER_PRODUCTS = [
  {
    id: 'p-canton',
    name: 'Lucky Me! Pancit Canton',
    category: 'Noodles',
    price: 16,
    cost: 13.5,
    flavors: ['Chilimansi', 'Original', 'Sweet & Spicy', 'Extra Hot Chili'],
    flavorBarcodes: {
      Chilimansi: makeEAN13('480777027001'),
      Original: makeEAN13('480777027002'),
      'Sweet & Spicy': makeEAN13('480777027003'),
      'Extra Hot Chili': makeEAN13('480777027004'),
    },
    flavorStocks: {
      Chilimansi: 8,
      Original: 6,
      'Sweet & Spicy': 5,
      'Extra Hot Chili': 5,
    },
  },
  {
    id: 'p-piattos',
    name: 'Piattos 40g',
    category: 'Snacks',
    price: 18,
    cost: 14.5,
    flavors: ['Cheese', 'Sour Cream', 'Roadhouse BBQ'],
    flavorBarcodes: {
      Cheese: makeEAN13('480001664001'),
      'Sour Cream': makeEAN13('480001664002'),
      'Roadhouse BBQ': makeEAN13('480001664003'),
    },
    flavorStocks: {
      Cheese: 9,
      'Sour Cream': 7,
      'Roadhouse BBQ': 4,
    },
  },
  {
    id: 'p-coke',
    name: 'Coca-Cola 295ml Mismo',
    category: 'Beverages',
    price: 20,
    cost: 15.8,
    flavors: ['Regular', 'Zero Sugar'],
    flavorBarcodes: {
      Regular: makeEAN13('480198111001'),
      'Zero Sugar': makeEAN13('480198111002'),
    },
    flavorStocks: {
      Regular: 14,
      'Zero Sugar': 6,
    },
  },
  {
    id: 'p-kopiko',
    name: 'Kopiko Twin Pack',
    category: 'Coffee & Milk',
    price: 14,
    cost: 11.2,
    flavors: ['Black 3-in-1', 'Blanca', 'Brown Coffee'],
    flavorBarcodes: {
      'Black 3-in-1': makeEAN13('480650272001'),
      Blanca: makeEAN13('480650272002'),
      'Brown Coffee': makeEAN13('480650272003'),
    },
    flavorStocks: {
      'Black 3-in-1': 12,
      Blanca: 14,
      'Brown Coffee': 10,
    },
  },
  {
    id: 'p-century',
    name: 'Century Tuna 155g',
    category: 'Canned Goods',
    price: 38,
    cost: 32.5,
    flavors: ['Hot & Spicy', 'Flakes in Oil', 'Calamansi'],
    flavorBarcodes: {
      'Hot & Spicy': makeEAN13('480036139001'),
      'Flakes in Oil': makeEAN13('480036139002'),
      Calamansi: makeEAN13('480036139003'),
    },
    flavorStocks: {
      'Hot & Spicy': 4,
      'Flakes in Oil': 3,
      Calamansi: 5,
    },
  },
  {
    id: 'p-argentina',
    name: 'Argentina Corned Beef 175g',
    category: 'Canned Goods',
    price: 42,
    cost: 36.0,
    minStock: 6,
    flavors: ['Original'],
    flavorBarcodes: {
      Original: makeEAN13('480036140001'),
    },
    flavorStocks: {
      Original: 3,
    },
  },
  {
    id: 'p-c2',
    name: 'C2 Solo 230ml',
    category: 'Beverages',
    price: 15,
    cost: 11.5,
    flavors: ['Apple', 'Lemon', 'Peach'],
    flavorBarcodes: {
      Apple: makeEAN13('480001610001'),
      Lemon: makeEAN13('480001610002'),
      Peach: makeEAN13('480001610003'),
    },
    flavorStocks: {
      Apple: 8,
      Lemon: 5,
      Peach: 0,
    },
  },
  {
    id: 'p-skyflakes',
    name: 'SkyFlakes Crackers 25g',
    category: 'Bread & Biscuits',
    price: 9,
    cost: 6.9,
    flavors: ['Plain', 'Garlic'],
    flavorBarcodes: {
      Plain: makeEAN13('480009211001'),
      Garlic: makeEAN13('480009211002'),
    },
    flavorStocks: {
      Plain: 18,
      Garlic: 10,
    },
  },
  {
    id: 'p-bearbrand',
    name: 'Bear Brand Swak 33g',
    category: 'Coffee & Milk',
    price: 14,
    cost: 11.4,
    flavors: ['Original'],
    flavorBarcodes: {
      Original: makeEAN13('480036155001'),
    },
    flavorStocks: {
      Original: 15,
    },
  },
  {
    id: 'p-safeguard',
    name: 'Safeguard Soap 60g',
    category: 'Personal Care',
    price: 26,
    cost: 21.5,
    flavors: ['Pure White', 'Floral Pink', 'Lemon Fresh'],
    flavorBarcodes: {
      'Pure White': makeEAN13('490243055001'),
      'Floral Pink': makeEAN13('490243055002'),
      'Lemon Fresh': makeEAN13('490243055003'),
    },
    flavorStocks: {
      'Pure White': 5,
      'Floral Pink': 4,
      'Lemon Fresh': 3,
    },
  },
  {
    id: 'p-surf',
    name: 'Surf Powder 65g',
    category: 'Laundry & Cleaning',
    price: 10,
    cost: 7.5,
    flavors: ['Cherry Blossom', 'Sun Fresh', 'Kalamansi'],
    flavorBarcodes: {
      'Cherry Blossom': makeEAN13('480088820001'),
      'Sun Fresh': makeEAN13('480088820002'),
      Kalamansi: makeEAN13('480088820003'),
    },
    flavorStocks: {
      'Cherry Blossom': 10,
      'Sun Fresh': 8,
      Kalamansi: 6,
    },
  },
  {
    id: 'p-biogesic',
    name: 'Biogesic 500mg Tablet',
    category: 'Medicine',
    price: 5,
    cost: 3.7,
    minStock: 10,
    flavors: ['Single Tablet'],
    flavorBarcodes: {
      'Single Tablet': makeEAN13('480048811001'),
    },
    flavorStocks: {
      'Single Tablet': 24,
    },
  },
].map(normalizeProduct);

export const UNREGISTERED_SAMPLES = [
  {
    barcode: makeEAN13('480999888001'),
    name: 'Milo Sachet 24g',
    category: 'Coffee & Milk',
    price: 12,
    cost: 9.5,
  },
  {
    barcode: makeEAN13('480999888002'),
    name: 'Datu Puti Toyo 100ml',
    category: 'Condiments',
    price: 13,
    cost: 10.2,
  },
  {
    barcode: makeEAN13('480999888003'),
    name: 'Nova Country Cheddar 40g',
    category: 'Snacks',
    price: 19,
    cost: 15.0,
  },
];
