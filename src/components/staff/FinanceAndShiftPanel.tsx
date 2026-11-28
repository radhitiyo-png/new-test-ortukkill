import React, { useMemo, useState } from 'react';
import { Calculator, Loader2, Plus, Trash2, Wallet } from 'lucide-react';
import { ApiClient } from '../../services/apiClient';
import type { FinanceRecord, ShiftRecord, TransactionReceipt } from '../../types';
import {
  calculateDailySummary,
  computeShiftReconciliation,
  formatRupiah,
} from '../../utils/ortukillLogic';

interface FinanceAndShiftPanelProps {
  token: string;
  operatorName: string;
  financeRecords: FinanceRecord[];
  todayTransactions: TransactionReceipt[];
  shifts: ShiftRecord[];
  onFinanceMutated: () => void;
  onShiftSaved: (shifts: ShiftRecord[]) => void;
}

export const FinanceAndShiftPanel: React.FC<FinanceAndShiftPanelProps> = ({
  token,
  operatorName,
  financeRecords,
  todayTransactions,
  shifts,
  onFinanceMutated,
  onShiftSaved,
}) => {
  const [subTab, setSubTab] = useState<'finance' | 'shift'>('finance');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Finance form
  const [type, setType] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
  const [description, setDescription] = useState('');
  const [unitPrice, setUnitPrice] = useState<number>(20000);
  const [qty, setQty] = useState<number>(1);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [savingFinance, setSavingFinance] = useState(false);

  // Shift Closing form
  const todaySummary = useMemo(() => calculateDailySummary(todayTransactions), [todayTransactions]);
  const [startingCash, setStartingCash] = useState<number>(500000);
  const [actualCash, setActualCash] = useState<number>(500000 + todaySummary.paymentBreakdown.CASH.total);
  const [shiftExpenses, setShiftExpenses] = useState<Array<{ id: string; time: string; description: string; amount: number }>>([]);
  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState<number>(0);
  const [shiftNotes, setShiftNotes] = useState('');
  const [savingShift, setSavingShift] = useState(false);

  const financeSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const r of financeRecords) {
      const amt = Math.abs(Number(r.amount) || 0);
      if (r.type === 'INCOME') income += amt;
      else expense += amt;
    }
    return { income, expense, net: income - expense };
  }, [financeRecords]);

  const recon = useMemo(
    () =>
      computeShiftReconciliation(
        startingCash,
        todaySummary.paymentBreakdown.CASH.total,
        shiftExpenses,
        actualCash
      ),
    [startingCash, todaySummary.paymentBreakdown.CASH.total, shiftExpenses, actualCash]
  );

  const handleAddFinance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    setSavingFinance(true);
    setFeedback(null);
    try {
      const now = new Date();
      const dateStr = `${String(now.getDate()).padStart(2, '0')}/${String(
        now.getMonth() + 1
      ).padStart(2, '0')}/${now.getFullYear()}`;
      const res = await ApiClient.recordFinanceEntry(token, {
        date: dateStr,
        type,
        description: description.trim(),
        unitPrice,
        qty,
        amount: unitPrice * qty,
        paymentMethod,
        cashier: operatorName,
      });
      setDescription('');
      setFeedback(res?.message || 'Catatan keuangan disimpan ke sheet LAIN-LAIN.');
      onFinanceMutated();
    } catch (err: any) {
      setFeedback(`Gagal menyimpan: ${err.message}`);
    } finally {
      setSavingFinance(false);
    }
  };

  const handleDeleteFinance = async (rowNumber?: number) => {
    if (!rowNumber) return;
    setFeedback(null);
    try {
      const res = await ApiClient.deleteFinanceEntry(token, rowNumber);
      setFeedback(res?.message || `Baris ${rowNumber} dihapus dari sheet LAIN-LAIN.`);
      onFinanceMutated();
    } catch (err: any) {
      setFeedback(`Gagal menghapus: ${err.message}`);
    }
  };

  const handleAddShiftExpense = () => {
    if (!expDesc.trim() || expAmt <= 0) return;
    setShiftExpenses((prev) => [
      ...prev,
      {
        id: `EXP-${Date.now()}`,
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        description: expDesc.trim(),
        amount: expAmt,
      },
    ]);
    setExpDesc('');
    setExpAmt(0);
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingShift(true);
    setFeedback(null);
    try {
      const shift: ShiftRecord = {
        id: `SHIFT-${Date.now()}`,
        cashierName: operatorName,
        startTime: new Date().toLocaleDateString('id-ID'),
        endTime: new Date().toLocaleString('id-ID'),
        startingCash,
        cashSales: todaySummary.paymentBreakdown.CASH.total,
        expenses: shiftExpenses,
        actualCash,
        difference: recon.difference,
        notes: shiftNotes.trim(),
        status: 'CLOSED',
      };
      const res = await ApiClient.saveShift(token, shift);
      if (res?.shifts) onShiftSaved(res.shifts);
      setShiftExpenses([]);
      setShiftNotes('');
      setFeedback(`Rekap tutup shift oleh ${operatorName} tersimpan.`);
    } catch (err: any) {
      setFeedback(`Gagal menyimpan shift: ${err.message}`);
    } finally {
      setSavingShift(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex p-1 rounded-lg bg-white border border-[#E2E5EB]">
        <button
          type="button"
          onClick={() => setSubTab('finance')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
            subTab === 'finance' ? 'bg-[#8B1528] text-white' : 'text-[#534A4D] hover:text-[#181314]'
          }`}
        >
          Keuangan & LAIN-LAIN ({financeRecords.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('shift')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-bold transition-colors ${
            subTab === 'shift' ? 'bg-[#8B1528] text-white' : 'text-[#534A4D] hover:text-[#181314]'
          }`}
        >
          Tutup Shift Kasir ({shifts.length})
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900 font-medium">
          {feedback}
        </div>
      )}

      {subTab === 'finance' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-[#E2E5EB] bg-white p-4 shadow-xs">
              <div className="text-xs font-semibold text-[#6B7280]">Uang Masuk (Ongkir/Tips/Lain)</div>
              <div className="font-mono font-extrabold text-xl text-emerald-700 tabular-nums mt-1">
                {formatRupiah(financeSummary.income)}
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E5EB] bg-white p-4 shadow-xs">
              <div className="text-xs font-semibold text-[#6B7280]">Pengeluaran Operasional</div>
              <div className="font-mono font-extrabold text-xl text-rose-600 tabular-nums mt-1">
                {formatRupiah(financeSummary.expense)}
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E5EB] bg-white p-4 shadow-xs">
              <div className="text-xs font-semibold text-[#6B7280]">Selisih Bersih LAIN-LAIN</div>
              <div className="font-mono font-extrabold text-xl text-[#181314] tabular-nums mt-1">
                {formatRupiah(financeSummary.net)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <form
              onSubmit={handleAddFinance}
              className="xl:col-span-4 rounded-xl border border-[#E2E5EB] bg-white p-5 space-y-3 text-xs shadow-xs"
            >
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[#8B1528]" />
                <h3 className="font-cinzel font-bold text-sm text-[#181314]">Catat ke Sheet LAIN-LAIN</h3>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['EXPENSE', 'INCOME'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`py-2 rounded-lg border font-bold ${
                      type === t
                        ? 'bg-[#8B1528] border-[#8B1528] text-white'
                        : 'bg-[#FAF9F7] border-[#DCD6CE] text-[#534A4D]'
                    }`}
                  >
                    {t === 'INCOME' ? 'Pemasukan (+)' : 'Pengeluaran (-)'}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="fin-desc" className="block font-semibold text-[#534A4D] mb-1">
                  Keterangan *
                </label>
                <input
                  id="fin-desc"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Bensin Kurir / Ongkir Pare / Es Batu"
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] text-[#181314]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="fin-price" className="block font-semibold text-[#534A4D] mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    id="fin-price"
                    type="number"
                    min={500}
                    step={500}
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                  />
                </div>
                <div>
                  <label htmlFor="fin-qty" className="block font-semibold text-[#534A4D] mb-1">
                    Qty
                  </label>
                  <input
                    id="fin-qty"
                    type="number"
                    min={1}
                    value={qty}
                    onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="fin-pm" className="block font-semibold text-[#534A4D] mb-1">
                  Sumber Dana
                </label>
                <select
                  id="fin-pm"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] text-[#181314]"
                >
                  <option value="CASH">CASH</option>
                  <option value="BCA">BCA</option>
                  <option value="GOPAY">GOPAY</option>
                  <option value="JAGO">JAGO</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={savingFinance}
                className="w-full py-2.5 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] font-bold text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {savingFinance ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                <span>Simpan ({formatRupiah(unitPrice * qty)})</span>
              </button>
            </form>

            <div className="xl:col-span-8 rounded-xl border border-[#E2E5EB] bg-white overflow-hidden shadow-xs">
              <div className="overflow-x-auto max-h-[500px] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="sticky top-0 bg-[#FAF9F7]">
                    <tr className="border-b border-[#E2E5EB] text-[#6B7280] text-left">
                      <th className="py-3 px-4 font-semibold">Tanggal</th>
                      <th className="py-3 px-3 font-semibold">Keterangan</th>
                      <th className="py-3 px-3 font-semibold">Akun</th>
                      <th className="py-3 px-3 font-semibold text-right">Jumlah</th>
                      <th className="py-3 px-4 font-semibold text-right">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE7]">
                    {financeRecords.slice(0, 60).map((rec, i) => (
                      <tr key={rec.id || i} className="hover:bg-[#FAF9F7]">
                        <td className="py-2.5 px-4 font-mono text-[#534A4D]">{rec.date}</td>
                        <td className="py-2.5 px-3 text-[#181314] font-semibold">{rec.description}</td>
                        <td className="py-2.5 px-3 font-mono text-[#6B7280]">
                          {rec.paymentMethod || 'CASH'}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${
                            rec.type === 'INCOME' ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {rec.type === 'INCOME' ? '+' : '-'}
                          {formatRupiah(Math.abs(Number(rec.amount) || 0))}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {rec.rowNumber ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteFinance(rec.rowNumber)}
                              aria-label={`Hapus catatan ${rec.description}`}
                              className="p-1.5 rounded text-[#786E71] hover:text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="text-[#9CA3AF]">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleCloseShift}
            className="xl:col-span-6 rounded-xl border border-[#E2E5EB] bg-white p-5 space-y-4 text-xs shadow-xs"
          >
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#8B1528]" />
              <h3 className="font-cinzel font-bold text-sm text-[#181314]">
                Rekonsiliasi Laci Kasir — {operatorName}
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="shift-start" className="block font-semibold text-[#534A4D] mb-1">
                  Modal Awal Laci (Rp)
                </label>
                <input
                  id="shift-start"
                  type="number"
                  value={startingCash}
                  onChange={(e) => setStartingCash(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                />
              </div>
              <div>
                <div className="font-semibold text-[#534A4D] mb-1">Penjualan Tunai Hari Ini</div>
                <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 font-mono font-bold text-emerald-800 tabular-nums">
                  {formatRupiah(todaySummary.paymentBreakdown.CASH.total)}
                </div>
              </div>
            </div>

            {/* Petty cash expense adder */}
            <div className="space-y-2 pt-2 border-t border-[#EFECE7]">
              <div className="text-[#534A4D] font-bold">Pengeluaran Kas Laci Shift Ini</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  placeholder="Keterangan (mis. Beli es / plastik)"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] text-[#181314]"
                />
                <input
                  type="number"
                  value={expAmt || ''}
                  onChange={(e) => setExpAmt(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="Nominal"
                  className="w-28 px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] font-mono text-[#181314]"
                />
                <button
                  type="button"
                  onClick={handleAddShiftExpense}
                  className="px-3 py-2 rounded-lg bg-[#FDF5F6] border border-[#8B1528]/35 text-[#8B1528] font-bold"
                >
                  Tambah
                </button>
              </div>
              {shiftExpenses.map((ex) => (
                <div key={ex.id} className="flex justify-between text-[#534A4D] px-2">
                  <span>{ex.description}</span>
                  <span className="font-mono font-semibold text-rose-600">-{formatRupiah(ex.amount)}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#EFECE7]">
              <div>
                <div className="text-[#6B7280] font-semibold mb-1">Seharusnya di Laci</div>
                <div className="px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#E2E5EB] font-mono font-bold text-[#181314] tabular-nums">
                  {formatRupiah(recon.expectedCash)}
                </div>
              </div>
              <div>
                <label htmlFor="shift-actual" className="block font-semibold text-[#534A4D] mb-1">
                  Uang Fisik Dihitung (Rp)
                </label>
                <input
                  id="shift-actual"
                  type="number"
                  value={actualCash}
                  onChange={(e) => setActualCash(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-lg bg-white border border-[#8B1528] font-mono font-bold text-[#8B1528]"
                />
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#FAF9F7] border border-[#E2E5EB] flex items-center justify-between">
              <span className="text-[#534A4D] font-semibold">Selisih Kas ({recon.status})</span>
              <span
                className={`font-mono font-extrabold text-sm tabular-nums ${
                  recon.difference === 0
                    ? 'text-emerald-700'
                    : recon.difference > 0
                    ? 'text-sky-700'
                    : 'text-rose-600'
                }`}
              >
                {recon.difference >= 0 ? '+' : ''}
                {formatRupiah(recon.difference)}
              </span>
            </div>

            <div>
              <label htmlFor="shift-notes" className="block font-semibold text-[#534A4D] mb-1">
                Catatan Serah Terima
              </label>
              <input
                id="shift-notes"
                type="text"
                value={shiftNotes}
                onChange={(e) => setShiftNotes(e.target.value)}
                placeholder="Catatan untuk kasir shift berikutnya"
                className="w-full px-3 py-2 rounded-lg bg-[#FAF9F7] border border-[#DCD6CE] text-[#181314]"
              />
            </div>

            <button
              type="submit"
              disabled={savingShift}
              className="w-full py-2.5 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] font-bold text-white"
            >
              {savingShift ? 'Menyimpan...' : 'Simpan Laporan Tutup Shift'}
            </button>
          </form>

          {/* Shift History */}
          <div className="xl:col-span-6 rounded-xl border border-[#E2E5EB] bg-white p-5 space-y-3 shadow-xs">
            <h3 className="font-cinzel font-bold text-sm text-[#181314]">Riwayat Tutup Shift</h3>
            {shifts.length === 0 ? (
              <p className="text-xs text-[#6B7280] py-6">Belum ada laporan tutup shift yang tersimpan.</p>
            ) : (
              <div className="space-y-2.5">
                {shifts.map((s) => (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-lg bg-[#FAF9F7] border border-[#E6E1DA] text-xs space-y-1.5"
                  >
                    <div className="flex justify-between">
                      <span className="font-bold text-[#181314]">{s.cashierName}</span>
                      <span className="font-mono text-[#6B7280]">{s.endTime || s.startTime}</span>
                    </div>
                    <div className="flex justify-between font-mono text-[#534A4D] tabular-nums">
                      <span>Fisik: {formatRupiah(s.actualCash || 0)}</span>
                      <span
                        className={
                          (s.difference || 0) === 0
                            ? 'text-emerald-700 font-bold'
                            : (s.difference || 0) > 0
                            ? 'text-sky-700 font-bold'
                            : 'text-rose-600 font-bold'
                        }
                      >
                        Selisih {(s.difference || 0) >= 0 ? '+' : ''}
                        {formatRupiah(s.difference || 0)}
                      </span>
                    </div>
                    {s.notes && <div className="text-[#6B7280]">{s.notes}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
