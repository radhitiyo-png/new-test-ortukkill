import React, { useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { ArrowLeft, Check, Download, Loader2 } from 'lucide-react';
import bgVinePattern from '../../assets/images/ORTUKILL bg web.jpg';
import crestTransparent from '../../assets/images/Gemini_Generated_Image_28w0jh28w0jh28w0-removebg-preview.png';
import { OFFICIAL_CATEGORIES, STORE_INFO } from '../../data/brandConfig';
import type { Product } from '../../types';
import { formatRupiah, getUnitPrice } from '../../utils/ortukillLogic';

interface VerticalMenuStudioProps {
  products: Product[];
  useRedPrice: boolean;
  onClose: () => void;
}

export const VerticalMenuStudio: React.FC<VerticalMenuStudioProps> = ({
  products,
  useRedPrice: initialRedPrice,
  onClose,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('SEMUA');
  const [useRedPrice, setUseRedPrice] = useState<boolean>(initialRedPrice);
  const [posterTheme, setPosterTheme] = useState<'ivory' | 'crimson'>('ivory');
  const [downloadingPage, setDownloadingPage] = useState<number | null>(null);
  const [downloadedPages, setDownloadedPages] = useState<Record<number, boolean>>({});
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const inStockProducts = useMemo(() => products.filter((p) => p.stock > 0), [products]);

  const categories = useMemo(() => {
    const active = new Set(inStockProducts.map((p) => p.category.toUpperCase()));
    return ['SEMUA', ...OFFICIAL_CATEGORIES.filter((c) => c !== 'SEMUA' && active.has(c))];
  }, [inStockProducts]);

  const pages = useMemo(() => {
    const catsToShow =
      selectedCategory === 'SEMUA'
        ? categories.filter((c) => c !== 'SEMUA')
        : [selectedCategory];

    const blocks = catsToShow
      .map((cat) => ({
        category: cat,
        items: inStockProducts.filter((p) => p.category.toUpperCase() === cat),
      }))
      .filter((b) => b.items.length > 0);

    const ITEMS_PER_PAGE = 18;
    const result: Array<Array<{ category: string; items: Product[] }>> = [];
    let currentPage: Array<{ category: string; items: Product[] }> = [];
    let currentCount = 0;

    for (const block of blocks) {
      let remaining = [...block.items];
      while (remaining.length > 0) {
        if (currentCount >= ITEMS_PER_PAGE) {
          result.push(currentPage);
          currentPage = [];
          currentCount = 0;
        }
        const space = Math.max(1, ITEMS_PER_PAGE - currentCount);
        const slice = remaining.slice(0, space);
        remaining = remaining.slice(space);
        currentPage.push({
          category:
            slice.length < block.items.length && currentPage.length === 0
              ? `${block.category} (Lanjutan)`
              : block.category,
          items: slice,
        });
        currentCount += slice.length;
      }
    }
    if (currentPage.length > 0) result.push(currentPage);
    return result;
  }, [inStockProducts, categories, selectedCategory]);

  const handleDownloadPng = async (pageIndex: number) => {
    const node = pageRefs.current[pageIndex];
    if (!node) return;
    setDownloadingPage(pageIndex);
    try {
      const bgColor = posterTheme === 'ivory' ? '#FAF9F7' : '#2A070D';
      let dataUrl: string;
      try {
        dataUrl = await toPng(node, {
          cacheBust: true,
          pixelRatio: 2,
          backgroundColor: bgColor,
        });
      } catch {
        dataUrl = await toPng(node, {
          cacheBust: true,
          pixelRatio: 2,
          backgroundColor: bgColor,
          skipFonts: true,
        });
      }
      const link = document.createElement('a');
      link.download = `ORTUKILL-MENU-${selectedCategory}-HAL-${pageIndex + 1}.png`;
      link.href = dataUrl;
      link.click();
      setDownloadedPages((prev) => ({ ...prev, [pageIndex]: true }));
      setTimeout(() => {
        setDownloadedPages((prev) => ({ ...prev, [pageIndex]: false }));
      }, 2500);
    } catch (err) {
      console.error('Failed to render menu PNG:', err);
    } finally {
      setDownloadingPage(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Studio Cetak Menu Vertikal ORTUKILL KEDIRI"
      className="fixed inset-0 z-50 overflow-y-auto bg-[#F3F4F6]"
    >
      {/* Top Studio Bar */}
      <div className="sticky top-0 z-30 border-b border-[#E2E5EB] bg-white/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DCD6CE] bg-white text-xs font-semibold text-[#181314] hover:bg-[#F5F2EE]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali</span>
            </button>
            <div>
              <h2 className="font-cinzel font-bold text-sm sm:text-base text-[#181314]">
                Studio Poster Daftar Harga
              </h2>
              <p className="text-[11px] text-[#6B6063]">
                Format vertikal 9:16 siap unduh PNG untuk WhatsApp & Story
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPosterTheme((t) => (t === 'ivory' ? 'crimson' : 'ivory'))}
              className="px-3 py-1.5 rounded-lg border border-[#DCD6CE] bg-[#FAF9F7] text-xs font-semibold text-[#181314] hover:bg-[#EFECE7] whitespace-nowrap"
            >
              Tema: {posterTheme === 'ivory' ? 'Cerah Ivory' : 'Klasik Crimson'}
            </button>
            <button
              type="button"
              onClick={() => setUseRedPrice((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-[#8B1528]/30 bg-[#FDF5F6] text-xs font-semibold text-[#8B1528] whitespace-nowrap"
            >
              {useRedPrice ? 'Harga Merah' : 'Harga Reguler'}
            </button>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-3 flex items-center gap-2 overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-[#8B1528] text-white'
                  : 'bg-[#F5F2EE] text-[#534A4D] border border-[#E6E1DA] hover:text-[#181314]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Rendered Poster Pages */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {pages.length === 0 ? (
          <div className="text-center py-16 text-sm text-[#6B6063]">
            Tidak ada produk ready stock untuk kategori ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 justify-items-center">
            {pages.map((blocks, idx) => (
              <div key={idx} className="w-full max-w-[430px] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-semibold text-[#534A4D]">
                    Halaman {idx + 1} / {pages.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDownloadPng(idx)}
                    disabled={downloadingPage === idx}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] text-xs font-semibold text-white disabled:opacity-50"
                  >
                    {downloadingPage === idx ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : downloadedPages[idx] ? (
                      <Check className="w-3.5 h-3.5 text-emerald-200" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>{downloadedPages[idx] ? 'Berhasil Diunduh' : 'Unduh PNG'}</span>
                  </button>
                </div>

                {/* Printable Branded Card */}
                {posterTheme === 'ivory' ? (
                  <div
                    ref={(el) => {
                      pageRefs.current[idx] = el;
                    }}
                    className="relative rounded-2xl overflow-hidden border border-[#DCD6CE] bg-[#FAF9F7] shadow-lg p-6"
                  >
                    <div className="flex items-center gap-3 pb-4 mb-4 border-b-2 border-[#8B1528]/20">
                      <div className="w-14 h-14 rounded-xl bg-[#7C1222] p-1.5 flex items-center justify-center shrink-0">
                        <img
                          src={crestTransparent}
                          alt={STORE_INFO.shortName}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div>
                        <div className="font-cinzel font-black text-base text-[#181314] tracking-wide">
                          {STORE_INFO.shortName}
                        </div>
                        <div className="text-[11px] font-bold text-[#8B1528]">
                          {STORE_INFO.gmbName} · {STORE_INFO.promoBanner}
                        </div>
                        <div className="text-[10px] font-mono text-[#534A4D] mt-0.5">
                          WA {STORE_INFO.phone} · {STORE_INFO.operatingHours}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {blocks.map((block) => (
                        <div key={block.category}>
                          <div className="font-cinzel font-bold text-xs tracking-widest text-[#8B1528] border-b border-[#E6E1DA] pb-1 mb-2">
                            {block.category}
                          </div>
                          <div className="space-y-1.5">
                            {block.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-baseline justify-between gap-2 text-xs"
                              >
                                <span className="text-[#181314] font-medium truncate">
                                  {item.name}
                                </span>
                                <span className="font-mono font-bold text-[#8B1528] tabular-nums shrink-0">
                                  {formatRupiah(getUnitPrice(item, useRedPrice))}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 pt-3 border-t border-[#E6E1DA] flex items-center justify-between text-[10px] text-[#6B6063]">
                      <span>{STORE_INFO.tagline}</span>
                      <span className="font-mono font-semibold">
                        Hal {idx + 1}/{pages.length}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    ref={(el) => {
                      pageRefs.current[idx] = el;
                    }}
                    className="relative rounded-2xl overflow-hidden border border-[#C2912B]/40 bg-[#2A070D] shadow-xl"
                  >
                    <img
                      src={bgVinePattern}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
                    />
                    <div className="relative z-10 p-6 bg-gradient-to-b from-[#3A0A12]/90 via-[#2E070E]/92 to-[#22050A]/96">
                      <div className="flex items-center gap-3 pb-4 mb-4 border-b border-[#E5C07B]/30">
                        <img
                          src={crestTransparent}
                          alt={STORE_INFO.shortName}
                          className="w-14 h-14 object-contain shrink-0"
                        />
                        <div>
                          <div className="font-cinzel font-black text-base text-[#FAF5EE] tracking-wide">
                            {STORE_INFO.shortName}
                          </div>
                          <div className="text-[11px] font-semibold text-[#E5C07B]">
                            {STORE_INFO.gmbName} · {STORE_INFO.promoBanner}
                          </div>
                          <div className="text-[10px] font-mono text-[#F5E6C8]/80 mt-0.5">
                            WA {STORE_INFO.phone} · {STORE_INFO.operatingHours}
                          </div>
                        </div>
                      </div>

                      <div className="space-y-4">
                        {blocks.map((block) => (
                          <div key={block.category}>
                            <div className="font-cinzel font-bold text-xs tracking-widest text-[#E5C07B] border-b border-[#E5C07B]/25 pb-1 mb-2">
                              {block.category}
                            </div>
                            <div className="space-y-1.5">
                              {block.items.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex items-baseline justify-between gap-2 text-xs"
                                >
                                  <span className="text-[#FAF5EE] font-medium truncate">
                                    {item.name}
                                  </span>
                                  <span className="font-mono font-bold text-[#E5C07B] tabular-nums shrink-0">
                                    {formatRupiah(getUnitPrice(item, useRedPrice))}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="mt-5 pt-3 border-t border-[#E5C07B]/20 flex items-center justify-between text-[10px] text-[#F5E6C8]/80">
                        <span>{STORE_INFO.tagline}</span>
                        <span className="font-mono">
                          Hal {idx + 1}/{pages.length}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
