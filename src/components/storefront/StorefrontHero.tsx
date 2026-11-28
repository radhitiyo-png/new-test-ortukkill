import React from 'react';
import { ArrowDownRight, ExternalLink, MapPin } from 'lucide-react';
import heroBrandEmblem from '../../assets/images/media_1795615964842_380f0437.jpg';
import { STORE_INFO } from '../../data/brandConfig';
import type { PromoSlide } from '../../types';
import { BrandAssetImage, SplitRevealText } from '../ui/InteractivePrimitives';
import { RubberFluid } from '../ui/RubberFluid';
import { PromoSlider } from './PromoSlider';

interface StorefrontHeroProps {
  heroImageUrl?: string;
  promoSlides?: PromoSlide[];
  onJumpToCatalog: () => void;
  onJumpToDelivery: () => void;
}

export const StorefrontHero: React.FC<StorefrontHeroProps> = ({
  heroImageUrl,
  promoSlides,
  onJumpToCatalog,
  onJumpToDelivery,
}) => {
  const activeHeroImage = heroImageUrl || heroBrandEmblem;

  return (
    <section
      id="top"
      className="relative overflow-hidden border-b border-[#5A0105]/40 dark:border-[#2E252A] bg-[#120105] transition-colors duration-200 min-h-[540px] sm:min-h-[640px] lg:min-h-[700px] flex flex-col justify-center"
    >
      {/* Glossy Dark Red Wine Rubber Fluid Animated WebGL Background */}
      <RubberFluid
        colors={['#5E0414', '#B80D25']}
        scale={1.7400000000000002}
        foldDepth={0.6}
        gloss={0.79}
        sheen={0.4}
        roughness={0.14}
        lightAngle={199}
        contrast={6}
        iterations={9}
        rotationRate={3.34}
        warpPower={1.63}
        seedFactor={0.79}
        speed={2.31}
        waveStrength={3}
        opacity={0.96}
        className="z-0"
      />

      {/* Light directional readability scrim preserving glossy dark wine folds */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-r from-[#140104]/34 via-[#140104]/12 to-transparent dark:from-[#0E0103]/42 dark:via-[#0E0103]/16 dark:to-transparent"
      />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-9 sm:py-14 lg:py-16">
        {/* Main Hero Header Block */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center py-2 sm:py-4 lg:py-6">
          {/* Mobile-First Header Block + Desktop Left Column */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            {/* Compact Mobile Lockup: Square Emblem alongside Brand Title */}
            <div className="flex items-center gap-3.5 sm:gap-5 lg:block">
              <div className="lg:hidden w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-white/25 bg-[#5A0105] shadow-[0_12px_28px_-8px_rgba(20,2,6,0.55)] shrink-0">
                <BrandAssetImage
                  src={activeHeroImage}
                  alt="Logo Resmi ORTUKILL KEDIRI"
                  className="w-full h-full object-contain"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-semibold text-[#F8E4BA] mb-1.5 drop-shadow-[0_1px_6px_rgba(0,0,0,0.35)]">
                  <span className="w-full sm:w-auto">{STORE_INFO.subtitle}</span>
                  <span aria-hidden="true" className="hidden sm:inline text-white/45">·</span>
                  <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span>{STORE_INFO.operatingHours}</span>
                    <span aria-hidden="true" className="text-white/45">·</span>
                    <span className="inline-flex items-baseline gap-1 text-white/95">
                      <span className="font-bold text-[#F8E4BA] tabular-nums">10 km</span>
                      <span>Gratis Ongkir Kediri</span>
                    </span>
                  </span>
                </div>

                <SplitRevealText
                  as="h1"
                  text={STORE_INFO.shortName}
                  className="font-cinzel font-extrabold text-[1.75rem] sm:text-4xl lg:text-[3.35rem] leading-[1.06] tracking-tight text-white drop-shadow-[0_2px_14px_rgba(24,2,6,0.35)]"
                />
                <div className="font-cinzel font-bold text-xs sm:text-lg lg:text-xl text-[#F8E4BA] tracking-wide mt-1 sm:mt-1.5 drop-shadow-[0_1px_8px_rgba(0,0,0,0.35)]">
                  {STORE_INFO.gmbName}
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-base text-white/92 max-w-xl leading-relaxed mt-4 mb-5 sm:mb-7 drop-shadow-[0_1px_6px_rgba(0,0,0,0.3)]">
              Melayani setiap kebutuhan minum lucu kamu. Stok gudang Kediri selalu real-time—pilih
              minuman favoritmu, hitung ongkir otomatis, dan pesan langsung via WhatsApp.
            </p>

            {/* Mobile-First Thumb-Friendly Action Row */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={onJumpToCatalog}
                className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl bg-white hover:bg-[#FBF4E4] text-[#7C1222] text-xs sm:text-sm font-bold transition-all active:scale-[0.98] whitespace-nowrap shadow-[0_10px_24px_-8px_rgba(24,2,6,0.5)]"
              >
                <span>Jelajahi Katalog</span>
                <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onJumpToDelivery}
                className="ios-liquid-glass-pill inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-5 py-2.5 sm:py-3 rounded-xl text-white hover:bg-white/20 text-xs sm:text-sm font-bold transition-all active:scale-[0.98] whitespace-nowrap"
              >
                <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#F8E4BA] shrink-0" aria-hidden="true" />
                <span>Cek Ongkir</span>
              </button>

              <a
                href={STORE_INFO.gmbUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="col-span-2 sm:col-span-1 inline-flex items-center gap-1.5 py-1 sm:px-2 sm:py-2 text-xs font-semibold text-[#F8E4BA] hover:text-white underline underline-offset-4 decoration-[#F8E4BA]/60 hover:decoration-white whitespace-nowrap"
              >
                <span>Google Maps: {STORE_INFO.gmbName}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Desktop Right Column: Gallery-Framed Square Emblem */}
          <div className="hidden lg:flex lg:col-span-5 items-center justify-center">
            <div className="w-full max-w-[390px] aspect-square rounded-3xl overflow-hidden border border-white/25 bg-[#5A0105]/95 shadow-[0_24px_54px_-14px_rgba(20,2,6,0.65)] flex flex-col">
              <div className="flex-1 flex items-center justify-center overflow-hidden bg-[#5A0105]">
                <BrandAssetImage
                  src={activeHeroImage}
                  alt="Logo Resmi ORTUKILL KEDIRI"
                  className="w-full h-full object-contain"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Dedicated Promo Banner Container below Hero Header */}
        <div className="w-full mt-7 sm:mt-11 lg:mt-14">
          <PromoSlider
            slides={promoSlides}
            embedded
            onJumpToCatalog={onJumpToCatalog}
            onJumpToDelivery={onJumpToDelivery}
          />
        </div>
      </div>
    </section>
  );
};
