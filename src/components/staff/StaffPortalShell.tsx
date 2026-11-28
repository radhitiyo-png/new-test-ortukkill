import React, { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Database,
  History,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Moon,
  Package,
  RefreshCw,
  ShoppingCart,
  Sun,
  Wallet,
} from 'lucide-react';
import crestTransparent from '../../assets/images/Gemini_Generated_Image_28w0jh28w0jh28w0-removebg-preview.png';
import { STORE_INFO } from '../../data/brandConfig';
import { ApiClient } from '../../services/apiClient';
import type {
  OnlineOrder,
  ShiftRecord,
  StaffDataset,
  StaffSession,
  StorefrontMediaConfig,
  TransactionReceipt,
} from '../../types';
import { calculateDailySummary, formatRupiah } from '../../utils/ortukillLogic';
import { AnalyticsPanel } from './AnalyticsPanel';
import { FinanceAndShiftPanel } from './FinanceAndShiftPanel';
import { GasSyncPanel } from './GasSyncPanel';
import { MediaPromoManagerPanel } from './MediaPromoManagerPanel';
import { PosRegisterPanel } from './PosRegisterPanel';
import { StaffAuthGate } from './StaffAuthGate';
import { StockInventoryPanel } from './StockInventoryPanel';
import { TransactionsPanel } from './TransactionsPanel';

type StaffTab = 'pos' | 'transactions' | 'analytics' | 'stock' | 'media' | 'finance' | 'sync';

interface StaffPortalShellProps {
  session: StaffSession | null;
  isDark: boolean;
  onToggleTheme: () => void;
  mediaConfig: StorefrontMediaConfig | null;
  onMediaUpdated: (config: StorefrontMediaConfig) => void;
  onSessionChange: (session: StaffSession | null) => void;
  onBackToStorefront: () => void;
}

const NAV_ITEMS: Array<{
  id: StaffTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'pos', label: 'Kasir POS', shortLabel: 'Kasir', icon: ShoppingCart },
  { id: 'transactions', label: 'Transaksi', shortLabel: 'Transaksi', icon: History },
  { id: 'analytics', label: 'Analitik', shortLabel: 'Analitik', icon: BarChart3 },
  { id: 'stock', label: 'Stok & Masuk', shortLabel: 'Stok', icon: Package },
  { id: 'media', label: 'Media & Promo', shortLabel: 'Media', icon: ImageIcon },
  { id: 'finance', label: 'Keuangan & Shift', shortLabel: 'Keuangan', icon: Wallet },
  { id: 'sync', label: 'Google Sheets', shortLabel: 'Sheets', icon: Database },
];

