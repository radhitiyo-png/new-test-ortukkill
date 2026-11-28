import React, { useState } from 'react';
import {
  Clock,
  Compass,
  ExternalLink,
  Loader2,
  PackageCheck,
  Search,
  Truck,
} from 'lucide-react';
import { STORE_INFO } from '../../data/brandConfig';
import { ApiClient } from '../../services/apiClient';
import { getDeliveryEstimate } from '../../services/deliveryService';
import type { DeliveryEstimate, LocationPin } from '../../types';
import { formatRupiah } from '../../utils/ortukillLogic';
import { KediriMapPicker } from './KediriMapPicker';

interface DeliveryZoneSectionProps {
  selectedLocation: LocationPin | null;
  deliveryEstimate: DeliveryEstimate | null;
  onLocationResolved: (loc: LocationPin, est: DeliveryEstimate) => void;
}

const STATUS_LABELS: Record<string, { label: string; tone: string }> = {
  MENUNGGU_KONFIRMASI: { label: 'Menunggu Konfirmasi CS', tone: 'text-amber-700 dark:text-amber-400' },
  DIPROSES: { label: 'Sedang Disiapkan Kasir', tone: 'text-[#8B1528] dark:text-[#F0647C]' },
  DIANTAR: { label: 'Dalam Pengantaran Kurir', tone: 'text-sky-700 dark:text-sky-400' },
  SELESAI: { label: 'Pesanan Selesai', tone: 'text-emerald-700 dark:text-emerald-400' },
  DIBATALKAN: { label: 'Dibatalkan', tone: 'text-rose-700 dark:text-rose-400' },
};

