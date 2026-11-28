import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Check, Target } from 'lucide-react';
import { ApiClient } from '../../services/apiClient';
import type { FinanceRecord, Product, TransactionReceipt } from '../../types';
import {
  computeAnalyticsSnapshot,
  formatCompactRupiah,
  formatRupiah,
} from '../../utils/ortukillLogic';

interface AnalyticsPanelProps {
  token: string;
  salesHistory: TransactionReceipt[];
  products: Product[];
  financeRecords: FinanceRecord[];
  monthlyTarget: { targetAmount: number; month: string };
  onTargetUpdated: (next: { targetAmount: number; month: string }) => void;
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({
  token,
  salesHistory,
  products,
  financeRecords,
  monthlyTarget,
  onTargetUpdated,
}) => {
  const [editingTarget, setEditingTarget] = useState(false);
  const [targetInput, setTargetInput] = useState(String(monthlyTarget.targetAmount));
  const [savingTarget, setSavingTarget] = useState(false);

  const snapshot = useMemo(
    () => computeAnalyticsSnapshot(salesHistory, products, financeRecords),
    [salesHistory, products, financeRecords]
  );

  const currentMonthRevenue = useMemo(() => {
    const monthPrefix = monthlyTarget.month || new Date().toISOString().slice(0, 7);
    return salesHistory
      .filter((t) => t.status !== 'VOIDED' && (t.dateYmd || '').startsWith(monthPrefix))
      .reduce((sum, t) => sum + (Number(t.total) || 0), 0);
  }, [salesHistory, monthlyTarget.month]);

  const targetProgressPct =
    monthlyTarget.targetAmount > 0
      ? Math.min(100, Math.round((currentMonthRevenue / monthlyTarget.targetAmount) * 1000) / 10)
      : 0;

  const handleSaveTarget = async () => {
    const amt = Math.max(0, Math.round(Number(targetInput) || 0));
    setSavingTarget(true);
    try {
      await ApiClient.saveMonthlyTarget(token, amt, monthlyTarget.month);
      onTargetUpdated({ targetAmount: amt, month: monthlyTarget.month });
      setEditingTarget(false);
    } finally {
      setSavingTarget(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#E2E5EB] bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold text-[#6B7280]">Total Omset Tercatat</div>
          <div className="font-mono font-extrabold text-2xl text-[#181314] tabular-nums mt-1">
            {formatCompactRupiah(snapshot.totalRevenue)}
          </div>
          <div className="text-xs text-[#534A4D] mt-1 font-mono tabular-nums">
            {snapshot.totalOrders.toLocaleString('id-ID')} transaksi · {snapshot.totalUnitsSold.toLocaleString('id-ID')} botol
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E5EB] bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold text-[#6B7280]">Total Margin / Cuan</div>
          <div className="font-mono font-extrabold text-2xl text-emerald-700 tabular-nums mt-1">
            {formatCompactRupiah(snapshot.totalMargin)}
          </div>
          <div className="text-xs text-[#534A4D] mt-1 font-mono tabular-nums">
            Margin rata-rata {snapshot.marginRate}% · Avg {formatRupiah(snapshot.avgOrderValue)}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E5EB] bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold text-[#6B7280]">Nilai Aset Stok Gudang</div>
          <div className="font-mono font-extrabold text-2xl text-[#8B1528] tabular-nums mt-1">
            {formatCompactRupiah(snapshot.totalInventoryValue)}
          </div>
          <div className="text-xs text-[#534A4D] mt-1 font-mono tabular-nums">
            {snapshot.totalInStockUnits.toLocaleString('id-ID')} botol aktif · {products.length} SKU
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E5EB] bg-white p-5 shadow-xs">
          <div className="text-xs font-semibold text-[#6B7280]">Arus Kas LAIN-LAIN</div>
          <div className="font-mono font-extrabold text-2xl text-[#181314] tabular-nums mt-1">
            {formatCompactRupiah(snapshot.totalFinanceIncome - snapshot.totalFinanceExpense)}
          </div>
          <div className="text-xs text-[#534A4D] mt-1 font-mono tabular-nums">
            Masuk {formatCompactRupiah(snapshot.totalFinanceIncome)} · Keluar {formatCompactRupiah(snapshot.totalFinanceExpense)}
          </div>
        </div>
      </div>

      {/* Monthly Sales Target Bar */}
      <div className="rounded-xl border border-[#E2E5EB] bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#8B1528]" />
            <h3 className="text-sm font-bold text-[#181314]">
              Target Omset Bulan {monthlyTarget.month}
            </h3>
          </div>
          {editingTarget ? (
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                aria-label="Target omset bulanan"
                className="w-40 px-3 py-1.5 rounded-lg bg-[#F6F7F9] border border-[#DCD6CE] font-mono text-xs text-[#181314]"
              />
              <button
                type="button"
                onClick={handleSaveTarget}
                disabled={savingTarget}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#8B1528] text-xs font-bold text-white"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Simpan</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEditingTarget(true)}
              className="text-xs font-semibold text-[#8B1528] hover:underline"
            >
              Ubah Target ({formatRupiah(monthlyTarget.targetAmount)})
            </button>
          )}
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#EFECE7] overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#8B1528] to-[#C2912B] transition-all duration-500"
            style={{ width: `${targetProgressPct}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs font-mono text-[#534A4D] tabular-nums">
          <span>Tercapai: {formatRupiah(currentMonthRevenue)}</span>
          <span className="text-[#8B1528] font-bold">{targetProgressPct}%</span>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* 14-Day Revenue & Margin Trend */}
        <div className="xl:col-span-7 rounded-xl border border-[#E2E5EB] bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#181314] mb-1">
            Tren Omset & Margin (14 Hari Aktif Terakhir)
          </h3>
          <p className="text-xs text-[#6B7280] mb-4">
            Dihitung langsung dari riwayat penjualan Google Sheets LOG_PENJUALAN
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={snapshot.dailySeries}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B1528" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#8B1528" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="marGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="label" stroke="#6B7280" fontSize={11} />
                <YAxis
                  stroke="#6B7280"
                  fontSize={11}
                  width={72}
                  tickFormatter={(v) => formatCompactRupiah(Number(v))}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E5EB',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#181314',
                    boxShadow: '0 8px 20px rgba(0,0,0,0.08)',
                  }}
                  formatter={(value: any) => formatRupiah(Number(value))}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Omset"
                  stroke="#8B1528"
                  strokeWidth={2.5}
                  fill="url(#revGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="margin"
                  name="Margin"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#marGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Revenue Bar Chart */}
        <div className="xl:col-span-5 rounded-xl border border-[#E2E5EB] bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#181314] mb-1">
            Kontribusi Omset per Kategori
          </h3>
          <p className="text-xs text-[#6B7280] mb-4">
            Performa kategori resmi ORTUKILL KEDIRI
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={snapshot.categoryBreakdown} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis
                  type="number"
                  stroke="#6B7280"
                  fontSize={11}
                  tickFormatter={(v) => formatCompactRupiah(Number(v))}
                />
                <YAxis type="category" dataKey="category" stroke="#181314" fontSize={11} width={68} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E5EB',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: '#181314',
                    boxShadow: '0 8px 20px rgba(0,0,0,0.08)',
                  }}
                  formatter={(value: any) => formatRupiah(Number(value))}
                />
                <Bar dataKey="revenue" name="Omset" fill="#8B1528" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Tables: Top Products & Priority Restock */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 rounded-xl border border-[#E2E5EB] bg-white p-5 shadow-xs">
          <h3 className="text-sm font-bold text-[#181314] mb-3">
            10 Produk Terlaris Berdasarkan Omset
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#E2E5EB] text-[#6B7280] text-left">
                  <th className="py-2 pr-3 font-semibold">Produk</th>
                  <th className="py-2 px-2 font-semibold text-right">Terjual</th>
                  <th className="py-2 px-2 font-semibold text-right">Omset</th>
                  <th className="py-2 pl-2 font-semibold text-right">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE7]">
                {snapshot.topProducts.map((p) => (
                  <tr key={p.sku} className="hover:bg-[#FAF9F7]">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-[#181314]">{p.name}</div>
                      <div className="text-[11px] text-[#6B7280] font-mono">
                        {p.sku} · {p.category}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums text-[#4B5563]">
                      {p.units} btl
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-semibold tabular-nums text-[#181314]">
                      {formatRupiah(p.revenue)}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-mono font-semibold tabular-nums text-emerald-700">
                      {formatRupiah(p.margin)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5 rounded-xl border border-[#E2E5EB] bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-bold text-[#181314]">
              Prioritas Restock (Stok ≤ 5 & Laku Keras)
            </h3>
          </div>
          <div className="space-y-2">
            {snapshot.restockPriority.length === 0 ? (
              <p className="text-xs text-[#6B7280] py-4">Semua produk dalam stok aman.</p>
            ) : (
              snapshot.restockPriority.map(({ product, recentUnitsSold }) => (
                <div
                  key={product.id}
                  className="p-3 rounded-lg bg-[#FAF9F7] border border-[#E6E1DA] flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#181314] truncate">{product.name}</div>
                    <div className="text-[11px] text-[#6B7280] font-mono">
                      {product.sku} · Riwayat laku {recentUnitsSold} btl
                    </div>
                  </div>
                  <div
                    className={`font-mono font-bold tabular-nums shrink-0 ${
                      product.stock <= 0 ? 'text-rose-600' : 'text-amber-700'
                    }`}
                  >
                    Sisa {product.stock}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
