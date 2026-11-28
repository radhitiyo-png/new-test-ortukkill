import React, { useMemo, useState } from 'react';
import { Loader2, PackagePlus, Plus, Search, Truck } from 'lucide-react';
import { OFFICIAL_CATEGORIES } from '../../data/brandConfig';
import { ApiClient } from '../../services/apiClient';
import type { BarangMasukRecord, Product } from '../../types';
import { formatRupiah } from '../../utils/ortukillLogic';

interface StockInventoryPanelProps {
  token: string;
  products: Product[];
  barangMasukList: BarangMasukRecord[];
  onDataMutated: () => void;
}

export const StockInventoryPanel: React.FC<StockInventoryPanelProps> = ({
  token,
  products,
  barangMasukList,
  onDataMutated,
}) => {
  const [subTab, setSubTab] = useState<'inventory' | 'barang-masuk'>('inventory');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('SEMUA');
  const [healthFilter, setHealthFilter] = useState<'ALL' | 'LOW' | 'EMPTY'>('ALL');
  const [busySku, setBusySku] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Restock / Barang Masuk form state
  const [restockSku, setRestockSku] = useState(products[0]?.sku || '');
  const [restockQty, setRestockQty] = useState<number>(12);
  const [restockKrat, setRestockKrat] = useState<number>(1);
  const [restockSupplier, setRestockSupplier] = useState('Orang Tua');
  const [restockCost, setRestockCost] = useState<number>(0);
  const [submittingRestock, setSubmittingRestock] = useState(false);

  // New Product Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSku, setNewSku] = useState('');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('ANGGUR');
  const [newPrice, setNewPrice] = useState<number>(80000);
  const [newRedPrice, setNewRedPrice] = useState<number>(83000);
  const [newCost, setNewCost] = useState<number>(62000);
  const [newStock, setNewStock] = useState<number>(12);
  const [submittingAdd, setSubmittingAdd] = useState(false);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (category !== 'SEMUA' && p.category.toUpperCase() !== category) return false;
        if (healthFilter === 'LOW' && !(p.stock > 0 && p.stock <= (p.minStockAlert ?? 5))) return false;
        if (healthFilter === 'EMPTY' && p.stock > 0) return false;
        if (!q) return true;
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      })
      .sort((a, b) => b.stock - a.stock || a.name.localeCompare(b.name));
  }, [products, search, category, healthFilter]);

  const totalAssetValue = useMemo(
    () =>
      products.reduce(
        (sum, p) => sum + (Number(p.totalAsset) || Math.max(0, p.stock) * (Number(p.cost) || 0)),
        0
      ),
    [products]
  );

  const handleQuickAdjust = async (product: Product, delta: number) => {
    setBusySku(product.sku);
    setFeedback(null);
    try {
      const res = await ApiClient.updateStock(
        token,
        product.sku,
        delta,
        delta > 0 ? 'Penambahan stok cepat' : 'Koreksi stok cepat'
      );
      setFeedback({
        type: res?.success ? 'ok' : 'err',
        text: res?.message || `Stok ${product.sku} disesuaikan (${delta > 0 ? `+${delta}` : delta}).`,
      });
      onDataMutated();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setBusySku(null);
    }
  };

  const handleRecordRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = products.find((p) => p.sku === restockSku) || products[0];
    if (!target) return;
    setSubmittingRestock(true);
    setFeedback(null);
    try {
      const now = new Date();
      const dateStr = `${String(now.getDate()).padStart(2, '0')}/${String(
        now.getMonth() + 1
      ).padStart(2, '0')}/${now.getFullYear()}`;
      const unitCost = restockCost > 0 ? restockCost : Number(target.cost) || 0;
      const res = await ApiClient.recordBarangMasuk(token, {
        date: dateStr,
        sku: target.sku,
        name: target.name,
        krat: restockKrat,
        qty: restockQty,
        supplier: restockSupplier.trim() || 'Supplier',
        cost: unitCost,
        totalCost: unitCost * restockQty,
      });
      setFeedback({
        type: res?.success ? 'ok' : 'err',
        text: res?.message || `Barang masuk ${target.name} (+${restockQty}) dicatat ke LOG_BARANG_MASUK.`,
      });
      onDataMutated();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSubmittingRestock(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.trim() || !newName.trim()) return;
    setSubmittingAdd(true);
    setFeedback(null);
    try {
      const res = await ApiClient.addProduct(token, {
        sku: newSku.trim().toUpperCase(),
        name: newName.trim().toUpperCase(),
        category: newCategory,
        price: newPrice,
        redPrice: newRedPrice,
        cost: newCost,
        stock: newStock,
      });
      setFeedback({
        type: res?.success ? 'ok' : 'err',
        text: res?.message || `Produk baru ${newName} ditambahkan ke DATABASE_PRODUK.`,
      });
      setShowAddModal(false);
      setNewSku('');
      setNewName('');
      onDataMutated();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSubmittingAdd(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-lg bg-white border border-[#E2E5EB]">
          <button
            type="button"
            onClick={() => setSubTab('inventory')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
              subTab === 'inventory'
                ? 'bg-[#8B1528] text-white'
                : 'text-[#534A4D] hover:text-[#181314]'
            }`}
          >
            Master Stok ({products.length} SKU)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('barang-masuk')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
              subTab === 'barang-masuk'
                ? 'bg-[#8B1528] text-white'
                : 'text-[#534A4D] hover:text-[#181314]'
            }`}
          >
            Barang Masuk ({barangMasukList.length})
          </button>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <div className="text-[11px] text-[#6B7280] font-medium">Total Valuasi Aset</div>
            <div className="font-mono font-extrabold text-sm text-[#8B1528] tabular-nums">
              {formatRupiah(totalAssetValue)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] text-xs font-bold text-white whitespace-nowrap shadow-xs"
          >
            <PackagePlus className="w-4 h-4" />
            <span>Tambah Produk</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {subTab === 'inventory' ? (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#786E71] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Cari SKU atau nama produk"
                placeholder="Cari SKU atau nama produk..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-white border border-[#DCD6CE] text-xs text-[#181314] focus:outline-none focus:border-[#8B1528]"
              />
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter kategori stok"
              className="px-3 py-2 rounded-lg bg-white border border-[#DCD6CE] text-xs text-[#181314]"
            >
              {OFFICIAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="inline-flex p-1 rounded-lg bg-white border border-[#E2E5EB] text-xs">
              {(
                [
                  { id: 'ALL', label: 'Semua' },
                  { id: 'LOW', label: 'Menipis (≤5)' },
                  { id: 'EMPTY', label: 'Habis (0)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHealthFilter(f.id)}
                  className={`px-2.5 py-1 rounded font-semibold ${
                    healthFilter === f.id ? 'bg-[#FDF5F6] text-[#8B1528]' : 'text-[#6B7280]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Inventory Table */}
          <div className="rounded-xl border border-[#E2E5EB] bg-white overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E2E5EB] bg-[#FAF9F7] text-[#6B7280] text-left">
                    <th className="py-3 px-4 font-semibold">SKU & Produk</th>
                    <th className="py-3 px-3 font-semibold">Kategori</th>
                    <th className="py-3 px-3 font-semibold text-right">Harga Biasa</th>
                    <th className="py-3 px-3 font-semibold text-right">Harga Merah</th>
                    <th className="py-3 px-3 font-semibold text-right">HPP</th>
                    <th className="py-3 px-3 font-semibold text-right">Stok</th>
                    <th className="py-3 px-4 font-semibold text-right">Koreksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE7]">
                  {filteredProducts.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAF9F7]">
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-[#181314]">{p.name}</div>
                        <div className="text-[11px] font-mono text-[#6B7280]">{p.sku}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[#534A4D] font-medium">{p.category}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-[#181314]">
                        {formatRupiah(p.price)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-[#8B1528]">
                        {formatRupiah(p.redPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#6B7280]">
                        {formatRupiah(Number(p.cost) || 0)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                        <span
                          className={
                            p.stock <= 0
                              ? 'text-rose-600'
                              : p.stock <= 5
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }
                        >
                          {p.stock}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busySku === p.sku}
                            onClick={() => handleQuickAdjust(p, -1)}
                            aria-label={`Kurangi stok ${p.name}`}
                            className="px-2.5 py-1 rounded border border-[#DCD6CE] bg-white hover:bg-[#F3F4F6] text-[#181314] font-mono font-bold"
                          >
                            -1
                          </button>
                          <button
                            type="button"
                            disabled={busySku === p.sku}
                            onClick={() => handleQuickAdjust(p, 1)}
                            aria-label={`Tambah stok ${p.name}`}
                            className="px-2.5 py-1 rounded border border-[#8B1528]/35 bg-[#FDF5F6] text-[#8B1528] hover:bg-[#FCECEF] font-mono font-bold"
                          >
                            +1
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Barang Masuk Form */}
          <form
            onSubmit={handleRecordRestock}
            className="xl:col-span-4 rounded-xl border border-[#E2E5EB] bg-white p-5 space-y-3.5 text-xs shadow-xs"
          >
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#8B1528]" />
              <h3 className="font-cinzel font-bold text-sm text-[#181314]">
                Catat Barang Masuk (LOG_BARANG_MASUK)
              </h3>
            </div>

            <div>
              <label htmlFor="restock-sku" className="block font-semibold text-[#534A4D] mb-1">
                Pilih Produk
              </label>
              <select
                id="restock-sku"
                value={restockSku}
                onChange={(e) => setRestockSku(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] text-[#181314]"
              >
                {products.map((p) => (
                  <option key={p.sku} value={p.sku}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="restock-qty" className="block font-semibold text-[#534A4D] mb-1">
                  Qty Masuk (Botol)
                </label>
                <input
                  id="restock-qty"
                  type="number"
                  min={1}
                  required
                  value={restockQty}
                  onChange={(e) => setRestockQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                />
              </div>
              <div>
                <label htmlFor="restock-krat" className="block font-semibold text-[#534A4D] mb-1">
                  Jumlah Krat
                </label>
                <input
                  id="restock-krat"
                  type="number"
                  min={0}
                  value={restockKrat}
                  onChange={(e) => setRestockKrat(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="restock-supplier" className="block font-semibold text-[#534A4D] mb-1">
                  Supplier
                </label>
                <input
                  id="restock-supplier"
                  type="text"
                  value={restockSupplier}
                  onChange={(e) => setRestockSupplier(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] text-[#181314]"
                />
              </div>
              <div>
                <label htmlFor="restock-cost" className="block font-semibold text-[#534A4D] mb-1">
                  HPP / Botol (Opsional)
                </label>
                <input
                  id="restock-cost"
                  type="number"
                  min={0}
                  value={restockCost}
                  onChange={(e) => setRestockCost(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingRestock}
              className="w-full py-2.5 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] font-bold text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {submittingRestock ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              <span>Simpan ke LOG_BARANG_MASUK</span>
            </button>
          </form>

          {/* Barang Masuk History Table */}
          <div className="xl:col-span-8 rounded-xl border border-[#E2E5EB] bg-white overflow-hidden shadow-xs">
            <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#FAF9F7]">
                  <tr className="border-b border-[#E2E5EB] text-[#6B7280] text-left">
                    <th className="py-3 px-4 font-semibold">Tanggal</th>
                    <th className="py-3 px-3 font-semibold">Produk</th>
                    <th className="py-3 px-3 font-semibold">Supplier</th>
                    <th className="py-3 px-3 font-semibold text-right">Qty</th>
                    <th className="py-3 px-4 font-semibold text-right">Total Biaya</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE7]">
                  {barangMasukList.slice(0, 60).map((bm, i) => (
                    <tr key={bm.id || i} className="hover:bg-[#FAF9F7]">
                      <td className="py-2.5 px-4 font-mono text-[#534A4D]">{bm.date}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#181314]">{bm.name}</div>
                        <div className="text-[11px] font-mono text-[#6B7280]">{bm.sku}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[#534A4D]">{bm.supplier || '-'}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                        +{bm.qty}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#181314] tabular-nums">
                        {formatRupiah(Number(bm.totalCost) || (Number(bm.cost) || 0) * bm.qty)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tambah Produk Baru"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleAddProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E2E5EB] bg-white p-6 space-y-3.5 text-xs shadow-2xl"
          >
            <h3 className="font-cinzel font-bold text-base text-[#181314]">
              Tambah Produk Baru (DATABASE_PRODUK)
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-sku" className="block font-semibold text-[#534A4D] mb-1">
                  SKU *
                </label>
                <input
                  id="new-sku"
                  required
                  value={newSku}
                  onChange={(e) => setNewSku(e.target.value)}
                  placeholder="ATL-NEW-01"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                />
              </div>
              <div>
                <label htmlFor="new-cat" className="block font-semibold text-[#534A4D] mb-1">
                  Kategori
                </label>
                <select
                  id="new-cat"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] text-[#181314]"
                >
                  {OFFICIAL_CATEGORIES.filter((c) => c !== 'SEMUA').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="new-name" className="block font-semibold text-[#534A4D] mb-1">
                Nama Produk *
              </label>
              <input
                id="new-name"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="ATLAS ANGGUR MERAH 620 ML"
                className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] text-[#181314]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-price" className="block font-semibold text-[#534A4D] mb-1">
                  Harga Reguler
                </label>
                <input
                  id="new-price"
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                />
              </div>
              <div>
                <label htmlFor="new-red" className="block font-semibold text-[#534A4D] mb-1">
                  Harga Merah
                </label>
                <input
                  id="new-red"
                  type="number"
                  value={newRedPrice}
                  onChange={(e) => setNewRedPrice(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                />
              </div>
              <div>
                <label htmlFor="new-cost" className="block font-semibold text-[#534A4D] mb-1">
                  HPP / Modal
                </label>
                <input
                  id="new-cost"
                  type="number"
                  value={newCost}
                  onChange={(e) => setNewCost(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                />
              </div>
              <div>
                <label htmlFor="new-stock" className="block font-semibold text-[#534A4D] mb-1">
                  Stok Awal
                </label>
                <input
                  id="new-stock"
                  type="number"
                  value={newStock}
                  onChange={(e) => setNewStock(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-lg border border-[#DCD6CE] bg-white text-[#534A4D] font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingAdd}
                className="px-4 py-2 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] font-bold text-white"
              >
                {submittingAdd ? 'Menyimpan...' : 'Simpan Produk'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