export const StaffPortalShell: React.FC<StaffPortalShellProps> = ({
  session,
  isDark,
  onToggleTheme,
  mediaConfig,
  onMediaUpdated,
  onSessionChange,
  onBackToStorefront,
}) => {
  const [visualTab, setVisualTab] = useState<StaffTab>('pos');
  const [activeTab, setActiveTab] = useState<StaffTab>('pos');
  const [, startTabTransition] = useTransition();

  const handleSelectTab = useCallback((tab: StaffTab) => {
    setVisualTab(tab);
    startTabTransition(() => {
      setActiveTab(tab);
    });
  }, []);
  const [dataset, setDataset] = useState<StaffDataset>({
    products: [],
    todayTransactions: [],
    salesHistory: [],
    barangMasukList: [],
    pengeluaranLainList: [],
    lastSynced: null,
    source: 'cache',
  });
  const [onlineOrders, setOnlineOrders] = useState<OnlineOrder[]>([]);
  const [shifts, setShifts] = useState<ShiftRecord[]>([]);
  const [monthlyTarget, setMonthlyTarget] = useState({
    targetAmount: 35000000,
    month: new Date().toISOString().slice(0, 7),
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAllStaffData = useCallback(
    async (force = false) => {
      if (!session?.token) return;
      setLoading(true);
      setError(null);
      try {
        const [data, orders, opsState] = await Promise.all([
          ApiClient.fetchStaffDataset(session.token, force),
          ApiClient.fetchOnlineOrders(session.token),
          ApiClient.getOpsState(session.token),
        ]);
        setDataset(data);
        setOnlineOrders(orders);
        setShifts(opsState.shifts || []);
        if (opsState.monthlyTarget) {
          setMonthlyTarget({
            targetAmount: opsState.monthlyTarget.targetAmount,
            month: opsState.monthlyTarget.month,
          });
        }
      } catch (err: any) {
        setError(err.message || 'Gagal memuat data operasional.');
      } finally {
        setLoading(false);
      }
    },
    [session?.token]
  );

  useEffect(() => {
    if (session?.token) {
      loadAllStaffData(false);
    }
  }, [session?.token, loadAllStaffData]);

  // Poll incoming online orders every 15s while authenticated
  useEffect(() => {
    if (!session?.token) return;
    const interval = setInterval(() => {
      ApiClient.fetchOnlineOrders(session.token)
        .then(setOnlineOrders)
        .catch(() => undefined);
    }, 15000);
    return () => clearInterval(interval);
  }, [session?.token]);

  const todaySummary = useMemo(
    () => calculateDailySummary(dataset.todayTransactions),
    [dataset.todayTransactions]
  );

  if (!session) {
    return (
      <StaffAuthGate
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        onAuthenticated={(s) => onSessionChange(s)}
        onBackToStorefront={onBackToStorefront}
      />
    );
  }

  const pendingOrdersCount = onlineOrders.filter(
    (o) => o.status === 'MENUNGGU_KONFIRMASI' || o.status === 'DIPROSES'
  ).length;

  const handleTransactionCompleted = (receipt: TransactionReceipt, linkedOrderId?: string) => {
    // Also deduct local product stock immediately for instant POS accuracy
    const qtyBySku = new Map<string, number>();
    for (const it of receipt.items) {
      if (it.category !== 'PROMO' && it.price >= 0 && it.sku) {
        const skuKey = it.sku.toUpperCase();
        qtyBySku.set(skuKey, (qtyBySku.get(skuKey) || 0) + it.qty);
      }
    }

    setDataset((prev) => ({
      ...prev,
      products: prev.products.map((p) => {
        const deducted = qtyBySku.get(p.sku.toUpperCase()) || 0;
        return deducted > 0 ? { ...p, stock: Math.max(0, p.stock - deducted) } : p;
      }),
      todayTransactions: [receipt, ...prev.todayTransactions],
      salesHistory: [receipt, ...prev.salesHistory],
    }));

    if (linkedOrderId) {
      setOnlineOrders((prev) =>
        prev.map((o) =>
          o.id === linkedOrderId
            ? { ...o, status: 'SELESAI', processedTransactionId: receipt.id }
            : o
        )
      );
    }
  };

  const handleTransactionDeleted = (transactionId: string) => {
    setDataset((prev) => ({
      ...prev,
      todayTransactions: prev.todayTransactions.filter((t) => t.id !== transactionId),
      salesHistory: prev.salesHistory.filter((t) => t.id !== transactionId),
    }));
  };

  const handleOnlineOrderStatusChange = async (
    orderId: string,
    status: OnlineOrder['status']
  ) => {
    try {
      const updated = await ApiClient.updateOnlineOrderStatus(session.token, orderId, status);
      setOnlineOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await ApiClient.logoutStaff(session.token);
    onSessionChange(null);
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === visualTab)!;

  return (
    <div className="min-h-screen lg:h-screen bg-[#F3F4F6] dark:bg-[#0F0B0D] text-[#181314] dark:text-[#F7F3F1] flex flex-col lg:overflow-hidden transition-colors duration-200">
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:overflow-hidden">
        {/* Compact Operational Top Bar */}
        <header className="sticky top-0 z-30 h-14 sm:h-16 px-3 sm:px-6 border-b border-[#E2E5EB] dark:border-[#2E252A] bg-white/92 dark:bg-[#181316]/92 backdrop-blur-xl flex items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#7C1222] p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
              <img
                src={mediaConfig?.headerLogo || crestTransparent}
                alt={STORE_INFO.shortName}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] text-[#786E71] dark:text-[#9C9096] font-medium truncate">
                ORTUKILL POS ·{' '}
                <span className="text-[#8B1528] dark:text-[#F0647C] font-semibold">
                  {session.operatorName}
                </span>
              </div>
              <h1 className="font-cinzel font-bold text-sm sm:text-base text-[#181314] dark:text-[#F7F3F1] truncate leading-tight">
                {activeNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Quiet live today summary */}
            <div className="hidden md:flex items-center gap-4 pr-3 border-r border-[#E2E5EB] dark:border-[#2E252A] text-xs">
              <div className="text-right">
                <div className="text-[11px] text-[#786E71] dark:text-[#9C9096]">Omset Hari Ini</div>
                <div className="font-mono font-bold text-[#181314] dark:text-[#F7F3F1] tabular-nums">
                  {formatRupiah(todaySummary.totalOmset)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-[#786E71] dark:text-[#9C9096]">Transaksi</div>
                <div className="font-mono font-bold text-[#8B1528] dark:text-[#F0647C] tabular-nums">
                  {todaySummary.totalTransactions} trx
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onBackToStorefront}
              aria-label="Kembali ke katalog pelanggan"
              title="Lihat Menu Pelanggan"
              className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] hover:bg-[#F5F2EE] dark:hover:bg-[#2E252A] text-xs font-semibold text-[#534A4D] dark:text-[#F7F3F1] whitespace-nowrap transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#8B1528] dark:text-[#F0647C]" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={isDark ? 'Mode Terang' : 'Mode Gelap'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] text-[#534A4D] dark:text-[#F8E4BA] hover:bg-[#F5F2EE] dark:hover:bg-[#2E252A] transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => loadAllStaffData(true)}
              aria-label="Sinkronisasi Google Sheets"
              className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3.5 rounded-xl border border-[#DCD6CE] dark:border-[#362B31] bg-white dark:bg-[#221B1F] hover:bg-[#F5F2EE] dark:hover:bg-[#2E252A] text-xs font-semibold text-[#181314] dark:text-[#F7F3F1] whitespace-nowrap disabled:opacity-50 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#8B1528] dark:text-[#F0647C] ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Sync Sheets</span>
              <span className="sm:hidden">Sync</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar dari Staff Portal"
              title="Keluar"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </header>

        {/* Active Panel Content */}
        <main
          className={`flex-1 min-h-0 ${
            activeTab === 'pos'
              ? 'p-3 sm:p-4 pb-24 lg:pb-24 lg:overflow-hidden flex flex-col'
              : 'p-4 sm:p-6 pb-24 sm:pb-28 overflow-y-auto'
          }`}
        >
          {error && (
            <div className="mb-3 p-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-300 font-medium shrink-0">
              {error}
            </div>
          )}

          {loading && dataset.products.length === 0 ? (
            <div className="py-20 flex items-center justify-center gap-2 text-sm text-[#6B6063]">
              <Loader2 className="w-5 h-5 animate-spin text-[#8B1528]" />
              <span>Memuat data ORTUKILL_KEDIRI dari Google Sheets...</span>
            </div>
          ) : (
            <>
              <div className={activeTab === 'pos' ? 'flex-1 min-h-0 flex flex-col' : 'hidden'}>
                <PosRegisterPanel
                  token={session.token}
                  operatorName={session.operatorName}
                  products={dataset.products}
                  salesHistory={dataset.salesHistory}
                  onlineOrders={onlineOrders}
                  onTransactionCompleted={handleTransactionCompleted}
                  onOnlineOrderStatusChange={handleOnlineOrderStatusChange}
                  isActive={activeTab === 'pos'}
                />
              </div>

              {activeTab === 'transactions' && (
                <TransactionsPanel
                  token={session.token}
                  todayTransactions={dataset.todayTransactions}
                  salesHistory={dataset.salesHistory}
                  onTransactionDeleted={handleTransactionDeleted}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsPanel
                  token={session.token}
                  salesHistory={dataset.salesHistory}
                  products={dataset.products}
                  financeRecords={dataset.pengeluaranLainList}
                  monthlyTarget={monthlyTarget}
                  onTargetUpdated={setMonthlyTarget}
                />
              )}

              {activeTab === 'stock' && (
                <StockInventoryPanel
                  token={session.token}
                  products={dataset.products}
                  barangMasukList={dataset.barangMasukList}
                  onDataMutated={() => loadAllStaffData(true)}
                />
              )}

              {activeTab === 'media' && (
                <MediaPromoManagerPanel
                  token={session.token}
                  products={dataset.products}
                  mediaConfig={mediaConfig}
                  onMediaUpdated={onMediaUpdated}
                />
              )}

              {activeTab === 'finance' && (
                <FinanceAndShiftPanel
                  token={session.token}
                  operatorName={session.operatorName}
                  financeRecords={dataset.pengeluaranLainList}
                  todayTransactions={dataset.todayTransactions}
                  shifts={shifts}
                  onFinanceMutated={() => loadAllStaffData(true)}
                  onShiftSaved={setShifts}
                />
              )}

              {activeTab === 'sync' && (
                <GasSyncPanel
                  token={session.token}
                  lastSynced={dataset.lastSynced}
                  dataSource={dataset.source}
                  onForceSync={() => loadAllStaffData(true)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Floating Bottom Expandable Bouncy Icon Dock (constant total width, unified 260ms GPU motion) */}
      <div className="fixed bottom-3 sm:bottom-4 inset-x-0 z-40 px-2 sm:px-4 pointer-events-none flex justify-center">
        <nav
          aria-label="Navigasi Command Center"
          className="pointer-events-auto max-w-full overflow-x-auto no-scrollbar rounded-full p-1 sm:p-1.5 bg-white/95 dark:bg-[#1B1418]/96 backdrop-blur-md border border-[#DCD6CE]/90 dark:border-[#3A2D34]/90 shadow-[0_12px_32px_-10px_rgba(24,19,20,0.24)] dark:shadow-[0_14px_36px_-8px_rgba(0,0,0,0.72)] flex items-center gap-0.5 sm:gap-1 transform-gpu [contain:layout_style]"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = visualTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                title={item.label}
                className={`relative h-11 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-bold whitespace-nowrap shrink-0 overflow-hidden select-none transform-gpu transition-[width,color,transform] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.92] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1528] dark:focus-visible:ring-[#F0647C] ${
                  active
                    ? 'w-[108px] sm:w-[124px] px-2.5 sm:px-3 text-white'
                    : 'w-10 sm:w-11 px-0 text-[#534A4D] dark:text-[#B8ACB2] hover:text-[#181314] dark:hover:text-[#F7F3F1] hover:scale-[1.06]'
                }`}
              >
                {/* Unified GPU-composited crimson active pill */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 rounded-full bg-gradient-to-b from-[#A61B32] to-[#7C1222] shadow-[0_6px_16px_-4px_rgba(139,21,40,0.65),inset_0_1px_0_rgba(255,255,255,0.28)] transform-gpu transition-[opacity,transform] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    active ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.82]'
                  }`}
                />

                {/* Smooth consistent bouncy icon (never unmounted) */}
                <span
                  className={`relative z-10 flex items-center justify-center shrink-0 transform-gpu ${
                    active ? 'animate-dock-icon-bounce' : 'transition-transform duration-200 ease-out'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  {item.id === 'pos' && pendingOrdersCount > 0 && !active && (
                    <span className="absolute -top-2 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-[10px] font-mono font-extrabold text-white flex items-center justify-center shadow-xs tabular-nums">
                      {pendingOrdersCount}
                    </span>
                  )}
                </span>

                {/* Synchronized label fade & slide inside constant-width pill */}
                <span
                  className={`relative z-10 overflow-hidden inline-flex items-center gap-1 transform-gpu transition-[max-width,margin,opacity,transform] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    active
                      ? 'max-w-[82px] sm:max-w-[92px] ml-1.5 opacity-100 translate-x-0'
                      : 'max-w-0 ml-0 opacity-0 -translate-x-1 pointer-events-none'
                  }`}
                >
                  <span className="truncate">{item.shortLabel}</span>
                  {item.id === 'pos' && pendingOrdersCount > 0 && (
                    <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-white/22 text-white tabular-nums shrink-0">
                      {pendingOrdersCount}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
