import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppOrderMessage,
  calculateCartTotals,
  calculateDailySummary,
  calculateHaversineDistanceKm,
  calculatePromoDiscount,
  classifyProduct,
  computeAnalyticsSnapshot,
  computeShiftReconciliation,
  computeShippingFee,
  computeTravelDurationMinutes,
  extractProductBrand,
  extractVolumeAndAbv,
  formatRupiah,
  prepareGasTransactionPayload,
} from './ortukillLogic';
import { INITIAL_PROMOS, STORE_INFO } from '../data/brandConfig';
import type { OnlineOrder, Product, TransactionReceipt } from '../types';

test('delivery fee is free within 10km radius and computed correctly outside 10km', () => {
  // Within 10km
  const nearDur = computeTravelDurationMinutes(6.5);
  assert.equal(nearDur, 13);
  const nearFee = computeShippingFee(6.5, nearDur);
  assert.deepEqual(nearFee, { isFree: true, fee: 0 });

  // Exactly 10km boundary
  const borderFee = computeShippingFee(10, computeTravelDurationMinutes(10));
  assert.deepEqual(borderFee, { isFree: true, fee: 0 });

  // Outside 10km: 15 km -> (15/60)*120 = 30 min -> 30*1000 - 5000 = 25000
  const farDur = computeTravelDurationMinutes(15);
  assert.equal(farDur, 30);
  const farFee = computeShippingFee(15, farDur);
  assert.deepEqual(farFee, { isFree: false, fee: 25000 });
});

test('Haversine distance from ATLAS AMER KEDIRI to Simpang Lima Gumul is under 10km', () => {
  const km = calculateHaversineDistanceKm(
    STORE_INFO.origin.lat,
    STORE_INFO.origin.lng,
    -7.8176,
    112.0722
  );
  assert.ok(km > 4 && km < 8, `Expected ~5.6km, got ${km}`);
});

test('brand extraction, volume/ABV parsing, and category classification preserve real brands', () => {
  assert.equal(extractProductBrand('ATLAS ANGGUR LYCHEE 620 ml'), 'ATLAS');
  assert.equal(extractProductBrand('KAWA KAWA ANGGUR HIJAU 600 ml'), 'KAWA KAWA');
  assert.equal(extractProductBrand('ICELAND VODKA MIX BERRY LEMONADE 250 ml'), 'ICELAND');
  assert.equal(extractProductBrand('PROST LAGER 620 ml'), 'PROST');
  assert.equal(extractProductBrand('ARAK BALI TUTUP HITAM 25% 600ML'), 'ARAK BALI');

  assert.deepEqual(extractVolumeAndAbv('ARAK BALI TUTUP HITAM 25% 600ML'), {
    volume: '600ML',
    abv: '25%',
  });
  assert.equal(classifyProduct('PL-OT-059', 'PROST LAGER 620 ml'), 'BIR');
  assert.equal(classifyProduct('AAL-OT-014', 'ATLAS ANGGUR LYCHEE 620 ml'), 'ANGGUR');
});

test('cart totals respect regularPrice vs redPrice and promo discounts', () => {
  const atlas: Product = {
    id: 'AAL-OT-014',
    sku: 'AAL-OT-014',
    name: 'ATLAS ANGGUR LYCHEE 620 ml',
    category: 'ANGGUR',
    stock: 11,
    price: 80000,
    redPrice: 83000,
    cost: 62250,
  };

  const regTotals = calculateCartTotals([{ product: atlas, quantity: 2 }], 5000, 0, false);
  assert.equal(regTotals.subtotal, 160000);
  assert.equal(regTotals.grandTotal, 155000);
  assert.equal(regTotals.estimatedMargin, (80000 - 62250) * 2 - 5000);

  const redTotals = calculateCartTotals([{ product: atlas, quantity: 2 }], 0, 15000, true);
  assert.equal(redTotals.subtotal, 166000);
  assert.equal(redTotals.grandTotal, 181000);

  const promo10k = INITIAL_PROMOS.find((p) => p.code === 'PROMO-10K')!;
  assert.equal(calculatePromoDiscount(80000, promo10k), 0);
  assert.equal(calculatePromoDiscount(120000, promo10k), 10000);
});

