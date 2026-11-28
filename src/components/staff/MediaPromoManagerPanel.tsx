import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import logoCrestDefault from '../../assets/images/Gemini_Generated_Image_28w0jh28w0jh28w0-removebg-preview.png';
import heroEmblemDefault from '../../assets/images/media_1795615964842_380f0437.jpg';
import menuVineBgDefault from '../../assets/images/media_1795615981609_e6cea6f7.jpg';
import categoryAnggurDefault from '../../assets/images/category_anggur_1790250244827.jpg';
import categoryBirVodkaDefault from '../../assets/images/category_bir_vodka_1790250255831.jpg';
import crestCardDefault from '../../assets/images/ORTUKILLKEDIRI(2).png';
import { OFFICIAL_CATEGORIES } from '../../data/brandConfig';
import { getDefaultProductImage } from '../../data/productImageCatalog';
import { ApiClient } from '../../services/apiClient';
import type { Product, PromoSlide, StorefrontMediaConfig } from '../../types';

interface MediaPromoManagerPanelProps {
  token: string;
  products: Product[];
  mediaConfig: StorefrontMediaConfig | null;
  onMediaUpdated: (config: StorefrontMediaConfig) => void;
}

type SubTab = 'brand' | 'products' | 'promos';

const EDITABLE_CATEGORIES = OFFICIAL_CATEGORIES.filter((c) => c !== 'SEMUA');

function getDefaultCategoryImg(cat: string): string {
  const upper = cat.toUpperCase();
  if (upper === 'ANGGUR' || upper === 'ARAK') return categoryAnggurDefault;
  if (upper === 'BIR' || upper === 'VODKA' || upper === 'SOJU') return categoryBirVodkaDefault;
  return crestCardDefault;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Format harus JPG, PNG, atau WebP.'));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('Ukuran file maksimal 4 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });
}

