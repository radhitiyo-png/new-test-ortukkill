import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { STORE_INFO } from '../../data/brandConfig';
import type { PromoSlide } from '../../types';

interface PromoSliderProps {
  slides?: PromoSlide[];
  embedded?: boolean;
  onJumpToCatalog: () => void;
  onJumpToDelivery: () => void;
}

const FALLBACK_SLIDES: PromoSlide[] = [
  {
    id: 'promo-free-ongkir',
    badge: 'GRATIS ONGKIR KEDIRI',
    title: 'Free Delivery Radius 10 KM',
    subtitle: 'Pesan cepat dari gudang ATLAS AMER KEDIRI, langsung antar sampai depan pintu.',
    ctaLabel: 'Cek Zona Antar',
    ctaTarget: 'zona-antar',
    accent: 'crimson',
    isActive: true,
  },
  {
    id: 'promo-harga-merah',
    badge: 'HARGA MERAH AKTIF',
    title: 'Harga Spesial Semua Koleksi',
    subtitle: 'Anggur, Vodka, Bir, Arak, Whisky, Soju & Rum siap kirim dengan stok real-time.',
    ctaLabel: 'Lihat Katalog',
    ctaTarget: 'katalog',
    accent: 'gold',
    isActive: true,
  },
  {
    id: 'promo-order-24jam',
    badge: 'BUKA 24 JAM',
    title: 'Fast Response WhatsApp CS',
    subtitle: 'Butuh rekomendasi atau pengiriman ekspres malam hari? Hubungi CS Kediri kami.',
    ctaLabel: 'Chat WhatsApp',
    ctaTarget: 'whatsapp',
    accent: 'obsidian',
    isActive: true,
  },
];

const ACCENT_GRADIENTS: Record<NonNullable<PromoSlide['accent']>, string> = {
  crimson: 'from-[#6E0E20] via-[#8B1528] to-[#3B0812]',
  gold: 'from-[#6B4A0D] via-[#8A6112] to-[#3C2806]',
  emerald: 'from-[#0D4F3C] via-[#136950] to-[#083024]',
  obsidian: 'from-[#1C1719] via-[#341019] to-[#120D0E]',
};

