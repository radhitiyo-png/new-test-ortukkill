export type PaymentMethod = 'CASH' | 'TRANSFER' | 'QRIS' | 'GOPAY';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  brand?: string;
  volume?: string;
  abv?: string;
  stock: number;
  price: number;        // Kolom E: Harga Jual Biasa
  regularPrice?: number;
  redPrice: number;     // Kolom G: Harga Jual Merah / Reseller
  cost?: number;        // Kolom F: Harga Beli / HPP (Staff only)
  purchasePrice?: number;
  totalAsset?: number;  // Kolom H: Total Aset (Staff only)
  minStockAlert?: number;
  rowNumber?: number;
  description?: string;
  notes?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  useRedPrice?: boolean;
}

export interface DeliveryEstimate {
  distanceKm: number;
  durationMinutes: number;
  isFreeShipping: boolean;
  shippingFee: number;
  isDirectRoute: boolean;
  source: 'osrm' | 'haversine-estimate';
}

export interface LocationPin {
  lat: number;
  lng: number;
  label: string;
  district?: string;
  mapsUrl: string;
}

export type OnlineOrderStatus =
  | 'MENUNGGU_KONFIRMASI'
  | 'DIPROSES'
  | 'DIANTAR'
  | 'SELESAI'
  | 'DIBATALKAN';

export interface OnlineOrderItem {
  productId: string;
  sku: string;
  name: string;
  category: string;
  qty: number;
  price: number;
  regularPrice: number;
  redPrice: number;
  subtotal: number;
}

export interface OnlineOrder {
  id: string;
  createdAt: string;
  customerName: string;
  customerPhone?: string;
  addressDetails: string;
  location: LocationPin | null;
  delivery: DeliveryEstimate | null;
  paymentMethod: PaymentMethod;
  notes: string;
  useRedPrice: boolean;
  items: OnlineOrderItem[];
  subtotal: number;
  shippingFee: number;
  grandTotal: number;
  status: OnlineOrderStatus;
  processedTransactionId?: string;
}

export interface TransactionItem {
  productId?: string;
  sku?: string;
  name: string;
  category?: string;
  qty: number;
  price: number;
  regularPrice?: number;
  cost?: number;
  subtotal?: number;
  total: number;
  margin: number;
  isRedPrice?: boolean;
}

export interface TransactionReceipt {
  id: string;
  transactionDate: string;
  websiteTime?: string;
  createdAt?: number;
  date: string;
  dateYmd?: string;
  paymentMethod: 'CASH' | 'TRANSFER' | 'QRIS';
  items: TransactionItem[];
  totalQty: number;
  subtotal: number;
  discount: number;
  shippingFee?: number;
  total: number;
  margin: number;
  cashReceived?: number;
  cashChange?: number;
  customerName?: string;
  cashier?: string;
  notes?: string;
  promoCode?: string;
  promoName?: string;
  status: 'COMPLETED' | 'VOIDED';
  voidReason?: string;
  isResellerMode?: boolean;
}

export interface PromoRule {
  id: string;
  code: string;
  name: string;
  type: 'FIXED' | 'PERCENT';
  value: number;
  minOrder: number;
  description: string;
  isActive: boolean;
}

export interface DailySummary {
  date: string;
  totalTransactions: number;
  totalOmset: number;
  totalMargin: number;
  totalQty: number;
  avgBasketSize: number;
  paymentBreakdown: {
    CASH: { count: number; total: number };
    TRANSFER: { count: number; total: number };
    QRIS: { count: number; total: number };
  };
}

export interface BarangMasukRecord {
  id: string;
  date: string;
  sku: string;
  name: string;
  krat?: number;
  qty: number;
  supplier?: string;
  cost: number;
  totalCost?: number;
  rowNumber?: number;
}

export type FinanceType = 'INCOME' | 'EXPENSE';

export interface FinanceRecord {
  id: string;
  date: string;
  dateYmd?: string;
  dateTimeStr?: string;
  type: FinanceType;
  category: string;
  categoryLabel?: string;
  unitPrice?: number;
  qty?: number;
  amount: number;
  description: string;
  paymentMethod?: string;
  cashier?: string;
  notes?: string;
  rowNumber?: number;
  syncStatus?: 'SYNCED' | 'LOCAL' | 'PENDING';
}

export interface CashExpense {
  id: string;
  time: string;
  description: string;
  amount: number;
}

export interface ShiftRecord {
  id: string;
  cashierName: string;
  startTime: string;
  endTime?: string;
  startingCash: number;
  cashSales: number;
  expenses: CashExpense[];
  actualCash?: number;
  difference?: number;
  notes?: string;
  status: 'OPEN' | 'CLOSED';
}

export interface GasStatusInfo {
  configured: boolean;
  webAppUrl: string;
  primaryWebAppUrl: string;
  lastSynced: string | null;
  sheetConfig: {
    productsSheet: string;
    productRange?: string;
    salesLogSheet: string;
    barangMasukSheet: string;
    productStartRow: number;
    salesLogStartRow: number;
    barangMasukStartRow: number;
  };
}

export interface StaffSession {
  token: string;
  operatorName: string;
  role: 'ADMIN' | 'KASIR';
  expiresAt: string;
}

export interface StaffDataset {
  products: Product[];
  todayTransactions: TransactionReceipt[];
  salesHistory: TransactionReceipt[];
  barangMasukList: BarangMasukRecord[];
  pengeluaranLainList: FinanceRecord[];
  lastSynced: string | null;
  source: 'live' | 'cache';
}

export interface PromoSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaTarget: 'katalog' | 'zona-antar' | 'whatsapp';
  imageUrl?: string;
  accent?: 'crimson' | 'gold' | 'emerald' | 'obsidian';
  isActive: boolean;
}

export interface StorefrontMediaConfig {
  headerLogo?: string;
  heroLogo?: string;
  menuBg?: string;
  categoryImages: Record<string, string>;
  productImages: Record<string, string>;
  promoSlides: PromoSlide[];
  updatedAt?: string;
}

