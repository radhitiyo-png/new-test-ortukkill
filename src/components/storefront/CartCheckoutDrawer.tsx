import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Minus,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { STORE_INFO } from '../../data/brandConfig';
import { ApiClient } from '../../services/apiClient';
import { getDeliveryEstimate } from '../../services/deliveryService';
import type {
  CartItem,
  DeliveryEstimate,
  LocationPin,
  OnlineOrder,
  PaymentMethod,
} from '../../types';
import {
  buildWhatsAppOrderMessage,
  calculateCartTotals,
  formatRupiah,
  getUnitPrice,
} from '../../utils/ortukillLogic';
import { KediriMapPicker } from './KediriMapPicker';

interface CartCheckoutDrawerProps {
  isOpen: boolean;
  cartItems: CartItem[];
  useRedPrice: boolean;
  selectedLocation: LocationPin | null;
  deliveryEstimate: DeliveryEstimate | null;
  onClose: () => void;
  onLocationResolved: (loc: LocationPin, est: DeliveryEstimate) => void;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onOrderCreated: (order: OnlineOrder) => void;
}

const PAYMENT_OPTIONS: Array<{ id: PaymentMethod; label: string }> = [
  { id: 'CASH', label: 'Cash / COD' },
  { id: 'TRANSFER', label: 'Transfer Bank' },
  { id: 'QRIS', label: 'QRIS' },
  { id: 'GOPAY', label: 'GoPay / E-Wallet' },
];

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  isOpen,
  cartItems,
  useRedPrice,
  selectedLocation,
  deliveryEstimate,
  onClose,
  onLocationResolved,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onOrderCreated,
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'success'>('cart');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [addressDetails, setAddressDetails] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OnlineOrder | null>(null);
  const [copiedMsg, setCopiedMsg] = useState(false);

  if (!isOpen) return null;

  const shippingFee = deliveryEstimate ? deliveryEstimate.shippingFee : 0;
  const totals = calculateCartTotals(cartItems, 0, shippingFee, useRedPrice);

  const handleSelectLocation = async (loc: LocationPin) => {
    setCalculatingRoute(true);
    try {
      const est = await getDeliveryEstimate(loc.lat, loc.lng);
      onLocationResolved(loc, est);
    } finally {
      setCalculatingRoute(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!customerName.trim()) {
      setError('Nama pemesan wajib diisi.');
      return;
    }
    if (cartItems.length === 0) {
      setError('Keranjang pesanan masih kosong.');
      return;
    }

    setSubmitting(true);
    try {
      const items = cartItems.map((ci) => {
        const unitPrice = getUnitPrice(ci.product, useRedPrice);
        return {
          productId: ci.product.id,
          sku: ci.product.sku,
          name: ci.product.name,
          category: ci.product.category,
          qty: ci.quantity,
          price: unitPrice,
          regularPrice: ci.product.price,
          redPrice: ci.product.redPrice,
          subtotal: unitPrice * ci.quantity,
        };
      });

      const order = await ApiClient.submitOnlineOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim() || undefined,
        addressDetails: addressDetails.trim(),
        location: selectedLocation,
        delivery: deliveryEstimate,
        paymentMethod,
        notes: notes.trim(),
        useRedPrice,
        items,
        shippingFee,
      });

      setConfirmedOrder(order);
      setStep('success');
      onOrderCreated(order);
      onClearCart();
    } catch (err: any) {
      setError(err.message || 'Gagal memproses pesanan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseDrawer = () => {
    if (step === 'success') {
      setStep('cart');
      setConfirmedOrder(null);
    }
    onClose();
  };

  const waMessage = confirmedOrder ? buildWhatsAppOrderMessage(confirmedOrder) : '';
  const waHref = confirmedOrder
    ? `https://wa.me/${STORE_INFO.waNumber}?text=${encodeURIComponent(waMessage)}`
    : '#';

  const handleCopyMessage = async () => {
    if (!waMessage) return;
    try {
      await navigator.clipboard.writeText(waMessage);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keranjang dan Checkout ORTUKILL KEDIRI"
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      onClick={handleCloseDrawer}
    >
      <div
        className="w-full max-w-xl h-full bg-white dark:bg-[#181316] border-l border-[#E6E1DA] dark:border-[#2E252A] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[#E6E1DA] dark:border-[#2E252A] flex items-center justify-between bg-[#FAF9F7] dark:bg-[#130E11]">
          <div>
            <h2 className="font-cinzel font-bold text-lg text-[#181314] dark:text-[#F7F3F1]">
              {step === 'cart'
                ? 'Keranjang Pesanan'
                : step === 'checkout'
                ? 'Konfirmasi & Pengantaran'
                : 'Pesanan Tercatat'}
            </h2>
            <p className="text-xs text-[#6B6063] dark:text-[#A89CA1]">
              {step === 'cart'
                ? `${totals.totalQty} botol · Mode ${useRedPrice ? 'Harga Merah' : 'Harga Reguler'}`
                : step === 'checkout'
                ? 'Kirim langsung ke antrean kasir & WhatsApp CS'
                : `Kode pelacakan: ${confirmedOrder?.id || ''}`}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label="Tutup keranjang"
            className="w-9 h-9 rounded-xl border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] flex items-center justify-center text-[#534A4D] dark:text-[#C0B5BA] hover:text-[#181314] dark:hover:text-white hover:bg-[#F5F2EE] dark:hover:bg-[#2E252A]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5">
          {step === 'cart' && (
            <>
              {cartItems.length === 0 ? (
                <div className="py-16 text-center">
                  <ShoppingBag className="w-10 h-10 text-[#A09699] dark:text-[#786B70] mx-auto mb-3" />
                  <p className="font-cinzel font-bold text-base text-[#181314] dark:text-[#F7F3F1] mb-1">
                    Keranjang Masih Kosong
                  </p>
                  <p className="text-xs text-[#6B6063] dark:text-[#A89CA1] mb-5">
                    Pilih minuman dari katalog untuk mulai memesan.
                  </p>
                  <button
                    type="button"
                    onClick={handleCloseDrawer}
                    className="px-5 py-2.5 rounded-xl bg-[#8B1528] hover:bg-[#A61B32] text-xs font-semibold text-white"
                  >
                    Lihat Katalog
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {cartItems.map((ci) => {
                    const unitPrice = getUnitPrice(ci.product, useRedPrice);
                    return (
                      <div
                        key={ci.product.id}
                        className="p-4 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#E6E1DA] dark:border-[#2E252A] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-[#8B1528] dark:text-[#F0647C] font-semibold">
                            {ci.product.category} · {ci.product.sku}
                          </div>
                          <div className="text-sm font-bold text-[#181314] dark:text-[#F7F3F1] truncate mt-0.5">
                            {ci.product.name}
                          </div>
                          <div className="font-mono text-xs text-[#534A4D] dark:text-[#C0B5BA] tabular-nums mt-1">
                            {formatRupiah(unitPrice)} × {ci.quantity} ={' '}
                            <span className="text-[#181314] dark:text-[#F7F3F1] font-bold">
                              {formatRupiah(unitPrice * ci.quantity)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="inline-flex items-center rounded-lg border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#181316]">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(ci.product.id, -1)}
                              aria-label={`Kurangi ${ci.product.name}`}
                              className="w-8 h-8 flex items-center justify-center text-[#181314] dark:text-[#F7F3F1] hover:bg-[#F5F2EE] dark:hover:bg-[#2A2227]"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center font-mono text-xs font-bold text-[#8B1528] dark:text-[#F8E4BA] tabular-nums">
                              {ci.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(ci.product.id, 1)}
                              disabled={ci.quantity >= ci.product.stock}
                              aria-label={`Tambah ${ci.product.name}`}
                              className="w-8 h-8 flex items-center justify-center text-[#181314] dark:text-[#F7F3F1] hover:bg-[#F5F2EE] dark:hover:bg-[#2A2227] disabled:opacity-40"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(ci.product.id)}
                            aria-label={`Hapus ${ci.product.name} dari keranjang`}
                            className="p-2 text-[#786E71] dark:text-[#9C9096] hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-order-form" onSubmit={handleSubmitOrder} className="space-y-5">
              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-300 font-medium"
                >
                  {error}
                </div>
              )}

              {/* 1. Customer Info */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#8B1528] dark:text-[#F0647C]">1. Data Pemesan</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="checkout-name" className="block text-xs font-medium text-[#534A4D] dark:text-[#C0B5BA] mb-1">
                      Nama Pemesan *
                    </label>
                    <input
                      id="checkout-name"
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] text-sm text-[#181314] dark:text-[#F7F3F1] placeholder-[#8A8083] dark:placeholder-[#8E8287] focus:outline-none focus:border-[#8B1528] dark:focus:border-[#F0647C] focus:bg-white dark:focus:bg-[#1C161A]"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-phone" className="block text-xs font-medium text-[#534A4D] dark:text-[#C0B5BA] mb-1">
                      Nomor WhatsApp (Opsional)
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="08xxxxxxxxxx"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] text-sm text-[#181314] dark:text-[#F7F3F1] placeholder-[#8A8083] dark:placeholder-[#8E8287] focus:outline-none focus:border-[#8B1528] dark:focus:border-[#F0647C] focus:bg-white dark:focus:bg-[#1C161A]"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Delivery Pin */}
              <div className="space-y-3 pt-3 border-t border-[#EFECE7] dark:border-[#2E252A]">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-[#8B1528] dark:text-[#F0647C]">2. Titik Antar Kediri</h3>
                  {calculatingRoute && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#8B1528] dark:text-[#F0647C] font-medium">
                      <Loader2 className="w-3 h-3 animate-spin" /> Menghitung...
                    </span>
                  )}
                </div>

                <KediriMapPicker
                  compact
                  selectedLocation={selectedLocation}
                  onSelectLocation={handleSelectLocation}
                />

                <div>
                  <label htmlFor="checkout-address" className="block text-xs font-medium text-[#534A4D] dark:text-[#C0B5BA] mb-1">
                    Alamat / Patokan Tambahan
                  </label>
                  <textarea
                    id="checkout-address"
                    rows={2}
                    value={addressDetails}
                    onChange={(e) => setAddressDetails(e.target.value)}
                    placeholder="Contoh: Depan Indomaret Katang, pagar hitam, rumah no. 12"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] text-xs sm:text-sm text-[#181314] dark:text-[#F7F3F1] placeholder-[#8A8083] dark:placeholder-[#8E8287] focus:outline-none focus:border-[#8B1528] dark:focus:border-[#F0647C] focus:bg-white dark:focus:bg-[#1C161A]"
                  />
                </div>
              </div>

              {/* 3. Payment Method */}
              <div className="space-y-3 pt-3 border-t border-[#EFECE7] dark:border-[#2E252A]">
                <h3 className="text-xs font-bold text-[#8B1528] dark:text-[#F0647C]">3. Metode Pembayaran</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PAYMENT_OPTIONS.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap ${
                        paymentMethod === pm.id
                          ? 'bg-[#8B1528] border-[#8B1528] text-white'
                          : 'bg-[#FAF9F7] dark:bg-[#221B1F] border-[#DCD6CE] dark:border-[#362B31] text-[#534A4D] dark:text-[#C0B5BA] hover:border-[#8B1528]/40 dark:hover:border-[#F0647C]/50'
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Notes */}
              <div>
                <label htmlFor="checkout-notes" className="block text-xs font-medium text-[#534A4D] dark:text-[#C0B5BA] mb-1">
                  Catatan Khusus
                </label>
                <input
                  id="checkout-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Misal: Tolong kirim yang dingin ya kak"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] text-xs sm:text-sm text-[#181314] dark:text-[#F7F3F1] placeholder-[#8A8083] dark:placeholder-[#8E8287] focus:outline-none focus:border-[#8B1528] dark:focus:border-[#F0647C] focus:bg-white dark:focus:bg-[#1C161A]"
                />
              </div>
            </form>
          )}

          {step === 'success' && confirmedOrder && (
            <div className="py-4 space-y-5">
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/35 p-5 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto mb-2.5" />
                <h3 className="font-cinzel font-bold text-lg text-[#181314] dark:text-[#F7F3F1]">
                  Pesanan Masuk ke Antrean Kasir
                </h3>
                <p className="text-xs text-[#534A4D] dark:text-[#C0B5BA] mt-1">
                  Simpan kode pesanan berikut untuk pelacakan dan klik tombol WhatsApp di bawah untuk konfirmasi instan.
                </p>
                <div className="mt-3 font-mono font-bold text-base text-[#8B1528] dark:text-[#F8E4BA]">
                  {confirmedOrder.id}
                </div>
              </div>

              <div className="rounded-xl border border-[#E6E1DA] dark:border-[#2E252A] bg-[#FAF9F7] dark:bg-[#221B1F] p-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#6B6063] dark:text-[#A89CA1]">Pemesan</span>
                  <span className="font-semibold text-[#181314] dark:text-[#F7F3F1]">{confirmedOrder.customerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B6063] dark:text-[#A89CA1]">Metode Bayar</span>
                  <span className="font-semibold text-[#181314] dark:text-[#F7F3F1]">{confirmedOrder.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6B6063] dark:text-[#A89CA1]">Total Bayar</span>
                  <span className="font-mono font-bold text-[#8B1528] dark:text-[#F8E4BA] tabular-nums">
                    {formatRupiah(confirmedOrder.grandTotal)}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <Send className="w-4 h-4" />
                  <span>Lanjutkan ke WhatsApp CS ({STORE_INFO.phone})</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="w-full py-3 px-5 rounded-xl border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] hover:bg-[#F5F2EE] dark:hover:bg-[#2E252A] text-xs font-semibold text-[#181314] dark:text-[#F7F3F1] flex items-center justify-center gap-2 transition-colors"
                >
                  {copiedMsg ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Format Pesanan Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-[#8B1528] dark:text-[#F0647C]" />
                      <span>Salin Teks Pesanan WhatsApp</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {step !== 'success' && cartItems.length > 0 && (
          <div className="px-5 sm:px-6 py-4 border-t border-[#E6E1DA] dark:border-[#2E252A] bg-[#FAF9F7] dark:bg-[#130E11] space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#534A4D] dark:text-[#C0B5BA]">
                <span>Subtotal ({totals.totalQty} botol)</span>
                <span className="font-mono font-semibold text-[#181314] dark:text-[#F7F3F1] tabular-nums">
                  {formatRupiah(totals.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#534A4D] dark:text-[#C0B5BA]">
                <span>
                  Ongkos Kirim{' '}
                  {deliveryEstimate ? `(~${deliveryEstimate.distanceKm} km)` : '(Radius ≤ 10km)'}
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    totals.shippingFee === 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-[#8B1528] dark:text-[#F0647C]'
                  }`}
                >
                  {totals.shippingFee === 0 ? 'GRATIS' : formatRupiah(totals.shippingFee)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E6E1DA] dark:border-[#2E252A] flex justify-between items-baseline">
                <span className="font-cinzel font-bold text-sm text-[#181314] dark:text-[#F7F3F1]">
                  TOTAL BAYAR
                </span>
                <span className="font-mono font-bold text-lg text-[#8B1528] dark:text-[#F8E4BA] tabular-nums">
                  {formatRupiah(totals.grandTotal)}
                </span>
              </div>
            </div>

            {step === 'cart' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="w-full py-3.5 rounded-xl bg-[#8B1528] hover:bg-[#A61B32] text-sm font-bold text-white transition-colors shadow-sm"
              >
                Lanjut ke Pengantaran & Checkout
              </button>
            ) : (
              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-4 py-3 rounded-xl border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-xs font-semibold text-[#534A4D] dark:text-[#C0B5BA] hover:bg-[#F5F2EE] dark:hover:bg-[#2E252A]"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  form="checkout-order-form"
                  disabled={submitting}
                  className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-sm font-bold text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>{submitting ? 'Mengirim Pesanan...' : 'Kirim Pesanan Sekarang'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