test('GAS transaction payload uses regularPrice for physical items and deduplicates promo discount', () => {
  const trx: TransactionReceipt = {
    id: 'TRX-TEST-1',
    date: '25/11/2026',
    dateYmd: '2026-11-25',
    transactionDate: '25/11/2026 14:00:00',
    paymentMethod: 'QRIS',
    items: [
      {
        sku: 'AAL-OT-014',
        name: 'ATLAS ANGGUR LYCHEE 620 ml',
        qty: 2,
        price: 83000,        // redPrice at register
        regularPrice: 80000, // regular price for LOG_PENJUALAN
        cost: 62250,
        total: 166000,
        margin: 41500,
      },
      {
        sku: 'PROMO 5RB',
        name: 'PROMO 5RB',
        qty: 1,
        price: -5000,
        total: -5000,
        margin: -5000,
      },
    ],
    totalQty: 2,
    subtotal: 166000,
    discount: 5000,
    shippingFee: 10000,
    total: 171000,
    margin: 36500,
    status: 'COMPLETED',
  };

  const payload = prepareGasTransactionPayload(trx);
  assert.equal(payload.items[0].price, 80000);
  assert.equal(payload.items[0].total, 160000);
  assert.equal(payload.discount, 0, 'Duplicate discount must be zeroed when promo item exists');
  assert.equal(payload.total, 155000, 'Shipping fee excluded from LOG_PENJUALAN sales total');
});

test('shift reconciliation and daily summary calculations are exact', () => {
  const recon = computeShiftReconciliation(
    500000,
    320000,
    [{ amount: 45000 }, { amount: 25000 }],
    750000
  );
  assert.equal(recon.totalExpenses, 70000);
  assert.equal(recon.expectedCash, 750000);
  assert.equal(recon.difference, 0);
  assert.equal(recon.status, 'MATCH');

  const summary = calculateDailySummary([
    {
      id: 'T1',
      date: '25/11/2026',
      transactionDate: '25/11/2026 10:00:00',
      paymentMethod: 'CASH',
      items: [{ sku: 'PL-OT-059', name: 'PROST LAGER', qty: 3, price: 44000, total: 132000, margin: 32550 }],
      totalQty: 3,
      subtotal: 132000,
      discount: 0,
      total: 132000,
      margin: 32550,
      status: 'COMPLETED',
    },
    {
      id: 'T2',
      date: '25/11/2026',
      transactionDate: '25/11/2026 11:00:00',
      paymentMethod: 'QRIS',
      items: [{ sku: 'AAL-OT-014', name: 'ATLAS LYCHEE', qty: 1, price: 80000, total: 80000, margin: 17750 }],
      totalQty: 1,
      subtotal: 80000,
      discount: 0,
      total: 80000,
      margin: 17750,
      status: 'VOIDED',
    },
  ]);

  assert.equal(summary.totalTransactions, 1);
  assert.equal(summary.totalOmset, 132000);
  assert.equal(summary.paymentBreakdown.CASH.count, 1);
  assert.equal(summary.paymentBreakdown.QRIS.count, 0);
});

test('WhatsApp order message includes all key order & delivery details and analytics aggregates cleanly', () => {
  const order: OnlineOrder = {
    id: 'ORD-2026-001',
    createdAt: new Date().toISOString(),
    customerName: 'Budi Kediri',
    customerPhone: '081234567890',
    addressDetails: 'Depan SLG Pintu Utara',
    location: {
      lat: -7.8176,
      lng: 112.0722,
      label: 'Simpang Lima Gumul (SLG)',
      mapsUrl: 'https://maps.google.com/?q=-7.8176,112.0722',
    },
    delivery: {
      distanceKm: 6.2,
      durationMinutes: 12,
      isFreeShipping: true,
      shippingFee: 0,
      isDirectRoute: true,
      source: 'osrm',
    },
    paymentMethod: 'QRIS',
    notes: 'Tolong kirim yang dingin',
    useRedPrice: false,
    items: [
      {
        productId: 'AAL-OT-014',
        sku: 'AAL-OT-014',
        name: 'ATLAS ANGGUR LYCHEE 620 ml',
        category: 'ANGGUR',
        qty: 2,
        price: 80000,
        regularPrice: 80000,
        redPrice: 83000,
        subtotal: 160000,
      },
    ],
    subtotal: 160000,
    shippingFee: 0,
    grandTotal: 160000,
    status: 'MENUNGGU_KONFIRMASI',
  };

  const msg = buildWhatsAppOrderMessage(order);
  assert.ok(msg.includes('ORD-2026-001'));
  assert.ok(msg.includes('Budi Kediri'));
  assert.ok(msg.includes('GRATIS (Radius ≤ 10km)'));
  assert.ok(msg.includes(formatRupiah(160000)));

  const analytics = computeAnalyticsSnapshot([], [], []);
  assert.equal(analytics.totalOrders, 0);
  assert.equal(analytics.marginRate, 0);
});
