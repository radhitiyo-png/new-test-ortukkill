import { STORE_INFO } from '../data/brandConfig';
import type {
  CartItem,
  DailySummary,
  DeliveryEstimate,
  FinanceRecord,
  OnlineOrder,
  Product,
  PromoRule,
  TransactionItem,
  TransactionReceipt,
} from '../types';

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const prefix = safe < 0 ? '-Rp ' : 'Rp ';
  return prefix + Math.abs(safe).toLocaleString('id-ID');
}

export function formatCompactRupiah(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2)}M`;
  if (abs >= 1_000_000) return `${sign}Rp ${(abs / 1_000_000).toFixed(1)}jt`;
  if (abs >= 1_000) return `${sign}Rp ${Math.round(abs / 1_000)}rb`;
  return formatRupiah(amount);
}

/**
 * Great Circle distance in KM using Haversine formula
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Rumus Waktu Tempuh Riil Kediri: (Jarak / 60) * 120 = ... Menit
 */
export function computeTravelDurationMinutes(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 1;
  return Math.max(1, Math.round((distanceKm / 60) * 120));
}

/**
 * Shipping fee rules:
 * - Radius <= 10 km: GRATIS (0)
 * - > 10 km: max(0, round(durationMinutes * 1000 - 5000))
 */
export function computeShippingFee(
  distanceKm: number,
  durationMinutes: number
): { isFree: boolean; fee: number } {
  if (distanceKm <= STORE_INFO.origin.freeShippingRadiusKm) {
    return { isFree: true, fee: 0 };
  }
  const rawFee = Math.round(durationMinutes * 1000 - 5000);
  const fee = Math.max(0, rawFee);
  return {
    isFree: fee <= 0,
    fee,
  };
}

export function estimateFallbackDelivery(destLat: number, destLng: number): DeliveryEstimate {
  const straightDistKm = calculateHaversineDistanceKm(
    STORE_INFO.origin.lat,
    STORE_INFO.origin.lng,
    destLat,
    destLng
  );
  const roadDistKm = Math.round(straightDistKm * 1.35 * 10) / 10;
  const durationMinutes = computeTravelDurationMinutes(roadDistKm);
  const { isFree, fee } = computeShippingFee(roadDistKm, durationMinutes);
  return {
    distanceKm: roadDistKm,
    durationMinutes,
    isFreeShipping: isFree,
    shippingFee: fee,
    isDirectRoute: false,
    source: 'haversine-estimate',
  };
}

/**
 * Extract authentic product brand from ORTUKILL catalog product name
 */
export function extractProductBrand(name: string): string {
  const upper = String(name || '').toUpperCase();
  if (upper.includes('ATLAS')) return 'ATLAS';
  if (upper.includes('KAWA KAWA') || upper.includes('KAWA-KAWA')) return 'KAWA KAWA';
  if (upper.includes('ICELAND')) return 'ICELAND';
  if (upper.includes('PROST')) return 'PROST';
  if (upper.includes('BINTANG')) return 'BINTANG';
  if (upper.includes('SINGARAJA')) return 'SINGARAJA';
  if (upper.includes('INTISARI')) return 'INTISARI';
  if (upper.includes('ALEXIS')) return 'ALEXIS';
  if (upper.includes('DRUM')) return 'DRUM';
  if (upper.includes('BAE SOJU') || upper.includes('SOJU')) return 'BAE SOJU';
  if (upper.includes('CAPTAIN MORGAN') || upper.includes('CM GOLD')) return 'CAPTAIN MORGAN';
  if (upper.includes('ARAK BALI')) return 'ARAK BALI';
  if (upper.includes('NEW PORT') || upper.includes('NEWPORT')) return 'NEW PORT';
  if (upper.includes('FRIENDSHIP')) return 'FRIENDSHIP';
  if (upper.includes('MC DONALD')) return 'MC DONALD';
  if (upper.includes('GUINESS') || upper.includes('GUINNESS')) return 'GUINNESS';
  if (upper.includes('KONIG')) return 'KONIG';
  if (upper.includes('CONNOR YOUNG')) return 'CONNOR YOUNG';
  if (upper.includes('ANGGUR API')) return 'ANGGUR API';
  if (upper.includes('ANGGUR')) return 'ORANG TUA';
  return 'ORTUKILL';
}

export function extractVolumeAndAbv(name: string): { volume?: string; abv?: string } {
  const str = String(name || '');
  const volMatch = str.match(/(\d{2,4}\s*ml)/i);
  const abvMatch = str.match(/(\d{1,2}(?:[.,]\d)?%)/);
  return {
    volume: volMatch ? volMatch[1].toUpperCase().replace(/\s+/g, '') : undefined,
    abv: abvMatch ? abvMatch[1].replace(',', '.') : undefined,
  };
}

export function classifyProduct(sku: string, name: string, fallback?: string): string {
  if (fallback && fallback.trim() && fallback.trim().toUpperCase() !== 'LAINNYA') {
    return fallback.trim().toUpperCase();
  }
  const combined = `${sku} ${name}`.toUpperCase();
  if (combined.includes('SOJU')) return 'SOJU';
  if (combined.includes('WHISKY') || combined.includes('WHISKEY') || combined.includes('DRUM')) return 'WHISKY';
  if (combined.includes('CAPTAIN MORGAN') || combined.includes('CM GOLD') || combined.includes('RUM')) return 'RUM';
  if (combined.includes('ARAK BALI')) return 'ARAK';
  if (
    combined.includes('PROST') ||
    combined.includes('BINTANG') ||
    combined.includes('SINGARAJA') ||
    combined.includes('GUINESS') ||
    combined.includes('GUINNESS') ||
    combined.includes('KONIG') ||
    combined.includes('BIR')
  ) {
    return 'BIR';
  }
  if (
    combined.includes('ICELAND') ||
    combined.includes('VODKA') ||
    combined.includes('NEW PORT') ||
    combined.includes('NEWPORT') ||
    combined.includes('FRIENDSHIP') ||
    combined.includes('MC DONALD') ||
    combined.includes('CONNOR YOUNG')
  ) {
    return 'VODKA';
  }
  if (
    combined.includes('ANGGUR') ||
    combined.includes('ATLAS') ||
    combined.includes('KAWA') ||
    combined.includes('INTISARI') ||
    combined.includes('ALEXIS') ||
    combined.includes('KOLESOM')
  ) {
    return 'ANGGUR';
  }
  return 'ANGGUR';
}

export function isPromoItem(item: {
  sku?: string;
  name?: string;
  price?: number;
  category?: string;
}): boolean {
  const sku = String(item.sku || '').toUpperCase();
  const name = String(item.name || '').toUpperCase();
  const cat = String(item.category || '').toUpperCase();
  return (
    sku.includes('PROMO') ||
    name.includes('PROMO') ||
    cat.includes('PROMO') ||
    Number(item.price || 0) < 0
  );
}

export function getUnitPrice(product: Product, useRedPrice: boolean): number {
  const regular = Number(product.price ?? product.regularPrice ?? 0);
  const red = Number(product.redPrice ?? regular);
  if (useRedPrice && red > 0) return red;
  return regular;
}

export function calculatePromoDiscount(subtotal: number, promo: PromoRule | null): number {
  if (!promo || !promo.isActive) return 0;
  if (subtotal < promo.minOrder) return 0;
  if (promo.type === 'PERCENT') {
    return Math.round((subtotal * promo.value) / 100);
  }
  return Math.min(subtotal, Math.max(0, Math.round(promo.value)));
}

export function calculateCartTotals(
  cartItems: CartItem[],
  discount = 0,
  shippingFee = 0,
  useRedPrice = false
): {
  totalQty: number;
  subtotal: number;
  discount: number;
  shippingFee: number;
  grandTotal: number;
  estimatedMargin: number;
} {
  let totalQty = 0;
  let subtotal = 0;
  let rawMargin = 0;

  for (const item of cartItems) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const unitPrice = getUnitPrice(item.product, item.useRedPrice ?? useRedPrice);
    const unitCost = Number(item.product.cost ?? item.product.purchasePrice ?? 0);
    totalQty += qty;
    subtotal += unitPrice * qty;
    rawMargin += (unitPrice - unitCost) * qty;
  }

  const safeDiscount = Math.min(subtotal, Math.max(0, Math.round(discount)));
  const safeShipping = Math.max(0, Math.round(shippingFee));
  const grandTotal = Math.max(0, subtotal - safeDiscount + safeShipping);
  const estimatedMargin = Math.max(0, rawMargin - safeDiscount);

  return {
    totalQty,
    subtotal,
    discount: safeDiscount,
    shippingFee: safeShipping,
    grandTotal,
    estimatedMargin,
  };
}

/**
 * Prepares transaction payload for Google Sheets LOG_PENJUALAN:
 * - Physical products always use regularPrice (Kolom E) for consistent accounting
 * - Promo items are recorded with negative unit price & zero cost
 * - Deduplicates transaction.discount when promo line items already exist
 * - Excludes shippingFee from sales revenue total (recorded separately in LAIN-LAIN)
 */
export function prepareGasTransactionPayload(
  transaction: TransactionReceipt
): TransactionReceipt {
  const rawItems = Array.isArray(transaction.items) ? transaction.items : [];

  const mappedItems: TransactionItem[] = rawItems.map((it) => {
    const qty = Math.max(1, Number(it.qty) || 1);
    if (isPromoItem(it)) {
      const promoUnit = -Math.abs(
        Number(it.price) || Number(it.subtotal || 0) / qty || 5000
      );
      return {
        ...it,
        sku: it.sku || 'PROMO 5RB',
        name: it.name || 'PROMO 5RB',
        price: promoUnit,
        regularPrice: promoUnit,
        qty,
        total: promoUnit * qty,
        subtotal: promoUnit * qty,
        margin: promoUnit * qty,
        cost: 0,
      };
    }

    const regularPrice = Number(it.regularPrice ?? it.price) || 0;
    const cost = Number(it.cost) || 0;
    return {
      ...it,
      price: regularPrice,
      regularPrice,
      qty,
      total: regularPrice * qty,
      subtotal: regularPrice * qty,
      margin: (regularPrice - cost) * qty,
    };
  });

  const regularItems = mappedItems.filter((it) => !isPromoItem(it));
  const promoItems = mappedItems.filter((it) => isPromoItem(it));

  const subtotal = regularItems.reduce((sum, it) => sum + (it.total || 0), 0);
  const promoTotalDiscount = Math.abs(
    promoItems.reduce((sum, it) => sum + (it.total || 0), 0)
  );
  const effectiveDiscount = Math.max(Number(transaction.discount) || 0, promoTotalDiscount);
  const totalMargin = Math.max(
    0,
    regularItems.reduce((sum, it) => sum + (it.margin || 0), 0) - effectiveDiscount
  );

  return {
    ...transaction,
    items: mappedItems,
    subtotal,
    discount: promoItems.length > 0 ? 0 : effectiveDiscount,
    total: Math.max(0, subtotal - effectiveDiscount),
    margin: totalMargin,
  };
}

export function calculateDailySummary(
  transactions: TransactionReceipt[],
  dateLabel?: string
): DailySummary {
  const completed = transactions.filter((t) => t.status !== 'VOIDED');
  const breakdown: DailySummary['paymentBreakdown'] = {
    CASH: { count: 0, total: 0 },
    TRANSFER: { count: 0, total: 0 },
    QRIS: { count: 0, total: 0 },
  };

  let totalOmset = 0;
  let totalMargin = 0;
  let totalQty = 0;

  for (const trx of completed) {
    const omset = Number(trx.total) || 0;
    const margin = Number(trx.margin) || 0;
    totalOmset += omset;
    totalMargin += margin;

    const itemQty = (trx.items || []).reduce((acc, it) => {
      if (isPromoItem(it)) return acc;
      return acc + (Number(it.qty) || 0);
    }, 0);
    totalQty += itemQty || Number(trx.totalQty) || 0;

    const pm = trx.paymentMethod === 'TRANSFER' || trx.paymentMethod === 'QRIS'
      ? trx.paymentMethod
      : 'CASH';
    breakdown[pm].count += 1;
    breakdown[pm].total += omset;
  }

  return {
    date: dateLabel || new Date().toLocaleDateString('id-ID'),
    totalTransactions: completed.length,
    totalOmset,
    totalMargin,
    totalQty,
    avgBasketSize: completed.length > 0 ? Math.round(totalOmset / completed.length) : 0,
    paymentBreakdown: breakdown,
  };
}

export function computeShiftReconciliation(
  startingCash: number,
  cashSales: number,
  expenses: Array<{ amount: number }>,
  actualCash: number
): {
  totalExpenses: number;
  expectedCash: number;
  difference: number;
  status: 'MATCH' | 'SURPLUS' | 'SHORTAGE';
} {
  const totalExpenses = expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  const expectedCash = Math.round(startingCash + cashSales - totalExpenses);
  const difference = Math.round(actualCash - expectedCash);
  const status = difference === 0 ? 'MATCH' : difference > 0 ? 'SURPLUS' : 'SHORTAGE';
  return { totalExpenses, expectedCash, difference, status };
}

export function buildWhatsAppOrderMessage(order: OnlineOrder): string {
  const lines: string[] = [
    `*PESANAN BARU — ${STORE_INFO.shortName}*`,
    `Kode Order: *${order.id}*`,
    `Nama: ${order.customerName}`,
  ];
  if (order.customerPhone) {
    lines.push(`No. WA: ${order.customerPhone}`);
  }
  lines.push(`Metode Bayar: *${order.paymentMethod}*`);
  lines.push('');
  lines.push('*Daftar Pesanan:*');
  order.items.forEach((item, idx) => {
    lines.push(
      `${idx + 1}. ${item.name} × ${item.qty} = ${formatRupiah(item.subtotal)}`
    );
  });
  lines.push('');
  lines.push(`Subtotal: ${formatRupiah(order.subtotal)}`);
  if (order.delivery) {
    lines.push(
      `Ongkir (${order.delivery.distanceKm} km, ~${order.delivery.durationMinutes} mnt): ${
        order.delivery.isFreeShipping ? 'GRATIS (Radius ≤ 10km)' : formatRupiah(order.shippingFee)
      }`
    );
  } else {
    lines.push(`Ongkir: ${order.shippingFee === 0 ? 'GRATIS (Radius ≤ 10km)' : formatRupiah(order.shippingFee)}`);
  }
  lines.push(`*TOTAL BAYAR: ${formatRupiah(order.grandTotal)}*`);
  lines.push('');
  if (order.location) {
    lines.push(`Lokasi: ${order.location.label}`);
    lines.push(`Google Maps: ${order.location.mapsUrl}`);
  } else {
    lines.push('Lokasi: Silahkan kirim lokasi (Share Live Location di WhatsApp)');
  }
  if (order.addressDetails.trim()) {
    lines.push(`Patokan: ${order.addressDetails.trim()}`);
  }
  if (order.notes.trim()) {
    lines.push(`Catatan: ${order.notes.trim()}`);
  }
  return lines.join('\n');
}

export interface AnalyticsSnapshot {
  totalRevenue: number;
  totalMargin: number;
  marginRate: number;
  totalOrders: number;
  totalUnitsSold: number;
  avgOrderValue: number;
  totalInventoryValue: number;
  totalInStockUnits: number;
  totalFinanceIncome: number;
  totalFinanceExpense: number;
  dailySeries: Array<{ date: string; label: string; revenue: number; margin: number; orders: number }>;
  categoryBreakdown: Array<{ category: string; revenue: number; margin: number; units: number }>;
  topProducts: Array<{ sku: string; name: string; category: string; units: number; revenue: number; margin: number }>;
  paymentBreakdown: Array<{ method: string; total: number; count: number }>;
  restockPriority: Array<{ product: Product; recentUnitsSold: number }>;
}

export function computeAnalyticsSnapshot(
  salesHistory: TransactionReceipt[],
  products: Product[],
  financeRecords: FinanceRecord[]
): AnalyticsSnapshot {
  const completed = salesHistory.filter((t) => t.status !== 'VOIDED');

  let totalRevenue = 0;
  let totalMargin = 0;
  let totalUnitsSold = 0;

  const dailyMap = new Map<string, { date: string; revenue: number; margin: number; orders: number }>();
  const categoryMap = new Map<string, { category: string; revenue: number; margin: number; units: number }>();
  const productSalesMap = new Map<
    string,
    { sku: string; name: string; category: string; units: number; revenue: number; margin: number }
  >();
  const paymentMap = new Map<string, { method: string; total: number; count: number }>([
    ['CASH', { method: 'CASH', total: 0, count: 0 }],
    ['TRANSFER', { method: 'TRANSFER', total: 0, count: 0 }],
    ['QRIS', { method: 'QRIS', total: 0, count: 0 }],
  ]);

  for (const trx of completed) {
    const rev = Number(trx.total) || 0;
    const mar = Number(trx.margin) || 0;
    totalRevenue += rev;
    totalMargin += mar;

    const dateKey = trx.dateYmd || normalizeDateToYmd(trx.date) || '2026-01-01';
    const existingDay = dailyMap.get(dateKey) || { date: dateKey, revenue: 0, margin: 0, orders: 0 };
    existingDay.revenue += rev;
    existingDay.margin += mar;
    existingDay.orders += 1;
    dailyMap.set(dateKey, existingDay);

    const pmKey =
      trx.paymentMethod === 'TRANSFER' || trx.paymentMethod === 'QRIS'
        ? trx.paymentMethod
        : 'CASH';
    const pmEntry = paymentMap.get(pmKey)!;
    pmEntry.total += rev;
    pmEntry.count += 1;

    for (const item of trx.items || []) {
      if (isPromoItem(item)) continue;
      const qty = Number(item.qty) || 0;
      const itemRev = Number(item.total) || (Number(item.price) || 0) * qty;
      const itemMar = Number(item.margin) || 0;
      const cat = classifyProduct(item.sku || '', item.name || '', item.category);
      totalUnitsSold += qty;

      const catEntry = categoryMap.get(cat) || { category: cat, revenue: 0, margin: 0, units: 0 };
      catEntry.revenue += itemRev;
      catEntry.margin += itemMar;
      catEntry.units += qty;
      categoryMap.set(cat, catEntry);

      const pKey = (item.sku || item.name || 'UNKNOWN').toUpperCase();
      const prodEntry = productSalesMap.get(pKey) || {
        sku: item.sku || pKey,
        name: item.name || pKey,
        category: cat,
        units: 0,
        revenue: 0,
        margin: 0,
      };
      prodEntry.units += qty;
      prodEntry.revenue += itemRev;
      prodEntry.margin += itemMar;
      productSalesMap.set(pKey, prodEntry);
    }
  }

  const dailySeries = Array.from(dailyMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14)
    .map((d) => ({
      ...d,
      label: d.date.slice(5),
    }));

  const categoryBreakdown = Array.from(categoryMap.values()).sort((a, b) => b.revenue - a.revenue);
  const topProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const totalInventoryValue = products.reduce(
    (sum, p) => sum + (Number(p.totalAsset) || Math.max(0, p.stock) * (Number(p.cost) || 0)),
    0
  );
  const totalInStockUnits = products.reduce((sum, p) => sum + Math.max(0, Number(p.stock) || 0), 0);

  let totalFinanceIncome = 0;
  let totalFinanceExpense = 0;
  for (const rec of financeRecords) {
    const amt = Math.abs(Number(rec.amount) || 0);
    if (rec.type === 'INCOME') totalFinanceIncome += amt;
    else totalFinanceExpense += amt;
  }

  const restockPriority = products
    .filter((p) => p.stock <= (p.minStockAlert ?? 5))
    .map((product) => {
      const sold = productSalesMap.get(product.sku.toUpperCase())?.units || 0;
      return { product, recentUnitsSold: sold };
    })
    .sort((a, b) => b.recentUnitsSold - a.recentUnitsSold || a.product.stock - b.product.stock)
    .slice(0, 12);

  return {
    totalRevenue,
    totalMargin,
    marginRate: totalRevenue > 0 ? Math.round((totalMargin / totalRevenue) * 1000) / 10 : 0,
    totalOrders: completed.length,
    totalUnitsSold,
    avgOrderValue: completed.length > 0 ? Math.round(totalRevenue / completed.length) : 0,
    totalInventoryValue,
    totalInStockUnits,
    totalFinanceIncome,
    totalFinanceExpense,
    dailySeries,
    categoryBreakdown,
    topProducts,
    paymentBreakdown: Array.from(paymentMap.values()),
    restockPriority,
  };
}

export function normalizeDateToYmd(dateStr?: string): string {
  if (!dateStr) return '';
  const clean = String(dateStr).trim().split(' ')[0];
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  const parts = clean.split('/');
  if (parts.length === 3) {
    const [dd, mm, yyyy] = parts;
    if (yyyy.length === 4) {
      return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
    }
  }
  return clean;
}
