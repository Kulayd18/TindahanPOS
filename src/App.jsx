import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  QrCode,
  ShoppingCart,
  Package,
  BarChart3,
  History,
  Plus,
  Minus,
  Trash2,
  Search,
  ArrowUpDown,
  Camera,
  CameraOff,
  Volume2,
  VolumeX,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  X,
  Receipt,
  TrendingUp,
  Coins,
  ShoppingBag,
  Sparkles,
  RotateCcw,
  ScanLine
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const INITIAL_PRODUCTS = [
  { id: 'p1', barcode: '4800016644801', name: 'Lucky Me! Pancit Canton Original', category: 'Noodles', price: 16, cost: 13, stock: 28 },
  { id: 'p2', barcode: '4800016644825', name: 'Lucky Me! Chilimansi', category: 'Noodles', price: 16, cost: 13, stock: 22 },
  { id: 'p3', barcode: '4800361390814', name: 'Nescafe Classic 3-in-1 Twin Pack', category: 'Beverages', price: 15, cost: 12, stock: 40 },
  { id: 'p4', barcode: '4800024446213', name: 'Coca-Cola Mismo 295ml', category: 'Beverages', price: 22, cost: 17, stock: 18 },
  { id: 'p5', barcode: '4800194114516', name: 'Century Tuna Flakes in Oil 155g', category: 'Canned Goods', price: 38, cost: 32, stock: 14 },
  { id: 'p6', barcode: '4800092110514', name: 'Argentina Corned Beef 150g', category: 'Canned Goods', price: 42, cost: 35, stock: 4 },
  { id: 'p7', barcode: '4800049720121', name: 'Silver Swan Soy Sauce 200ml', category: 'Condiments', price: 14, cost: 11, stock: 19 },
  { id: 'p8', barcode: '4800010075014', name: 'Bear Brand Fortified 33g', category: 'Beverages', price: 13, cost: 10.5, stock: 35 },
  { id: 'p9', barcode: '4800611546760', name: 'Safeguard Pure White 60g', category: 'Toiletries', price: 24, cost: 19, stock: 3 },
  { id: 'p10', barcode: '4800888141115', name: 'Surf Powder Blossom Fresh 65g', category: 'Household', price: 8, cost: 6, stock: 45 },
  { id: 'p11', barcode: '4800016123016', name: 'SkyFlakes Crackers Single', category: 'Snacks', price: 9, cost: 7, stock: 30 },
  { id: 'p12', barcode: '4807770270017', name: 'Mega Sardines Green 155g', category: 'Canned Goods', price: 26, cost: 21.5, stock: 5 }
];

const UNREGISTERED_SAMPLES = [
  { barcode: '4800016645105', name: 'Piattos Cheese 40g', category: 'Snacks', price: 18, cost: 14 },
  { barcode: '4800194118880', name: 'Oishi Prawn Crackers 60g', category: 'Snacks', price: 16, cost: 12.5 },
  { barcode: '4800049720992', name: 'Datu Puti Vinegar 200ml', category: 'Condiments', price: 12, cost: 9 }
];

