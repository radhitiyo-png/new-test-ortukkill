import React, { useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  Banknote,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Flame,
  Inbox,
  Loader2,
  Minus,
  PauseCircle,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Search,
  ShoppingBag,
  StickyNote,
  Tag,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import crestTransparent from '../../assets/images/Gemini_Generated_Image_28w0jh28w0jh28w0-removebg-preview.png';
import { INITIAL_PROMOS, OFFICIAL_CATEGORIES, STORE_INFO } from '../../data/brandConfig';
import { ApiClient } from '../../services/apiClient';
import type {
  CartItem,
  OnlineOrder,
  Product,
  PromoRule,
  TransactionReceipt,
} from '../../types';
import {
  calculateCartTotals,
  calculatePromoDiscount,
  extractProductBrand,
  formatRupiah,
  getUnitPrice,
} from '../../utils/ortukillLogic';

interface PosRegisterPanelProps {
  token: string;
  operatorName: string;
  products: Product[];
  salesHistory: TransactionReceipt[];
  onlineOrders: OnlineOrder[];
  onTransactionCompleted: (receipt: TransactionReceipt, linkedOrderId?: string) => void;
  onOnlineOrderStatusChange: (orderId: string, status: OnlineOrder['status']) => void;
  isActive?: boolean;
}

interface ParkedOrder {
  id: string;
  savedAt: string;
  customerName: string;
  cart: CartItem[];
  useRedPrice: boolean;
  selectedPromo: PromoRule | null;
  manualDiscount: number;
  shippingFee: number;
  notes: string;
  linkedOrderId: string | null;
}

const CATEGORY_TEXT_COLORS: Record<string, string> = {
  ANGGUR: 'text-[#8B1528] dark:text-[#F0647C]',
  BIR: 'text-amber-700 dark:text-amber-400',
  VODKA: 'text-sky-700 dark:text-sky-400',
  ARAK: 'text-emerald-700 dark:text-emerald-400',
  WHISKY: 'text-orange-700 dark:text-orange-400',
  SOJU: 'text-pink-700 dark:text-pink-400',
  RUM: 'text-indigo-700 dark:text-indigo-400',
};

export const PosRegisterPanel: React.FC<PosRegisterPanelProps> = ({
  token,
  operatorName,
  products,
  salesHistory,
  onlineOrders,
  onTransactionCompleted,
  onOnlineOrderStatusChange,
  isActive = true,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const receiptRef = useRef<HTMLDivElement>(null);

  // Catalog filter states
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('SEMUA');
  const [onlyInStock, setOnlyInStock] = useState<boolean>(true);
  const [useRedPrice, setUseRedPrice] = useState<boolean>(true);

  // Active Ticket states
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [selectedPromo, setSelectedPromo] = useState<PromoRule | null>(null);
  const [manualDiscount, setManualDiscount] = useState<number>(0);
  const [shippingFee, setShippingFee] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [linkedOrderId, setLinkedOrderId] = useState<string | null>(null);
  const [showMargin, setShowMargin] = useState<boolean>(false);

  // Collapsible Ticket Extra Panels
  const [activeExtra, setActiveExtra] = useState<'none' | 'discount' | 'shipping' | 'notes'>('none');

  // Parked / Hold orders
  const [parkedOrders, setParkedOrders] = useState<ParkedOrder[]>([]);
  const [showParkedModal, setShowParkedModal] = useState(false);

  // Incoming Online Orders Drawer/Modal
  const [showOrderQueue, setShowOrderQueue] = useState(false);

  // Dedicated Payment Modal states
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'CASH' | 'QRIS' | 'TRANSFER'>('CASH');
  const [cashReceived, setCashReceived] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);

  // Feedback & Receipt Modal
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<TransactionReceipt | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  // Mobile pane switcher (Catalog vs Active Cart)
  const [mobilePane, setMobilePane] = useState<'catalog' | 'cart'>('catalog');

  // Real Top Sellers from Google Sheets salesHistory
  const topSellerSkuSet = useMemo(() => {
    const counts = new Map<string, number>();
    for (const trx of salesHistory) {
      if (trx.status === 'VOIDED') continue;
      for (const it of trx.items || []) {
        if (it.category === 'PROMO' || it.price < 0) continue;
        const key = (it.sku || it.name).toUpperCase();
        counts.set(key, (counts.get(key) || 0) + (Number(it.qty) || 1));
      }
    }
    return new Set(
      Array.from(counts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([k]) => k)
    );
  }, [salesHistory]);

  const pendingOrders = useMemo(
    () =>
      onlineOrders.filter(
        (o) => o.status === 'MENUNGGU_KONFIRMASI' || o.status === 'DIPROSES'
      ),
    [onlineOrders]
  );

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const ci of cart) {
      map.set(ci.product.id, ci.quantity);
    }
    return map;
  }, [cart]);

  const categoryCounts = useMemo(() => {
    const base = onlyInStock ? products.filter((p) => p.stock > 0) : products;
    const counts: Record<string, number> = {
      SEMUA: base.length,
      TERLARIS: base.filter(
        (p) =>
          topSellerSkuSet.has(p.sku.toUpperCase()) || topSellerSkuSet.has(p.name.toUpperCase())
      ).length,
    };
    for (const p of base) {
      const cat = p.category.toUpperCase();
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [products, onlyInStock, topSellerSkuSet]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (onlyInStock && p.stock <= 0) return false;
        if (category === 'TERLARIS') {
          const isTop =
            topSellerSkuSet.has(p.sku.toUpperCase()) ||
            topSellerSkuSet.has(p.name.toUpperCase());
          if (!isTop) return false;
        } else if (category !== 'SEMUA' && p.category.toUpperCase() !== category) {
          return false;
        }
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          extractProductBrand(p.name).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aStock = a.stock > 0 ? 1 : 0;
        const bStock = b.stock > 0 ? 1 : 0;
        if (aStock !== bStock) return bStock - aStock;
        return b.stock - a.stock || a.name.localeCompare(b.name);
      });
  }, [products, search, category, onlyInStock, topSellerSkuSet]);

  // Cart & Totals math
  const rawSubtotal = useMemo(
    () =>
      cart.reduce(
        (sum, ci) => sum + getUnitPrice(ci.product, ci.useRedPrice ?? useRedPrice) * ci.quantity,
        0
      ),
    [cart, useRedPrice]
  );

  const promoDiscount = useMemo(
    () => calculatePromoDiscount(rawSubtotal, selectedPromo),
    [rawSubtotal, selectedPromo]
  );

  const effectiveDiscount = promoDiscount > 0 ? promoDiscount : manualDiscount;

  const totals = useMemo(
    () => calculateCartTotals(cart, effectiveDiscount, shippingFee, useRedPrice),
    [cart, effectiveDiscount, shippingFee, useRedPrice]
  );

  const cashShortfall =
    paymentMethod === 'CASH' && cashReceived > 0 && cashReceived < totals.grandTotal
      ? totals.grandTotal - cashReceived
      : 0;
  const cashChange =
    paymentMethod === 'CASH' && cashReceived >= totals.grandTotal
      ? cashReceived - totals.grandTotal
      : 0;

  // Smart quick cash bills tailored to current total
  const quickCashNominals = useMemo(() => {
    const gt = totals.grandTotal;
    const set = new Set<number>([50000, 100000, 150000, 200000, 300000, 500000]);
    if (gt > 0) {
      const next50k = Math.ceil(gt / 50000) * 50000;
      const next100k = Math.ceil(gt / 100000) * 100000;
      if (next50k > gt) set.add(next50k);
      if (next100k > gt) set.add(next100k);
    }
    return Array.from(set)
      .filter((v) => v >= gt || gt === 0)
      .sort((a, b) => a - b)
      .slice(0, 5);
  }, [totals.grandTotal]);

  // Keyboard shortcuts for pro cashiers: "/" focuses search, "Ctrl+Enter" opens Payment Modal
  useEffect(() => {
    if (!isActive) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (e.key === '/' && !isInput && !showPaymentModal && !activeReceipt) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (cart.length > 0 && !showPaymentModal && !activeReceipt) {
          e.preventDefault();
          openPaymentModal();
        }
      } else if (e.key === 'Escape') {
        if (showPaymentModal) setShowPaymentModal(false);
        else if (showOrderQueue) setShowOrderQueue(false);
        else if (showParkedModal) setShowParkedModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, cart.length, showPaymentModal, activeReceipt, showOrderQueue, showParkedModal]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  };

  const toggleItemRedPrice = (productId: string) => {
    setCart((prev) =>
      prev.map((i) => {
        if (i.product.id !== productId) return i;
        const current = i.useRedPrice ?? useRedPrice;
        return { ...i, useRedPrice: !current };
      })
    );
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      e.preventDefault();
      const q = search.trim().toLowerCase();
      const exactSku = products.find((p) => p.sku.toLowerCase() === q);
      const target = exactSku || (filteredProducts.length === 1 ? filteredProducts[0] : null);
      if (target) {
        addToCart(target);
        setSearch('');
        showToast('ok', `Ditambahkan: ${target.name}`);
      }
    }
  };

  const resetActiveTicket = () => {
    setCart([]);
    setCustomerName('');
    setSelectedPromo(null);
    setManualDiscount(0);
    setShippingFee(0);
    setCashReceived(0);
    setNotes('');
    setLinkedOrderId(null);
    setActiveExtra('none');
  };

  const handleParkOrder = () => {
    if (cart.length === 0) return;
    const parked: ParkedOrder = {
      id: `HOLD-${String(Date.now()).slice(-4)}`,
      savedAt: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      customerName: customerName.trim() || 'Pelanggan Umum',
      cart,
      useRedPrice,
      selectedPromo,
      manualDiscount,
      shippingFee,
      notes,
      linkedOrderId,
    };
    setParkedOrders((prev) => [parked, ...prev]);
    resetActiveTicket();
    showToast('ok', `Pesanan ${parked.customerName} ditahan (${parked.id}).`);
  };

  const handleResumeParked = (parked: ParkedOrder) => {
    setCart(parked.cart);
    setCustomerName(parked.customerName === 'Pelanggan Umum' ? '' : parked.customerName);
    setUseRedPrice(parked.useRedPrice);
    setSelectedPromo(parked.selectedPromo);
    setManualDiscount(parked.manualDiscount);
    setShippingFee(parked.shippingFee);
    setNotes(parked.notes);
    setLinkedOrderId(parked.linkedOrderId);
    setParkedOrders((prev) => prev.filter((p) => p.id !== parked.id));
    setShowParkedModal(false);
    setMobilePane('cart');
    showToast('ok', `Pesanan tahanan ${parked.id} dimuat kembali.`);
  };

  const handleLoadOnlineOrder = (order: OnlineOrder) => {
    const mapped: CartItem[] = [];
    for (const item of order.items) {
      const found = products.find(
        (p) => p.sku.toUpperCase() === item.sku.toUpperCase() || p.id === item.productId
      );
      if (found) {
        mapped.push({ product: found, quantity: item.qty });
      } else {
        mapped.push({
          product: {
            id: item.productId,
            sku: item.sku,
            name: item.name,
            category: item.category,
            stock: 99,
            price: item.regularPrice || item.price,
            redPrice: item.redPrice || item.price,
            cost: 0,
          },
          quantity: item.qty,
        });
      }
    }
    setCart(mapped);
    setCustomerName(order.customerName);
    setShippingFee(order.shippingFee || 0);
    setUseRedPrice(order.useRedPrice);
    setPaymentMethod(
      order.paymentMethod === 'TRANSFER' || order.paymentMethod === 'QRIS'
        ? order.paymentMethod
        : 'CASH'
    );
    setNotes(order.notes || order.addressDetails || '');
    setLinkedOrderId(order.id);
    setShowOrderQueue(false);
    setMobilePane('cart');
    if (order.status === 'MENUNGGU_KONFIRMASI') {
      onOnlineOrderStatusChange(order.id, 'DIPROSES');
    }
    showToast('ok', `Pesanan online ${order.id} (${order.customerName}) dimuat ke kasir.`);
  };

  const openPaymentModal = () => {
    if (cart.length === 0) {
      showToast('err', 'Keranjang kasir masih kosong.');
      return;
    }
    setCashReceived(0);
    setShowPaymentModal(true);
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;
    if (paymentMethod === 'CASH' && cashReceived > 0 && cashReceived < totals.grandTotal) {
      showToast('err', `Uang diterima masih kurang ${formatRupiah(totals.grandTotal - cashReceived)}.`);
      return;
    }

    setSubmitting(true);
    try {
      const now = new Date();
      const dd = String(now.getDate()).padStart(2, '0');
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const yyyy = now.getFullYear();
      const dateFormatted = `${dd}/${mm}/${yyyy}`;
      const dateYmd = `${yyyy}-${mm}-${dd}`;
      const timeStr = now.toLocaleTimeString('id-ID', { hour12: false });
      const trxId = `TRX-${yyyy}${mm}${dd}-${String(now.getTime()).slice(-4)}`;

      const items = cart.map((ci) => {
        const itemRed = ci.useRedPrice ?? useRedPrice;
        const unitPrice = getUnitPrice(ci.product, itemRed);
        const regularPrice = ci.product.price;
        const cost = Number(ci.product.cost ?? ci.product.purchasePrice ?? 0);
        return {
          productId: ci.product.id,
          sku: ci.product.sku,
          name: ci.product.name,
          category: ci.product.category,
          qty: ci.quantity,
          price: unitPrice,
          regularPrice,
          cost,
          subtotal: unitPrice * ci.quantity,
          total: unitPrice * ci.quantity,
          margin: (unitPrice - cost) * ci.quantity,
          isRedPrice: itemRed,
        };
      });

      if (effectiveDiscount > 0) {
        items.push({
          productId: selectedPromo?.code || 'PROMO',
          sku: selectedPromo?.code || 'PROMO',
          name: selectedPromo?.name || 'DISKON KASIR',
          category: 'PROMO',
          qty: 1,
          price: -effectiveDiscount,
          regularPrice: -effectiveDiscount,
          cost: 0,
          subtotal: -effectiveDiscount,
          total: -effectiveDiscount,
          margin: -effectiveDiscount,
          isRedPrice: false,
        });
      }

      const finalCashReceived =
        paymentMethod === 'CASH'
          ? cashReceived >= totals.grandTotal
            ? cashReceived
            : totals.grandTotal
          : totals.grandTotal;

      const receipt: TransactionReceipt = {
        id: trxId,
        date: dateFormatted,
        dateYmd,
        transactionDate: `${dateFormatted} ${timeStr}`,
        websiteTime: timeStr,
        createdAt: now.getTime(),
        paymentMethod,
        items,
        totalQty: totals.totalQty,
        subtotal: totals.subtotal,
        discount: effectiveDiscount,
        shippingFee: totals.shippingFee,
        total: totals.grandTotal,
        margin: totals.estimatedMargin,
        cashReceived: finalCashReceived,
        cashChange: paymentMethod === 'CASH' ? Math.max(0, finalCashReceived - totals.grandTotal) : 0,
        customerName: customerName.trim() || 'Pelanggan Umum',
        cashier: operatorName,
        notes: notes.trim(),
        promoCode: selectedPromo?.code,
        promoName: selectedPromo?.name,
        status: 'COMPLETED',
        isResellerMode: useRedPrice,
      };

      const gasRes = await ApiClient.saveTransaction(token, receipt);
      if (linkedOrderId) {
        await ApiClient.updateOnlineOrderStatus(token, linkedOrderId, 'SELESAI', trxId).catch(
          () => undefined
        );
      }

      onTransactionCompleted(receipt, linkedOrderId || undefined);
      setShowPaymentModal(false);
      setActiveReceipt(receipt);
      resetActiveTicket();
      showToast(
        'ok',
        gasRes?.success
          ? `Transaksi ${trxId} tersimpan ke Google Sheets LOG_PENJUALAN.`
          : `Transaksi ${trxId} dicatat (${gasRes?.message || 'cek sinkronisasi'}).`
      );
    } catch (err: any) {
      showToast('err', err.message || 'Gagal memproses transaksi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadReceipt = async () => {
    if (!receiptRef.current || !activeReceipt) return;
    try {
      let dataUrl: string;
      try {
        dataUrl = await toPng(receiptRef.current, { pixelRatio: 2, backgroundColor: '#FFFFFF' });
      } catch {
        dataUrl = await toPng(receiptRef.current, {
          pixelRatio: 2,
          backgroundColor: '#FFFFFF',
          skipFonts: true,
        });
      }
      const a = document.createElement('a');
      a.download = `STRUK-${activeReceipt.id}.png`;
      a.href = dataUrl;
      a.click();
    } catch (err) {
      console.error('Receipt PNG error:', err);
    }
  };

  const handleCopyReceiptText = async () => {
    if (!activeReceipt) return;
    const lines = [
      `*STRUK ${STORE_INFO.shortName} (${STORE_INFO.gmbName})*`,
      `No: ${activeReceipt.id}`,
      `Waktu: ${activeReceipt.transactionDate}`,
      `Pelanggan: ${activeReceipt.customerName}`,
      `Bayar: ${activeReceipt.paymentMethod}`,
      '----------------------------',
      ...activeReceipt.items.map(
        (it) => `- ${it.name} x${it.qty}: ${formatRupiah(it.total)}`
      ),
      '----------------------------',
      ...(activeReceipt.shippingFee ? [`Ongkir: ${formatRupiah(activeReceipt.shippingFee)}`] : []),
      `*TOTAL: ${formatRupiah(activeReceipt.total)}*`,
      ...(activeReceipt.paymentMethod === 'CASH'
        ? [
            `Tunai: ${formatRupiah(activeReceipt.cashReceived || activeReceipt.total)}`,
            `Kembali: ${formatRupiah(activeReceipt.cashChange || 0)}`,
          ]
        : []),
      `Terima kasih · WA CS ${STORE_INFO.phone}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedReceipt(true);
      setTimeout(() => setCopiedReceipt(false), 2000);
    } catch {
      // ignore
    }
  };

  const posCategories = ['SEMUA', 'TERLARIS', ...OFFICIAL_CATEGORIES.filter((c) => c !== 'SEMUA')];

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      {/* Subtle Toast Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 shrink-0 ${
            feedback.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/45 text-emerald-800 dark:text-emerald-300'
              : 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/45 text-rose-800 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Tutup notifikasi"
            className="opacity-70 hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Mobile View Switcher (Catalog vs Active Cart) */}
      <div className="lg:hidden grid grid-cols-2 gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setMobilePane('catalog')}
          className={`py-2.5 rounded-xl text-xs font-bold border transition-colors ${
            mobilePane === 'catalog'
              ? 'bg-[#8B1528] text-white border-[#8B1528]'
              : 'bg-white dark:bg-[#181316] text-[#534A4D] dark:text-[#C0B5BA] border-[#E2E5EB] dark:border-[#2E252A]'
          }`}
        >
          Pilih Produk ({filteredProducts.length})
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('cart')}
          className={`py-2.5 rounded-xl text-xs font-bold border transition-colors flex items-center justify-center gap-1.5 ${
            mobilePane === 'cart'
              ? 'bg-[#8B1528] text-white border-[#8B1528]'
              : 'bg-white dark:bg-[#181316] text-[#534A4D] dark:text-[#C0B5BA] border-[#E2E5EB] dark:border-[#2E252A]'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>
            Struk ({totals.totalQty}) · {formatRupiah(totals.grandTotal)}
          </span>
        </button>
      </div>

      {/* Main Full-Height Split Terminal */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT PANE (~64%): High-Speed Product Picker */}
        <section
          aria-label="Katalog Kasir"
          className={`lg:col-span-7 xl:col-span-8 flex flex-col min-h-0 bg-white dark:bg-[#181316] rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] shadow-xs overflow-hidden transition-colors duration-200 ${
            mobilePane === 'cart' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Search + Mode Controls Toolbar */}
          <div className="p-3.5 border-b border-[#E2E5EB] dark:border-[#2E252A] space-y-3 bg-white dark:bg-[#181316] shrink-0">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Instant Search / SKU Scan */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#786E71] dark:text-[#9C9096] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <label htmlFor="pos-product-search" className="sr-only">
                  Cari produk atau scan SKU
                </label>
                <input
                  ref={searchInputRef}
                  id="pos-product-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Cari minuman, brand, atau scan SKU lalu tekan Enter ( / )"
                  className="w-full h-11 pl-10 pr-9 rounded-xl bg-[#F6F7F9] dark:bg-[#221B1F] border border-[#DCE0E6] dark:border-[#362B31] text-sm text-[#181314] dark:text-[#F7F3F1] placeholder-[#7B828E] dark:placeholder-[#8E8287] focus:outline-none focus:bg-white dark:focus:bg-[#1C161A] focus:border-[#8B1528] dark:focus:border-[#F0647C] focus:ring-2 focus:ring-[#8B1528]/15 dark:focus:ring-[#F0647C]/20"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#786E71] dark:text-[#9C9096] hover:text-[#181314] dark:hover:text-[#F7F3F1]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Price Tier Switch */}
              <div
                role="group"
                aria-label="Mode harga kasir"
                className="inline-flex p-1 rounded-xl bg-[#F3F4F6] dark:bg-[#221B1F] border border-[#E2E5EB] dark:border-[#362B31] shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setUseRedPrice(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    !useRedPrice
                      ? 'bg-white dark:bg-[#33272D] text-[#181314] dark:text-[#F7F3F1] shadow-xs'
                      : 'text-[#6B7280] dark:text-[#9C9096] hover:text-[#181314] dark:hover:text-[#F7F3F1]'
                  }`}
                >
                  Reguler
                </button>
                <button
                  type="button"
                  onClick={() => setUseRedPrice(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                    useRedPrice
                      ? 'bg-[#8B1528] text-white shadow-xs'
                      : 'text-[#6B7280] dark:text-[#9C9096] hover:text-[#181314] dark:hover:text-[#F7F3F1]'
                  }`}
                >
                  Harga Merah
                </button>
              </div>

              {/* Ready Only toggle */}
              <button
                type="button"
                onClick={() => setOnlyInStock((v) => !v)}
                className={`h-10 px-3 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  onlyInStock
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                    : 'border-[#DCE0E6] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-[#534A4D] dark:text-[#C0B5BA] hover:bg-[#F6F7F9] dark:hover:bg-[#2B2227]'
                }`}
              >
                {onlyInStock ? 'Ready Saja' : 'Semua Stok'}
              </button>
            </div>

            {/* Category Tabs with Top Sellers */}
            <div
              role="tablist"
              aria-label="Kategori produk kasir"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
            >
              {posCategories.map((c) => {
                const count = categoryCounts[c] ?? 0;
                if (c !== 'SEMUA' && c !== 'TERLARIS' && count === 0) return null;
                const active = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setCategory(c)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors border ${
                      active
                        ? 'bg-[#8B1528] text-white border-[#8B1528]'
                        : 'bg-[#F6F7F9] dark:bg-[#221B1F] text-[#4B5563] dark:text-[#C0B5BA] border-transparent dark:border-[#2E252A] hover:bg-[#ECEEF2] dark:hover:bg-[#2C2328] hover:text-[#181314] dark:hover:text-[#F7F3F1]'
                    }`}
                  >
                    {c === 'TERLARIS' && (
                      <Flame className={`w-3.5 h-3.5 ${active ? 'text-amber-300' : 'text-amber-600 dark:text-amber-400'}`} />
                    )}
                    <span>{c}</span>
                    <span className={`font-mono text-[11px] ${active ? 'text-white/80' : 'text-[#8A8F99] dark:text-[#8E8287]'}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable High-Contrast Product Grid */}
          <div className="flex-1 overflow-y-auto p-3.5 bg-[#F8F9FB] dark:bg-[#130E11]">
            {filteredProducts.length === 0 ? (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center p-6">
                <p className="text-sm font-bold text-[#181314] dark:text-[#F7F3F1]">Produk tidak ditemukan</p>
                <p className="text-xs text-[#6B7280] dark:text-[#9C9096] mt-1">
                  Coba ubah kata kunci pencarian atau tampilkan semua stok.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategory('SEMUA');
                    setOnlyInStock(false);
                  }}
                  className="mt-3 px-4 py-2 rounded-lg bg-[#8B1528] text-white text-xs font-semibold hover:bg-[#A61B32]"
                >
                  Reset Filter
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-2.5">
                {filteredProducts.map((p) => {
                  const qtyInCart = cartQtyMap.get(p.id) || 0;
                  const price = getUnitPrice(p, useRedPrice);
                  const outOfStock = p.stock <= 0;
                  const isLow = p.stock > 0 && p.stock <= 5;
                  const catTone = CATEGORY_TEXT_COLORS[p.category.toUpperCase()] || 'text-[#6B7280] dark:text-[#9C9096]';

                  return (
                    <div
                      key={p.id}
                      className={`group relative rounded-xl border transition-all duration-150 flex flex-col justify-between p-3.5 select-none ${
                        qtyInCart > 0
                          ? 'bg-[#FDF5F6] dark:bg-[#2B1218] border-[#8B1528] dark:border-[#C42540] ring-1 ring-[#8B1528]/30 dark:ring-[#C42540]/35 shadow-xs'
                          : 'bg-white dark:bg-[#1E171B] border-[#E2E5EB] dark:border-[#32272D] hover:border-[#8B1528]/50 dark:hover:border-[#F0647C]/50 hover:shadow-sm'
                      } ${outOfStock ? 'opacity-55' : ''}`}
                    >
                      {/* Main clickable area adds +1 to cart */}
                      <button
                        type="button"
                        onClick={() => addToCart(p)}
                        className="text-left flex-1 flex flex-col justify-between gap-2 focus-visible:outline-none"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1 text-[11px] mb-1">
                            <span className={`font-bold truncate ${catTone}`}>{p.category}</span>
                            {qtyInCart > 0 ? (
                              <span className="font-mono font-extrabold text-xs px-1.5 py-0.5 rounded-md bg-[#8B1528] text-white tabular-nums">
                                ×{qtyInCart}
                              </span>
                            ) : (
                              <span
                                className={`font-mono font-semibold tabular-nums ${
                                  outOfStock
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : isLow
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                {outOfStock ? 'Habis' : `Stok ${p.stock}`}
                              </span>
                            )}
                          </div>

                          <div className="text-[13px] font-bold text-[#181314] dark:text-[#F7F3F1] leading-snug line-clamp-2 min-h-[2.3rem]">
                            {p.name}
                          </div>

                          <div className="text-[11px] font-mono text-[#7B828E] dark:text-[#9C9096] mt-1 flex items-center justify-between">
                            <span>{p.sku}</span>
                            {qtyInCart > 0 && (
                              <span className={isLow ? 'text-amber-700 dark:text-amber-400' : 'text-[#6B7280] dark:text-[#A89CA1]'}>
                                Sisa {Math.max(0, p.stock - qtyInCart)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="pt-2 mt-1 border-t border-[#ECEEF2] dark:border-[#2E252A] flex items-end justify-between gap-2">
                          <div>
                            <div className="font-mono font-extrabold text-sm sm:text-base text-[#181314] dark:text-[#F7F3F1] tabular-nums">
                              {formatRupiah(price)}
                            </div>
                            {useRedPrice && p.price !== price && (
                              <div className="font-mono text-[10px] text-[#8A8F99] dark:text-[#9C9096] tabular-nums">
                                Reg {formatRupiah(p.price)}
                              </div>
                            )}
                          </div>
                          {qtyInCart === 0 && (
                            <span className="w-7 h-7 rounded-lg bg-[#F3F4F6] dark:bg-[#2B2227] group-hover:bg-[#8B1528] text-[#534A4D] dark:text-[#C0B5BA] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                              <Plus className="w-4 h-4" />
                            </span>
                          )}
                        </div>
                      </button>

                      {/* Inline quick +/- when already in cart */}
                      {qtyInCart > 0 && (
                        <div className="mt-2 pt-2 border-t border-[#8B1528]/15 dark:border-[#C42540]/25 flex items-center justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateCartQty(p.id, -1)}
                            aria-label={`Kurangi ${p.name}`}
                            className="flex-1 h-8 rounded-lg bg-white dark:bg-[#1E171B] border border-[#8B1528]/30 dark:border-[#C42540]/45 text-[#8B1528] dark:text-[#F0647C] hover:bg-[#8B1528] hover:text-white flex items-center justify-center transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => addToCart(p)}
                            aria-label={`Tambah ${p.name}`}
                            className="flex-1 h-8 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] text-white flex items-center justify-center transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANE (~36%): Dedicated Paper-Crisp Active Order Ticket */}
        <section
          aria-label="Struk Aktif Kasir"
          className={`lg:col-span-5 xl:col-span-4 flex flex-col min-h-0 bg-white dark:bg-[#181316] rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] shadow-sm overflow-hidden transition-colors duration-200 ${
            mobilePane === 'catalog' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Ticket Top Header & Queue / Park Controls */}
          <div className="px-4 py-3 border-b border-[#E2E5EB] dark:border-[#2E252A] bg-[#FAF9F7] dark:bg-[#130E11] flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="font-cinzel font-bold text-sm text-[#181314] dark:text-[#F7F3F1] whitespace-nowrap">
                  Struk Aktif
                </h2>
                {totals.totalQty > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#8B1528]/10 dark:bg-[#8B1528]/30 font-mono text-[11px] font-bold text-[#8B1528] dark:text-[#F0647C] tabular-nums whitespace-nowrap shrink-0">
                    {totals.totalQty} btl
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#6B7280] dark:text-[#9C9096] truncate mt-0.5">
                {linkedOrderId ? `Online Order: ${linkedOrderId}` : `Kasir: ${operatorName}`}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Online Order Queue Button */}
              <button
                type="button"
                onClick={() => setShowOrderQueue(true)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-colors whitespace-nowrap ${
                  pendingOrders.length > 0
                    ? 'border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/45 text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70'
                    : 'border-[#DCE0E6] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-[#534A4D] dark:text-[#C0B5BA] hover:bg-[#F3F4F6] dark:hover:bg-[#2C2328]'
                }`}
              >
                <Inbox className="w-3.5 h-3.5" />
                <span>Online ({pendingOrders.length})</span>
              </button>

              {/* Parked Orders Recall Button */}
              {parkedOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowParkedModal(true)}
                  aria-label="Buka pesanan ditahan"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-sky-200 dark:border-sky-900/60 bg-sky-50 dark:bg-sky-950/45 text-sky-800 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-950/70 text-xs font-bold whitespace-nowrap"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{parkedOrders.length}</span>
                </button>
              )}

              {/* Park current order */}
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={handleParkOrder}
                  title="Tahan / Parkir pesanan sementara"
                  aria-label="Tahan pesanan sementara"
                  className="p-2 rounded-lg border border-[#DCE0E6] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-[#534A4D] dark:text-[#C0B5BA] hover:text-[#181314] dark:hover:text-[#F7F3F1] hover:bg-[#F3F4F6] dark:hover:bg-[#2C2328]"
                >
                  <PauseCircle className="w-4 h-4" />
                </button>
              )}

              {/* Clear cart */}
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={resetActiveTicket}
                  title="Kosongkan keranjang"
                  aria-label="Kosongkan keranjang"
                  className="p-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/45 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/70"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Customer Inline Input + Quick Toggle Strip for Diskon / Ongkir / Catatan */}
          <div className="px-4 py-2.5 border-b border-[#EFECE7] dark:border-[#2E252A] space-y-2 shrink-0 bg-white dark:bg-[#181316]">
            <div className="relative">
              <User className="w-3.5 h-3.5 text-[#7B828E] dark:text-[#9C9096] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="pos-customer" className="sr-only">
                Nama Pelanggan
              </label>
              <input
                id="pos-customer"
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nama pelanggan (kosong = Pelanggan Umum)"
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#F6F7F9] dark:bg-[#221B1F] border border-[#E2E5EB] dark:border-[#362B31] text-xs font-medium text-[#181314] dark:text-[#F7F3F1] placeholder-[#8A8F99] dark:placeholder-[#8E8287] focus:outline-none focus:bg-white dark:focus:bg-[#1C161A] focus:border-[#8B1528] dark:focus:border-[#F0647C]"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveExtra((v) => (v === 'discount' ? 'none' : 'discount'))}
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border text-[11px] font-bold transition-colors whitespace-nowrap ${
                  activeExtra === 'discount' || effectiveDiscount > 0
                    ? 'border-[#8B1528]/40 dark:border-[#C42540]/60 bg-[#FDF5F6] dark:bg-[#2B1218] text-[#8B1528] dark:text-[#F0647C]'
                    : 'border-[#E2E5EB] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-[#534A4D] dark:text-[#C0B5BA] hover:bg-[#F6F7F9] dark:hover:bg-[#2C2328]'
                }`}
              >
                <Tag className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {effectiveDiscount > 0 ? `-${formatRupiah(effectiveDiscount)}` : 'Diskon'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveExtra((v) => (v === 'shipping' ? 'none' : 'shipping'))}
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border text-[11px] font-bold transition-colors whitespace-nowrap ${
                  activeExtra === 'shipping' || shippingFee > 0
                    ? 'border-[#8B1528]/40 dark:border-[#C42540]/60 bg-[#FDF5F6] dark:bg-[#2B1218] text-[#8B1528] dark:text-[#F0647C]'
                    : 'border-[#E2E5EB] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-[#534A4D] dark:text-[#C0B5BA] hover:bg-[#F6F7F9] dark:hover:bg-[#2C2328]'
                }`}
              >
                <Truck className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {shippingFee > 0 ? formatRupiah(shippingFee) : 'Ongkir'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveExtra((v) => (v === 'notes' ? 'none' : 'notes'))}
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border text-[11px] font-bold transition-colors whitespace-nowrap ${
                  activeExtra === 'notes' || notes.trim().length > 0
                    ? 'border-[#8B1528]/40 dark:border-[#C42540]/60 bg-[#FDF5F6] dark:bg-[#2B1218] text-[#8B1528] dark:text-[#F0647C]'
                    : 'border-[#E2E5EB] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-[#534A4D] dark:text-[#C0B5BA] hover:bg-[#F6F7F9] dark:hover:bg-[#2C2328]'
                }`}
              >
                <StickyNote className="w-3 h-3 shrink-0" />
                <span>Catatan</span>
              </button>
            </div>

            {/* Expandable Extra Drawer: Discount */}
            {activeExtra === 'discount' && (
              <div className="p-3 rounded-xl bg-[#FAF9F7] dark:bg-[#130E11] border border-[#E6E1DA] dark:border-[#2E252A] space-y-2.5 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {INITIAL_PROMOS.map((promo) => {
                    const active = selectedPromo?.id === promo.id;
                    const eligible = rawSubtotal >= promo.minOrder;
                    return (
                      <button
                        key={promo.id}
                        type="button"
                        disabled={!eligible}
                        onClick={() => {
                          setSelectedPromo(active ? null : promo);
                          if (!active) setManualDiscount(0);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors disabled:opacity-40 ${
                          active
                            ? 'bg-[#8B1528] text-white border-[#8B1528]'
                            : 'bg-white dark:bg-[#221B1F] text-[#181314] dark:text-[#F7F3F1] border-[#DCD6CE] dark:border-[#362B31] hover:border-[#8B1528]/50 dark:hover:border-[#F0647C]/50'
                        }`}
                      >
                        {promo.code}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="pos-manual-discount" className="text-[11px] font-semibold text-[#534A4D] dark:text-[#C0B5BA] whitespace-nowrap">
                    Manual (Rp):
                  </label>
                  <input
                    id="pos-manual-discount"
                    type="number"
                    min={0}
                    step={1000}
                    value={manualDiscount || ''}
                    onChange={(e) => {
                      setSelectedPromo(null);
                      setManualDiscount(Math.max(0, Number(e.target.value) || 0));
                    }}
                    placeholder="0"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] font-mono text-xs text-[#181314] dark:text-[#F7F3F1] tabular-nums"
                  />
                  {[5000, 10000].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        setSelectedPromo(null);
                        setManualDiscount(v);
                      }}
                      className="px-2 py-1.5 rounded-lg bg-white dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] font-mono text-[11px] font-semibold text-[#534A4D] dark:text-[#C0B5BA] hover:border-[#8B1528] dark:hover:border-[#F0647C]"
                    >
                      {v / 1000}rb
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Expandable Extra Drawer: Shipping */}
            {activeExtra === 'shipping' && (
              <div className="p-3 rounded-xl bg-[#FAF9F7] dark:bg-[#130E11] border border-[#E6E1DA] dark:border-[#2E252A] space-y-2 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {[0, 5000, 10000, 15000, 20000].map((fee) => (
                    <button
                      key={fee}
                      type="button"
                      onClick={() => setShippingFee(fee)}
                      className={`px-2.5 py-1.5 rounded-lg border font-mono text-[11px] font-bold transition-colors ${
                        shippingFee === fee
                          ? 'bg-[#8B1528] text-white border-[#8B1528]'
                          : 'bg-white dark:bg-[#221B1F] text-[#181314] dark:text-[#F7F3F1] border-[#DCD6CE] dark:border-[#362B31] hover:border-[#8B1528]/50 dark:hover:border-[#F0647C]/50'
                      }`}
                    >
                      {fee === 0 ? 'Gratis' : `${fee / 1000}rb`}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <label htmlFor="pos-shipping" className="text-[11px] font-semibold text-[#534A4D] dark:text-[#C0B5BA] whitespace-nowrap">
                    Nominal (Rp):
                  </label>
                  <input
                    id="pos-shipping"
                    type="number"
                    min={0}
                    step={1000}
                    value={shippingFee || ''}
                    onChange={(e) => setShippingFee(Math.max(0, Number(e.target.value) || 0))}
                    placeholder="0"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] font-mono text-xs text-[#181314] dark:text-[#F7F3F1] tabular-nums"
                  />
                </div>
              </div>
            )}

            {/* Expandable Extra Drawer: Notes */}
            {activeExtra === 'notes' && (
              <div className="p-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#130E11] border border-[#E6E1DA] dark:border-[#2E252A]">
                <label htmlFor="pos-notes" className="sr-only">
                  Catatan transaksi
                </label>
                <input
                  id="pos-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Kirim dingin, titip di pos satpam..."
                  className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] text-xs text-[#181314] dark:text-[#F7F3F1] placeholder-[#8A8F99] dark:placeholder-[#8E8287]"
                />
              </div>
            )}
          </div>

          {/* Spacious Scrollable Line-Items List */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 min-h-[180px] bg-white dark:bg-[#181316]">
            {cart.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-4">
                <div className="w-12 h-12 rounded-2xl bg-[#F3F4F6] dark:bg-[#221B1F] flex items-center justify-center mb-3">
                  <ShoppingBag className="w-6 h-6 text-[#9CA3AF] dark:text-[#7E7378]" />
                </div>
                <p className="text-sm font-bold text-[#181314] dark:text-[#F7F3F1]">Belum Ada Item di Struk</p>
                <p className="text-xs text-[#6B7280] dark:text-[#9C9096] mt-1 max-w-[240px]">
                  Ketuk produk di sebelah kiri, scan SKU, atau muat pesanan dari antrean online.
                </p>
                {pendingOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowOrderQueue(true)}
                    className="mt-3 px-4 py-2 rounded-lg bg-amber-50 dark:bg-amber-950/45 border border-amber-300 dark:border-amber-800/70 text-amber-900 dark:text-amber-300 text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-950/70"
                  >
                    Lihat {pendingOrders.length} Pesanan Online Masuk
                  </button>
                )}
              </div>
            ) : (
              cart.map((ci) => {
                const itemRed = ci.useRedPrice ?? useRedPrice;
                const unitPrice = getUnitPrice(ci.product, itemRed);
                const hasRedDiff = ci.product.redPrice > 0 && ci.product.redPrice !== ci.product.price;
                return (
                  <div
                    key={ci.product.id}
                    className="p-3 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#E6E1DA] dark:border-[#33282E] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-bold text-[#181314] dark:text-[#F7F3F1] leading-snug">
                          {ci.product.name}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] font-mono text-[#6B7280] dark:text-[#9C9096] tabular-nums">
                          <span>{formatRupiah(unitPrice)}</span>
                          {hasRedDiff && (
                            <button
                              type="button"
                              onClick={() => toggleItemRedPrice(ci.product.id)}
                              className={`font-sans text-[10px] font-bold px-1.5 py-0.5 rounded border transition-colors ${
                                itemRed
                                  ? 'bg-[#8B1528] text-white border-[#8B1528]'
                                  : 'bg-white dark:bg-[#181316] text-[#534A4D] dark:text-[#C0B5BA] border-[#DCD6CE] dark:border-[#3D3138] hover:border-[#8B1528] dark:hover:border-[#F0647C]'
                              }`}
                            >
                              {itemRed ? 'Harga Merah' : 'Reguler'}
                            </button>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateCartQty(ci.product.id, -ci.quantity)}
                        aria-label={`Hapus ${ci.product.name}`}
                        className="p-1 text-[#9CA3AF] dark:text-[#7E7378] hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-lg border border-[#DCD6CE] dark:border-[#3B2F35] bg-white dark:bg-[#181316] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => updateCartQty(ci.product.id, -1)}
                          aria-label={`Kurangi ${ci.product.name}`}
                          className="w-9 h-8 flex items-center justify-center text-[#181314] dark:text-[#F7F3F1] hover:bg-[#F3F4F6] dark:hover:bg-[#2B2227]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-9 text-center font-mono text-xs font-extrabold text-[#181314] dark:text-[#F7F3F1] tabular-nums">
                          {ci.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(ci.product.id, 1)}
                          aria-label={`Tambah ${ci.product.name}`}
                          className="w-9 h-8 flex items-center justify-center text-[#181314] dark:text-[#F7F3F1] hover:bg-[#F3F4F6] dark:hover:bg-[#2B2227]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="font-mono font-extrabold text-sm text-[#181314] dark:text-[#F7F3F1] tabular-nums">
                        {formatRupiah(unitPrice * ci.quantity)}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Sticky Bottom Checkout Summary & Single Dominant Primary CTA */}
          <div className="p-4 border-t border-[#E2E5EB] dark:border-[#2E252A] bg-[#FAF9F7] dark:bg-[#130E11] space-y-3 shrink-0">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-[#534A4D] dark:text-[#C0B5BA]">
                <span>Subtotal</span>
                <span className="font-mono font-semibold text-[#181314] dark:text-[#F7F3F1] tabular-nums">
                  {formatRupiah(totals.subtotal)}
                </span>
              </div>
              {effectiveDiscount > 0 && (
                <div className="flex justify-between text-rose-700 dark:text-rose-400">
                  <span>Diskon {selectedPromo ? `(${selectedPromo.code})` : '(Manual)'}</span>
                  <span className="font-mono font-semibold tabular-nums">
                    -{formatRupiah(effectiveDiscount)}
                  </span>
                </div>
              )}
              {totals.shippingFee > 0 && (
                <div className="flex justify-between text-[#534A4D] dark:text-[#C0B5BA]">
                  <span>Ongkos Kirim</span>
                  <span className="font-mono font-semibold text-[#181314] dark:text-[#F7F3F1] tabular-nums">
                    +{formatRupiah(totals.shippingFee)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between text-[#6B7280] dark:text-[#9C9096] pt-0.5">
                <button
                  type="button"
                  onClick={() => setShowMargin((v) => !v)}
                  className="inline-flex items-center gap-1 hover:text-[#181314] dark:hover:text-[#F7F3F1] transition-colors"
                >
                  {showMargin ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>Est. Margin</span>
                </button>
                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {showMargin ? formatRupiah(totals.estimatedMargin) : '••••••'}
                </span>
              </div>
            </div>

            <div className="pt-2.5 border-t border-[#E2E5EB] dark:border-[#2E252A] flex items-baseline justify-between gap-2">
              <span className="font-cinzel font-bold text-sm text-[#181314] dark:text-[#F7F3F1]">TOTAL TAGIHAN</span>
              <span className="font-mono font-extrabold text-2xl text-[#8B1528] dark:text-[#F0647C] tabular-nums">
                {formatRupiah(totals.grandTotal)}
              </span>
            </div>

            <button
              type="button"
              onClick={openPaymentModal}
              disabled={cart.length === 0}
              className="w-full py-3.5 px-5 rounded-xl bg-[#8B1528] hover:bg-[#A61B32] text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Receipt className="w-4 h-4" />
              <span>
                {cart.length > 0
                  ? `Bayar Sekarang · ${formatRupiah(totals.grandTotal)}`
                  : 'Pilih Produk Dahulu'}
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* DEDICATED PAYMENT TERMINAL MODAL */}
      {showPaymentModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pembayaran Kasir ORTUKILL"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={() => !submitting && setShowPaymentModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] bg-white dark:bg-[#181316] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#E2E5EB] dark:border-[#2E252A] bg-[#FAF9F7] dark:bg-[#130E11] flex items-center justify-between">
              <div>
                <h3 className="font-cinzel font-bold text-lg text-[#181314] dark:text-[#F7F3F1]">Proses Pembayaran</h3>
                <p className="text-xs text-[#6B7280] dark:text-[#9C9096]">
                  {customerName.trim() || 'Pelanggan Umum'} · {totals.totalQty} botol
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowPaymentModal(false)}
                aria-label="Tutup jendela pembayaran"
                className="w-9 h-9 rounded-lg border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] flex items-center justify-center text-[#534A4D] dark:text-[#C0B5BA] hover:text-[#181314] dark:hover:text-[#F7F3F1]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Total Amount Banner */}
              <div className="rounded-xl bg-[#FDF5F6] dark:bg-[#2B1218] border border-[#8B1528]/20 dark:border-[#C42540]/35 p-4 text-center">
                <div className="text-xs font-semibold text-[#8B1528] dark:text-[#F0647C]">TOTAL TAGIHAN</div>
                <div className="font-mono font-extrabold text-3xl text-[#181314] dark:text-[#F7F3F1] tabular-nums mt-0.5">
                  {formatRupiah(totals.grandTotal)}
                </div>
              </div>

              {/* 3 Payment Method Cards */}
              <div>
                <div className="text-xs font-bold text-[#534A4D] dark:text-[#C0B5BA] mb-2">Pilih Metode Pembayaran</div>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'CASH', label: 'Tunai (Cash)', icon: Banknote },
                      { id: 'QRIS', label: 'QRIS', icon: QrCode },
                      { id: 'TRANSFER', label: 'Transfer', icon: CreditCard },
                    ] as const
                  ).map((pm) => {
                    const Icon = pm.icon;
                    const active = paymentMethod === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 text-xs font-bold transition-colors ${
                          active
                            ? 'bg-[#8B1528] border-[#8B1528] text-white shadow-xs'
                            : 'bg-white dark:bg-[#221B1F] border-[#DCD6CE] dark:border-[#362B31] text-[#181314] dark:text-[#F7F3F1] hover:border-[#8B1528]/50 dark:hover:border-[#F0647C]/50 hover:bg-[#FAF9F7] dark:hover:bg-[#2B2227]'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span>{pm.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cash Denomination & Change Calculator */}
              {paymentMethod === 'CASH' ? (
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="pos-cash-received" className="text-xs font-bold text-[#534A4D] dark:text-[#C0B5BA]">
                        Uang Diterima (Rp)
                      </label>
                      {cashReceived > 0 && (
                        <button
                          type="button"
                          onClick={() => setCashReceived(0)}
                          className="text-[11px] font-semibold text-[#8B1528] dark:text-[#F0647C] hover:underline"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <input
                      id="pos-cash-received"
                      type="number"
                      min={0}
                      step={5000}
                      value={cashReceived || ''}
                      onChange={(e) => setCashReceived(Math.max(0, Number(e.target.value) || 0))}
                      placeholder={String(totals.grandTotal)}
                      className="w-full px-4 py-3 rounded-xl bg-[#F6F7F9] dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] font-mono font-extrabold text-xl text-[#181314] dark:text-[#F7F3F1] tabular-nums focus:outline-none focus:bg-white dark:focus:bg-[#1C161A] focus:border-[#8B1528] dark:focus:border-[#F0647C]"
                    />
                  </div>

                  {/* Quick Cash Buttons */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setCashReceived(totals.grandTotal)}
                      className={`px-3 py-2 rounded-lg border text-xs font-bold transition-colors ${
                        cashReceived === totals.grandTotal
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-emerald-50 dark:bg-emerald-950/45 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/60 hover:bg-emerald-100 dark:hover:bg-emerald-950/70'
                      }`}
                    >
                      Uang Pas ({formatRupiah(totals.grandTotal)})
                    </button>
                    {quickCashNominals.map((nom) => (
                      <button
                        key={nom}
                        type="button"
                        onClick={() => setCashReceived(nom)}
                        className={`px-3 py-2 rounded-lg border font-mono text-xs font-bold tabular-nums transition-colors ${
                          cashReceived === nom
                            ? 'bg-[#181314] dark:bg-[#F7F3F1] text-white dark:text-[#181314] border-[#181314] dark:border-[#F7F3F1]'
                            : 'bg-white dark:bg-[#221B1F] text-[#181314] dark:text-[#F7F3F1] border-[#DCD6CE] dark:border-[#362B31] hover:border-[#8B1528] dark:hover:border-[#F0647C]'
                        }`}
                      >
                        {formatRupiah(nom)}
                      </button>
                    ))}
                  </div>

                  {/* Live Change / Shortfall Indicator */}
                  <div
                    className={`p-4 rounded-xl border flex items-center justify-between ${
                      cashShortfall > 0
                        ? 'bg-rose-50 dark:bg-rose-950/45 border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-300'
                        : cashReceived >= totals.grandTotal
                        ? 'bg-emerald-50 dark:bg-emerald-950/45 border-emerald-200 dark:border-emerald-900/60 text-emerald-900 dark:text-emerald-300'
                        : 'bg-[#F6F7F9] dark:bg-[#221B1F] border-[#E2E5EB] dark:border-[#362B31] text-[#534A4D] dark:text-[#C0B5BA]'
                    }`}
                  >
                    <span className="text-xs font-bold">
                      {cashShortfall > 0
                        ? 'KURANG BAYAR'
                        : cashReceived >= totals.grandTotal
                        ? 'KEMBALIAN PELANGGAN'
                        : 'STATUS TUNAI'}
                    </span>
                    <span className="font-mono font-extrabold text-xl tabular-nums">
                      {cashShortfall > 0
                        ? formatRupiah(cashShortfall)
                        : cashReceived >= totals.grandTotal
                        ? formatRupiah(cashChange)
                        : 'Uang Pas'}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900/60 text-xs text-sky-900 dark:text-sky-200 space-y-1">
                  <div className="font-bold">Konfirmasi Pembayaran {paymentMethod}</div>
                  <p>
                    Pastikan dana masuk sebesar{' '}
                    <strong className="font-mono">{formatRupiah(totals.grandTotal)}</strong> sudah
                    terverifikasi sebelum menyelesaikan transaksi.
                  </p>
                </div>
              )}

              {/* Modal Confirm Actions */}
              <div className="flex items-center gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-3.5 rounded-xl border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-xs font-bold text-[#534A4D] dark:text-[#C0B5BA] hover:bg-[#F5F2EE] dark:hover:bg-[#2C2328]"
                >
                  Kembali
                </button>
                <button
                  type="button"
                  disabled={submitting || cashShortfall > 0}
                  onClick={handleCheckout}
                  className="flex-1 py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {submitting
                      ? 'Menyimpan ke Google Sheets...'
                      : 'Selesaikan & Cetak Struk'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INCOMING ONLINE ORDER QUEUE MODAL */}
      {showOrderQueue && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Antrean Pesanan Online Masuk"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={() => setShowOrderQueue(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[82vh] rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] bg-white dark:bg-[#181316] shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E2E5EB] dark:border-[#2E252A] bg-[#FAF9F7] dark:bg-[#130E11] flex items-center justify-between">
              <div>
                <h3 className="font-cinzel font-bold text-base text-[#181314] dark:text-[#F7F3F1]">
                  Antrean Pesanan Online ({pendingOrders.length})
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#9C9096]">
                  Pesanan yang masuk dari katalog pelanggan · klik Muat ke Kasir untuk memproses
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowOrderQueue(false)}
                aria-label="Tutup antrean pesanan"
                className="w-9 h-9 rounded-lg border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] flex items-center justify-center text-[#534A4D] dark:text-[#C0B5BA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {pendingOrders.length === 0 ? (
                <div className="py-12 text-center text-sm text-[#6B7280] dark:text-[#9C9096]">
                  Belum ada pesanan online baru yang menunggu diproses.
                </div>
              ) : (
                pendingOrders.map((order) => (
                  <div
                    key={order.id}
                    className="p-4 rounded-xl border border-[#E2E5EB] dark:border-[#33282E] bg-[#FAF9F7] dark:bg-[#221B1F] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#8B1528] dark:text-[#F0647C]">{order.id}</span>
                        <span className="text-[#9CA3AF] dark:text-[#6E6268]">·</span>
                        <span className="font-semibold text-[#181314] dark:text-[#F7F3F1]">{order.customerName}</span>
                        <span className="text-[#9CA3AF] dark:text-[#6E6268]">·</span>
                        <span className="font-mono text-[#534A4D] dark:text-[#C0B5BA]">{order.paymentMethod}</span>
                      </div>
                      <div className="text-xs text-[#4B5563] dark:text-[#B8ACB2]">
                        {order.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}
                      </div>
                      {(order.location?.label || order.addressDetails) && (
                        <div className="text-[11px] text-[#6B7280] dark:text-[#9C9096] truncate">
                          Antar: {[order.location?.label, order.addressDetails].filter(Boolean).join(' — ')}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-right">
                        <div className="font-mono font-extrabold text-sm text-[#181314] dark:text-[#F7F3F1] tabular-nums">
                          {formatRupiah(order.grandTotal)}
                        </div>
                        {order.shippingFee > 0 && (
                          <div className="text-[10px] font-mono text-[#6B7280] dark:text-[#9C9096]">
                            +Ongkir {formatRupiah(order.shippingFee)}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleLoadOnlineOrder(order)}
                        className="px-4 py-2.5 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] text-xs font-bold text-white whitespace-nowrap"
                      >
                        Muat ke Kasir
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* PARKED / HELD ORDERS MODAL */}
      {showParkedModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pesanan Ditahan"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={() => setShowParkedModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] bg-white dark:bg-[#181316] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#E2E5EB] dark:border-[#2E252A] bg-[#FAF9F7] dark:bg-[#130E11] flex items-center justify-between">
              <h3 className="font-cinzel font-bold text-base text-[#181314] dark:text-[#F7F3F1]">
                Pesanan Ditahan ({parkedOrders.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowParkedModal(false)}
                aria-label="Tutup daftar pesanan ditahan"
                className="p-1.5 text-[#534A4D] dark:text-[#C0B5BA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 max-h-96 overflow-y-auto">
              {parkedOrders.map((po) => (
                <div
                  key={po.id}
                  className="p-3.5 rounded-xl border border-[#E2E5EB] dark:border-[#33282E] bg-[#FAF9F7] dark:bg-[#221B1F] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#181314] dark:text-[#F7F3F1]">
                      {po.customerName}{' '}
                      <span className="font-mono text-[#6B7280] dark:text-[#9C9096] font-normal">· {po.savedAt}</span>
                    </div>
                    <div className="text-[11px] text-[#6B7280] dark:text-[#9C9096] truncate">
                      {po.cart.map((c) => `${c.product.name} ×${c.quantity}`).join(', ')}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleResumeParked(po)}
                    className="px-3 py-2 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] text-white text-xs font-bold shrink-0"
                  >
                    Lanjutkan
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CRISP WHITE THERMAL RECEIPT MODAL */}
      {activeReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Struk Transaksi ORTUKILL"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={() => setActiveReceipt(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] bg-white dark:bg-[#181316] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Authentic Thermal Paper Preview */}
            <div
              ref={receiptRef}
              className="rounded-xl bg-white border border-dashed border-[#CBD5E1] p-5 space-y-3 text-xs font-mono text-[#181314]"
            >
              <div className="text-center border-b border-dashed border-[#CBD5E1] pb-3">
                <div className="w-11 h-11 mx-auto rounded-lg bg-[#7C1222] p-1 flex items-center justify-center mb-1.5">
                  <img
                    src={crestTransparent}
                    alt={STORE_INFO.shortName}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="font-cinzel font-bold text-sm text-[#181314]">
                  {STORE_INFO.shortName}
                </div>
                <div className="text-[10px] font-bold text-[#8B1528]">{STORE_INFO.gmbName}</div>
                <div className="text-[10px] text-[#6B7280]">WA {STORE_INFO.phone}</div>
              </div>

              <div className="space-y-1 text-[11px] text-[#4B5563]">
                <div className="flex justify-between">
                  <span>No. Struk</span>
                  <span className="font-bold text-[#181314]">{activeReceipt.id}</span>
                </div>
                <div className="flex justify-between">
                  <span>Waktu</span>
                  <span>{activeReceipt.transactionDate}</span>
                </div>
                <div className="flex justify-between">
                  <span>Pelanggan</span>
                  <span className="font-semibold text-[#181314]">{activeReceipt.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span>Metode</span>
                  <span className="font-bold text-[#8B1528]">{activeReceipt.paymentMethod}</span>
                </div>
              </div>

              <div className="border-y border-dashed border-[#CBD5E1] py-2.5 space-y-1.5">
                {activeReceipt.items.map((it, i) => (
                  <div key={i} className="flex justify-between gap-2 text-[11px]">
                    <span className="truncate">
                      {it.name} ×{it.qty}
                    </span>
                    <span className="tabular-nums font-semibold shrink-0">{formatRupiah(it.total)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-xs">
                {(activeReceipt.shippingFee || 0) > 0 && (
                  <div className="flex justify-between text-[#6B7280]">
                    <span>Ongkir</span>
                    <span className="tabular-nums">{formatRupiah(activeReceipt.shippingFee || 0)}</span>
                  </div>
                )}
                <div className="flex justify-between font-extrabold text-sm text-[#181314] pt-1">
                  <span>TOTAL</span>
                  <span className="tabular-nums">{formatRupiah(activeReceipt.total)}</span>
                </div>
                {activeReceipt.paymentMethod === 'CASH' && (
                  <>
                    <div className="flex justify-between text-[11px] text-[#6B7280]">
                      <span>Tunai</span>
                      <span className="tabular-nums">
                        {formatRupiah(activeReceipt.cashReceived || activeReceipt.total)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px] font-bold text-emerald-700">
                      <span>Kembalian</span>
                      <span className="tabular-nums">
                        {formatRupiah(activeReceipt.cashChange || 0)}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Receipt Action Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadReceipt}
                className="py-2.5 px-3 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh PNG</span>
              </button>
              <button
                type="button"
                onClick={handleCopyReceiptText}
                className="py-2.5 px-3 rounded-lg border border-[#DCD6CE] dark:border-[#362B31] bg-[#FAF9F7] dark:bg-[#221B1F] hover:bg-[#EFECE7] dark:hover:bg-[#2C2328] text-xs font-bold text-[#181314] dark:text-[#F7F3F1] inline-flex items-center justify-center gap-1.5"
              >
                {copiedReceipt ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#8B1528] dark:text-[#F0647C]" />
                    <span>Salin WA</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="py-2.5 px-3 rounded-lg border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] hover:bg-[#F3F4F6] dark:hover:bg-[#2C2328] text-xs font-bold text-[#534A4D] dark:text-[#C0B5BA] inline-flex items-center justify-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveReceipt(null);
                  setTimeout(() => searchInputRef.current?.focus(), 60);
                }}
                className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Transaksi Baru</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
