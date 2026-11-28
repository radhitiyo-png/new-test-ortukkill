import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2, Search, Trash2 } from 'lucide-react';
import { ApiClient } from '../../services/apiClient';
import type { TransactionReceipt } from '../../types';
import { calculateDailySummary, formatRupiah } from '../../utils/ortukillLogic';

interface TransactionsPanelProps {
  token: string;
  todayTransactions: TransactionReceipt[];
  salesHistory: TransactionReceipt[];
  onTransactionDeleted: (transactionId: string) => void;
}

const PAGE_SIZE = 20;

export const TransactionsPanel: React.FC<TransactionsPanelProps> = ({
  token,
  todayTransactions,
  salesHistory,
  onTransactionDeleted,
}) => {
  const [scope, setScope] = useState<'today' | 'history'>('today');
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'ALL' | 'CASH' | 'TRANSFER' | 'QRIS'>('ALL');
  const [page, setPage] = useState(1);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const todaySummary = useMemo(() => calculateDailySummary(todayTransactions), [todayTransactions]);

  const activeList = scope === 'today' ? todayTransactions : salesHistory;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeList.filter((t) => {
      if (paymentFilter !== 'ALL' && t.paymentMethod !== paymentFilter) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        (t.customerName || '').toLowerCase().includes(q) ||
        (t.date || '').toLowerCase().includes(q) ||
        (t.items || []).some((it) => it.name.toLowerCase().includes(q))
      );
    });
  }, [activeList, search, paymentFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleVoidDelete = async (trx: TransactionReceipt) => {
    setDeletingId(trx.id);
    setStatusMessage(null);
    try {
      const res = await ApiClient.deleteTransaction(token, trx.id, 'Dihapus melalui ORTUKILL Command Center');
      onTransactionDeleted(trx.id);
      setStatusMessage(
        res?.success
          ? `Transaksi ${trx.id} dihapus dari sistem dan Google Sheets.`
          : `Transaksi ${trx.id} dihapus lokal (${res?.message || 'cek sheet'}).`
      );
    } catch (err: any) {
      setStatusMessage(`Gagal menghapus ${trx.id}: ${err.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Today KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E2E5EB] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-[#6B7280]">Omset Hari Ini</div>
          <div className="font-mono font-extrabold text-xl text-[#181314] tabular-nums mt-1">
            {formatRupiah(todaySummary.totalOmset)}
          </div>
          <div className="text-xs text-[#534A4D] mt-0.5 font-mono tabular-nums">
            {todaySummary.totalTransactions} trx · {todaySummary.totalQty} botol
          </div>
        </div>
        <div className="rounded-xl border border-[#E2E5EB] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-[#6B7280]">Margin Hari Ini</div>
          <div className="font-mono font-extrabold text-xl text-emerald-700 tabular-nums mt-1">
            {formatRupiah(todaySummary.totalMargin)}
          </div>
          <div className="text-xs text-[#6B7280] mt-0.5">Rata-rata {formatRupiah(todaySummary.avgBasketSize)}</div>
        </div>
        <div className="rounded-xl border border-[#E2E5EB] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-[#6B7280]">Tunai (CASH)</div>
          <div className="font-mono font-extrabold text-xl text-[#8B1528] tabular-nums mt-1">
            {formatRupiah(todaySummary.paymentBreakdown.CASH.total)}
          </div>
          <div className="text-xs text-[#6B7280] mt-0.5">{todaySummary.paymentBreakdown.CASH.count} transaksi</div>
        </div>
        <div className="rounded-xl border border-[#E2E5EB] bg-white p-4 shadow-xs">
          <div className="text-xs font-semibold text-[#6B7280]">Non-Tunai (Transfer + QRIS)</div>
          <div className="font-mono font-extrabold text-xl text-[#181314] tabular-nums mt-1">
            {formatRupiah(
              todaySummary.paymentBreakdown.TRANSFER.total + todaySummary.paymentBreakdown.QRIS.total
            )}
          </div>
          <div className="text-xs text-[#6B7280] mt-0.5">
            {todaySummary.paymentBreakdown.TRANSFER.count + todaySummary.paymentBreakdown.QRIS.count} transaksi
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-lg bg-white border border-[#E2E5EB]">
          <button
            type="button"
            onClick={() => {
              setScope('today');
              setPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
              scope === 'today' ? 'bg-[#8B1528] text-white' : 'text-[#534A4D] hover:text-[#181314]'
            }`}
          >
            Hari Ini ({todayTransactions.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('history');
              setPage(1);
            }}
            className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
              scope === 'history' ? 'bg-[#8B1528] text-white' : 'text-[#534A4D] hover:text-[#181314]'
            }`}
          >
            Semua Riwayat ({salesHistory.length.toLocaleString('id-ID')})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#786E71] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label="Cari transaksi"
              placeholder="Cari ID, tanggal, item..."
              className="pl-8 pr-3 py-2 rounded-lg bg-white border border-[#DCD6CE] text-xs text-[#181314] w-56 focus:outline-none focus:border-[#8B1528]"
            />
          </div>
          <select
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value as any);
              setPage(1);
            }}
            aria-label="Filter metode pembayaran"
            className="px-3 py-2 rounded-lg bg-white border border-[#DCD6CE] text-xs text-[#181314]"
          >
            <option value="ALL">Semua Bayar</option>
            <option value="CASH">CASH</option>
            <option value="TRANSFER">TRANSFER</option>
            <option value="QRIS">QRIS</option>
          </select>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900 font-medium">
          {statusMessage}
        </div>
      )}

      {/* Transactions Table */}
      <div className="rounded-xl border border-[#E2E5EB] bg-white overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E2E5EB] bg-[#FAF9F7] text-[#6B7280] text-left">
                <th className="py-3 px-4 font-semibold">ID & Tanggal</th>
                <th className="py-3 px-3 font-semibold">Item Terjual</th>
                <th className="py-3 px-3 font-semibold">Metode</th>
                <th className="py-3 px-3 font-semibold text-right">Total</th>
                <th className="py-3 px-3 font-semibold text-right">Margin</th>
                <th className="py-3 px-4 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE7]">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#6B7280]">
                    Tidak ada data transaksi pada filter ini.
                  </td>
                </tr>
              ) : (
                paginated.map((trx) => (
                  <tr key={trx.id} className="hover:bg-[#FAF9F7]">
                    <td className="py-3 px-4">
                      <div className="font-mono font-bold text-[#181314]">{trx.id}</div>
                      <div className="text-[11px] text-[#6B7280] font-mono">
                        {trx.transactionDate || trx.date}
                      </div>
                    </td>
                    <td className="py-3 px-3 max-w-sm">
                      <div className="text-[#181314] font-medium truncate">
                        {(trx.items || []).map((it) => `${it.name} ×${it.qty}`).join(', ')}
                      </div>
                      {trx.customerName && trx.customerName !== '-' && (
                        <div className="text-[11px] text-[#6B7280]">{trx.customerName}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-[#8B1528]">{trx.paymentMethod}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-[#181314] tabular-nums">
                      {formatRupiah(trx.total)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      {formatRupiah(trx.margin)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleVoidDelete(trx)}
                        disabled={deletingId === trx.id}
                        aria-label={`Hapus transaksi ${trx.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold transition-colors disabled:opacity-40"
                      >
                        {deletingId === trx.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>Hapus</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#E2E5EB] bg-[#FAF9F7] flex items-center justify-between text-xs text-[#534A4D]">
            <span className="font-mono tabular-nums">
              Halaman {page} / {totalPages} ({filtered.length.toLocaleString('id-ID')} baris)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
                className="p-1.5 rounded border border-[#DCD6CE] bg-white disabled:opacity-40 hover:bg-[#F3F4F6]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Halaman berikutnya"
                className="p-1.5 rounded border border-[#DCD6CE] bg-white disabled:opacity-40 hover:bg-[#F3F4F6]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
