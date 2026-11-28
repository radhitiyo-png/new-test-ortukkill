import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, MessageCircle, ShoppingBag } from 'lucide-react';
import crestTransparent from './assets/images/Gemini_Generated_Image_28w0jh28w0jh28w0-removebg-preview.png';
import { STORE_INFO } from './data/brandConfig';
import { useTheme } from './hooks/useTheme';
import { ApiClient } from './services/apiClient';
import { CartCheckoutDrawer } from './components/storefront/CartCheckoutDrawer';
import { CatalogExplorer } from './components/storefront/CatalogExplorer';
import { DeliveryZoneSection } from './components/storefront/DeliveryZoneSection';
import { StorefrontHeader } from './components/storefront/StorefrontHeader';
import { StorefrontHero } from './components/storefront/StorefrontHero';
import { VerticalMenuStudio } from './components/storefront/VerticalMenuStudio';
import { StaffPortalShell } from './components/staff/StaffPortalShell';
import type {
  CartItem,
  DeliveryEstimate,
  LocationPin,
  Product,
  StaffSession,
  StorefrontMediaConfig,
} from './types';
import { calculateCartTotals, formatRupiah } from './utils/ortukillLogic';

export default function App() {
  const { isDark, toggleTheme } = useTheme();
  const [mode, setMode] = useState<'storefront' | 'staff'>('storefront');
  const [staffSession, setStaffSession] = useState<StaffSession | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [mediaConfig, setMediaConfig] = useState<StorefrontMediaConfig | null>(null);

  const useRedPrice = true;
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isVerticalStudioOpen, setIsVerticalStudioOpen] = useState(false);

  const [selectedLocation, setSelectedLocation] = useState<LocationPin | null>(null);
  const [deliveryEstimate, setDeliveryEstimate] = useState<DeliveryEstimate | null>(null);

  const loadCatalog = useCallback(async (refresh = false) => {
    setIsLoadingCatalog(true);
    setCatalogError(null);
    try {
      const res = await ApiClient.fetchStoreCatalog(refresh);
      setProducts(res.products);
    } catch (err: any) {
      setCatalogError(err.message || 'Gagal memuat katalog produk.');
    } finally {
      setIsLoadingCatalog(false);
    }
  }, []);

  const loadStoreMedia = useCallback(async () => {
    try {
      const cfg = await ApiClient.fetchStoreMedia();
      setMediaConfig(cfg);
    } catch {
      // gracefully use default local brand assets
    }
  }, []);

  useEffect(() => {
    loadCatalog(false);
    loadStoreMedia();
  }, [loadCatalog, loadStoreMedia]);

  const cartTotals = useMemo(
    () =>
      calculateCartTotals(
        cartItems,
        0,
        deliveryEstimate ? deliveryEstimate.shippingFee : 0,
        useRedPrice
      ),
    [cartItems, deliveryEstimate, useRedPrice]
  );

  const handleAddToCart = (product: Product) => {
    setCartItems((prev) => {
      const idx = prev.findIndex((ci) => ci.product.id === product.id);
      if (idx >= 0) {
        const currentQty = prev[idx].quantity;
        if (currentQty >= product.stock) return prev;
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: currentQty + 1 };
        return next;
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const handleDecrementCart = (product: Product) => {
    setCartItems((prev) =>
      prev
        .map((ci) => (ci.product.id === product.id ? { ...ci, quantity: ci.quantity - 1 } : ci))
        .filter((ci) => ci.quantity > 0)
    );
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((ci) => {
          if (ci.product.id !== productId) return ci;
          const nextQty = Math.min(ci.product.stock, ci.quantity + delta);
          return { ...ci, quantity: nextQty };
        })
        .filter((ci) => ci.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCartItems((prev) => prev.filter((ci) => ci.product.id !== productId));
  };

  const jumpToCatalog = () =>
    document.getElementById('katalog')?.scrollIntoView({ behavior: 'smooth' });
  const jumpToDelivery = () =>
    document.getElementById('zona-antar')?.scrollIntoView({ behavior: 'smooth' });

  if (mode === 'staff') {
    return (
      <StaffPortalShell
        session={staffSession}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        mediaConfig={mediaConfig}
        onMediaUpdated={setMediaConfig}
        onSessionChange={setStaffSession}
        onBackToStorefront={() => setMode('storefront')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F7] dark:bg-[#0F0B0D] text-[#181314] dark:text-[#F7F3F1] flex flex-col transition-colors duration-200">
      <StorefrontHeader
        logoUrl={mediaConfig?.headerLogo}
        isDark={isDark}
        onToggleTheme={toggleTheme}
        cartCount={cartTotals.totalQty}
        cartSubtotal={cartTotals.subtotal}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenVerticalMenu={() => setIsVerticalStudioOpen(true)}
        onOpenStaffPortal={() => setMode('staff')}
      />

      <main className="flex-1">
        <StorefrontHero
          heroImageUrl={mediaConfig?.heroLogo}
          promoSlides={mediaConfig?.promoSlides}
          onJumpToCatalog={jumpToCatalog}
          onJumpToDelivery={jumpToDelivery}
        />

        {catalogError && (
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4">
            <div
              role="alert"
              className="p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs sm:text-sm text-rose-800 dark:text-rose-300 flex items-center justify-between gap-3"
            >
              <span>{catalogError}</span>
              <button
                type="button"
                onClick={() => loadCatalog(true)}
                className="px-3.5 py-1.5 rounded-full bg-[#8B1528] text-xs font-semibold text-white hover:bg-[#A61B32] shrink-0"
              >
                Coba Lagi
              </button>
            </div>
          </div>
        )}

        <CatalogExplorer
          products={products}
          cartItems={cartItems}
          useRedPrice={useRedPrice}
          isLoading={isLoadingCatalog}
          mediaConfig={mediaConfig}
          onRefreshCatalog={() => loadCatalog(true)}
          onAddToCart={handleAddToCart}
          onDecrementCart={handleDecrementCart}
        />

        <DeliveryZoneSection
          selectedLocation={selectedLocation}
          deliveryEstimate={deliveryEstimate}
          onLocationResolved={(loc, est) => {
            setSelectedLocation(loc);
            setDeliveryEstimate(est);
          }}
        />
      </main>

      {/* Mobile-First Editorial Brand Footer */}
      <footer className="border-t border-[#E6E1DA] dark:border-[#2E252A] bg-white dark:bg-[#181316] py-8 px-3 sm:px-6 lg:px-8 pb-20 md:pb-10 transition-colors duration-200">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#7C1222] p-1.5 flex items-center justify-center shrink-0 shadow-xs overflow-hidden">
              <img
                src={mediaConfig?.headerLogo || crestTransparent}
                alt={STORE_INFO.shortName}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="font-cinzel font-bold text-sm sm:text-base text-[#181314] dark:text-[#F7F3F1]">
                {STORE_INFO.name}
              </div>
              <div className="text-[11px] sm:text-xs font-medium text-[#8B1528] dark:text-[#F0647C] mt-0.5">
                {STORE_INFO.subtitle} · {STORE_INFO.tagline}
              </div>
              <div className="text-[11px] sm:text-xs text-[#6B6063] dark:text-[#A89CA1] mt-0.5">
                {STORE_INFO.city} · {STORE_INFO.operatingHours} · {STORE_INFO.promoBanner}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <a
              href={`https://wa.me/${STORE_INFO.waNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 font-semibold transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp CS {STORE_INFO.phone}</span>
            </a>

            <a
              href={STORE_INFO.gmbUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#E6E1DA] dark:border-[#362B31] bg-[#FAF9F7] dark:bg-[#221B1F] text-[#181314] dark:text-[#F7F3F1] hover:border-[#8B1528]/40 dark:hover:border-[#F0647C]/50 hover:text-[#8B1528] dark:hover:text-[#F8E4BA] font-semibold transition-colors"
            >
              <span>{STORE_INFO.gmbName}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            <button
              type="button"
              onClick={() => setMode('staff')}
              className="px-3 py-2 text-[#534A4D] dark:text-[#C0B5BA] hover:text-[#8B1528] dark:hover:text-[#F8E4BA] font-semibold underline underline-offset-4"
            >
              Staff Portal
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Floating iOS Liquid Glass Cart Pill */}
      {cartTotals.totalQty > 0 && !isCartOpen && !isVerticalStudioOpen && (
        <div className="fixed bottom-4 inset-x-3 z-30 md:hidden">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="w-full py-3 px-4 rounded-full bg-[#24070D]/90 backdrop-blur-xl border border-white/25 flex items-center justify-between text-xs font-bold text-white shadow-[0_14px_30px_-8px_rgba(0,0,0,0.55)] active:scale-[0.98] transition-transform"
          >
            <span className="inline-flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#8B1528] flex items-center justify-center">
                <ShoppingBag className="w-3.5 h-3.5 text-[#F8E4BA]" />
              </span>
              <span>{cartTotals.totalQty} botol di keranjang</span>
            </span>
            <span className="font-mono text-[#F8E4BA] tabular-nums">
              {formatRupiah(cartTotals.subtotal)} →
            </span>
          </button>
        </div>
      )}

      {/* Slide-Over Cart & Kediri Delivery Checkout Drawer */}
      <CartCheckoutDrawer
        isOpen={isCartOpen}
        cartItems={cartItems}
        useRedPrice={useRedPrice}
        selectedLocation={selectedLocation}
        deliveryEstimate={deliveryEstimate}
        onClose={() => setIsCartOpen(false)}
        onLocationResolved={(loc, est) => {
          setSelectedLocation(loc);
          setDeliveryEstimate(est);
        }}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCartItems([])}
        onOrderCreated={() => undefined}
      />

      {/* Branded Vertical Menu PNG Studio */}
      {isVerticalStudioOpen && (
        <VerticalMenuStudio
          products={products}
          useRedPrice={useRedPrice}
          onClose={() => setIsVerticalStudioOpen(false)}
        />
      )}
    </div>
  );
}
