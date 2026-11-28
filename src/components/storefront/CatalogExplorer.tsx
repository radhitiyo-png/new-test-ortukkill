import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Info,
  Minus,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import categoryAnggurImg from '../../assets/images/category_anggur_1790250244827.jpg';
import categoryBirVodkaImg from '../../assets/images/category_bir_vodka_1790250255831.jpg';
import crestCardImg from '../../assets/images/ORTUKILLKEDIRI(2).png';
import menuVineBgImg from '../../assets/images/media_1795615981609_e6cea6f7.jpg';
import { CATEGORY_DESCRIPTIONS, OFFICIAL_CATEGORIES } from '../../data/brandConfig';
import { getDefaultProductImage } from '../../data/productImageCatalog';
import type { CartItem, Product, StorefrontMediaConfig } from '../../types';
import { extractProductBrand, formatRupiah, getUnitPrice } from '../../utils/ortukillLogic';
import { BrandAssetImage } from '../ui/InteractivePrimitives';

interface CatalogExplorerProps {
  products: Product[];
  cartItems: CartItem[];
  useRedPrice: boolean;
  isLoading: boolean;
  mediaConfig?: StorefrontMediaConfig | null;
  onRefreshCatalog: () => void;
  onAddToCart: (product: Product) => void;
  onDecrementCart: (product: Product) => void;
}

