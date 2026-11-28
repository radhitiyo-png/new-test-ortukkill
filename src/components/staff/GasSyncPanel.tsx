import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { ApiClient } from '../../services/apiClient';
import type { GasStatusInfo } from '../../types';

interface GasSyncPanelProps {
  token: string;
  lastSynced: string | null;
  dataSource: 'live' | 'cache';
  onForceSync: () => Promise<void>;
}

export const GasSyncPanel: React.FC<GasSyncPanelProps> = ({
  token,
  lastSynced,
  dataSource,
  onForceSync,
}) => {
  const [status, setStatus] = useState<GasStatusInfo | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [pingResult, setPingResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionLog, setActionLog] = useState<string | null>(null);

  useEffect(() => {
    ApiClient.getGasStatus(token)
      .then((res) => {
        setStatus(res);
        setUrlInput(res.webAppUrl || '');
      })
      .catch(() => undefined);
  }, [token]);

  const runAction = async (key: string, fn: () => Promise<any>) => {
    setBusyAction(key);
    setActionLog(null);
    try {
      const res = await fn();
      setActionLog(res?.message || 'Operasi berhasil dijalankan.');
    } catch (err: any) {
      setActionLog(`Gagal: ${err.message}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handlePing = async () => {
    setBusyAction('ping');
    try {
      const res = await ApiClient.pingGas(token);
      setPingResult({
        ok: Boolean(res?.success),
        message: res?.message || 'Ping selesai.',
      });
    } catch (err: any) {
      setPingResult({ ok: false, message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAction('save-url', async () => {
      const res = await ApiClient.configureGas(token, urlInput, true);
      if (res?.config) {
        setStatus((prev) =>
          prev ? { ...prev, webAppUrl: res.config.webAppUrl, lastSynced: res.config.lastSynced } : prev
        );
      }
      return {
        message: res?.testResult?.success
          ? `URL tersimpan & terhubung: ${res.testResult.message}`
          : res?.testResult?.message || 'Konfigurasi URL tersimpan.',
      };
    });
  };

  return (
    <div className="space-y-5 max-w-4xl">
      {/* Connection Overview */}
      <div className="rounded-xl border border-[#E2E5EB] bg-white p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-[#8B1528]" />
            <div>
              <h3 className="font-cinzel font-bold text-base text-[#181314]">
                Integrasi Google Apps Script & Google Sheets
              </h3>
              <p className="text-xs text-[#6B7280]">
                Sumber aktif: {dataSource === 'live' ? 'Live Google Sheets' : 'Cache Server'} ·
                Terakhir sync:{' '}
                {lastSynced ? new Date(lastSynced).toLocaleString('id-ID') : 'Belum tercatat'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#DCD6CE] bg-white text-xs font-bold text-[#181314] hover:bg-[#F5F2EE] disabled:opacity-50"
            >
              {busyAction === 'ping' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Activity className="w-3.5 h-3.5 text-[#8B1528]" />
              )}
              <span>Ping GAS</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() =>
                runAction('sync', async () => {
                  await onForceSync();
                  return { message: 'Sinkronisasi penuh dari ORTUKILL_KEDIRI selesai.' };
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] text-xs font-bold text-white disabled:opacity-50"
            >
              {busyAction === 'sync' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Sync Sekarang</span>
            </button>
          </div>
        </div>

        {pingResult && (
          <div
            className={`p-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
              pingResult.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{pingResult.message}</span>
          </div>
        )}

        {actionLog && (
          <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900 font-medium">
            {actionLog}
          </div>
        )}

        <form onSubmit={handleSaveUrl} className="space-y-2.5 pt-2 border-t border-[#EFECE7]">
          <label htmlFor="gas-url-input" className="block text-xs font-semibold text-[#534A4D]">
            URL Web App Google Apps Script (HTTPS script.google.com)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="gas-url-input"
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-xs text-[#181314]"
            />
            <button
              type="submit"
              disabled={busyAction !== null}
              className="px-4 py-2 rounded-lg border border-[#8B1528]/35 bg-[#FDF5F6] hover:bg-[#FCECEF] text-xs font-bold text-[#8B1528] whitespace-nowrap"
            >
              Simpan & Uji URL
            </button>
          </div>
        </form>

        {status?.sheetConfig && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
            <div className="p-3 rounded-lg bg-[#FAF9F7] border border-[#E6E1DA]">
              <div className="text-[#6B7280]">Master Produk</div>
              <div className="font-mono font-semibold text-[#181314] mt-0.5">
                {status.sheetConfig.productsSheet}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#FAF9F7] border border-[#E6E1DA]">
              <div className="text-[#6B7280]">Log Penjualan</div>
              <div className="font-mono font-semibold text-[#181314] mt-0.5">
                {status.sheetConfig.salesLogSheet}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#FAF9F7] border border-[#E6E1DA]">
              <div className="text-[#6B7280]">Log Barang Masuk</div>
              <div className="font-mono font-semibold text-[#181314] mt-0.5">
                {status.sheetConfig.barangMasukSheet}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Maintenance Tools */}
      <div className="rounded-xl border border-[#E2E5EB] bg-white p-5 space-y-3 shadow-xs">
        <div className="flex items-center gap-2">
          <Wrench className="w-4 h-4 text-[#8B1528]" />
          <h4 className="font-cinzel font-bold text-sm text-[#181314]">Utilitas Perawatan Spreadsheet</h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runAction('fill-cat', () => ApiClient.fillCategories(token))}
            className="p-3.5 rounded-lg border border-[#E6E1DA] bg-[#FAF9F7] hover:border-[#8B1528]/45 hover:bg-white text-left space-y-1 transition-colors"
          >
            <div className="text-xs font-bold text-[#181314] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#8B1528]" />
              <span>Auto-Fill Kategori</span>
            </div>
            <p className="text-[11px] text-[#6B7280]">
              Lengkapi Kolom J kategori produk otomatis di Google Sheets.
            </p>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runAction('clean-dup', () => ApiClient.cleanDuplicates(token))}
            className="p-3.5 rounded-lg border border-[#E6E1DA] bg-[#FAF9F7] hover:border-[#8B1528]/45 hover:bg-white text-left space-y-1 transition-colors"
          >
            <div className="text-xs font-bold text-[#181314]">Bersihkan Duplikat</div>
            <p className="text-[11px] text-[#6B7280]">
              Hapus baris duplikat pada LOG_PENJUALAN secara aman.
            </p>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => runAction('test-wd', () => ApiClient.testWriteDelete(token))}
            className="p-3.5 rounded-lg border border-[#E6E1DA] bg-[#FAF9F7] hover:border-[#8B1528]/45 hover:bg-white text-left space-y-1 transition-colors"
          >
            <div className="text-xs font-bold text-[#181314]">Uji Tulis & Hapus</div>
            <p className="text-[11px] text-[#6B7280]">
              Verifikasi izin tulis & hapus langsung ke LOG_PENJUALAN.
            </p>
          </button>
        </div>
      </div>
    </div>
  );
};