export const MediaPromoManagerPanel: React.FC<MediaPromoManagerPanelProps> = ({
  token,
  products,
  mediaConfig,
  onMediaUpdated,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('brand');
  const [draft, setDraft] = useState<StorefrontMediaConfig>(() => ({
    headerLogo: mediaConfig?.headerLogo || '',
    heroLogo: mediaConfig?.heroLogo || '',
    menuBg: mediaConfig?.menuBg || '',
    categoryImages: { ...(mediaConfig?.categoryImages || {}) },
    productImages: { ...(mediaConfig?.productImages || {}) },
    promoSlides: mediaConfig?.promoSlides ? [...mediaConfig.promoSlides] : [],
  }));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [productQuery, setProductQuery] = useState('');

  useEffect(() => {
    if (mediaConfig && !dirty) {
      setDraft({
        headerLogo: mediaConfig.headerLogo || '',
        heroLogo: mediaConfig.heroLogo || '',
        menuBg: mediaConfig.menuBg || '',
        categoryImages: { ...(mediaConfig.categoryImages || {}) },
        productImages: { ...(mediaConfig.productImages || {}) },
        promoSlides: mediaConfig.promoSlides ? [...mediaConfig.promoSlides] : [],
      });
    }
  }, [mediaConfig, dirty]);

  const markDraft = (updater: (prev: StorefrontMediaConfig) => StorefrontMediaConfig) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
    setFeedback(null);
  };

  const handleUploadFile = async (
    uploadId: string,
    file: File | null,
    onSuccess: (url: string) => void
  ) => {
    if (!file) return;
    setUploadingKey(uploadId);
    setFeedback(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const uploadedUrl = await ApiClient.uploadMediaImage(token, dataUrl);
      onSuccess(uploadedUrl);
      setFeedback({ type: 'ok', text: 'Gambar berhasil diunggah. Klik "Simpan Perubahan" untuk menerapkan.' });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Gagal mengunggah gambar.' });
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const saved = await ApiClient.saveStoreMediaConfig(token, draft);
      setDraft({
        headerLogo: saved.headerLogo || '',
        heroLogo: saved.heroLogo || '',
        menuBg: saved.menuBg || '',
        categoryImages: { ...(saved.categoryImages || {}) },
        productImages: { ...(saved.productImages || {}) },
        promoSlides: saved.promoSlides ? [...saved.promoSlides] : [],
      });
      setDirty(false);
      onMediaUpdated(saved);
      setFeedback({ type: 'ok', text: 'Semua gambar & slider promo berhasil disimpan ke storefront!' });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message || 'Gagal menyimpan perubahan media.' });
    } finally {
      setSaving(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, productQuery]);

  const activeProductPhotoCount = useMemo(() => {
    return products.filter((p) => {
      const key = p.sku.toUpperCase();
      return Boolean(draft.productImages?.[key] || getDefaultProductImage(key));
    }).length;
  }, [products, draft.productImages]);

  const addPromoSlide = () => {
    const id = `promo-${Date.now().toString(36)}`;
    const newSlide: PromoSlide = {
      id,
      badge: 'PROMO SPESIAL',
      title: 'Promo Baru ORTUKILL KEDIRI',
      subtitle: 'Tulis detail penawaran atau produk unggulan di sini.',
      ctaLabel: 'Lihat Katalog',
      ctaTarget: 'katalog',
      imageUrl: '',
      accent: 'crimson',
      isActive: true,
    };
    markDraft((prev) => ({
      ...prev,
      promoSlides: [...prev.promoSlides, newSlide],
    }));
  };

  const updateSlide = (idx: number, patch: Partial<PromoSlide>) => {
    markDraft((prev) => ({
      ...prev,
      promoSlides: prev.promoSlides.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.promoSlides.length) return;
    markDraft((prev) => {
      const next = [...prev.promoSlides];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, promoSlides: next };
    });
  };

  const deleteSlide = (idx: number) => {
    markDraft((prev) => ({
      ...prev,
      promoSlides: prev.promoSlides.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="space-y-4 max-w-6xl mx-auto pb-8">
      {/* Top Action Bar */}
      <div className="rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] bg-white dark:bg-[#181316] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div>
          <h2 className="font-cinzel font-bold text-base sm:text-lg text-[#181314] dark:text-[#F7F3F1]">
            Kelola Gambar Storefront & Slider Promo
          </h2>
          <p className="text-xs text-[#6B6063] dark:text-[#A89CA1] mt-0.5">
            Ubah logo header, emblem hero, background menu, foto tiap produk/kategori, serta banner promo atas.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors shrink-0 shadow-xs ${
            dirty
              ? 'bg-[#8B1528] hover:bg-[#A61B32] text-white'
              : 'bg-[#181314] dark:bg-[#2A2227] hover:bg-[#2F2729] dark:hover:bg-[#362B31] text-white'
          } disabled:opacity-50`}
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{dirty ? 'Simpan Perubahan *' : 'Simpan Perubahan'}</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-300'
              : 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'ok' && <Check className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sub-Tabs (Mobile-First Horizontal Snap) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setSubTab('brand')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
            subTab === 'brand'
              ? 'bg-[#8B1528] text-white border-[#8B1528]'
              : 'bg-white dark:bg-[#181316] text-[#534A4D] dark:text-[#C0B5BA] border-[#E2E5EB] dark:border-[#2E252A] hover:bg-[#FAF9F7] dark:hover:bg-[#221B1F]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Brand, BG & Kategori</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('products')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
            subTab === 'products'
              ? 'bg-[#8B1528] text-white border-[#8B1528]'
              : 'bg-white dark:bg-[#181316] text-[#534A4D] dark:text-[#C0B5BA] border-[#E2E5EB] dark:border-[#2E252A] hover:bg-[#FAF9F7] dark:hover:bg-[#221B1F]'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Foto Produk ({activeProductPhotoCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('promos')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 border transition-colors ${
            subTab === 'promos'
              ? 'bg-[#8B1528] text-white border-[#8B1528]'
              : 'bg-white dark:bg-[#181316] text-[#534A4D] dark:text-[#C0B5BA] border-[#E2E5EB] dark:border-[#2E252A] hover:bg-[#FAF9F7] dark:hover:bg-[#221B1F]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Slider Promo ({draft.promoSlides.length})</span>
        </button>
      </div>

      {/* SUB-TAB 1: BRAND, LAYOUT & CATEGORY IMAGES */}
      {subTab === 'brand' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                key: 'headerLogo' as const,
                title: 'Logo Header & Footer',
                hint: 'Tampil di navbar atas & footer.',
                fallback: logoCrestDefault,
                previewBg: 'bg-[#7C1222]',
                objectFit: 'object-contain p-3',
              },
              {
                key: 'heroLogo' as const,
                title: 'Emblem Utama Hero',
                hint: 'Gambar kotak utama di section atas.',
                fallback: heroEmblemDefault,
                previewBg: 'bg-[#5A0105]',
                objectFit: 'object-contain',
              },
              {
                key: 'menuBg' as const,
                title: 'Background Parallax Menu',
                hint: 'Wallpaper katalog menu dengan efek parallax.',
                fallback: menuVineBgDefault,
                previewBg: 'bg-[#1A0507]',
                objectFit: 'object-cover',
              },
            ].map((slot) => {
              const currentVal = draft[slot.key] || '';
              const previewSrc = currentVal || slot.fallback;
              const isBusy = uploadingKey === slot.key;

              return (
                <div
                  key={slot.key}
                  className="rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] bg-white dark:bg-[#181316] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div>
                        <h3 className="text-sm font-bold text-[#181314] dark:text-[#F7F3F1]">{slot.title}</h3>
                        <p className="text-[11px] text-[#786E71] dark:text-[#9C9096]">{slot.hint}</p>
                      </div>
                      {currentVal && (
                        <button
                          type="button"
                          onClick={() => markDraft((p) => ({ ...p, [slot.key]: '' }))}
                          title="Kembalikan ke default"
                          className="p-1.5 rounded-lg border border-[#E2E5EB] dark:border-[#362B31] text-[#6B6063] dark:text-[#C0B5BA] hover:text-[#8B1528] dark:hover:text-[#F0647C] hover:bg-[#FDF5F6] dark:hover:bg-[#221B1F]"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div
                      className={`h-36 rounded-xl overflow-hidden border border-[#E6E1DA] dark:border-[#2E252A] ${slot.previewBg} flex items-center justify-center mb-3`}
                    >
                      <img
                        src={previewSrc}
                        alt={slot.title}
                        className={`w-full h-full ${slot.objectFit}`}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] hover:bg-[#F5F2EE] dark:hover:bg-[#2E252A] border border-[#DCD6CE] dark:border-[#362B31] text-xs font-bold text-[#181314] dark:text-[#F7F3F1] cursor-pointer">
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8B1528] dark:text-[#F0647C]" />
                      ) : (
                        <Upload className="w-3.5 h-3.5 text-[#8B1528] dark:text-[#F0647C]" />
                      )}
                      <span>{isBusy ? 'Mengunggah...' : 'Unggah Gambar'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={isBusy}
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          e.target.value = '';
                          handleUploadFile(slot.key, f, (url) =>
                            markDraft((p) => ({ ...p, [slot.key]: url }))
                          );
                        }}
                      />
                    </label>
                    <input
                      type="text"
                      value={currentVal}
                      onChange={(e) => markDraft((p) => ({ ...p, [slot.key]: e.target.value }))}
                      placeholder="Atau tempel URL https://..."
                      className="w-full px-3 py-1.5 rounded-lg border border-[#E2E5EB] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-xs text-[#181314] dark:text-[#F7F3F1] placeholder-[#8A8083] dark:placeholder-[#8E8287] focus:outline-none focus:border-[#8B1528] dark:focus:border-[#F0647C]"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Category Default Banners */}
          <div className="rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] bg-white dark:bg-[#181316] p-4">
            <h3 className="text-sm font-bold text-[#181314] dark:text-[#F7F3F1] mb-1">Banner Default Kategori</h3>
            <p className="text-xs text-[#6B6063] dark:text-[#A89CA1] mb-4">
              Digunakan pada detail produk jika SKU tersebut belum memiliki foto khusus.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {EDITABLE_CATEGORIES.map((cat) => {
                const customUrl = draft.categoryImages[cat] || '';
                const previewSrc = customUrl || getDefaultCategoryImg(cat);
                const uploadId = `cat-${cat}`;
                const isBusy = uploadingKey === uploadId;

                return (
                  <div
                    key={cat}
                    className="rounded-xl border border-[#E6E1DA] dark:border-[#2E252A] p-2.5 flex flex-col gap-2 bg-[#FAF9F7] dark:bg-[#221B1F]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-[#181314] dark:text-[#F7F3F1]">{cat}</span>
                      {customUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            markDraft((p) => {
                              const next = { ...p.categoryImages };
                              delete next[cat];
                              return { ...p, categoryImages: next };
                            })
                          }
                          aria-label={`Reset banner ${cat}`}
                          className="text-[10px] text-[#8B1528] dark:text-[#F0647C] font-semibold hover:underline"
                        >
                          Reset
                        </button>
                      )}
                    </div>

                    <div className="h-24 rounded-lg overflow-hidden bg-[#2A070D]">
                      <img src={previewSrc} alt={cat} className="w-full h-full object-cover" />
                    </div>

                    <label className="w-full inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-white dark:bg-[#181316] hover:bg-[#FDF5F6] dark:hover:bg-[#2A2227] border border-[#DCD6CE] dark:border-[#362B31] text-[11px] font-bold text-[#181314] dark:text-[#F7F3F1] cursor-pointer">
                      {isBusy ? (
                        <Loader2 className="w-3 h-3 animate-spin text-[#8B1528] dark:text-[#F0647C]" />
                      ) : (
                        <Upload className="w-3 h-3 text-[#8B1528] dark:text-[#F0647C]" />
                      )}
                      <span>{isBusy ? 'Unggah...' : 'Ganti Foto'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={isBusy}
                        onChange={(e) => {
                          const f = e.target.files?.[0] || null;
                          e.target.value = '';
                          handleUploadFile(uploadId, f, (url) =>
                            markDraft((p) => ({
                              ...p,
                              categoryImages: { ...p.categoryImages, [cat]: url },
                            }))
                          );
                        }}
                      />
                    </label>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PER-SKU PRODUCT IMAGES */}
      {subTab === 'products' && (
        <div className="rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] bg-white dark:bg-[#181316] p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#181314] dark:text-[#F7F3F1]">Foto Khusus Per Produk (SKU)</h3>
              <p className="text-xs text-[#6B6063] dark:text-[#A89CA1]">
                Foto yang diunggah tampil langsung di kartu menu Liquid Glass & jendela detail (i) produk.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-[#786E71] dark:text-[#9C9096] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="Cari nama produk atau SKU..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DCD6CE] dark:border-[#362B31] bg-[#FAF9F7] dark:bg-[#221B1F] text-xs text-[#181314] dark:text-[#F7F3F1] placeholder-[#8A8083] dark:placeholder-[#8E8287] focus:outline-none focus:bg-white dark:focus:bg-[#1C161A] focus:border-[#8B1528] dark:focus:border-[#F0647C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[620px] overflow-y-auto pr-1">
            {filteredProducts.map((product) => {
              const skuKey = product.sku.toUpperCase();
              const customUrl = draft.productImages[skuKey] || '';
              const defaultStudioUrl = getDefaultProductImage(skuKey) || '';
              const hasSkuPhoto = Boolean(customUrl || defaultStudioUrl);
              const previewSrc =
                customUrl ||
                defaultStudioUrl ||
                draft.categoryImages[product.category.toUpperCase()] ||
                getDefaultCategoryImg(product.category);
              const uploadId = `sku-${skuKey}`;
              const isBusy = uploadingKey === uploadId;

              return (
                <div
                  key={product.id}
                  className="rounded-xl border border-[#E6E1DA] dark:border-[#2E252A] p-3 flex gap-3 items-start bg-[#FAF9F7] dark:bg-[#221B1F]"
                >
                  <div
                    className={`w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-black/10 dark:border-white/10 ${
                      hasSkuPhoto ? 'bg-white p-1' : 'bg-[#2A070D]'
                    }`}
                  >
                    <img
                      src={previewSrc}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full ${hasSkuPhoto ? 'object-contain' : 'object-cover'}`}
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-xs font-bold text-[#181314] dark:text-[#F7F3F1] line-clamp-1">{product.name}</div>
                    <div className="text-[10px] font-mono text-[#786E71] dark:text-[#9C9096]">
                      {skuKey} · {product.category}
                      {customUrl ? (
                        <span className="ml-1.5 text-emerald-700 dark:text-emerald-400 font-bold">● Kustom</span>
                      ) : defaultStudioUrl ? (
                        <span className="ml-1.5 text-[#8B1528] dark:text-[#F0647C] font-bold">● Studio</span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5 pt-0.5">
                      <label className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#181316] hover:bg-[#FDF5F6] dark:hover:bg-[#2A2227] border border-[#DCD6CE] dark:border-[#362B31] text-[11px] font-bold text-[#181314] dark:text-[#F7F3F1] cursor-pointer">
                        {isBusy ? (
                          <Loader2 className="w-3 h-3 animate-spin text-[#8B1528] dark:text-[#F0647C]" />
                        ) : (
                          <Upload className="w-3 h-3 text-[#8B1528] dark:text-[#F0647C]" />
                        )}
                        <span>{isBusy ? '...' : 'Unggah'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={isBusy}
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            e.target.value = '';
                            handleUploadFile(uploadId, f, (url) =>
                              markDraft((p) => ({
                                ...p,
                                productImages: { ...p.productImages, [skuKey]: url },
                              }))
                            );
                          }}
                        />
                      </label>

                      {customUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            markDraft((p) => {
                              const next = { ...p.productImages };
                              delete next[skuKey];
                              return { ...p, productImages: next };
                            })
                          }
                          aria-label={`Hapus foto kustom ${product.name}`}
                          className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: PROMOTIONAL SLIDER */}
      {subTab === 'promos' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#181314] dark:text-[#F7F3F1]">Banner Slider Promo Atas</h3>
              <p className="text-xs text-[#6B6063] dark:text-[#A89CA1]">
                Tampil tepat di bawah header utama. Pelanggan dapat geser (swipe) atau klik CTA promo.
              </p>
            </div>
            <button
              type="button"
              onClick={addPromoSlide}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#8B1528] hover:bg-[#A61B32] text-white text-xs font-bold shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Slide</span>
            </button>
          </div>

          <div className="space-y-3">
            {draft.promoSlides.map((slide, idx) => {
              const uploadId = `promo-${slide.id}`;
              const isBusy = uploadingKey === uploadId;
              return (
                <div
                  key={slide.id}
                  className="rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] bg-white dark:bg-[#181316] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EFECE7] dark:border-[#2E252A]">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#E2E5EB] dark:border-[#362B31] text-[#181314] dark:text-[#F7F3F1]">
                        #{idx + 1}
                      </span>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#181314] dark:text-[#F7F3F1] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={slide.isActive !== false}
                          onChange={(e) => updateSlide(idx, { isActive: e.target.checked })}
                          className="accent-[#8B1528] w-4 h-4"
                        />
                        <span>Aktif</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveSlide(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Naikkan urutan"
                        className="p-1.5 rounded-lg border border-[#E2E5EB] dark:border-[#362B31] text-[#534A4D] dark:text-[#C0B5BA] hover:bg-[#FAF9F7] dark:hover:bg-[#221B1F] disabled:opacity-35"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSlide(idx, 1)}
                        disabled={idx === draft.promoSlides.length - 1}
                        aria-label="Turunkan urutan"
                        className="p-1.5 rounded-lg border border-[#E2E5EB] dark:border-[#362B31] text-[#534A4D] dark:text-[#C0B5BA] hover:bg-[#FAF9F7] dark:hover:bg-[#221B1F] disabled:opacity-35"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSlide(idx)}
                        aria-label="Hapus slide"
                        className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100 ml-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                    {/* Banner Thumbnail Upload */}
                    <div className="md:col-span-4 space-y-2">
                      <div className="h-28 rounded-xl overflow-hidden bg-gradient-to-br from-[#6E0E20] to-[#2A070D] border border-[#E6E1DA] dark:border-[#362B31] relative flex items-center justify-center">
                        {slide.imageUrl ? (
                          <img
                            src={slide.imageUrl}
                            alt={slide.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[11px] text-white/75 font-medium px-3 text-center">
                            Tanpa foto (pakai warna tema {slide.accent || 'crimson'})
                          </span>
                        )}
                      </div>
                      <div className="flex gap-1.5">
                        <label className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF9F7] dark:bg-[#221B1F] hover:bg-[#F5F2EE] dark:hover:bg-[#2E252A] border border-[#DCD6CE] dark:border-[#362B31] text-[11px] font-bold text-[#181314] dark:text-[#F7F3F1] cursor-pointer">
                          {isBusy ? (
                            <Loader2 className="w-3 h-3 animate-spin text-[#8B1528] dark:text-[#F0647C]" />
                          ) : (
                            <Upload className="w-3 h-3 text-[#8B1528] dark:text-[#F0647C]" />
                          )}
                          <span>{isBusy ? 'Mengunggah...' : 'Unggah Banner'}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="sr-only"
                            disabled={isBusy}
                            onChange={(e) => {
                              const f = e.target.files?.[0] || null;
                              e.target.value = '';
                              handleUploadFile(uploadId, f, (url) =>
                                updateSlide(idx, { imageUrl: url })
                              );
                            }}
                          />
                        </label>
                        {slide.imageUrl && (
                          <button
                            type="button"
                            onClick={() => updateSlide(idx, { imageUrl: '' })}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E2E5EB] dark:border-[#362B31] text-[11px] font-semibold text-[#6B6063] dark:text-[#C0B5BA] hover:text-rose-700 dark:hover:text-rose-400"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Text & CTA Fields */}
                    <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#6B6063] dark:text-[#A89CA1] mb-1">
                          Label Atas (Badge)
                        </label>
                        <input
                          type="text"
                          value={slide.badge}
                          onChange={(e) => updateSlide(idx, { badge: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-xs text-[#181314] dark:text-[#F7F3F1]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#6B6063] dark:text-[#A89CA1] mb-1">
                          Tema Warna
                        </label>
                        <select
                          value={slide.accent || 'crimson'}
                          onChange={(e) =>
                            updateSlide(idx, {
                              accent: e.target.value as PromoSlide['accent'],
                            })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-[#DCD6CE] dark:border-[#362B31] text-xs text-[#181314] dark:text-[#F7F3F1] bg-white dark:bg-[#221B1F]"
                        >
                          <option value="crimson">Crimson ORTUKILL</option>
                          <option value="gold">Royal Gold</option>
                          <option value="emerald">Emerald Fresh</option>
                          <option value="obsidian">Obsidian Dark</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-[#6B6063] dark:text-[#A89CA1] mb-1">
                          Judul Promo
                        </label>
                        <input
                          type="text"
                          value={slide.title}
                          onChange={(e) => updateSlide(idx, { title: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-xs font-semibold text-[#181314] dark:text-[#F7F3F1]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-[#6B6063] dark:text-[#A89CA1] mb-1">
                          Deskripsi Singkat
                        </label>
                        <input
                          type="text"
                          value={slide.subtitle}
                          onChange={(e) => updateSlide(idx, { subtitle: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-xs text-[#181314] dark:text-[#F7F3F1]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#6B6063] dark:text-[#A89CA1] mb-1">
                          Teks Tombol CTA
                        </label>
                        <input
                          type="text"
                          value={slide.ctaLabel}
                          onChange={(e) => updateSlide(idx, { ctaLabel: e.target.value })}
                          className="w-full px-3 py-1.5 rounded-lg border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-xs text-[#181314] dark:text-[#F7F3F1]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#6B6063] dark:text-[#A89CA1] mb-1">
                          Aksi Tombol
                        </label>
                        <select
                          value={slide.ctaTarget}
                          onChange={(e) =>
                            updateSlide(idx, {
                              ctaTarget: e.target.value as PromoSlide['ctaTarget'],
                            })
                          }
                          className="w-full px-3 py-1.5 rounded-lg border border-[#DCD6CE] dark:border-[#362B31] text-xs text-[#181314] dark:text-[#F7F3F1] bg-white dark:bg-[#221B1F]"
                        >
                          <option value="katalog">Scroll ke Katalog</option>
                          <option value="zona-antar">Scroll ke Zona Antar</option>
                          <option value="whatsapp">Buka WhatsApp CS</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