export const DeliveryZoneSection: React.FC<DeliveryZoneSectionProps> = ({
  selectedLocation,
  deliveryEstimate,
  onLocationResolved,
}) => {
  const [calculating, setCalculating] = useState(false);
  const [trackCode, setTrackCode] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<any | null>(null);

  const handleSelectLocation = async (loc: LocationPin) => {
    setCalculating(true);
    try {
      const est = await getDeliveryEstimate(loc.lat, loc.lng);
      onLocationResolved(loc, est);
    } finally {
      setCalculating(false);
    }
  };

  const handleTrackOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackCode.trim().toUpperCase();
    if (!cleaned) return;
    setTrackLoading(true);
    setTrackError(null);
    setTrackedOrder(null);
    try {
      const result = await ApiClient.trackOrder(cleaned);
      setTrackedOrder(result);
    } catch (err: any) {
      setTrackError(err.message || 'Kode pesanan tidak ditemukan.');
    } finally {
      setTrackLoading(false);
    }
  };

  return (
    <section
      id="zona-antar"
      className="scroll-mt-16 border-t border-[#E6E1DA] dark:border-[#2E252A] bg-[#F5F2EE] dark:bg-[#130E11] py-8 sm:py-12 transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          {/* Left: Interactive Kediri Delivery Estimator */}
          <div className="lg:col-span-7 rounded-2xl border border-[#E6E1DA] dark:border-[#2E252A] bg-white dark:bg-[#181316] p-4 sm:p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 sm:mb-4">
              <div>
                <h2 className="font-cinzel font-bold text-lg sm:text-2xl text-[#181314] dark:text-[#F7F3F1]">
                  Zona Pengantaran & Cek Ongkir Kediri
                </h2>
                <p className="text-xs sm:text-sm text-[#6B6063] dark:text-[#A89CA1] mt-0.5 sm:mt-1">
                  Base: {STORE_INFO.gmbName} ({STORE_INFO.origin.coordLabel}) · Gratis Ongkir Radius ≤ 10 km.
                </p>
              </div>
              <a
                href={STORE_INFO.gmbUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8B1528] dark:text-[#F0647C] hover:underline whitespace-nowrap shrink-0"
              >
                <span>Buka Google Business</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            <KediriMapPicker
              selectedLocation={selectedLocation}
              onSelectLocation={handleSelectLocation}
            />

            {/* Live Route Result Bar */}
            <div className="mt-4 pt-4 border-t border-[#EFECE7] dark:border-[#2E252A] flex flex-wrap items-center justify-between gap-4">
              {calculating ? (
                <div className="flex items-center gap-2 text-xs text-[#8B1528] dark:text-[#F0647C] font-medium">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Menghitung jarak rute jalan Kediri...</span>
                </div>
              ) : selectedLocation && deliveryEstimate ? (
                <>
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs text-[#6B6063] dark:text-[#A89CA1] truncate">
                      Tujuan:{' '}
                      <span className="text-[#181314] dark:text-[#F7F3F1] font-semibold">
                        {selectedLocation.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-[#534A4D] dark:text-[#C0B5BA] font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Compass className="w-3.5 h-3.5 text-[#8B1528] dark:text-[#F0647C]" aria-hidden="true" />
                        ~{deliveryEstimate.distanceKm} km
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#8B1528] dark:text-[#F0647C]" aria-hidden="true" />
                        ~{deliveryEstimate.durationMinutes} menit
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] text-[#786E71] dark:text-[#9C9096]">Estimasi Ongkir</div>
                    <div
                      className={`font-mono font-bold text-base tabular-nums ${
                        deliveryEstimate.isFreeShipping
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-[#8B1528] dark:text-[#F0647C]'
                      }`}
                    >
                      {deliveryEstimate.isFreeShipping
                        ? 'GRATIS (≤ 10 km)'
                        : formatRupiah(deliveryEstimate.shippingFee)}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2 text-xs text-[#6B6063] dark:text-[#A89CA1]">
                  <Truck className="w-4 h-4 text-[#8B1528] dark:text-[#F0647C] shrink-0" aria-hidden="true" />
                  <span>
                    Pilih salah satu landmark Kediri di atas atau klik titik di peta untuk estimasi otomatis.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Order Tracker + Store Information */}
          <div className="lg:col-span-5 space-y-5 sm:space-y-6">
            <div className="rounded-2xl border border-[#E6E1DA] dark:border-[#2E252A] bg-white dark:bg-[#181316] p-4 sm:p-6 shadow-xs">
              <div className="flex items-center gap-2 mb-2">
                <PackageCheck className="w-5 h-5 text-[#8B1528] dark:text-[#F0647C]" aria-hidden="true" />
                <h3 className="font-cinzel font-bold text-lg text-[#181314] dark:text-[#F7F3F1]">
                  Lacak Status Pesanan
                </h3>
              </div>
              <p className="text-xs text-[#6B6063] dark:text-[#A89CA1] mb-4">
                Masukkan kode pesanan online Anda (contoh:{' '}
                <span className="font-mono text-[#181314] dark:text-[#F7F3F1] font-semibold">
                  ORD-20261125-A1B2
                </span>
                ) untuk melihat progres konfirmasi kasir & kurir.
              </p>

              <form onSubmit={handleTrackOrder} className="flex gap-2">
                <label htmlFor="track-order-input" className="sr-only">
                  Kode pesanan online
                </label>
                <input
                  id="track-order-input"
                  type="text"
                  value={trackCode}
                  onChange={(e) => setTrackCode(e.target.value)}
                  placeholder="ORD-YYYYMMDD-XXXX"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] font-mono text-xs sm:text-sm text-[#181314] dark:text-[#F7F3F1] placeholder-[#8A8083] dark:placeholder-[#8E8287] uppercase focus:outline-none focus:border-[#8B1528] dark:focus:border-[#F0647C] focus:bg-white dark:focus:bg-[#1C161A]"
                />
                <button
                  type="submit"
                  disabled={trackLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#8B1528] hover:bg-[#A61B32] text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {trackLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span>Lacak</span>
                </button>
              </form>

              {trackError && (
                <p className="mt-3 text-xs text-rose-700 dark:text-rose-400 font-medium">{trackError}</p>
              )}

              {trackedOrder && (
                <div className="mt-4 pt-4 border-t border-[#EFECE7] dark:border-[#2E252A] space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#181314] dark:text-[#F7F3F1]">
                      {trackedOrder.id}
                    </span>
                    <span
                      className={`font-bold ${
                        STATUS_LABELS[trackedOrder.status]?.tone || 'text-[#8B1528] dark:text-[#F0647C]'
                      }`}
                    >
                      {STATUS_LABELS[trackedOrder.status]?.label || trackedOrder.status}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#534A4D] dark:text-[#C0B5BA]">
                    <span>Pemesan</span>
                    <span className="font-semibold text-[#181314] dark:text-[#F7F3F1]">
                      {trackedOrder.customerName}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#534A4D] dark:text-[#C0B5BA]">
                    <span>Total ({trackedOrder.itemCount} botol)</span>
                    <span className="font-mono font-bold text-[#8B1528] dark:text-[#F0647C] tabular-nums">
                      {formatRupiah(trackedOrder.grandTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#534A4D] dark:text-[#C0B5BA]">
                    <span>Lokasi</span>
                    <span className="truncate max-w-[200px] text-right">{trackedOrder.locationLabel}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Store Operations Card */}
            <div className="rounded-2xl border border-[#E6E1DA] dark:border-[#2E252A] bg-white dark:bg-[#181316] p-4 sm:p-6 space-y-3 shadow-xs">
              <h3 className="font-cinzel font-bold text-lg text-[#181314] dark:text-[#F7F3F1]">
                Informasi Outlet & Pengiriman
              </h3>
              <dl className="space-y-2.5 text-xs sm:text-sm">
                <div className="flex justify-between gap-4 py-1.5 border-b border-[#EFECE7] dark:border-[#2E252A]">
                  <dt className="text-[#786E71] dark:text-[#9C9096]">Nama Toko</dt>
                  <dd className="text-[#181314] dark:text-[#F7F3F1] font-semibold text-right">
                    {STORE_INFO.gmbName}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1.5 border-b border-[#EFECE7] dark:border-[#2E252A]">
                  <dt className="text-[#786E71] dark:text-[#9C9096]">Jam Layanan</dt>
                  <dd className="text-[#8B1528] dark:text-[#F0647C] font-bold text-right">
                    {STORE_INFO.operatingHours}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1.5 border-b border-[#EFECE7] dark:border-[#2E252A]">
                  <dt className="text-[#786E71] dark:text-[#9C9096]">Ketentuan Ongkir</dt>
                  <dd className="text-[#181314] dark:text-[#F7F3F1] text-right">
                    Gratis ≤ 10 km · Di luar zona otomatis terhitung
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-1.5">
                  <dt className="text-[#786E71] dark:text-[#9C9096]">WhatsApp CS</dt>
                  <dd className="text-right">
                    <a
                      href={`https://wa.me/${STORE_INFO.waNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                    >
                      {STORE_INFO.phone}
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
