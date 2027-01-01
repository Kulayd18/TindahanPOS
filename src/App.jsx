import React, { useState, useEffect, useRef, useMemo, useCallback, useDeferredValue } from 'react';
import { APP_VERSION } from './constants/index.js';
import { App as CapacitorApp } from '@capacitor/app';
import {
  ScanBarcode,
  Package,
  BarChart3,
  History,
  Settings,
  Sun,
  Moon,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

import PinModal from './components/modals/PinModal';
import {
  DEFAULT_PIN_CONFIG,
  loadPinConfig,
  savePinConfig,
  getLastBackupInfo,
  exportBackupJsonFile,
  importBackupJsonFile,
} from './utils/ownerSafety';

import { checkForAppUpdate } from './utils/updateChecker.js';
import {
  DEFAULT_SETTINGS,
  EMPTY_ANALYTICS,
  MAX_BACKUP_BYTES,
  SCAN_COOLDOWN_ANY_MS,
  SCAN_COOLDOWN_SAME_MS,
  STORAGE_KEYS,
} from './constants/index.js';
import { STARTER_PRODUCTS } from './constants/sampleData.js';
import {
  formatPHP,
  formatQty,
  getLocalDateISO,
  getRecordUtangDate,
  isUtangOverdue,
  roundMoney,
  roundQty,
} from './utils/format.js';
import {
  safeReadArray,
  safeReadJSON,
  safeWriteJSON,
  validateAndSanitizeBackup,
} from './utils/storage.js';
import { copyTextSafe, playScanBeep, triggerVibrate, warmAudioContext } from './utils/device.js';
import {
  buildBarcodeLookupMap,
  findProductByBarcode,
  lookupProductInMap,
  normalizeBarcode,
} from './utils/barcode.js';
import {
  computeTotalStock,
  getEffectiveMinStock,
  getLowestStockFlavor,
  normalizeProduct,
} from './utils/product.js';
import {
  applyCameraEnhancements,
  cancelVideoFrame,
  createProcessedCanvas,
  decodeCanvasWithZXing,
  extractLaserROICanvas,
  getAllHtml5QrcodeFormats,
  getFastNativeBarcodeDetector,
  getNativeBarcodeDetector,
  getSharedZxingAux,
  loadHtml5Qrcode,
  nudgeCameraFocus,
  scheduleVideoFrame,
} from './scanner/hybridScanner.js';
import {
  decode1DScanlinesFromCanvas,
  decodeVertical1DFromCanvas,
} from './scanner/laserDecoder.js';
import { AppLogo } from './components/common/AppLogo.jsx';
import { ConfirmModal } from './components/common/ConfirmModal.jsx';
import { FlavorPickerModal } from './components/modals/FlavorPickerModal.jsx';
import { RestockModal } from './components/modals/RestockModal.jsx';
import { BarcodeLabelModal } from './components/modals/BarcodeLabelModal.jsx';
import { ProductFormModal } from './components/modals/ProductFormModal.jsx';
import { CheckoutModal } from './components/modals/CheckoutModal.jsx';
import { ReceiptModal } from './components/modals/ReceiptModal.jsx';
import { UtangPaymentModal } from './components/modals/UtangPaymentModal.jsx';
import { BackupTextModal } from './components/modals/BackupTextModal.jsx';
import { ScanTab } from './components/tabs/ScanTab.jsx';
import { ProductsTab } from './components/tabs/ProductsTab.jsx';
import { AnalyticsTab } from './components/tabs/AnalyticsTab.jsx';
import { HistoryTab } from './components/tabs/HistoryTab.jsx';
import { SettingsTab } from './components/tabs/SettingsTab.jsx';

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function TindahanPOSApp() {
  // Persistent Store State
  const [darkMode, setDarkMode] = useState(() => {
    const saved = safeReadJSON(STORAGE_KEYS.DARK_MODE, null);
    if (typeof saved === 'boolean') return saved;
    return false;
  });

  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_SETTINGS,
    ...safeReadJSON(STORAGE_KEYS.SETTINGS, {}),
  }));

  const [products, setProducts] = useState(() => {
    const saved = safeReadArray(STORAGE_KEYS.PRODUCTS, null);
    if (saved && saved.length > 0) {
      return saved.map(normalizeProduct).filter(Boolean);
    }
    return STARTER_PRODUCTS;
  });

  const [sales, setSales] = useState(() => safeReadArray(STORAGE_KEYS.SALES, []));
  const [utangList, setUtangList] = useState(() => safeReadArray(STORAGE_KEYS.UTANG, []));

  // Navigation & Scanner Mode
  const [activeTab, setActiveTab] = useState('scan'); // 'scan' | 'products' | 'analytics' | 'history' | 'settings'
  const tabHistoryRef = useRef([]);
  const activeTabRef = useRef(activeTab);
  const lastBackPressRef = useRef(0);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  const handleTabChange = (nextTab) => {
    const currentTab = activeTabRef.current;
    if (nextTab === currentTab) return;

    tabHistoryRef.current = [...tabHistoryRef.current.slice(-19), currentTab];
    handleTabSwitch(nextTab);
  };

  useEffect(() => {
    let listenerHandle;
    let active = true;

    CapacitorApp.addListener('backButton', () => {
      if (tabHistoryRef.current.length > 0) {
        const prevTab = tabHistoryRef.current.pop();
        setActiveTab(prevTab);
        return;
      }

      if (activeTabRef.current !== 'scan') {
        setActiveTab('scan');
        return;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        CapacitorApp.exitApp();
      } else {
        lastBackPressRef.current = now;
      }
    }).then((handle) => {
      if (active) {
        listenerHandle = handle;
      } else {
        handle.remove();
      }
    });

    return () => {
      active = false;
      listenerHandle?.remove();
    };
  }, []);




  const [pinConfig, setPinConfig] = useState(() => loadPinConfig());
  // Starts UNLOCKED if PIN is OFF; starts LOCKED (Bantay Mode) if PIN is ON
  const [isOwnerUnlocked, setIsOwnerUnlocked] = useState(() => !loadPinConfig().enabled);
  const [pinModalMode, setPinModalMode] = useState(null); // null | 'setup' | 'unlock' | 'disable'
  const [backupInfo, setBackupInfo] = useState(() => getLastBackupInfo());



  const SCAN_INTERVAL_KEY = 'tindahanpos_scan_interval_ms';
  const [scanIntervalMs, setScanIntervalMs] = useState(() => {
    const saved = Number(localStorage.getItem(SCAN_INTERVAL_KEY));
    return [1000, 1500, 2000].includes(saved) ? saved : 1500;
  });
  const scanIntervalMsRef = useRef(scanIntervalMs);
  const lastScanTimeRef = useRef(0);

  useEffect(() => {
    scanIntervalMsRef.current = scanIntervalMs;
    localStorage.setItem(SCAN_INTERVAL_KEY, String(scanIntervalMs));
  }, [scanIntervalMs]);



  // True when PIN lock is disabled OR owner entered the PIN
  const isOwnerAllowed = !pinConfig.enabled || isOwnerUnlocked;

  // Gentle 7-day backup reminder once on app open
  useEffect(() => {
    if (backupInfo.isOverdue) {
      showToast(
        backupInfo.lastBackupAt
          ? `Reminder: Last backup was ${backupInfo.label}. Back up in Settings.`
          : 'Reminder: Save a store backup in Settings to protect your data.',
        'warn'
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSavePinConfig = (nextConfig) => {
    const saved = savePinConfig(nextConfig);
    setPinConfig(saved);
    setIsOwnerUnlocked(true);
    setPinModalMode(null);
    showToast('Owner PIN enabled. Tap "Lock Now" to switch to Bantay Mode.', 'success');
  };

  const handleUnlockSuccess = (viaRecovery = false) => {
    setIsOwnerUnlocked(true);
    setPinModalMode(null);
    showToast(
      viaRecovery
        ? 'Unlocked via recovery! You can now change or turn off your PIN in Settings.'
        : 'Owner Mode unlocked.',
      'success'
    );
  };

  const handleDisablePin = () => {
    const saved = savePinConfig(DEFAULT_PIN_CONFIG);
    setPinConfig(saved);
    setIsOwnerUnlocked(true);
    setPinModalMode(null);
    showToast('Owner PIN Lock turned OFF.', 'success');
  };

  const handleLockBantayMode = () => {
    if (!pinConfig.enabled) return;
    setIsOwnerUnlocked(false);
    showToast('Bantay Mode ON — Profit, Cost & Settings are now locked.', 'info');
  };

  const handleExportBackupFile = async () => {
    try {
      const res = await exportBackupJsonFile();
      if (res.cancelled) return;
      setBackupInfo(res.backupInfo);
      showToast(`Backup saved (${res.filename})`, 'success');
    } catch (err) {
      showToast(err?.message || 'Backup export failed.', 'error');
    }
  };

  const handleImportBackupFile = async (file) => {
    if (!file) return;
    try {
      const res = await importBackupJsonFile(file);
      showToast(`Restored ${res.restoredKeys} store records. Reloading...`, 'success');
      setTimeout(() => window.location.reload(), 800);
    } catch (err) {
      showToast(err?.message || 'Could not import backup file.', 'error');
    } 
  };



  const [scanMode, setScanMode] = useState('checkout'); // 'checkout' | 'restock'
  const [historySubTab, setHistorySubTab] = useState('receipts'); // 'receipts' | 'utang'

  // Cart & Restock Target
  const [cart, setCart] = useState([]);
  const [manualBarcodeInput, setManualBarcodeInput] = useState('');
  const [restockTarget, setRestockTarget] = useState(null); // { productId, flavor }

  // Camera Scanner State & Refs
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [usingNativeCam, setUsingNativeCam] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [camCaps, setCamCaps] = useState({ torchSupported: false, zoomSupported: false, minZoom: 1, maxZoom: 1 });
  const [zoomLevel, setZoomLevel] = useState(1);
  const [scanPassLabel, setScanPassLabel] = useState('Pass 1: Full Frame');

  const nativeVideoRef = useRef(null);
  const nativeStreamRef = useRef(null);
  const nativeRafRef = useRef(null);
  const html5ScannerRef = useRef(null);
  const zxingAuxRef = useRef(null);
  const lastScanRef = useRef({ code: '', ts: 0, lastSeenTs: 0 });
  const importFileRef = useRef(null);

  // Products Tab Filters
  const [productSearch, setProductSearch] = useState('');
  const [productCategory, setProductCategory] = useState('All');
  const [productSort, setProductSort] = useState('name'); // 'name' | 'low_stock' | 'price_high'
  const [productViewMode, setProductViewMode] = useState('list'); // 'list' | 'grid'

  // Analytics Filters
  const [analyticsRange, setAnalyticsRange] = useState('7d'); // 'today' | '7d' | '30d' | 'all'

  // History & Utang Filters
  const [historySearch, setHistorySearch] = useState('');
  const [utangFilter, setUtangFilter] = useState('unpaid'); // 'unpaid' | 'overdue' | 'paid' | 'all'
  const [expandedUtangId, setExpandedUtangId] = useState(null);

  // Checkout & Receipts
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [checkoutMode, setCheckoutMode] = useState('cash'); // 'cash' | 'utang'
  const [cashTendered, setCashTendered] = useState('');
  const [utangCustomerName, setUtangCustomerName] = useState('');
  const [utangDownpayment, setUtangDownpayment] = useState('');
  const [utangDate, setUtangDate] = useState(() => getLocalDateISO(0));
  const [utangNote, setUtangNote] = useState('');
  const [completedReceipt, setCompletedReceipt] = useState(null);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  // Other Modals
  const [flavorPickerProduct, setFlavorPickerProduct] = useState(null);
  const [restockModalState, setRestockModalState] = useState(null); // { product, flavor }
  const [productFormState, setProductFormState] = useState({ open: false, editing: null, prefill: null });

  const productFormOpenRef = useRef(false);
  useEffect(() => {
    productFormOpenRef.current = productFormState.open;
  }, [productFormState.open]);

  const [labelProduct, setLabelProduct] = useState(null);
  const [paymentModalRecord, setPaymentModalRecord] = useState(null);
  const [showBackupPasteModal, setShowBackupPasteModal] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  

  // Toast Notification
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const [availableUpdate, setAvailableUpdate] = useState(null);

  useEffect(() => {
    checkForAppUpdate().then((info) => {
      if (info) setAvailableUpdate(info);
    });
  }, []);

  const showToast = useCallback((message, tone = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // Debounced non-blocking localStorage persistence (flushes immediately if app is closed/backgrounded)
  const latestStoreRef = useRef({ darkMode, settings, products, sales, utangList });
  const dirtyKeysRef = useRef(new Set());
  latestStoreRef.current = { darkMode, settings, products, sales, utangList };

  const flushDirtyStorage = useCallback(() => {
    if (dirtyKeysRef.current.size === 0) return;
    const snap = latestStoreRef.current;
    const map = {
      [STORAGE_KEYS.DARK_MODE]: snap.darkMode,
      [STORAGE_KEYS.SETTINGS]: snap.settings,
      [STORAGE_KEYS.PRODUCTS]: snap.products,
      [STORAGE_KEYS.SALES]: snap.sales,
      [STORAGE_KEYS.UTANG]: snap.utangList,
    };
    dirtyKeysRef.current.forEach((key) => {
      try {
        safeWriteJSON(key, map[key]);
      } catch {
        // Ignore storage quota errors
      }
    });
    dirtyKeysRef.current.clear();
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushDirtyStorage();
    };
    window.addEventListener('pagehide', flushDirtyStorage);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      flushDirtyStorage();
      window.removeEventListener('pagehide', flushDirtyStorage);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flushDirtyStorage]);

  useEffect(() => {
    dirtyKeysRef.current.add(STORAGE_KEYS.DARK_MODE);
    const id = setTimeout(flushDirtyStorage, 250);
    return () => clearTimeout(id);
  }, [darkMode, flushDirtyStorage]);

  useEffect(() => {
    dirtyKeysRef.current.add(STORAGE_KEYS.SETTINGS);
    const id = setTimeout(flushDirtyStorage, 250);
    return () => clearTimeout(id);
  }, [settings, flushDirtyStorage]);

  useEffect(() => {
    dirtyKeysRef.current.add(STORAGE_KEYS.PRODUCTS);
    const id = setTimeout(flushDirtyStorage, 250);
    return () => clearTimeout(id);
  }, [products, flushDirtyStorage]);

  useEffect(() => {
    dirtyKeysRef.current.add(STORAGE_KEYS.SALES);
    const id = setTimeout(flushDirtyStorage, 250);
    return () => clearTimeout(id);
  }, [sales, flushDirtyStorage]);

  useEffect(() => {
    dirtyKeysRef.current.add(STORAGE_KEYS.UTANG);
    const id = setTimeout(flushDirtyStorage, 250);
    return () => clearTimeout(id);
  }, [utangList, flushDirtyStorage]);

  // Pre-warm lightweight native detector only; ZXing script lazy-loads only when camera starts
  useEffect(() => {
    getNativeBarcodeDetector().catch(() => {});
  }, []);



  // Derived Global Values
  const lowStockLimit = Math.max(1, Number(settings.lowStockThreshold) || 5);

  const barcodeLookupMap = useMemo(() => buildBarcodeLookupMap(products), [products]);
  const barcodeLookupMapRef = useRef(barcodeLookupMap);
  useEffect(() => {
    barcodeLookupMapRef.current = barcodeLookupMap;
  }, [barcodeLookupMap]);

  const cartTotal = useMemo(
    () => Number(cart.reduce((sum, item) => sum + item.price * item.qty, 0).toFixed(2)),
    [cart]
  );

  const cartItemCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);

  const recentCustomers = useMemo(() => {
    const names = [];
    const seen = new Set();
    utangList.forEach((u) => {
      const n = String(u.customerName || '').trim();
      const k = n.toLowerCase();
      if (n && !seen.has(k)) {
        seen.add(k);
        names.push(n);
      }
    });
    return names;
  }, [utangList]);

  const { totalUnpaidPautang, unpaidUtangCount, overdueUtangCount } = useMemo(() => {
    let total = 0;
    let unpaid = 0;
    let overdue = 0;
    for (let i = 0; i < utangList.length; i++) {
      const u = utangList[i];
      const bal = Number(u.balance) || 0;
      if (u.status !== 'paid' && bal > 0) {
        total += bal;
        unpaid++;
        if (isUtangOverdue(u)) overdue++;
      }
    }
    return {
      totalUnpaidPautang: Number(total.toFixed(2)),
      unpaidUtangCount: unpaid,
      overdueUtangCount: overdue,
    };
  }, [utangList]);




  const lowStockProducts = useMemo(
    () =>
      products.filter((p) => {
        const minL = getEffectiveMinStock(p, lowStockLimit);
        return computeTotalStock(p) <= minL;
      }),
    [products, lowStockLimit]
  );

  // ==========================================================================
  // CAMERA SCANNER STOP / START (INSTANT ZERO-DELAY TIERED ENGINE)
  // ==========================================================================

  const stopCameraScanner = useCallback(async () => {
    if (nativeRafRef.current) {
      cancelVideoFrame(nativeVideoRef.current, nativeRafRef.current);
      nativeRafRef.current = null;
    }
    if (nativeStreamRef.current) {
      try {
        nativeStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch {
        // Ignore
      }
      nativeStreamRef.current = null;
    }
    if (nativeVideoRef.current) {
      try {
        nativeVideoRef.current.srcObject = null;
      } catch {
        // Ignore
      }
    }
    if (html5ScannerRef.current) {
      try {
        if (html5ScannerRef.current.isScanning) {
          await html5ScannerRef.current.stop();
        }
        await html5ScannerRef.current.clear();
      } catch {
        // Ignore
      }
      html5ScannerRef.current = null;
    }
    setTorchOn(false);
    setZoomLevel(1);
    setUsingNativeCam(false);
    setCameraActive(false);
  }, []);

  // Stop scanner cleanly when switching tabs away from Scan or unmounting
  useEffect(() => {
    if (activeTab !== 'scan' && cameraActive) {

      // Stop main camera whenever Add/Edit Product modal opens so it can't overwrite the form or block modal Scan
      useEffect(() => {
        if (productFormState.open && cameraActive) {
          stopCameraScanner();
        }
  }, [productFormState.open, cameraActive, stopCameraScanner]);

      stopCameraScanner();
    }
  }, [activeTab, cameraActive, stopCameraScanner]);

  useEffect(() => {
    return () => {
      stopCameraScanner();
    };
  }, [stopCameraScanner]);

  // Add item to customer basket
  const handleAddToCart = useCallback(
    (product, flavor, qty = 1) => {
      const fl = flavor || product.flavors?.[0] || 'Regular';
      const flBarcode = product.flavorBarcodes?.[fl] || product.barcode || '';
      const addQty = Math.max(1, Number(qty) || 1);

      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === product.id && i.flavor === fl
        );
        if (idx >= 0) {
          return prev.map((item, i) =>
            i === idx ? { ...item, qty: item.qty + addQty } : item
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            flavor: fl,
            barcode: flBarcode,
            price: Number(product.price) || 0,
            cost: Number(product.cost) || 0,
            qty: addQty,
          },
        ];
      });
      setFlavorPickerProduct(null);
      showToast(`Added ${product.name} (${fl}) ×${addQty}`);
    },
    [showToast]
  );

  // Process resolved barcode from camera or manual input
  const handleResolvedScanRef = useRef(null);


  const handleResolvedScan = useCallback(
    (rawCode, bypassCooldown = false) => {
      if (productFormOpenRef.current) return;
      const cleaned = normalizeBarcode(rawCode);
      if (!cleaned) return;
      const now = Date.now();

      // Configurable Scan Interval (1s / 1.5s / 2s from Settings)
      if (!bypassCooldown && now - lastScanTimeRef.current < scanIntervalMsRef.current) {
        return;
      }
      lastScanTimeRef.current = now;
      lastScanRef.current = { code: cleaned, ts: now, lastSeenTs: now };

      const match =
        lookupProductInMap(barcodeLookupMapRef.current, cleaned) ||
        findProductByBarcode(products, cleaned);
      if (!match) {
        stopCameraScanner();
        playScanBeep(settings.beepEnabled, scanMode !== 'restock');
        triggerVibrate(settings.vibrateEnabled, scanMode === 'restock' ? 45 : [40, 40, 40]);
        showToast(
          scanMode === 'restock'
            ? `New barcode scanned: ${cleaned}`
            : `Unregistered barcode: ${cleaned}`,
          scanMode === 'restock' ? 'success' : 'warn'
        );
        setProductFormState({
          open: true,
          editing: null,
          prefill: { barcode: cleaned },
        });
        return;
      }

      playScanBeep(settings.beepEnabled, false);
      triggerVibrate(settings.vibrateEnabled, 45);

      const { product, matchedFlavor } = match;
      if (scanMode === 'checkout') {
        handleAddToCart(product, matchedFlavor, 1);
      } else {
        const targetFlavor = matchedFlavor || getLowestStockFlavor(product);
        setRestockTarget({ productId: product.id, flavor: targetFlavor });
        showToast(`Selected ${product.name} — ${targetFlavor}`);
      }
    },
    [
      products,
      scanMode,
      settings.beepEnabled,
      settings.vibrateEnabled,
      handleAddToCart,
      stopCameraScanner,
      showToast,
    ]
  );

  useEffect(() => {
    handleResolvedScanRef.current = handleResolvedScan;
  }, [handleResolvedScan]);

  const startCameraScanner = useCallback(async () => {
    setCameraError('');
    warmAudioContext();
    await stopCameraScanner();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not available in this browser or WebView.');
      return;
    }

    const [fastDetector, fullDetector] = await Promise.all([
      getFastNativeBarcodeDetector(),
      getNativeBarcodeDetector(),
    ]);
    const primaryDetector = fastDetector || fullDetector;

    // Fast 720p@30fps constraints for instant autofocus lock and crisp low-light exposure
    const constraintsList = [
      {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, min: 24 },
        },
        audio: false,
      },
      {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      },
      { video: { facingMode: 'environment' }, audio: false },
      { video: true, audio: false },
    ];

    let stream = null;
    for (const constraints of constraintsList) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch {
        // Try fallback constraint
      }
    }

    if (stream) {
      nativeStreamRef.current = stream;
      setUsingNativeCam(true);
      setCameraActive(true);

      const video = nativeVideoRef.current;
      if (video) {
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        video.muted = true;
        try {
          await video.play();
        } catch {
          // Autoplay will settle shortly
        }
      }

      // Apply camera enhancements concurrently without blocking scanLoop startup
      const track = stream.getVideoTracks?.()[0];
      if (track) {
        applyCameraEnhancements(track)
          .then((caps) => {
            if (nativeStreamRef.current === stream) setCamCaps(caps);
          })
          .catch(() => {});
      }

      // Background ZXing pre-init for non-blocking Tier 2 assist
      getSharedZxingAux()
        .then((inst) => {
          if (inst) zxingAuxRef.current = inst;
        })
        .catch(() => {});

      const passLabels = [
        'Instant Native + Laser 1D',
        'Night & Color-Ink Boost',
        'Inverted Dark-Pack',
        '90° Vertical ROI',
        'Anti-Glare Adaptive',
      ];
      const laserCanvas = document.createElement('canvas');
      const scratchCanvas = document.createElement('canvas');
      const zxingCanvas = document.createElement('canvas');
      let inFlight = false;
      let frameMod = 0;
      let zxingBusy = false;
      let lastLabelUpdate = 0;
      let currentPassLabel = '';

      const updatePassLabel = (nextLabel, now) => {
        if (nextLabel === currentPassLabel || now - lastLabelUpdate < 650) return;
        currentPassLabel = nextLabel;
        lastLabelUpdate = now;
        setScanPassLabel(nextLabel);
      };

      const fireZxing = (src) => {
        if (zxingBusy || !zxingAuxRef.current || !src) return;
        zxingBusy = true;
        if (zxingCanvas.width !== src.width) zxingCanvas.width = src.width;
        if (zxingCanvas.height !== src.height) zxingCanvas.height = src.height;
        const zCtx = zxingCanvas.getContext('2d');
        if (zCtx) zCtx.drawImage(src, 0, 0);
        decodeCanvasWithZXing(zxingCanvas, zxingAuxRef.current)
          .then((text) => {
            if (text && nativeStreamRef.current === stream) {
              handleResolvedScanRef.current?.(text);
            }
          })
          .finally(() => {
            zxingBusy = false;
          });
      };

      const scanLoop = (now) => {
        if (nativeStreamRef.current !== stream) return;
        const v = nativeVideoRef.current;
        nativeRafRef.current = scheduleVideoFrame(v, scanLoop);

        // Reset repeat guard immediately once barcode leaves frame for 200ms
        if (lastScanRef.current.code && Date.now() - lastScanRef.current.lastSeenTs > 200) {
          lastScanRef.current.code = '';
        }

        if (inFlight || !v || v.readyState < 2 || !v.videoWidth) return;
        inFlight = true;

        (async () => {
          try {
            // PARALLEL TIER 0 (Fast Retail Native) + TIER 1 (Zero-Alloc Laser 1D)
            const nativePromise = primaryDetector
              ? primaryDetector.detect(v).catch(() => null)
              : null;

            const laserRoi = extractLaserROICanvas(v, laserCanvas);
            if (laserRoi) {
              const code1D = decode1DScanlinesFromCanvas(laserRoi, false);
              if (code1D) {
                updatePassLabel(passLabels[0], now);
                handleResolvedScanRef.current?.(code1D);
                return;
              }
            }

            if (nativePromise) {
              const directResults = await nativePromise;
              if (directResults && directResults.length > 0 && directResults[0].rawValue) {
                updatePassLabel(passLabels[0], now);
                handleResolvedScanRef.current?.(directResults[0].rawValue);
                return;
              }
            } else if (laserRoi) {
              // On browsers without BarcodeDetector, keep ZXing fed on clean ROI
              fireZxing(laserRoi);
            }

            // TIER 2: Staggered 1-pass-per-missed-frame enhancement (keeps 30fps locked)
            const mod = frameMod & 3;
            frameMod++;
            updatePassLabel(passLabels[mod + 1], now);

            if (mod === 0) {
              // Zoomed Center ROI native pass in parallel with Night/Color-Ink Boost
              const roiNativePromise =
                primaryDetector && laserRoi
                  ? primaryDetector.detect(laserRoi).catch(() => null)
                  : null;
              const target = createProcessedCanvas(v, 2, scratchCanvas);
              if (target) {
                const c1d = decode1DScanlinesFromCanvas(target, false);
                if (c1d) {
                  handleResolvedScanRef.current?.(c1d);
                  return;
                }
              }
              if (roiNativePromise) {
                const roiRes = await roiNativePromise;
                if (roiRes && roiRes.length > 0 && roiRes[0].rawValue) {
                  handleResolvedScanRef.current?.(roiRes[0].rawValue);
                  return;
                }
              }
              if (target && primaryDetector) {
                const res = await primaryDetector.detect(target);
                if (res && res.length > 0 && res[0].rawValue) {
                  handleResolvedScanRef.current?.(res[0].rawValue);
                  return;
                }
              }
            } else if (mod === 1) {
              // Inverted dark-pack pass (parallel native + inverted laser 1D)
              const target = createProcessedCanvas(v, 3, scratchCanvas);
              if (target) {
                const invNativePromise = primaryDetector
                  ? primaryDetector.detect(target).catch(() => null)
                  : null;
                const c1d = decode1DScanlinesFromCanvas(target, true);
                if (c1d) {
                  handleResolvedScanRef.current?.(c1d);
                  return;
                }
                if (invNativePromise) {
                  const res = await invNativePromise;
                  if (res && res.length > 0 && res[0].rawValue) {
                    handleResolvedScanRef.current?.(res[0].rawValue);
                    return;
                  }
                }
              }
            } else if (mod === 2) {
              // Full 640px 90° rotated vertical ROI (parallel native + horizontal laser 1D)
              const target = createProcessedCanvas(v, 4, scratchCanvas);
              if (target) {
                const rotNativePromise = primaryDetector
                  ? primaryDetector.detect(target).catch(() => null)
                  : null;
                const vCode = decode1DScanlinesFromCanvas(target, false);
                if (vCode) {
                  handleResolvedScanRef.current?.(vCode);
                  return;
                }
                if (rotNativePromise) {
                  const res = await rotNativePromise;
                  if (res && res.length > 0 && res[0].rawValue) {
                    handleResolvedScanRef.current?.(res[0].rawValue);
                    return;
                  }
                }
              }
            } else {
              // Anti-glare local adaptive binarization + all-15-format fallback + non-blocking ZXing
              const fullNativePromise =
                fullDetector && fullDetector !== primaryDetector
                  ? fullDetector.detect(v).catch(() => null)
                  : null;
              const target = createProcessedCanvas(v, 5, scratchCanvas);
              if (target && primaryDetector) {
                const res = await primaryDetector.detect(target);
                if (res && res.length > 0 && res[0].rawValue) {
                  handleResolvedScanRef.current?.(res[0].rawValue);
                  return;
                }
              }
              if (fullNativePromise) {
                const fullRes = await fullNativePromise;
                if (fullRes && fullRes.length > 0 && fullRes[0].rawValue) {
                  handleResolvedScanRef.current?.(fullRes[0].rawValue);
                  return;
                }
              }
              if (target) fireZxing(target);
            }
          } catch {
            // Skip single frame error silently
          } finally {
            inFlight = false;
          }
        })();
      };

      nativeRafRef.current = scheduleVideoFrame(nativeVideoRef.current, scanLoop);
      return;
    }

    // Fallback: Live Html5Qrcode / ZXing engine (all 17 formats, high FPS)
    const mod = await loadHtml5Qrcode();
    const H5 = mod?.Html5Qrcode;
    if (!H5) {
      setCameraError(
        'Could not start camera scanner. Allow Camera permission or use manual barcode entry below.'
      );
      return;
    }

    try {
      setUsingNativeCam(false);
      setCameraActive(true);
      const scanner = new H5('html5-pos-scanner', {
        formatsToSupport: getAllHtml5QrcodeFormats(mod),
        verbose: false,
      });
      html5ScannerRef.current = scanner;
      setScanPassLabel('ZXing Multi-Format');
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 24, disableFlip: false },
        (decodedText) => {
          handleResolvedScanRef.current?.(decodedText);
        },
        () => {}
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err?.message || 'Camera permission denied. Enable Camera access in Android Settings.'
      );
    }
  }, [stopCameraScanner]);

  const handleToggleTorch = async () => {
    const track = nativeStreamRef.current?.getVideoTracks?.()[0];
    if (!track || !camCaps.torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setTorchOn(next);
    } catch {
      showToast('Flashlight unavailable on this camera', 'warn');
    }
  };

  const handleCycleZoom = async () => {
    const track = nativeStreamRef.current?.getVideoTracks?.()[0];
    if (!track || !camCaps.zoomSupported) return;
    const next = zoomLevel < 1.5 ? Math.min(2, camCaps.maxZoom) : zoomLevel < 2.2 ? camCaps.maxZoom : 1;
    try {
      await track.applyConstraints({ advanced: [{ zoom: next }] });
      setZoomLevel(next);
    } catch {
      // Ignore zoom constraint error
    }
  };

  // ==========================================================================
  // CART, CHECKOUT, RESTOCK & CRUD HANDLERS
  // ==========================================================================

  const handleUpdateCartQty = (idx, delta) => {
    setCart((prev) =>
      prev
        .map((item, i) => (i === idx ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  };

  const handleRemoveCartItem = (idx) => {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  };

  const requestClearCart = () => {
    if (cart.length === 0) return;
    setConfirmState({
      title: 'Clear Customer Basket?',
      message: `Remove all ${cartItemCount} items currently in the basket?`,
      confirmLabel: 'Clear Basket',
      tone: 'danger',
      onConfirm: () => {
        setCart([]);
        setConfirmState(null);
        showToast('Basket cleared');
      },
    });
  };

  const handleCompleteSale = () => {
    if (cart.length === 0) return;
    const isUtangCheckout = checkoutMode === 'utang';
    const cleanCustomer = utangCustomerName.trim();
    if (isUtangCheckout && !cleanCustomer) {
      showToast('Please enter the customer name for Utang', 'warn');
      return;
    }

    const rawDownpayment = isUtangCheckout
      ? Math.min(cartTotal, Math.max(0, Number(utangDownpayment) || 0))
      : 0;
    const tenderedNum = Math.max(0, Number(cashTendered) || 0);
    if (!isUtangCheckout && tenderedNum < cartTotal) {
      showToast('Cash received is less than total due', 'warn');
      return;
    }

    const nowIso = new Date().toISOString();
    const txId = `TX-${String(Date.now()).slice(-6)}`;
    const utangId = isUtangCheckout ? `UT-${String(Date.now()).slice(-6)}` : null;
    const selectedUtangDate = isUtangCheckout ? utangDate || getLocalDateISO(0) : '';
    const remainingBalance = isUtangCheckout
      ? Math.max(0, Number((cartTotal - rawDownpayment).toFixed(2)))
      : 0;

    const saleItems = cart.map((item) => ({
      productId: item.productId,
      name: item.name,
      flavor: item.flavor,
      barcode: item.barcode,
      price: item.price,
      cost: item.cost,
      qty: item.qty,
    }));

    const profit = Number(
      saleItems
        .reduce((sum, item) => sum + (item.price - item.cost) * item.qty, 0)
        .toFixed(2)
    );

    const newTx = {
      id: txId,
      createdAt: nowIso,
      items: saleItems,
      total: cartTotal,
      profit,
      paymentMethod: isUtangCheckout ? 'utang' : 'cash',
      cashTendered: isUtangCheckout ? rawDownpayment : tenderedNum,
      change: isUtangCheckout
        ? 0
        : Math.max(0, Number((tenderedNum - cartTotal).toFixed(2))),
      ...(isUtangCheckout
        ? {
            utangId,
            customerName: cleanCustomer,
            paidAmount: rawDownpayment,
            utangBalance: remainingBalance,
            utangDate: selectedUtangDate,
            utangNote: utangNote.trim(),
          }
        : {}),
    };

    // Deduct exact per-flavor stock and resync unified total stock
    setProducts((prev) =>
      prev.map((p) => {
        const matchingItems = saleItems.filter((i) => i.productId === p.id);
        if (matchingItems.length === 0) return p;
        const nextFlavorStocks = { ...(p.flavorStocks || {}) };
        matchingItems.forEach((mi) => {
          const fl = mi.flavor || p.flavors?.[0] || 'Regular';
          const prevStock = Number(nextFlavorStocks[fl] ?? 0);
          nextFlavorStocks[fl] = Math.max(0, prevStock - mi.qty);
        });
        const nextTotal = (p.flavors || ['Regular']).reduce(
          (sum, fl) => sum + Math.max(0, Number(nextFlavorStocks[fl] ?? 0)),
          0
        );
        return { ...p, flavorStocks: nextFlavorStocks, stock: nextTotal };
      })
    );

    if (isUtangCheckout) {
      const newUtangRecord = {
        id: utangId,
        saleId: txId,
        customerName: cleanCustomer,
        note: utangNote.trim(),
        utangDate: selectedUtangDate,
        createdAt: nowIso,
        items: saleItems,
        totalAmount: cartTotal,
        paidAmount: rawDownpayment,
        balance: remainingBalance,
        status: remainingBalance <= 0 ? 'paid' : 'unpaid',
        payments:
          rawDownpayment > 0
            ? [
                {
                  id: `PAY-${Date.now()}`,
                  amount: rawDownpayment,
                  date: nowIso,
                  note: 'Initial downpayment',
                },
              ]
            : [],
      };
      setUtangList((prev) => [newUtangRecord, ...prev]);
    }

    setSales((prev) => [newTx, ...prev]);
    setCart([]);
    setShowCheckoutModal(false);
    setCheckoutMode('cash');
    setCashTendered('');
    setUtangCustomerName('');
    setUtangDownpayment('');
    setUtangDate(getLocalDateISO(0));
    setUtangNote('');
    setCompletedReceipt(newTx);
    playScanBeep(settings.beepEnabled, false);
    showToast(isUtangCheckout ? `Utang saved for ${cleanCustomer}` : 'Cash sale completed!');
  };

  // Flavor-specific restock handlers
  const handleQuickRestock = useCallback(
    (productId, flavor, qty) => {
      const addQty = Math.max(1, parseInt(qty, 10) || 0);
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== productId) return p;
          const fl = flavor || p.flavors?.[0] || 'Regular';
          const nextFlavorStocks = { ...(p.flavorStocks || {}) };
          nextFlavorStocks[fl] = Math.max(0, Number(nextFlavorStocks[fl] ?? 0) + addQty);
          const nextFlavors = p.flavors?.includes(fl) ? p.flavors : [...(p.flavors || []), fl];
          const nextTotal = nextFlavors.reduce(
            (s, k) => s + Math.max(0, Number(nextFlavorStocks[k] ?? 0)),
            0
          );
          return { ...p, flavors: nextFlavors, flavorStocks: nextFlavorStocks, stock: nextTotal };
        })
      );
      showToast(`Restocked +${addQty} (${flavor})`);
    },
    [showToast]
  );

  const handleConfirmCustomRestock = (productId, flavor, qty) => {
    handleQuickRestock(productId, flavor, qty);
    setRestockModalState(null);
  };

  // Save product with auto-unification when product name matches existing unified card
  const handleSaveProduct = (formData) => {
    if (formData.id) {
      setProducts((prev) =>
        prev.map((p) => (p.id === formData.id ? normalizeProduct(formData) : p))
      );
      setProductFormState({ open: false, editing: null, prefill: null });
      showToast(`Updated ${formData.name}`);
      return;
    }

    const matchIdx = products.findIndex(
      (p) => p.name.trim().toLowerCase() === formData.name.trim().toLowerCase()
    );
    if (matchIdx >= 0) {
      setProducts((prev) =>
        prev.map((p, idx) => {
          if (idx !== matchIdx) return p;
          const mergedFlavors = Array.from(new Set([...p.flavors, ...formData.flavors]));
          const mergedBarcodes = { ...p.flavorBarcodes };
          const mergedStocks = { ...p.flavorStocks };
          formData.flavors.forEach((fl) => {
            if (formData.flavorBarcodes[fl]) mergedBarcodes[fl] = formData.flavorBarcodes[fl];
            mergedStocks[fl] = (Number(mergedStocks[fl]) || 0) + (Number(formData.flavorStocks[fl]) || 0);
          });
          return normalizeProduct({
            ...p,
            price: formData.price,
            cost: formData.cost,
            category: formData.category,
            minStock: formData.minStock !== null ? formData.minStock : p.minStock,
            flavors: mergedFlavors,
            flavorBarcodes: mergedBarcodes,
            flavorStocks: mergedStocks,
          });
        })
      );
      setProductFormState({ open: false, editing: null, prefill: null });
      showToast(`Merged flavors into ${products[matchIdx].name}!`);
      return;
    }

    const created = normalizeProduct({
      ...formData,
      id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    });
    setProducts((prev) => [created, ...prev]);
    setProductFormState({ open: false, editing: null, prefill: null });
    showToast(`Added ${created.name}`);
  };

  const requestDeleteProduct = (product) => {
    setConfirmState({
      title: 'Delete Product?',
      message: `Remove "${product.name}" and all its flavors from your inventory?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: () => {
        setProducts((prev) => prev.filter((p) => p.id !== product.id));
        setCart((prev) => prev.filter((i) => i.productId !== product.id));
        if (restockTarget?.productId === product.id) setRestockTarget(null);
        setConfirmState(null);
        showToast(`Deleted ${product.name}`);
      },
    });
  };

  const requestDeleteSale = (sale) => {
    setConfirmState({
      title: 'Delete Receipt?',
      message: `Delete receipt ${sale.id} (${formatPHP(sale.total)}) from sales history?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: () => {
        setSales((prev) => prev.filter((s) => s.id !== sale.id));
        setConfirmState(null);
        showToast(`Deleted receipt ${sale.id}`);
      },
    });
  };

  const requestDeleteUtang = (record) => {
    setConfirmState({
      title: 'Delete Utang Record?',
      message: `Remove ${record.customerName}'s utang record (${formatPHP(record.balance)} remaining)?`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: () => {
        setUtangList((prev) => prev.filter((u) => u.id !== record.id));
        setConfirmState(null);
        showToast('Utang record deleted');
      },
    });
  };

  const handleRecordUtangPayment = (utangId, appliedAmount, sukli, note) => {
    const nowIso = new Date().toISOString();
    let targetSaleId = null;
    let nextBalanceValue = 0;

    setUtangList((prev) =>
      prev.map((u) => {
        if (u.id !== utangId) return u;
        targetSaleId = u.saleId;
        const paid = Number(((Number(u.paidAmount) || 0) + appliedAmount).toFixed(2));
        const bal = Math.max(0, Number(((Number(u.totalAmount) || 0) - paid).toFixed(2)));
        nextBalanceValue = bal;
        return {
          ...u,
          paidAmount: paid,
          balance: bal,
          status: bal <= 0 ? 'paid' : 'unpaid',
          payments: [
            ...(Array.isArray(u.payments) ? u.payments : []),
            {
              id: `PAY-${Date.now()}`,
              amount: appliedAmount,
              date: nowIso,
              note: note || (bal <= 0 ? 'Full settlement' : 'Partial payment'),
            },
          ],
        };
      })
    );

    if (targetSaleId) {
      setSales((prev) =>
        prev.map((s) =>
          s.id === targetSaleId
            ? {
                ...s,
                paidAmount: Number(((Number(s.paidAmount) || 0) + appliedAmount).toFixed(2)),
                utangBalance: nextBalanceValue,
              }
            : s
        )
      );
    }

    setPaymentModalRecord(null);
    showToast(
      sukli > 0
        ? `Bayad recorded! Sukli: ${formatPHP(sukli)}`
        : nextBalanceValue <= 0
        ? 'Utang fully paid!'
        : `Bayad recorded (${formatPHP(appliedAmount)})`
    );
  };

  const handleCopyUtangReminder = async (record) => {
    if (!record) return;
    const storeTitle = settings.storeName || 'TindahanPOS';
    const recordedUtangDate = getRecordUtangDate(record);
    const createdDate = new Date(record.createdAt).toLocaleDateString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    const itemLines = Array.isArray(record.items)
      ? record.items.map(
          (i) => `• ${i.name}${i.flavor ? ` (${i.flavor})` : ''} ×${i.qty} = ${formatPHP(i.qty * i.price)}`
        )
      : [];
    const sameCustomerTotal = utangList
      .filter(
        (u) =>
          u.status !== 'paid' &&
          Number(u.balance) > 0 &&
          String(u.customerName || '').trim().toLowerCase() ===
            String(record.customerName || '').trim().toLowerCase()
      )
      .reduce((sum, u) => sum + (Number(u.balance) || 0), 0);

    const lines = [
      `Magandang araw po ${record.customerName}!`,
      `Paalala lang po para sa inyong listahan sa ${storeTitle} (${createdDate}):`,
      '',
      ...itemLines,
      '',
      `Total: ${formatPHP(record.totalAmount)}`,
      `Bayad na: ${formatPHP(record.paidAmount || 0)}`,
      `Natitirang Balance: ${formatPHP(record.balance)}`,
      ...(sameCustomerTotal > Number(record.balance) + 0.01
        ? [`Kabuuang Unpaid Balance (lahat ng listahan): ${formatPHP(sameCustomerTotal)}`]
        : []),
      ...(recordedUtangDate ? [`Utang Date: ${recordedUtangDate}`] : []),
      '',
      `Maraming salamat po! - ${storeTitle}`,
    ];

    const ok = await copyTextSafe(lines.join('\n'));
    showToast(ok ? 'Reminder text copied! Ready for Messenger/SMS.' : 'Could not copy text', ok ? 'success' : 'warn');
  };

  const handleCopyReceiptText = async (receipt) => {
    if (!receipt) return;
    const storeTitle = settings.storeName || 'TindahanPOS';
    const isUtang = receipt.paymentMethod === 'utang';
    const lines = [
      `=== ${storeTitle} ===`,
      `Receipt: ${receipt.id}`,
      new Date(receipt.createdAt).toLocaleString('en-PH'),
      '',
      ...(receipt.items || []).map(
        (i) => `${i.name}${i.flavor ? ` (${i.flavor})` : ''} x${i.qty} — ${formatPHP(i.qty * i.price)}`
      ),
      '',
      `TOTAL: ${formatPHP(receipt.total)}`,
      ...(isUtang
        ? [
            `Mode: UTANG (${receipt.customerName || 'Customer'})`,
            `Downpayment: ${formatPHP(receipt.paidAmount || 0)}`,
            `Balance: ${formatPHP(receipt.utangBalance || 0)}`,
            ...(getRecordUtangDate(receipt) ? [`Utang Date: ${getRecordUtangDate(receipt)}`] : []),
          ]
        : [
            `Cash Paid: ${formatPHP(receipt.cashTendered || receipt.total)}`,
            `Sukli: ${formatPHP(receipt.change || 0)}`,
          ]),
      '',
      settings.receiptFooter || 'Salamat po!',
    ];
    const ok = await copyTextSafe(lines.join('\n'));
    showToast(ok ? 'Receipt text copied!' : 'Could not copy receipt', ok ? 'success' : 'warn');
  };

  // Backup & Restore Helpers
  const buildBackupPayload = () =>
    JSON.stringify({
      app: 'TindahanPOS',
      version: '2.4.5',
      exportedAt: new Date().toISOString(),
      settings,
      products,
      sales,
      utangList,
    });

  const applyBackupPayload = (rawText) => {
    const clean = validateAndSanitizeBackup(rawText, settings);
    if (!clean) return false;
    if (clean.products) setProducts(clean.products);
    if (clean.sales) setSales(clean.sales);
    if (clean.utangList) setUtangList(clean.utangList);
    if (clean.settings) setSettings(clean.settings);
    setShowBackupPasteModal(false);
    showToast('Store backup restored!');
    return true;
  };

  const handleCopyBackupText = async () => {
    const ok = await copyTextSafe(buildBackupPayload());
    showToast(
      ok ? 'Backup text copied! Paste into Keep or Messenger.' : 'Could not copy backup text',
      ok ? 'success' : 'warn'
    );
  };

  const handleExportJSON = () => {
    try {
      const blob = new Blob([buildBackupPayload()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TindahanPOS-Backup-${getLocalDateISO(0)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Backup JSON downloaded!');
    } catch {
      showToast('Export failed — use Copy Backup Text instead', 'warn');
    }
  };

  const handleImportJSONFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      showToast('Backup file is too large (max 5 MB)', 'warn');
      e.target.value = '';
      return;
    }
    if (!/\.json$/i.test(file.name) && file.type && file.type !== 'application/json') {
      showToast('Please select a valid .json backup file', 'warn');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const ok = applyBackupPayload(reader.result);
      if (!ok) showToast('Invalid JSON backup file', 'warn');
    };
    reader.onerror = () => {
      showToast('Could not read backup file', 'warn');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // ==========================================================================
  // FILTERED LISTS & ANALYTICS COMPUTATIONS
  // ==========================================================================

const deferredProductSearch = useDeferredValue(productSearch);
  const deferredHistorySearch = useDeferredValue(historySearch);

  const filteredProducts = useMemo(() => {
    if (activeTab !== 'products') return [];
    const q = deferredProductSearch.trim().toLowerCase();
    const list = products.filter((p) => {
      if (productCategory !== 'All' && p.category !== productCategory) return false;
      if (!q) return true;
      if (p.name.toLowerCase().includes(q)) return true;
      if (p.category.toLowerCase().includes(q)) return true;
      if (String(p.barcode || '').toLowerCase().includes(q)) return true;
      if (
        (p.flavors || []).some(
          (fl) =>
            fl.toLowerCase().includes(q) ||
            String(p.flavorBarcodes?.[fl] || '').toLowerCase().includes(q)
        )
      ) {
        return true;
      }
      return false;
    });

    const sorted = [...list];
    if (productSort === 'low_stock') {
      sorted.sort((a, b) => computeTotalStock(a) - computeTotalStock(b));
    } else if (productSort === 'price_high') {
      sorted.sort((a, b) => b.price - a.price);
    } else {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    }
    return sorted;
  }, [activeTab, products, deferredProductSearch, productCategory, productSort]);

  const analyticsData = useMemo(() => {
    if (activeTab !== 'analytics') return EMPTY_ANALYTICS;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const cutoff =
      analyticsRange === 'today'
        ? startOfToday
        : analyticsRange === '7d'
        ? startOfToday - 6 * 24 * 60 * 60 * 1000
        : analyticsRange === '30d'
        ? startOfToday - 29 * 24 * 60 * 60 * 1000
        : 0;

    // Build 7-day O(1) lookup map
    const days = [];
    const dayMap = new Map();
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      const label = d.toLocaleDateString('en-PH', { weekday: 'short' }).slice(0, 3);
      const slot = { key, label, total: 0 };
      days.push(slot);
      dayMap.set(key, slot);
    }

    let txCount = 0;
    let revenue = 0;
    let profit = 0;
    const productStats = {};

    for (let i = 0; i < sales.length; i++) {
      const s = sales[i];
      const d = new Date(s.createdAt);
      const ms = d.getTime();
      const sTotal = Number(s.total) || 0;

      const daySlot = dayMap.get(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
      if (daySlot) daySlot.total += sTotal;

      if (ms >= cutoff) {
        txCount++;
        revenue += sTotal;
        profit += Number(s.profit) || 0;
        const items = s.items || [];
        for (let j = 0; j < items.length; j++) {
          const item = items[j];
          const k = item.name;
          if (!productStats[k]) productStats[k] = { name: k, qty: 0, revenue: 0 };
          const qty = Number(item.qty) || 0;
          productStats[k].qty += qty;
          productStats[k].revenue += (Number(item.price) || 0) * qty;
        }
      }
    }

    const maxDay = Math.max(100, ...days.map((d) => d.total));
    const topProducts = Object.values(productStats)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    let stockValue = 0;
    for (let i = 0; i < products.length; i++) {
      stockValue += computeTotalStock(products[i]) * (Number(products[i].cost) || 0);
    }

    return {
      txCount,
      revenue,
      profit,
      days,
      maxDay,
      topProducts,
      stockValue,
    };
  }, [activeTab, sales, products, analyticsRange]);

  const filteredSales = useMemo(() => {
    if (activeTab !== 'history' || historySubTab !== 'receipts') return [];
    const q = deferredHistorySearch.trim().toLowerCase();
    if (!q) return sales;
    return sales.filter(
      (s) =>
        String(s.id || '').toLowerCase().includes(q) ||
        String(s.customerName || '').toLowerCase().includes(q) ||
        (s.items || []).some((i) => String(i.name || '').toLowerCase().includes(q))
    );
  }, [activeTab, historySubTab, sales, deferredHistorySearch]);

  const filteredUtang = useMemo(() => {
    if (activeTab !== 'history' || historySubTab !== 'utang') return [];
    const q = deferredHistorySearch.trim().toLowerCase();
    return utangList.filter((u) => {
      const unpaid = u.status !== 'paid' && Number(u.balance) > 0;
      const overdue = isUtangOverdue(u);
      if (utangFilter === 'unpaid' && !unpaid) return false;
      if (utangFilter === 'overdue' && !overdue) return false;
      if (utangFilter === 'paid' && unpaid) return false;
      if (!q) return true;
      return (
        String(u.customerName || '').toLowerCase().includes(q) ||
        String(u.note || '').toLowerCase().includes(q) ||
        (u.items || []).some((i) => String(i.name || '').toLowerCase().includes(q))
      );
    });
  }, [activeTab, historySubTab, utangList, utangFilter, deferredHistorySearch]);



  const activeRestockProduct = useMemo(
    () => (restockTarget ? products.find((p) => p.id === restockTarget.productId) || null : null),
    [products, restockTarget]
  );

  // Theme Helper Classes
  const bgCls = darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900';
  const headerCls = darkMode
    ? 'bg-slate-900/95 border-slate-800'
    : 'bg-white/95 border-slate-200/80';
  const cardCls = darkMode
    ? 'bg-slate-900 border-slate-800'
    : 'bg-white border-slate-200/80 shadow-xs';
  const subTextCls = darkMode ? 'text-slate-400' : 'text-slate-500';
  const inputCls = darkMode
    ? 'bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500'
    : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400';

  const navItems = [
    { id: 'scan', label: 'Scan', icon: ScanBarcode, badge: cartItemCount > 0 ? cartItemCount : null },
    { id: 'products', label: 'Products', icon: Package, badge: null },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, badge: lowStockProducts.length > 0 ? lowStockProducts.length : null, badgeTone: 'rose' },
    { id: 'history', label: 'History', icon: History, badge: unpaidUtangCount > 0 ? unpaidUtangCount : null, badgeTone: 'amber' },
    { id: 'settings', label: 'Settings', icon: Settings, badge: null },
  ];

  const handleTabSwitch = (nextTabId) => {
    if (nextTabId === activeTab) return;

    const isCameraRunning = Array.from(document.querySelectorAll('video')).some(
      (v) =>
        v.srcObject &&
        typeof v.srcObject.getTracks === 'function' &&
        v.srcObject.getTracks().some((track) => track.readyState === 'live')
    );

    if (isCameraRunning) {
      showToast('Please turn off the camera first', 'warn');
      return;
    }

    setActiveTab(nextTabId);
  };

  // ==========================================================================
  // RENDER (PINNED 5-TAB MOBILE VIEWPORT SHELL)
  // ==========================================================================

  return (
    <div
      className={`fixed inset-0 flex items-center justify-center sm:p-4 overflow-hidden select-none ${
        darkMode ? 'bg-slate-950' : 'bg-slate-200/70'
      }`}
    >
      {/* Hidden offscreen node for background ZXing frame decoding */}
      <div
        id="zxing-aux-node"
        className="fixed -left-[9999px] top-0 w-1 h-1 opacity-0 pointer-events-none overflow-hidden"
        aria-hidden="true"
      />
      {/* Hidden JSON import input */}
      <input
        ref={importFileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={handleImportJSONFile}
      />

      {/* Mobile App Frame (Locked height so bottom 5 tabs are ALWAYS visible) */}
      <div
        className={`relative w-full h-full sm:max-w-md sm:h-[min(860px,calc(100dvh-2rem))] sm:rounded-[2.2rem] sm:border sm:shadow-2xl flex flex-col overflow-hidden ${bgCls} ${
          darkMode ? 'sm:border-slate-800' : 'sm:border-slate-300/80'
        }`}
      >
        {/* Floating Toast */}
        {toast && (
          <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-40 w-[90%] max-w-xs">
            <div
              key={toast.id || toast.message}
              className={`animate-pos-pop px-3.5 py-2.5 rounded-2xl shadow-xl text-xs font-extrabold flex items-center gap-2 border ${
                toast.tone === 'warn' || toast.tone === 'error'
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-900 text-white border-slate-700'
              }`}
            >
              {toast.tone === 'warn' || toast.tone === 'error' ? (
                <AlertTriangle className="w-4 h-4 shrink-0 animate-pos-shake" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 animate-pos-badge" />
              )}
              <span className="truncate">{toast.message}</span>
            </div>
          </div>
        )}

        {availableUpdate && (
          <div className="bg-emerald-600 text-white px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold shrink-0 z-30">
            <span className="truncate">New version {availableUpdate.version} available!</span>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={availableUpdate.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-lg bg-white text-emerald-700 font-extrabold active:scale-95"
              >
                Update
              </a>
              <button
                type="button"
                onClick={() => setAvailableUpdate(null)}
                className="text-white/80 hover:text-white px-1"
                aria-label="Dismiss update banner"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* PINNED HEADER */}
        <header
          className={`shrink-0 px-4 py-3 border-b backdrop-blur-md flex items-center justify-between gap-2 z-20 ${headerCls}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AppLogo size={36} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-black tracking-tight truncate">
                  {settings.storeName || 'TindahanPOS'}
                </h1>
                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 shrink-0">
                  v2.4.5
                </span>
              </div>
              <p className={`text-[10px] font-semibold leading-none mt-0.5 truncate ${subTextCls}`}>
                {activeTab === 'scan'
                  ? scanMode === 'checkout'
                    ? 'Fast Customer Checkout'
                    : 'Add / Restock Inventory'
                  : activeTab === 'products'
                  ? `${products.length} Unified Products`
                  : activeTab === 'analytics'
                  ? 'Real-Time Store Analytics'
                  : activeTab === 'history'
                  ? historySubTab === 'utang'
                    ? `${unpaidUtangCount} Unpaid Pautang`
                    : `${sales.length} Sales Receipts`
                  : 'Store Settings & Backup'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className={`p-2 rounded-xl active:scale-95 transition-all shrink-0 ${
              darkMode
                ? 'bg-slate-800 text-amber-400'
                : 'bg-slate-100 text-slate-700'
            }`}
            title="Toggle Light / Night Mode"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        {/* INTERNAL SCROLLING CONTENT ONLY */}
        <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-3.5 select-text">
          {/* ============================================================== */}
          {activeTab === 'scan' && (
            <ScanTab
              activeRestockProduct={activeRestockProduct}
              camCaps={camCaps}
              cameraActive={cameraActive}
              cameraError={cameraError}
              cardCls={cardCls}
              cart={cart}
              cartItemCount={cartItemCount}
              cartTotal={cartTotal}
              darkMode={darkMode}
              handleAddToCart={handleAddToCart}
              handleCycleZoom={handleCycleZoom}
              handleQuickRestock={handleQuickRestock}
              handleRemoveCartItem={handleRemoveCartItem}
              handleResolvedScan={handleResolvedScan}
              handleToggleTorch={handleToggleTorch}
              handleUpdateCartQty={handleUpdateCartQty}
              manualBarcodeInput={manualBarcodeInput}
              nativeStreamRef={nativeStreamRef}
              nativeVideoRef={nativeVideoRef}
              products={products}
              requestClearCart={requestClearCart}
              restockTarget={restockTarget}
              scanMode={scanMode}
              scanPassLabel={scanPassLabel}
              setActiveTab={setActiveTab}
              setCashTendered={setCashTendered}
              setCheckoutMode={setCheckoutMode}
              setFlavorPickerProduct={setFlavorPickerProduct}
              setManualBarcodeInput={setManualBarcodeInput}
              setRestockModalState={setRestockModalState}
              setRestockTarget={setRestockTarget}
              setScanMode={setScanMode}
              setShowCheckoutModal={setShowCheckoutModal}
              setUtangCustomerName={setUtangCustomerName}
              setUtangDate={setUtangDate}
              setUtangDownpayment={setUtangDownpayment}
              setUtangNote={setUtangNote}
              startCameraScanner={startCameraScanner}
              stopCameraScanner={stopCameraScanner}
              subTextCls={subTextCls}
              torchOn={torchOn}
              usingNativeCam={usingNativeCam}
              zoomLevel={zoomLevel}
            />
          )}

          {activeTab === 'products' && (
            <ProductsTab
              cardCls={cardCls}
              darkMode={darkMode}
              filteredProducts={filteredProducts}
              handleAddToCart={handleAddToCart}
              inputCls={inputCls}
              lowStockLimit={lowStockLimit}
              productCategory={productCategory}
              productSearch={productSearch}
              productSort={productSort}
              productViewMode={productViewMode}
              products={products}
              requestDeleteProduct={requestDeleteProduct}
              setFlavorPickerProduct={setFlavorPickerProduct}
              setLabelProduct={setLabelProduct}
              setProductCategory={setProductCategory}
              setProductFormState={setProductFormState}
              setProductSearch={setProductSearch}
              setProductSort={setProductSort}
              setProductViewMode={setProductViewMode}
              setRestockModalState={setRestockModalState}
              subTextCls={subTextCls}

              isOwnerAllowed={isOwnerAllowed}
              onRequestPinUnlock={() => setPinModalMode('unlock')}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsTab
              totalUnpaidPautang={totalUnpaidPautang}
              unpaidUtangCount={unpaidUtangCount}
              overdueUtangCount={overdueUtangCount}
              analyticsData={analyticsData}
              analyticsRange={analyticsRange}
              cardCls={cardCls}
              darkMode={darkMode}
              lowStockLimit={lowStockLimit}
              lowStockProducts={lowStockProducts}
              products={products}
              sales={sales}
              utangList={utangList}
              setActiveTab={setActiveTab}
              setAnalyticsRange={setAnalyticsRange}
              setHistorySubTab={setHistorySubTab}
              setRestockModalState={setRestockModalState}
              subTextCls={subTextCls}

              isOwnerAllowed={isOwnerAllowed}
              onRequestPinUnlock={() => setPinModalMode('unlock')}
            />
          )}

          {activeTab === 'history' && (
            <HistoryTab
              cardCls={cardCls}
              darkMode={darkMode}
              expandedUtangId={expandedUtangId}
              filteredSales={filteredSales}
              filteredUtang={filteredUtang}
              handleCopyUtangReminder={handleCopyUtangReminder}
              historySearch={historySearch}
              historySubTab={historySubTab}
              inputCls={inputCls}
              requestDeleteSale={requestDeleteSale}
              requestDeleteUtang={requestDeleteUtang}
              sales={sales}
              setExpandedUtangId={setExpandedUtangId}
              setHistorySearch={setHistorySearch}
              setHistorySubTab={setHistorySubTab}
              setPaymentModalRecord={setPaymentModalRecord}
              setSelectedReceipt={setSelectedReceipt}
              setUtangFilter={setUtangFilter}
              subTextCls={subTextCls}
              utangFilter={utangFilter}

              
              overdueUtangCount={overdueUtangCount}
              totalUnpaidPautang={totalUnpaidPautang}
              unpaidUtangCount={unpaidUtangCount}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              cardCls={cardCls}
              darkMode={darkMode}
              handleCopyBackupText={handleCopyBackupText}
              handleExportJSON={handleExportJSON}
              importFileRef={importFileRef}
              inputCls={inputCls}
              sales={sales}
              setCart={setCart}
              setConfirmState={setConfirmState}
              setDarkMode={setDarkMode}
              setProducts={setProducts}
              setSales={setSales}
              setSettings={setSettings}
              setShowBackupPasteModal={setShowBackupPasteModal}
              setUtangList={setUtangList}
              settings={settings}
              showToast={showToast}
              subTextCls={subTextCls}

              //newUpdateForPin&Backup
              pinConfig={pinConfig}
              isOwnerAllowed={isOwnerAllowed}
              backupInfo={backupInfo}
              onRequestPinSetup={() => setPinModalMode('setup')}
              onRequestPinUnlock={() => setPinModalMode('unlock')}
              onRequestPinDisable={() => setPinModalMode('disable')}
              onLockBantayMode={handleLockBantayMode}
              onExportBackupFile={handleExportBackupFile}
              onImportBackupFile={handleImportBackupFile}


              scanIntervalMs={scanIntervalMs}
              setScanIntervalMs={setScanIntervalMs}
            />
          )}
        </main>

        {/* PINNED 5-TAB BOTTOM NAVIGATION (ALWAYS VISIBLE, NO SCROLL REQUIRED) */}
        <nav
          className={`shrink-0 border-t backdrop-blur-md px-1.5 pt-1.5 grid grid-cols-5 gap-1 z-20 ${headerCls}`}
          style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom, 0px))' }}
        >
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badgeBg =
              tab.badgeTone === 'rose'
                ? 'bg-rose-500 text-white'
                : tab.badgeTone === 'amber'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-emerald-600 text-white';

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`relative py-1.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all active:scale-95 ${
                  active
                    ? darkMode
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-emerald-50 text-emerald-700'
                    : darkMode
                    ? 'text-slate-400'
                    : 'text-slate-500'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 2} />
                  {tab.badge !== null && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black flex items-center justify-center ${badgeBg}`}
                    >
                      {tab.badge > 99 ? '99+' : tab.badge}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-extrabold leading-none">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* MODALS */}
        {flavorPickerProduct && (
          <FlavorPickerModal
            product={flavorPickerProduct}
            darkMode={darkMode}
            onClose={() => setFlavorPickerProduct(null)}
            onConfirmAdd={handleAddToCart}
          />
        )}

        {restockModalState && (
          <RestockModal
            product={restockModalState.product}
            initialFlavor={restockModalState.flavor}
            lowStockLimit={lowStockLimit}
            darkMode={darkMode}
            onClose={() => setRestockModalState(null)}
            onConfirm={handleConfirmCustomRestock}
          />
        )}

        {productFormState.open && (
          <ProductFormModal
            open={productFormState.open}
            editingProduct={productFormState.editing}
            prefillData={productFormState.prefill}
            products={products}
            lowStockLimit={lowStockLimit}
            darkMode={darkMode}
            onClose={() => setProductFormState({ open: false, editing: null, prefill: null })}
            onSave={handleSaveProduct}
          />
        )}

        {labelProduct && (
          <BarcodeLabelModal
            product={labelProduct}
            darkMode={darkMode}
            onClose={() => setLabelProduct(null)}
            onCopy={async (code) => {
              const ok = await copyTextSafe(code);
              showToast(ok ? `Copied ${code}` : 'Copy failed', ok ? 'success' : 'warn');
            }}
          />
        )}

        {showCheckoutModal && (
          <CheckoutModal
            open={showCheckoutModal}
            cart={cart}
            cartTotal={cartTotal}
            checkoutMode={checkoutMode}
            setCheckoutMode={setCheckoutMode}
            cashTendered={cashTendered}
            setCashTendered={setCashTendered}
            utangCustomerName={utangCustomerName}
            setUtangCustomerName={setUtangCustomerName}
            utangDownpayment={utangDownpayment}
            setUtangDownpayment={setUtangDownpayment}
            utangDate={utangDate}
            setUtangDate={setUtangDate}
            utangNote={utangNote}
            setUtangNote={setUtangNote}
            recentCustomers={recentCustomers}
            utangList={utangList}
            darkMode={darkMode}
            onClose={() => setShowCheckoutModal(false)}
            onConfirm={handleCompleteSale}
          />
        )}

        <PinModal
          mode={pinModalMode}
          pinConfig={pinConfig}
          darkMode={darkMode}
          onClose={() => setPinModalMode(null)}
          onSavePin={handleSavePinConfig}
          onUnlockSuccess={handleUnlockSuccess}
          onDisableSuccess={handleDisablePin}
        />

        {(completedReceipt || selectedReceipt) && (
          <ReceiptModal
            receipt={completedReceipt || selectedReceipt}
            settings={settings}
            darkMode={darkMode}
            onClose={() => {
              setCompletedReceipt(null);
              setSelectedReceipt(null);
            }}
            onCopyText={handleCopyReceiptText}
          />
        )}

        {paymentModalRecord && (
          <UtangPaymentModal
            record={paymentModalRecord}
            darkMode={darkMode}
            onClose={() => setPaymentModalRecord(null)}
            onConfirmPayment={handleRecordUtangPayment}
          />
        )}

        {showBackupPasteModal && (
          <BackupTextModal
            open={showBackupPasteModal}
            darkMode={darkMode}
            onClose={() => setShowBackupPasteModal(false)}
            onRestore={applyBackupPayload}
          />
        )}

        {confirmState && (
          <ConfirmModal
            config={confirmState}
            darkMode={darkMode}
            onCancel={() => setConfirmState(null)}
            onConfirm={() => confirmState?.onConfirm?.()}
          />
        )}
      </div>
    </div>
  );
}