export const CatalogExplorer: React.FC<CatalogExplorerProps> = ({
  products,
  cartItems,
  useRedPrice,
  isLoading,
  mediaConfig,
  onRefreshCatalog,
  onAddToCart,
  onDecrementCart,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('SEMUA');
  const [selectedBrand, setSelectedBrand] = useState<string>('SEMUA');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const parallaxBgRef = useRef<HTMLDivElement>(null);

  const activeMenuBg = mediaConfig?.menuBg || menuVineBgImg;

  // Smooth 60fps scroll parallax on the menu wallpaper (mobile & desktop)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let rafId = 0;
    const updateParallax = () => {
      rafId = 0;
      const section = sectionRef.current;
      const bg = parallaxBgRef.current;
      if (!section || !bg) return;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const progress = (rect.top + rect.height * 0.5 - vh * 0.5) / (vh + rect.height);
      const offsetY = Math.max(-110, Math.min(110, progress * 220));
      bg.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0)`;
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateParallax);
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const cartQtyMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of cartItems) {
      map.set(item.product.id, item.quantity);
    }
    return map;
  }, [cartItems]);

  // Selalu tampilkan hanya produk yang tersedia (tidak habis) di portal pelanggan
  const availableProducts = useMemo(
    () => products.filter((p) => p.stock > 0),
    [products]
  );

  const categories = useMemo(() => {
    const set = new Set<string>(OFFICIAL_CATEGORIES);
    products.forEach((p) => {
      if (p.category) set.add(p.category.toUpperCase());
    });
    return Array.from(set);
  }, [products]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { SEMUA: availableProducts.length };
    for (const p of availableProducts) {
      const cat = p.category.toUpperCase();
      counts[cat] = (counts[cat] || 0) + 1;
    }
    return counts;
  }, [availableProducts]);

  const availableBrands = useMemo(() => {
    const counts = new Map<string, number>();
    availableProducts
      .filter((p) => selectedCategory === 'SEMUA' || p.category.toUpperCase() === selectedCategory)
      .forEach((p) => {
        const b = p.brand || extractProductBrand(p.name);
        counts.set(b, (counts.get(b) || 0) + 1);
      });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }, [availableProducts, selectedCategory]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return availableProducts
      .filter((p) => {
        if (selectedCategory !== 'SEMUA' && p.category.toUpperCase() !== selectedCategory) {
          return false;
        }
        const brand = p.brand || extractProductBrand(p.name);
        if (selectedBrand !== 'SEMUA' && brand !== selectedBrand) {
          return false;
        }
        if (q) {
          return (
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            brand.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [availableProducts, selectedCategory, selectedBrand, searchQuery]);

  const getSkuProductPhoto = (product: Product): string | undefined => {
    const skuKey = product.sku.toUpperCase();
    return mediaConfig?.productImages?.[skuKey] || getDefaultProductImage(skuKey);
  };

  const getProductImage = (product: Product): string => {
    const skuPhoto = getSkuProductPhoto(product);
    if (skuPhoto) return skuPhoto;
    const catKey = product.category.toUpperCase();
    const customCat = mediaConfig?.categoryImages?.[catKey];
    if (customCat) return customCat;
    if (catKey === 'ANGGUR' || catKey === 'ARAK') return categoryAnggurImg;
    if (catKey === 'BIR' || catKey === 'VODKA' || catKey === 'SOJU') return categoryBirVodkaImg;
    return crestCardImg;
  };

  return (
    <section
      id="katalog"
      ref={sectionRef}
      className="scroll-mt-16 relative overflow-hidden py-7 sm:py-12 bg-[#1A0507]"
    >
      {/* Parallax Grapevine Background Layer (Editable in Staff Portal) */}
      <div
        ref={parallaxBgRef}
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -bottom-32 inset-x-0 will-change-transform bg-repeat bg-top"
        style={{
          backgroundImage: `url(${activeMenuBg})`,
          backgroundSize: '420px auto',
        }}
      />

      {/* Soft Matte Black Overlay Scrim (Exact 25% as requested) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black/25"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Compact Mobile-First Section Header */}
        <div className="flex items-start justify-between gap-3 mb-4 sm:mb-6">
          <div className="min-w-0">
            <h2 className="font-cinzel font-bold text-xl sm:text-3xl text-white tracking-tight drop-shadow-sm">
              Katalog ORTUKILL
            </h2>
            <p className="text-xs sm:text-sm text-white/85 mt-0.5 sm:mt-1 max-w-2xl line-clamp-2">
              {selectedCategory !== 'SEMUA' && CATEGORY_DESCRIPTIONS[selectedCategory]
                ? CATEGORY_DESCRIPTIONS[selectedCategory]
                : 'Koleksi lengkap Anggur, Vodka, Bir, Arak, Whisky, Soju & Rum — stok real-time Kediri.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onRefreshCatalog}
            disabled={isLoading}
            aria-label="Perbarui stok katalog"
            className="ios-liquid-glass-pill inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-[11px] sm:text-xs font-semibold text-white hover:bg-white/20 transition-all active:scale-95 whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#F8E4BA] ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Perbarui Stok</span>
            <span className="sm:hidden">Sync</span>
          </button>
        </div>

        {/* Sleek Liquid Glass Search Input */}
        <div className="mb-3 sm:mb-4">
          <div className="relative">
            <Search
              className="w-4 h-4 text-white/75 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="catalog-search" className="sr-only">
              Cari nama minuman, brand, atau SKU
            </label>
            <input
              id="catalog-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari ATLAS, Kawa Kawa, Iceland, Prost, Arak..."
              className="ios-liquid-glass-input w-full pl-10 pr-9 py-2.5 sm:py-3 rounded-2xl text-xs sm:text-sm text-white placeholder-white/65 focus:outline-none focus:border-white/60 focus:ring-2 focus:ring-white/25 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-white/75 hover:text-white hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Swipeable Category Liquid Glass Pills */}
        <div
          role="tablist"
          aria-label="Filter kategori minuman"
          className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar pb-2 mb-2 sm:mb-3 snap-x"
        >
          {categories.map((cat) => {
            const count = categoryCounts[cat] ?? 0;
            const active = selectedCategory === cat;
            if (cat !== 'SEMUA' && count === 0) return null;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedCategory(cat);
                  setSelectedBrand('SEMUA');
                }}
                className={`snap-start px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap shrink-0 active:scale-95 ${
                  active
                    ? 'bg-white text-[#8B1528] shadow-md border border-white'
                    : 'ios-liquid-glass-pill text-white/95 hover:bg-white/20'
                }`}
              >
                {cat}{' '}
                <span className={`font-mono ml-0.5 ${active ? 'text-[#8B1528]/75' : 'text-white/70'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Swipeable Brand Filter Strip */}
        {availableBrands.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2.5 mb-4 sm:mb-6">
            <button
              type="button"
              onClick={() => setSelectedBrand('SEMUA')}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 border ${
                selectedBrand === 'SEMUA'
                  ? 'bg-[#F8E4BA] text-[#2A070D] border-[#F8E4BA] shadow-xs'
                  : 'bg-black/30 backdrop-blur-md text-white/90 hover:bg-black/45 border-white/20'
              }`}
            >
              Semua Brand
            </button>
            {availableBrands.map((brand) => (
              <button
                key={brand}
                type="button"
                onClick={() => setSelectedBrand(brand === selectedBrand ? 'SEMUA' : brand)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 border ${
                  selectedBrand === brand
                    ? 'bg-[#F8E4BA] text-[#2A070D] border-[#F8E4BA] shadow-xs'
                    : 'bg-black/30 backdrop-blur-md text-white/90 hover:bg-black/45 border-white/20'
                }`}
              >
                {brand}
              </button>
            ))}
          </div>
        )}

        {/* Mobile-First 2-Column iPhone Liquid Glass Product Grid */}
        {isLoading && products.length === 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-44 rounded-[22px] ios-liquid-glass animate-pulse p-4"
              />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-[24px] ios-liquid-glass p-8 sm:p-12 text-center text-white">
            <p className="font-cinzel text-base sm:text-lg font-bold mb-1">
              Produk Tidak Ditemukan
            </p>
            <p className="text-xs sm:text-sm text-white/75 mb-5">
              Tidak ada produk yang cocok dengan filter "{searchQuery || selectedBrand || selectedCategory}".
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('SEMUA');
                setSelectedBrand('SEMUA');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-full bg-white text-[#8B1528] text-xs font-bold shadow-sm hover:bg-[#FDF5F6]"
            >
              Reset Filter Katalog
            </button>
          </div>
        ) : (
          <div
            data-testid="catalog-grid"
            className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4"
          >
            {filteredProducts.map((product) => {
              const qtyInCart = cartQtyMap.get(product.id) || 0;
              const unitPrice = getUnitPrice(product, useRedPrice);
              const brand = product.brand || extractProductBrand(product.name);
              const skuPhoto = getSkuProductPhoto(product);

              return (
                <article
                  key={product.id}
                  className={`rounded-[22px] transition-all duration-200 flex flex-col justify-between p-3 sm:p-4 ${
                    qtyInCart > 0
                      ? 'ios-liquid-glass-active'
                      : 'ios-liquid-glass hover:-translate-y-0.5'
                  }`}
                >
                  <div>
                    {/* Centered White-Background Studio Product Photo (Editable per SKU in Staff Portal) */}
                    {skuPhoto && (
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(product)}
                        aria-label={`Lihat foto ${product.name}`}
                        className="w-full aspect-square rounded-2xl overflow-hidden mb-2.5 border border-white/40 bg-white shadow-inner flex items-center justify-center p-1.5 group"
                      >
                        <img
                          src={skuPhoto}
                          alt={product.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                        />
                      </button>
                    )}

                    {/* Sleek 1-Line Kicker + Glass Info Trigger */}
                    <div className="flex items-center justify-between gap-1.5 mb-1.5">
                      <div className="flex items-center gap-1 min-w-0 text-[10px] sm:text-xs text-white/80 truncate">
                        <span className="font-bold text-[#F8E4BA] truncate">{brand}</span>
                        {product.volume && (
                          <>
                            <span aria-hidden="true" className="opacity-50">·</span>
                            <span className="font-mono shrink-0">{product.volume}</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedProduct(product)}
                        aria-label={`Lihat detail ${product.name}`}
                        className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white/15 hover:bg-white/28 border border-white/25 text-white flex items-center justify-center transition-colors shrink-0 active:scale-90"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Product Title */}
                    <h3 className="text-[13px] sm:text-[15px] font-bold text-white leading-snug line-clamp-2 mb-1.5 drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]">
                      {product.name}
                    </h3>

                    {/* Subtle Category & ABV Meta (No Stock Count) */}
                    <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-white/70 mb-3 sm:mb-4 truncate">
                      <span>{product.category}</span>
                      {product.abv && (
                        <>
                          <span aria-hidden="true" className="opacity-50">·</span>
                          <span className="font-mono">{product.abv}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Sleek Price + iOS Glass Stepper Footer */}
                  <div className="pt-2.5 border-t border-white/15 flex items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-[13px] sm:text-base text-white tabular-nums truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.3)]">
                        {formatRupiah(unitPrice)}
                      </div>
                    </div>

                    {qtyInCart === 0 ? (
                      <button
                        type="button"
                        onClick={() => onAddToCart(product)}
                        aria-label={`Tambah ${product.name} ke keranjang`}
                        className="inline-flex items-center justify-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-white text-[#8B1528] text-[11px] sm:text-xs font-bold transition-all active:scale-95 whitespace-nowrap shrink-0 shadow-sm"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                        <span className="hidden sm:inline">Tambah</span>
                      </button>
                    ) : (
                      <div className="inline-flex items-center rounded-full bg-white text-[#181314] shadow-sm overflow-hidden shrink-0">
                        <button
                          type="button"
                          onClick={() => onDecrementCart(product)}
                          aria-label={`Kurangi jumlah ${product.name}`}
                          className="w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center text-[#8B1528] hover:bg-[#FDF5F6] transition-colors"
                        >
                          <Minus className="w-3 h-3 stroke-[2.5]" />
                        </button>
                        <span className="w-5 sm:w-6 text-center font-mono text-[11px] sm:text-xs font-bold tabular-nums">
                          {qtyInCart}
                        </span>
                        <button
                          type="button"
                          onClick={() => onAddToCart(product)}
                          disabled={qtyInCart >= product.stock}
                          aria-label={`Tambah jumlah ${product.name}`}
                          className="w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center text-[#8B1528] hover:bg-[#FDF5F6] transition-colors disabled:opacity-35"
                        >
                          <Plus className="w-3 h-3 stroke-[2.5]" />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Mobile-First iOS Liquid Glass Quick-View Sheet */}
        {selectedProduct && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-detail-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setSelectedProduct(null)}
          >
            <div
              className="w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] border border-white/25 bg-[#1D080D]/90 backdrop-blur-2xl text-white overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className={`relative overflow-hidden ${
                  getSkuProductPhoto(selectedProduct)
                    ? 'h-64 sm:h-72 bg-white flex items-center justify-center p-4'
                    : 'h-52 sm:h-56 bg-[#2A070D]'
                }`}
              >
                <BrandAssetImage
                  src={getProductImage(selectedProduct)}
                  alt={selectedProduct.name}
                  className={
                    getSkuProductPhoto(selectedProduct)
                      ? 'w-full h-full object-contain'
                      : 'w-full h-full object-cover'
                  }
                />
                {!getSkuProductPhoto(selectedProduct) && (
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1D080D] via-black/20 to-transparent" />
                )}
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  aria-label="Tutup detail produk"
                  className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/25 text-white flex items-center justify-center shadow-sm"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 sm:p-6">
                <div className="text-[11px] text-[#F8E4BA] font-bold tracking-wide mb-1">
                  {selectedProduct.brand || extractProductBrand(selectedProduct.name)} ·{' '}
                  {selectedProduct.category} · SKU {selectedProduct.sku}
                </div>
                <h3
                  id="product-detail-title"
                  className="font-cinzel font-bold text-lg sm:text-xl text-white mb-2"
                >
                  {selectedProduct.name}
                </h3>
                <p className="text-xs sm:text-sm text-white/80 leading-relaxed mb-5">
                  {selectedProduct.description}
                </p>

                <div className="grid grid-cols-2 gap-3 py-3.5 border-y border-white/15 mb-5 text-sm">
                  <div>
                    <div className="text-[11px] text-white/65">Harga</div>
                    <div className="font-mono font-bold text-base text-[#F8E4BA] tabular-nums mt-0.5">
                      {formatRupiah(getUnitPrice(selectedProduct, useRedPrice))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-white/65">Spesifikasi</div>
                    <div className="font-mono text-xs sm:text-sm text-white mt-0.5">
                      {[selectedProduct.volume, selectedProduct.abv].filter(Boolean).join(' · ') ||
                        'Standar Resmi'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="px-4 py-2.5 rounded-full border border-white/25 bg-white/10 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    Tutup
                  </button>
                  {selectedProduct.stock > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onAddToCart(selectedProduct);
                        setSelectedProduct(null);
                      }}
                      className="flex-1 py-2.5 px-5 rounded-full bg-white hover:bg-[#FDF5F6] text-[#8B1528] text-xs font-bold shadow-md active:scale-[0.98] transition-all"
                    >
                      Tambah ke Keranjang
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