export const PromoSlider: React.FC<PromoSliderProps> = ({
  slides,
  embedded = false,
  onJumpToCatalog,
  onJumpToDelivery,
}) => {
  const activeSlides = useMemo(() => {
    const source = slides && slides.length > 0 ? slides : FALLBACK_SLIDES;
    const filtered = source.filter((s) => s.isActive !== false);
    return filtered.length > 0 ? filtered : FALLBACK_SLIDES;
  }, [slides]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const safeIndex = currentIndex >= activeSlides.length ? 0 : currentIndex;

  useEffect(() => {
    if (activeSlides.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [activeSlides.length, isPaused]);

  const goPrev = () => {
    setCurrentIndex((prev) => (prev - 1 + activeSlides.length) % activeSlides.length);
  };

  const goNext = () => {
    setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true);
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const startX = touchStartX.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    if (startX !== null && endX !== null) {
      const delta = endX - startX;
      if (Math.abs(delta) > 36) {
        if (delta < 0) goNext();
        else goPrev();
      }
    }
    touchStartX.current = null;
    setIsPaused(false);
  };

  const handleCta = (slide: PromoSlide) => {
    if (slide.ctaTarget === 'zona-antar') {
      onJumpToDelivery();
    } else {
      onJumpToCatalog();
    }
  };

  const currentSlide = activeSlides[safeIndex];
  const gradientClass = ACCENT_GRADIENTS[currentSlide.accent || 'crimson'];

  const sliderCard = (
    <div
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className={`relative rounded-2xl overflow-hidden select-none ${
        embedded
          ? 'shadow-[0_22px_50px_-14px_rgba(16,2,6,0.68)] border border-white/25'
          : 'shadow-md border border-black/8 dark:border-white/12'
      }`}
    >
      {/* Slide Stage */}
      <div
        className={`relative min-h-[144px] sm:min-h-[168px] md:min-h-[184px] flex items-center bg-gradient-to-br ${gradientClass} transition-all duration-500`}
      >
        {/* Optional Custom Uploaded Banner Photo */}
        {currentSlide.imageUrl && (
          <>
            <img
              src={currentSlide.imageUrl}
              alt={currentSlide.title}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/48 to-black/25"
            />
          </>
        )}

        {/* Subtle iOS liquid specular glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-12 w-56 h-56 rounded-full bg-white/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent"
        />

        {/* Slide Content */}
        <div className="relative z-10 w-full px-4 py-4 sm:px-7 sm:py-5 md:px-14 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-6">
          <div className="min-w-0 max-w-xl">
            {currentSlide.badge && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/18 backdrop-blur-md border border-white/28 text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-[#FBE9C4] mb-1.5">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{currentSlide.badge}</span>
              </div>
            )}

                <h2 className="font-cinzel font-bold text-lg sm:text-2xl md:text-[26px] leading-tight text-white drop-shadow-xs line-clamp-1 sm:line-clamp-2">
                  {currentSlide.title}
                </h2>

                {currentSlide.subtitle && (
                  <p className="text-xs sm:text-sm text-white/85 mt-1 leading-snug line-clamp-2">
                    {currentSlide.subtitle}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                {currentSlide.ctaTarget === 'whatsapp' ? (
                  <a
                    href={`https://wa.me/${STORE_INFO.waNumber}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-4.5 sm:py-2.5 rounded-xl bg-white/95 hover:bg-white text-[#181314] text-xs sm:text-sm font-bold shadow-sm transition-all active:scale-[0.98] whitespace-nowrap"
                  >
                    <span>{currentSlide.ctaLabel || 'Chat WhatsApp'}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#8B1528]" aria-hidden="true" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleCta(currentSlide)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:px-4.5 sm:py-2.5 rounded-xl bg-white/95 hover:bg-white text-[#181314] text-xs sm:text-sm font-bold shadow-sm transition-all active:scale-[0.98] whitespace-nowrap"
                  >
                    <span>{currentSlide.ctaLabel || 'Lihat Promo'}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#8B1528]" aria-hidden="true" />
                  </button>
                )}

                {/* Mobile inline dot indicators */}
                {activeSlides.length > 1 && (
                  <div className="flex sm:hidden items-center gap-1.5" role="tablist" aria-label="Pilih slide promo">
                    {activeSlides.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === safeIndex}
                        aria-label={`Promo ${idx + 1}: ${s.title}`}
                        onClick={() => setCurrentIndex(idx)}
                        className={`h-1.5 rounded-full transition-all ${
                          idx === safeIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/45'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Desktop arrows & bottom dots */}
            {activeSlides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={goPrev}
                  aria-label="Slide promo sebelumnya"
                  className="hidden md:flex absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/25 hover:bg-black/45 backdrop-blur-md border border-white/25 text-white items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  aria-label="Slide promo berikutnya"
                  className="hidden md:flex absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/25 hover:bg-black/45 backdrop-blur-md border border-white/25 text-white items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <div
                  className="hidden sm:flex absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/20 backdrop-blur-md border border-white/15"
                  role="tablist"
                  aria-label="Indikator promo"
                >
                  {activeSlides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={idx === safeIndex}
                      aria-label={`Promo ${idx + 1}: ${s.title}`}
                      onClick={() => setCurrentIndex(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === safeIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div role="region" aria-label="Promo Unggulan ORTUKILL KEDIRI">
        {sliderCard}
      </div>
    );
  }

  return (
    <section
      aria-label="Promo Unggulan ORTUKILL KEDIRI"
      className="bg-[#FAF9F7] dark:bg-[#0F0B0D] pt-2.5 pb-1 sm:pt-3.5 sm:pb-2 transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">{sliderCard}</div>
    </section>
  );
};
