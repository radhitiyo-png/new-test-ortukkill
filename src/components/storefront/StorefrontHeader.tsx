import React, { useState } from 'react';
import { Menu, Moon, ShoppingBag, Sun, X } from 'lucide-react';
import logoCrest from '../../assets/images/Gemini_Generated_Image_28w0jh28w0jh28w0-removebg-preview.png';
import { STORE_INFO } from '../../data/brandConfig';
import { formatRupiah } from '../../utils/ortukillLogic';

interface StorefrontHeaderProps {
  logoUrl?: string;
  isDark: boolean;
  onToggleTheme: () => void;
  cartCount: number;
  cartSubtotal: number;
  onOpenCart: () => void;
  onOpenVerticalMenu: () => void;
  onOpenStaffPortal: () => void;
}

export const StorefrontHeader: React.FC<StorefrontHeaderProps> = ({
  logoUrl,
  isDark,
  onToggleTheme,
  cartCount,
  cartSubtotal,
  onOpenCart,
  onOpenVerticalMenu,
  onOpenStaffPortal,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const activeLogo = logoUrl || logoCrest;

  return (
    <header className="sticky top-0 z-40 w-full ios-liquid-glass-bar transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
        {/* Zone 1: Compact Mobile-First Brand Lockup */}
        <a
          href="#top"
          className="flex items-center gap-2 sm:gap-2.5 min-w-0 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1528] rounded-xl"
        >
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#7C1222] p-1 flex items-center justify-center shrink-0 shadow-xs overflow-hidden">
            <img
              src={activeLogo}
              alt={STORE_INFO.shortName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-cinzel font-bold text-sm sm:text-base tracking-wide text-[#181314] dark:text-[#F7F3F1]">
              {STORE_INFO.shortName}
            </span>
            <span className="text-[10px] font-semibold text-[#8B1528] dark:text-[#F0647C] sm:hidden">
              {STORE_INFO.gmbName}
            </span>
          </div>
        </a>

        {/* Zone 2: Desktop Single-Line Navigation */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#534A4D] dark:text-[#C0B5BA]"
        >
          <a
            href="#katalog"
            className="hover:text-[#8B1528] dark:hover:text-[#F8E4BA] transition-colors whitespace-nowrap shrink-0"
          >
            Katalog
          </a>
          <a
            href="#zona-antar"
            className="hover:text-[#8B1528] dark:hover:text-[#F8E4BA] transition-colors whitespace-nowrap shrink-0"
          >
            Zona Antar
          </a>
          <button
            type="button"
            onClick={onOpenVerticalMenu}
            className="hover:text-[#8B1528] dark:hover:text-[#F8E4BA] transition-colors whitespace-nowrap shrink-0"
          >
            Cetak Menu
          </button>
          <button
            type="button"
            onClick={onOpenStaffPortal}
            className="hover:text-[#8B1528] dark:hover:text-[#F8E4BA] font-semibold text-[#181314] dark:text-[#F7F3F1] transition-colors whitespace-nowrap shrink-0"
          >
            Staff Portal
          </button>
        </nav>

        {/* Zone 3: Theme Toggle + Sleek iOS Pill Cart + Mobile Menu Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={isDark ? 'Mode Terang' : 'Mode Gelap'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#E6E1DA] dark:border-[#352B30] bg-white/80 dark:bg-[#221B1F] text-[#534A4D] dark:text-[#F8E4BA] hover:bg-[#F5F2EE] dark:hover:bg-[#2E252A] shrink-0 active:scale-95 transition-all"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={cartCount > 0 ? `Buka keranjang, ${cartCount} item` : 'Buka keranjang'}
            className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full bg-[#8B1528] hover:bg-[#A61B32] text-white text-xs sm:text-sm font-semibold transition-all active:scale-[0.97] whitespace-nowrap shrink-0 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1528] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0F0B0D]"
          >
            <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
            <span>
              {cartCount > 0 ? (
                <>
                  <span className="sm:hidden font-mono">{cartCount}</span>
                  <span className="hidden sm:inline">
                    Keranjang ({cartCount}) · {formatRupiah(cartSubtotal)}
                  </span>
                </>
              ) : (
                'Keranjang'
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#E6E1DA] dark:border-[#352B30] bg-white/80 dark:bg-[#221B1F] text-[#181314] dark:text-[#F7F3F1] hover:bg-[#F5F2EE] dark:hover:bg-[#2E252A] shrink-0 active:scale-95 transition-all"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Mobile slide-down nav */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navigasi seluler"
          className="md:hidden border-t border-[#E6E1DA] dark:border-[#2E252A] bg-white/95 dark:bg-[#181316]/96 backdrop-blur-xl px-3 py-2.5 flex flex-col gap-1 shadow-lg"
        >
          <a
            href="#katalog"
            onClick={() => setMobileMenuOpen(false)}
            className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#181314] dark:text-[#F7F3F1] hover:bg-[#F5F2EE] dark:hover:bg-[#241D21]"
          >
            Katalog Minuman
          </a>
          <a
            href="#zona-antar"
            onClick={() => setMobileMenuOpen(false)}
            className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#181314] dark:text-[#F7F3F1] hover:bg-[#F5F2EE] dark:hover:bg-[#241D21]"
          >
            Zona Antar & Ongkir
          </a>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenVerticalMenu();
            }}
            className="text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#181314] dark:text-[#F7F3F1] hover:bg-[#F5F2EE] dark:hover:bg-[#241D21]"
          >
            Cetak Menu PNG
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleTheme();
              setMobileMenuOpen(false);
            }}
            className="text-left px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#534A4D] dark:text-[#F8E4BA] hover:bg-[#F5F2EE] dark:hover:bg-[#241D21] flex items-center justify-between"
          >
            <span>Tampilan {isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenStaffPortal();
            }}
            className="text-left px-3.5 py-2.5 rounded-xl text-sm font-bold text-[#8B1528] dark:text-[#FF8599] bg-[#FDF5F6] dark:bg-[#8B1528]/20 hover:bg-[#FCECEF] dark:hover:bg-[#8B1528]/30"
          >
            Staff Portal & Kasir POS
          </button>
        </nav>
      )}
    </header>
  );
};