const CATEGORIES = ['All', 'Noodles', 'Beverages', 'Canned Goods', 'Snacks', 'Condiments', 'Toiletries', 'Household'];
const PIE_COLORS = ['#10b981', '#0ea5e9', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

function generateSeedSales() {
  const now = Date.now();
  const day = 86400000;
  return [
    {
      id: 'TXN-1001',
      timestamp: now - 6 * day,
      items: [
        { id: 'p1', name: 'Lucky Me! Pancit Canton Original', qty: 4, price: 16, cost: 13, category: 'Noodles' },
        { id: 'p4', name: 'Coca-Cola Mismo 295ml', qty: 3, price: 22, cost: 17, category: 'Beverages' }
      ],
      total: 130,
      profit: 27,
      cashReceived: 150,
      change: 20
    },
    {
      id: 'TXN-1002',
      timestamp: now - 4 * day,
      items: [
        { id: 'p5', name: 'Century Tuna Flakes in Oil 155g', qty: 3, price: 38, cost: 32, category: 'Canned Goods' },
        { id: 'p3', name: 'Nescafe Classic 3-in-1 Twin Pack', qty: 6, price: 15, cost: 12, category: 'Beverages' }
      ],
      total: 204,
      profit: 36,
      cashReceived: 250,
      change: 46
    },
    {
      id: 'TXN-1003',
      timestamp: now - 2 * day,
      items: [
        { id: 'p6', name: 'Argentina Corned Beef 150g', qty: 4, price: 42, cost: 35, category: 'Canned Goods' },
        { id: 'p11', name: 'SkyFlakes Crackers Single', qty: 5, price: 9, cost: 7, category: 'Snacks' }
      ],
      total: 213,
      profit: 38,
      cashReceived: 220,
      change: 7
    },
    {
      id: 'TXN-1004',
      timestamp: now - 3600000 * 3,
      items: [
        { id: 'p2', name: 'Lucky Me! Chilimansi', qty: 5, price: 16, cost: 13, category: 'Noodles' },
        { id: 'p8', name: 'Bear Brand Fortified 33g', qty: 4, price: 13, cost: 10.5, category: 'Beverages' },
        { id: 'p10', name: 'Surf Powder Blossom Fresh 65g', qty: 6, price: 8, cost: 6, category: 'Household' }
      ],
      total: 180,
      profit: 37,
      cashReceived: 200,
      change: 20
    }
  ];
}

export default function App() {
  const [activeTab, setActiveTab] = useState('scan');
  const [scanMode, setScanMode] = useState('sell'); // 'sell' | 'stock'
  const [products, setProducts] = useState(() => {
    const saved = localStorage.getItem('tindahan_products_v2');
    return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
  });
  const [sales, setSales] = useState(() => {
    const saved = localStorage.getItem('tindahan_sales_v2');
    return saved ? JSON.parse(saved) : generateSeedSales();
  });
  const [cart, setCart] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [toast, setToast] = useState(null);

  // Restock prompt state when scanning existing item in 'stock' mode
  const [restockTarget, setRestockTarget] = useState(null);

  // Checkout & Receipt states
  const [showCheckout, setShowCheckout] = useState(false);
  const [cashTendered, setCashTendered] = useState('');
  const [completedReceipt, setCompletedReceipt] = useState(null);

  // Inventory filter & sort states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('name-asc');

  // Product Form Modal state
  const [productModal, setProductModal] = useState({ open: false, mode: 'add', item: null });
  const [formState, setFormState] = useState({
    barcode: '',
    name: '',
    category: 'Noodles',
    price: '',
    cost: '',
    stock: ''
  });
  const [formScannerOpen, setFormScannerOpen] = useState(false);

  // QR Label Modal
  const [qrModalProduct, setQrModalProduct] = useState(null);

  // Analytics period
  const [analyticsPeriod, setAnalyticsPeriod] = useState('7d');

  const scannerRef = useRef(null);
  const lastScanRef = useRef({ code: '', time: 0 });

  useEffect(() => {
    localStorage.setItem('tindahan_products_v2', JSON.stringify(products));
  }, [products]);

  useEffect(() => {
    localStorage.setItem('tindahan_sales_v2', JSON.stringify(sales));
  }, [sales]);

  const showNotification = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2600);
  };

  const playBeep = (freq = 880) => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    } catch (_) {}
    if (navigator.vibrate) navigator.vibrate(45);
  };

  const handleBarcodeScanned = (rawCode) => {
    const code = String(rawCode || '').trim();
    if (!code) return;

    const now = Date.now();
    if (lastScanRef.current.code === code && now - lastScanRef.current.time < 1300) {
      return;
    }
    lastScanRef.current = { code, time: now };

    const existing = products.find((p) => p.barcode === code);

    if (scanMode === 'sell') {
      if (!existing) {
        playBeep(320);
        showNotification(`Barcode ${code} not found. Switch to Add/Restock mode to register it.`, 'error');
        return;
      }
      if (existing.stock <= 0) {
        playBeep(320);
        showNotification(`${existing.name} is out of stock!`, 'error');
        return;
      }
      addToCart(existing);
      playBeep(920);
      showNotification(`Added ${existing.name} (₱${existing.price})`);
    } else {
      // Add / Restock Mode
      if (existing) {
        playBeep(740);
        setRestockTarget(existing);
        showNotification(`Found ${existing.name} — choose restock quantity`);
      } else {
        playBeep(1040);
        const sample = UNREGISTERED_SAMPLES.find((s) => s.barcode === code);
        setFormState({
          barcode: code,
          name: sample ? sample.name : '',
          category: sample ? sample.category : 'Snacks',
          price: sample ? String(sample.price) : '',
          cost: sample ? String(sample.cost) : '',
          stock: '12'
        });
        setProductModal({ open: true, mode: 'add', item: null });
        showNotification(`New barcode ${code}! Fill product details.`);
      }
    }
  };

  // Camera Scanner lifecycle
  useEffect(() => {
    let html5Qr = null;
    let isMounted = true;

    const startScanner = async () => {
      if (!cameraActive || activeTab !== 'scan') return;
      setCameraError('');
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (!isMounted) return;
        html5Qr = new Html5Qrcode('tindahan-qr-reader');
        scannerRef.current = html5Qr;
        await html5Qr.start(
          { facingMode: 'environment' },
          { fps: 12, qrbox: { width: 240, height: 160 } },
          (decodedText) => {
            handleBarcodeScanned(decodedText);
          },
          () => {}
        );
      } catch (err) {
        if (isMounted) {
          setCameraError('Camera unavailable or permission denied. Use Quick Scan or manual barcode below.');
          setCameraActive(false);
        }
      }
    };

    startScanner();

    return () => {
      isMounted = false;
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current.clear())
          .catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [cameraActive, activeTab, scanMode, products]);

  // In-Form Scanner lifecycle
  useEffect(() => {
    let formQr = null;
    let active = true;

    const startFormScanner = async () => {
      if (!formScannerOpen) return;
      try {
        const { Html5Qrcode } = await import('html5-qrcode');
        if (!active) return;
        formQr = new Html5Qrcode('form-qr-reader');
        await formQr.start(
          { facingMode: 'environment' },
          { fps: 12, qrbox: { width: 220, height: 140 } },
          (decodedText) => {
            playBeep(980);
            setFormState((prev) => ({ ...prev, barcode: decodedText }));
            setFormScannerOpen(false);
            showNotification(`Captured barcode: ${decodedText}`);
          },
          () => {}
        );
      } catch (_) {
        setFormScannerOpen(false);
        showNotification('Camera permission denied. Enter barcode manually.', 'error');
      }
    };

    startFormScanner();
    return () => {
      active = false;
      if (formQr) {
        formQr.stop().then(() => formQr.clear()).catch(() => {});
      }
    };
  }, [formScannerOpen]);

  const addToCart = (product) => {
    setCart((prev) => {
      const found = prev.find((item) => item.id === product.id);
      if (found) {
        if (found.qty >= product.stock) {
          showNotification(`Only ${product.stock} left in stock`, 'error');
          return prev;
        }
        return prev.map((item) => (item.id === product.id ? { ...item, qty: item.qty + 1 } : item));
      }
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateCartQty = (id, delta) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const prod = products.find((p) => p.id === id);
          const maxStock = prod ? prod.stock : 999;
          const nextQty = item.qty + delta;
          if (nextQty > maxStock) {
            showNotification(`Max stock reached (${maxStock})`, 'error');
            return item;
          }
          return { ...item, qty: nextQty };
        })
        .filter((item) => item.qty > 0)
    );
  };

  const cartTotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.qty, 0), [cart]);
  const cartItemsCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);

  const handleCompleteSale = () => {
    const cash = parseFloat(cashTendered) || 0;
    if (cash < cartTotal) {
      showNotification('Insufficient cash tendered', 'error');
      return;
    }

    const totalProfit = cart.reduce((sum, item) => sum + (item.price - item.cost) * item.qty, 0);
    const txn = {
      id: `TXN-${Math.floor(1000 + Math.random() * 9000)}`,
      timestamp: Date.now(),
      items: cart.map(({ id, name, qty, price, cost, category }) => ({ id, name, qty, price, cost, category })),
      total: cartTotal,
      profit: Number(totalProfit.toFixed(2)),
      cashReceived: cash,
      change: Number((cash - cartTotal).toFixed(2))
    };

    // Deduct stock
    setProducts((prev) =>
      prev.map((p) => {
        const sold = cart.find((c) => c.id === p.id);
        return sold ? { ...p, stock: Math.max(0, p.stock - sold.qty) } : p;
      })
    );

    setSales((prev) => [txn, ...prev]);
    setCart([]);
    setShowCheckout(false);
    setCashTendered('');
    setCompletedReceipt(txn);
    playBeep(1100);
  };

  const handleRestock = (productId, addQty) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, stock: p.stock + addQty } : p))
    );
    playBeep(960);
    showNotification(`Added +${addQty} stock!`);
    setRestockTarget(null);
  };

  const openAddModal = () => {
    setFormState({
      barcode: `4800${Math.floor(100000000 + Math.random() * 900000000)}`,
      name: '',
      category: 'Noodles',
      price: '',
      cost: '',
      stock: '12'
    });
    setProductModal({ open: true, mode: 'add', item: null });
  };

  const openEditModal = (product) => {
    setFormState({
      barcode: product.barcode,
      name: product.name,
      category: product.category,
      price: String(product.price),
      cost: String(product.cost),
      stock: String(product.stock)
    });
    setProductModal({ open: true, mode: 'edit', item: product });
  };

  const handleSaveProduct = (e) => {
    e.preventDefault();
    const price = parseFloat(formState.price);
    const cost = parseFloat(formState.cost) || price * 0.8;
    const stock = parseInt(formState.stock, 10) || 0;
    if (!formState.name.trim() || !formState.barcode.trim() || isNaN(price)) {
      showNotification('Please fill barcode, name, and selling price', 'error');
      return;
    }

    if (productModal.mode === 'add') {
      const newProd = {
        id: `p-${Date.now()}`,
        barcode: formState.barcode.trim(),
        name: formState.name.trim(),
        category: formState.category,
        price,
        cost,
        stock
      };
      setProducts((prev) => [newProd, ...prev]);
      showNotification(`Registered ${newProd.name}!`);
    } else {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productModal.item.id
            ? {
                ...p,
                barcode: formState.barcode.trim(),
                name: formState.name.trim(),
                category: formState.category,
                price,
                cost,
                stock
              }
            : p
        )
      );
      showNotification(`Updated ${formState.name}!`);
    }
    setProductModal({ open: false, mode: 'add', item: null });
  };

  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
        const q = searchQuery.toLowerCase();
        const matchesSearch = p.name.toLowerCase().includes(q) || p.barcode.includes(q);
        return matchesCat && matchesSearch;
      })
      .sort((a, b) => {
        if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
        if (sortBy === 'price-asc') return a.price - b.price;
        if (sortBy === 'price-desc') return b.price - a.price;
        if (sortBy === 'stock-asc') return a.stock - b.stock;
        if (sortBy === 'category') return a.category.localeCompare(b.category);
        return 0;
      });
  }, [products, selectedCategory, searchQuery, sortBy]);

  // Analytics metrics
  const analyticsData = useMemo(() => {
    const now = Date.now();
    const cutoff =
      analyticsPeriod === 'today'
        ? now - 86400000
        : analyticsPeriod === '7d'
        ? now - 7 * 86400000
        : 0;

    const filteredSales = sales.filter((s) => s.timestamp >= cutoff);
    const revenue = filteredSales.reduce((sum, s) => sum + s.total, 0);
    const profit = filteredSales.reduce((sum, s) => sum + s.profit, 0);
    const orders = filteredSales.length;
    const itemsSold = filteredSales.reduce(
      (sum, s) => sum + s.items.reduce((acc, i) => acc + i.qty, 0),
      0
    );

    // 7-day trend
    const dailyMap = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now - i * 86400000);
      const label = d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
      dailyMap[label] = { date: label, revenue: 0, profit: 0 };
    }
    sales.forEach((s) => {
      const label = new Date(s.timestamp).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' });
      if (dailyMap[label]) {
        dailyMap[label].revenue += s.total;
        dailyMap[label].profit += s.profit;
      }
    });

    // Category breakdown & top products
    const catTotals = {};
    const productTotals = {};
    filteredSales.forEach((s) => {
      s.items.forEach((item) => {
        catTotals[item.category] = (catTotals[item.category] || 0) + item.price * item.qty;
        if (!productTotals[item.name]) {
          productTotals[item.name] = { name: item.name, qty: 0, revenue: 0 };
        }
        productTotals[item.name].qty += item.qty;
        productTotals[item.name].revenue += item.price * item.qty;
      });
    });

    const categoryChart = Object.entries(catTotals).map(([name, value]) => ({ name, value }));
    const topProducts = Object.values(productTotals)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
    const lowStock = products.filter((p) => p.stock <= 5).sort((a, b) => a.stock - b.stock);

    return {
      revenue,
      profit,
      orders,
      itemsSold,
      trendChart: Object.values(dailyMap),
      categoryChart,
      topProducts,
      lowStock
    };
  }, [sales, products, analyticsPeriod]);

  const isSellMode = scanMode === 'sell';

  return (
    <div className="min-h-screen bg-slate-100 flex justify-center">
      <div className="w-full max-w-md bg-white min-h-screen shadow-2xl flex flex-col relative pb-20">
        {/* Top App Bar */}
        <header
          className={`px-4 pt-4 pb-3 text-white transition-colors duration-300 sticky top-0 z-30 shadow-sm ${
            isSellMode ? 'bg-emerald-600' : 'bg-indigo-600'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
                <ScanLine className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="font-bold text-lg leading-tight tracking-tight">TindahanPOS</h1>
                <p className="text-[11px] text-white/85">
                  {isSellMode ? 'Customer Checkout Mode' : 'Inventory & Barcode Mode'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 active:scale-95 transition"
              title="Toggle Beep Sound"
            >
              {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {/* Floating Toast */}
        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-sm pointer-events-none">
            <div
              className={`px-4 py-2.5 rounded-2xl shadow-lg text-sm font-medium flex items-center gap-2 text-white ${
                toast.type === 'error' ? 'bg-rose-600' : 'bg-slate-900'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span className="truncate">{toast.message}</span>
            </div>
          </div>
        )}

        {/* TAB 1: SCANNER & POS */}
        {activeTab === 'scan' && (
          <main className="flex-1 p-4 space-y-4">
            {/* Dual Mode Switcher */}
            <div className="bg-slate-100 p-1 rounded-2xl grid grid-cols-2 gap-1">
              <button
                onClick={() => {
                  setScanMode('sell');
                  setRestockTarget(null);
                }}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  isSellMode
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShoppingCart className="w-4 h-4" />
                Customer Checkout
              </button>
              <button
                onClick={() => setScanMode('stock')}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  !isSellMode
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Package className="w-4 h-4" />
                Add / Restock Item
              </button>
            </div>

            {/* Camera Viewfinder Card */}
            <div className="bg-slate-900 rounded-3xl overflow-hidden shadow-md relative">
              {cameraActive ? (
                <div className="relative">
                  <div id="tindahan-qr-reader" className="w-full min-h-[220px]" />
                  <button
                    onClick={() => setCameraActive(false)}
                    className="absolute top-3 right-3 bg-black/60 text-white px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 backdrop-blur"
                  >
                    <CameraOff className="w-3.5 h-3.5" /> Stop
                  </button>
                </div>
              ) : (
                <div className="p-6 text-center text-white space-y-3">
                  <div
                    className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center ${
                      isSellMode ? 'bg-emerald-500/20 text-emerald-400' : 'bg-indigo-500/20 text-indigo-400'
                    }`}
                  >
                    <Camera className="w-7 h-7" />
                  </div>
                  <div>
                    <h2 className="font-bold text-base">
                      {isSellMode ? 'Scan Customer Items' : 'Scan Product Barcode'}
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {isSellMode
                        ? 'Point camera at QR or product barcode to add to customer basket'
                        : 'Scan new barcode to register product, or existing item to restock'}
                    </p>
                  </div>
                  {cameraError && <p className="text-xs text-amber-400">{cameraError}</p>}
                  <button
                    onClick={() => setCameraActive(true)}
                    className={`w-full py-3 rounded-2xl font-bold text-sm text-white shadow-lg active:scale-[0.98] transition ${
                      isSellMode ? 'bg-emerald-500 hover:bg-emerald-600' : 'bg-indigo-500 hover:bg-indigo-600'
                    }`}
                  >
                    Start Camera Scanner
                  </button>
                </div>
              )}
            </div>

            {/* Manual Barcode Entry */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleBarcodeScanned(manualCode);
                setManualCode('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Enter or scan barcode (e.g. 4800016644801)..."
                className="flex-1 bg-slate-100 rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                className={`px-4 py-2.5 rounded-xl font-semibold text-sm text-white active:scale-95 transition ${
                  isSellMode ? 'bg-emerald-600' : 'bg-indigo-600'
                }`}
              >
                Scan
              </button>
            </form>

            {/* Quick Tap Strip for Instant Testing */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {isSellMode ? 'Quick Tap Products' : 'Test Unregistered & Store Barcodes'}
                </span>
              </div>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {isSellMode
                  ? products.slice(0, 6).map((p) => (
                      <button
                        key={p.id}
                        onClick={() => handleBarcodeScanned(p.barcode)}
                        className="shrink-0 bg-slate-50 border border-slate-200 hover:border-emerald-400 rounded-xl px-3 py-2 text-left active:scale-95 transition"
                      >
                        <div className="text-xs font-semibold text-slate-800 max-w-[130px] truncate">{p.name}</div>
                        <div className="text-[11px] font-bold text-emerald-600">₱{p.price} · {p.stock} left</div>
                      </button>
                    ))
                  : [
                      ...UNREGISTERED_SAMPLES.map((s) => ({ ...s, isNew: true })),
                      ...products.slice(0, 3).map((p) => ({ ...p, isNew: false }))
                    ].map((item) => (
                      <button
                        key={item.barcode}
                        onClick={() => handleBarcodeScanned(item.barcode)}
                        className={`shrink-0 border rounded-xl px-3 py-2 text-left active:scale-95 transition ${
                          item.isNew
                            ? 'bg-amber-50 border-amber-200 hover:border-amber-400'
                            : 'bg-indigo-50 border-indigo-200 hover:border-indigo-400'
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          <span
                            className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                              item.isNew ? 'bg-amber-200 text-amber-900' : 'bg-indigo-200 text-indigo-900'
                            }`}
                          >
                            {item.isNew ? 'New Barcode' : 'Restock'}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-800 max-w-[135px] truncate mt-1">
                          {item.name}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">{item.barcode}</div>
                      </button>
                    ))}
              </div>
            </div>

            {/* Restock Quick Card (when in Add/Restock mode and existing product scanned) */}
            {!isSellMode && restockTarget && (
              <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                      Quick Restock Item
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm">{restockTarget.name}</h3>
                    <p className="text-xs text-slate-600">
                      Current Stock: <span className="font-bold">{restockTarget.stock} pcs</span>
                    </p>
                  </div>
                  <button onClick={() => setRestockTarget(null)} className="text-slate-400 hover:text-slate-600">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 5, 10, 24].map((qty) => (
                    <button
                      key={qty}
                      onClick={() => handleRestock(restockTarget.id, qty)}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs py-2.5 rounded-xl active:scale-95 transition"
                    >
                      +{qty}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Live Customer Basket (Customer Checkout Mode) */}
            {isSellMode && (
              <div className="bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-emerald-600" />
                    <h3 className="font-bold text-sm text-slate-800">
                      Customer Basket ({cartItemsCount} {cartItemsCount === 1 ? 'item' : 'items'})
                    </h3>
                  </div>
                  {cart.length > 0 && (
                    <button
                      onClick={() => setCart([])}
                      className="text-xs text-rose-600 font-semibold hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {cart.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 text-xs">
                    Basket is empty. Scan a product barcode or tap an item above to start.
                  </div>
                ) : (
                  <>
                    <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto pr-1">
                      {cart.map((item) => (
                        <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-slate-800 truncate">{item.name}</p>
                            <p className="text-[11px] text-slate-500">
                              ₱{item.price} × {item.qty} ={' '}
                              <span className="font-bold text-slate-800">₱{(item.price * item.qty).toFixed(2)}</span>
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => updateCartQty(item.id, -1)}
                              className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700 active:scale-90"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold">{item.qty}</span>
                            <button
                              onClick={() => updateCartQty(item.id, 1)}
                              className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700 active:scale-90"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="text-xs text-slate-500">Total Amount</span>
                        <div className="text-xl font-black text-slate-900">₱{cartTotal.toFixed(2)}</div>
                      </div>
                      <button
                        onClick={() => {
                          setCashTendered(String(cartTotal));
                          setShowCheckout(true);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-5 py-3 rounded-2xl shadow-md active:scale-95 transition"
                      >
                        Checkout →
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </main>
        )}

        {/* TAB 2: PRODUCTS & SORTING */}
        {activeTab === 'products' && (
          <main className="flex-1 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-base text-slate-900">Store Inventory ({products.length})</h2>
                <p className="text-xs text-slate-500">Sort, manage stock & generate QR labels</p>
              </div>
              <button
                onClick={openAddModal}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition"
              >
                <Plus className="w-4 h-4" /> Add Item
              </button>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search product or barcode..."
                  className="w-full bg-slate-100 rounded-xl pl-9 pr-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="appearance-none bg-slate-100 rounded-xl pl-3 pr-7 py-2 text-xs font-semibold text-slate-700 outline-none"
                >
                  <option value="name-asc">Name (A–Z)</option>
                  <option value="price-asc">Price (Low–High)</option>
                  <option value="price-desc">Price (High–Low)</option>
                  <option value="stock-asc">Stock (Low–High)</option>
                  <option value="category">Category</option>
                </select>
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Category Pills */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                    selectedCategory === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Product List */}
            <div className="space-y-2.5">
              {filteredProducts.map((product) => {
                const isLow = product.stock <= 5;
                return (
                  <div
                    key={product.id}
                    className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                          {product.category}
                        </span>
                        {isLow && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-700">
                            Low Stock
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-sm text-slate-900 truncate">{product.name}</h3>
                      <div className="flex items-center gap-3 mt-1 text-xs">
                        <span className="font-extrabold text-emerald-600">₱{product.price.toFixed(2)}</span>
                        <span className="text-slate-500">Stock: {product.stock}</span>
                        <span className="text-[10px] font-mono text-slate-400">{product.barcode}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setQrModalProduct(product)}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-600 transition"
                        title="View QR & Barcode"
                      >
                        <QrCode className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEditModal(product)}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-600 transition"
                        title="Edit"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setProducts((prev) => prev.filter((p) => p.id !== product.id));
                          showNotification('Product removed');
                        }}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 text-slate-700 hover:text-rose-600 transition"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </main>
        )}

        {/* TAB 3: DATA ANALYTICS */}
        {activeTab === 'analytics' && (
          <main className="flex-1 p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-base text-slate-900">Sales Analytics</h2>
                <p className="text-xs text-slate-500">Real-time store performance</p>
              </div>
              <div className="bg-slate-100 p-1 rounded-xl flex gap-1">
                {[
                  { id: 'today', label: 'Today' },
                  { id: '7d', label: '7 Days' },
                  { id: 'all', label: 'All' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setAnalyticsPeriod(tab.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                      analyticsPeriod === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* KPI Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-emerald-50 border border-emerald-100 rounded-2xl p-3.5">
                <div className="flex items-center justify-between text-emerald-700 mb-1">
                  <span className="text-xs font-semibold">Total Revenue</span>
                  <Coins className="w-4 h-4" />
                </div>
                <div className="text-xl font-black text-slate-900">₱{analyticsData.revenue.toFixed(2)}</div>
              </div>
              <div className="bg-sky-50 border border-sky-100 rounded-2xl p-3.5">
                <div className="flex items-center justify-between text-sky-700 mb-1">
                  <span className="text-xs font-semibold">Est. Net Profit</span>
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div className="text-xl font-black text-slate-900">₱{analyticsData.profit.toFixed(2)}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                <div className="text-xs font-semibold text-slate-500 mb-1">Total Orders</div>
                <div className="text-lg font-black text-slate-900">{analyticsData.orders}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5">
                <div className="text-xs font-semibold text-slate-500 mb-1">Items Sold</div>
                <div className="text-lg font-black text-slate-900">{analyticsData.itemsSold}</div>
              </div>
            </div>

            {/* 7-Day Revenue & Profit Area Chart */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4">
              <h3 className="font-bold text-xs text-slate-800 mb-3">7-Day Revenue vs Profit (₱)</h3>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analyticsData.trendChart}>
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10 }} axisLine={false} tickLine={false} width={34} />
                    <Tooltip />
                    <Area type="monotone" dataKey="revenue" stroke="#10b981" fill="#10b981" fillOpacity={0.2} name="Revenue" />
                    <Area type="monotone" dataKey="profit" stroke="#0ea5e9" fill="#0ea5e9" fillOpacity={0.2} name="Profit" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Sales by Category */}
            {analyticsData.categoryChart.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-4">
                <h3 className="font-bold text-xs text-slate-800 mb-2">Sales by Category</h3>
                <div className="flex items-center">
                  <div className="w-1/2 h-36">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analyticsData.categoryChart}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={28}
                          outerRadius={54}
                          paddingAngle={3}
                        >
                          {analyticsData.categoryChart.map((_, idx) => (
                            <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="w-1/2 space-y-1.5">
                    {analyticsData.categoryChart.map((c, idx) => (
                      <div key={c.name} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                          />
                          <span className="truncate text-slate-700">{c.name}</span>
                        </span>
                        <span className="font-bold text-slate-900">₱{c.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Top Selling Products */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
              <h3 className="font-bold text-xs text-slate-800">Top Selling Products</h3>
              {analyticsData.topProducts.length === 0 ? (
                <p className="text-xs text-slate-400">No sales recorded in this period.</p>
              ) : (
                analyticsData.topProducts.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-slate-800 truncate">{item.name}</span>
                    </div>
                    <span className="font-bold text-slate-600 shrink-0">{item.qty} sold</span>
                  </div>
                ))
              )}
            </div>

            {/* Low Stock Alerts */}
            {analyticsData.lowStock.length > 0 && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-1.5 text-rose-700 font-bold text-xs">
                  <AlertTriangle className="w-4 h-4" /> Low Stock Alerts ({analyticsData.lowStock.length})
                </div>
                {analyticsData.lowStock.map((p) => (
                  <div key={p.id} className="flex items-center justify-between text-xs bg-white p-2.5 rounded-xl">
                    <div className="min-w-0 pr-2">
                      <div className="font-bold text-slate-800 truncate">{p.name}</div>
                      <div className="text-rose-600 font-semibold">{p.stock} left</div>
                    </div>
                    <button
                      onClick={() => handleRestock(p.id, 10)}
                      className="bg-rose-600 text-white font-bold px-3 py-1.5 rounded-lg shrink-0 active:scale-95"
                    >
                      +10 Restock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </main>
        )}

        {/* TAB 4: SALES HISTORY */}
        {activeTab === 'history' && (
          <main className="flex-1 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-base text-slate-900">Sales History ({sales.length})</h2>
                <p className="text-xs text-slate-500">Completed customer receipts</p>
              </div>
              <button
                onClick={() => {
                  setProducts(INITIAL_PRODUCTS);
                  setSales(generateSeedSales());
                  showNotification('Demo data restored');
                }}
                className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Demo
              </button>
            </div>

            <div className="space-y-2.5">
              {sales.map((txn) => (
                <div
                  key={txn.id}
                  onClick={() => setCompletedReceipt(txn)}
                  className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center justify-between cursor-pointer hover:border-emerald-400 transition"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs text-slate-900">{txn.id}</span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(txn.timestamp).toLocaleString('en-PH', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {txn.items.reduce((s, i) => s + i.qty, 0)} items · Profit ₱{txn.profit.toFixed(2)}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-sm text-emerald-600">₱{txn.total.toFixed(2)}</div>
                    <span className="text-[10px] text-slate-400">View Receipt →</span>
                  </div>
                </div>
              ))}
            </div>
          </main>
        )}

        {/* Bottom Navigation Bar */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-slate-200 grid grid-cols-4 py-2 px-1 z-30">
          {[
            { id: 'scan', label: 'Scan & POS', icon: QrCode },
            { id: 'products', label: 'Products', icon: Package },
            { id: 'analytics', label: 'Analytics', icon: BarChart3 },
            { id: 'history', label: 'History', icon: History }
          ].map((nav) => {
            const Icon = nav.icon;
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                onClick={() => setActiveTab(nav.id)}
                className={`flex flex-col items-center justify-center py-1 rounded-xl transition ${
                  active ? 'text-emerald-600 font-bold' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="text-[11px]">{nav.label}</span>
              </button>
            );
          })}
        </nav>

        {/* CHECKOUT MODAL */}
        {showCheckout && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-4">
            <div className="bg-white w-full max-w-sm rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-slate-900">Complete Payment</h3>
                <button onClick={() => setShowCheckout(false)} className="text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="bg-emerald-50 rounded-2xl p-4 text-center">
                <span className="text-xs text-emerald-700 font-semibold">Amount Due</span>
                <div className="text-3xl font-black text-emerald-700">₱{cartTotal.toFixed(2)}</div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Cash Received (₱)</label>
                <input
                  type="number"
                  value={cashTendered}
                  onChange={(e) => setCashTendered(e.target.value)}
                  className="w-full bg-slate-100 rounded-xl px-4 py-3 text-lg font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <div className="grid grid-cols-4 gap-1.5 mt-2">
                  {[cartTotal, 50, 100, 500].map((amt, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCashTendered(String(amt))}
                      className="bg-slate-100 hover:bg-slate-200 py-1.5 rounded-lg text-xs font-bold text-slate-700"
                    >
                      {i === 0 ? 'Exact' : `₱${amt}`}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between bg-slate-50 p-3 rounded-xl">
                <span className="text-xs font-semibold text-slate-600">Sukli (Change):</span>
                <span className="text-lg font-black text-slate-900">
                  ₱{Math.max(0, (parseFloat(cashTendered) || 0) - cartTotal).toFixed(2)}
                </span>
              </div>
              <button
                onClick={handleCompleteSale}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 rounded-2xl shadow-lg active:scale-95 transition"
              >
                Confirm & Print Receipt
              </button>
            </div>
          </div>
        )}

        {/* DIGITAL RECEIPT MODAL */}
        {completedReceipt && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-sm rounded-3xl p-5 space-y-4">
              <div className="text-center space-y-1">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <Receipt className="w-6 h-6" />
                </div>
                <h3 className="font-black text-base text-slate-900">TindahanPOS Receipt</h3>
                <p className="text-[11px] text-slate-400">
                  {completedReceipt.id} · {new Date(completedReceipt.timestamp).toLocaleString('en-PH')}
                </p>
              </div>
              <div className="border-y border-dashed border-slate-200 py-3 space-y-2 max-h-48 overflow-y-auto">
                {completedReceipt.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between text-xs">
                    <span className="text-slate-700">
                      {item.qty}× {item.name}
                    </span>
                    <span className="font-bold text-slate-900">₱{(item.price * item.qty).toFixed(2)}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between font-bold text-sm">
                  <span>TOTAL</span>
                  <span>₱{completedReceipt.total.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Cash</span>
                  <span>₱{completedReceipt.cashReceived.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-emerald-600 font-bold">
                  <span>Sukli (Change)</span>
                  <span>₱{completedReceipt.change.toFixed(2)}</span>
                </div>
              </div>
              <button
                onClick={() => setCompletedReceipt(null)}
                className="w-full bg-slate-900 text-white font-bold py-3 rounded-2xl text-sm"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* ADD / EDIT PRODUCT MODAL */}
        {productModal.open && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-end sm:items-center justify-center p-4">
            <form onSubmit={handleSaveProduct} className="bg-white w-full max-w-sm rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-slate-900">
                  {productModal.mode === 'add' ? 'Register Product' : 'Edit Product'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setFormScannerOpen(false);
                    setProductModal({ open: false, mode: 'add', item: null });
                  }}
                  className="text-slate-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {formScannerOpen && (
                <div className="rounded-2xl overflow-hidden bg-slate-900">
                  <div id="form-qr-reader" className="w-full" />
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Barcode / QR Code</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={formState.barcode}
                    onChange={(e) => setFormState({ ...formState, barcode: e.target.value })}
                    className="flex-1 bg-slate-100 rounded-xl px-3 py-2 text-xs font-mono outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setFormScannerOpen(!formScannerOpen)}
                    className="bg-indigo-600 text-white px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1"
                  >
                    <Camera className="w-3.5 h-3.5" /> {formScannerOpen ? 'Stop' : 'Scan'}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">Product Name</label>
                <input
                  type="text"
                  value={formState.name}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder="e.g. Lucky Me Pancit Canton"
                  className="w-full bg-slate-100 rounded-xl px-3 py-2 text-xs outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Category</label>
                  <select
                    value={formState.category}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                    className="w-full bg-slate-100 rounded-xl px-3 py-2 text-xs outline-none"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Stock Qty</label>
                  <input
                    type="number"
                    value={formState.stock}
                    onChange={(e) => setFormState({ ...formState, stock: e.target.value })}
                    className="w-full bg-slate-100 rounded-xl px-3 py-2 text-xs outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Selling Price (₱)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formState.price}
                    onChange={(e) => setFormState({ ...formState, price: e.target.value })}
                    className="w-full bg-slate-100 rounded-xl px-3 py-2 text-xs outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 block mb-1">Capital Cost (₱)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formState.cost}
                    onChange={(e) => setFormState({ ...formState, cost: e.target.value })}
                    className="w-full bg-slate-100 rounded-xl px-3 py-2 text-xs outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-2xl text-sm shadow-md"
              >
                Save Product
              </button>
            </form>
          </div>
        )}

        {/* QR & BARCODE LABEL MODAL */}
        {qrModalProduct && (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-xs rounded-3xl p-5 text-center space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-400">PRODUCT QR & BARCODE</span>
                <button onClick={() => setQrModalProduct(null)} className="text-slate-400">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <h3 className="font-bold text-sm text-slate-900">{qrModalProduct.name}</h3>
              <div className="bg-slate-50 p-4 rounded-2xl flex flex-col items-center">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                    qrModalProduct.barcode
                  )}`}
                  alt="Product QR"
                  className="w-36 h-36 rounded-lg"
                />
                <span className="font-mono text-xs font-bold text-slate-700 mt-2">{qrModalProduct.barcode}</span>
                <span className="text-emerald-600 font-black text-sm mt-0.5">₱{qrModalProduct.price.toFixed(2)}</span>
              </div>
              <button
                onClick={() => {
                  const target = qrModalProduct;
                  setQrModalProduct(null);
                  setActiveTab('scan');
                  setScanMode('sell');
                  handleBarcodeScanned(target.barcode);
                }}
                className="w-full bg-emerald-600 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" /> Simulate Scan to Basket
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
