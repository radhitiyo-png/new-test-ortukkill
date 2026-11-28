import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Loader2, Moon, ShieldCheck, Sun } from 'lucide-react';
import crestTransparent from '../../assets/images/Gemini_Generated_Image_28w0jh28w0jh28w0-removebg-preview.png';
import { STORE_INFO } from '../../data/brandConfig';
import { ApiClient } from '../../services/apiClient';
import type { StaffSession } from '../../types';

interface StaffAuthGateProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onAuthenticated: (session: StaffSession) => void;
  onBackToStorefront: () => void;
}

export const StaffAuthGate: React.FC<StaffAuthGateProps> = ({
  isDark,
  onToggleTheme,
  onAuthenticated,
  onBackToStorefront,
}) => {
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [operatorName, setOperatorName] = useState('Admin Ortukill');
  const [role, setRole] = useState<'ADMIN' | 'KASIR'>('ADMIN');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    ApiClient.getAuthStatus()
      .then((res) => {
        if (!active) return;
        setRequiresSetup(Boolean(res.requiresSetup));
      })
      .catch(() => {
        if (!active) return;
        setError('Gagal memeriksa status autentikasi server.');
      })
      .finally(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (passcode.trim().length < 4) {
      setError('Passcode minimal 4 karakter.');
      return;
    }

    if (requiresSetup && passcode !== confirmPasscode) {
      setError('Konfirmasi passcode tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const session = requiresSetup
        ? await ApiClient.setupFirstAdmin(passcode.trim(), operatorName.trim() || 'Admin Ortukill')
        : await ApiClient.loginStaff(passcode.trim(), operatorName.trim() || 'Kasir Ortukill', role);
      onAuthenticated(session);
    } catch (err: any) {
      setError(err.message || 'Autentikasi gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F3F4F6] dark:bg-[#0F0B0D] flex flex-col items-center justify-center px-4 py-12 transition-colors duration-200">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between mb-5">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#534A4D] dark:text-[#C0B5BA] hover:text-[#8B1528] dark:hover:text-[#F8E4BA] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Katalog Pelanggan</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-[#E2E5EB] dark:border-[#352B30] bg-white dark:bg-[#181316] text-[#534A4D] dark:text-[#F8E4BA] hover:bg-[#FAF9F7] dark:hover:bg-[#221B1F]"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="rounded-2xl border border-[#E2E5EB] dark:border-[#2E252A] bg-white dark:bg-[#181316] p-6 sm:p-7 shadow-lg">
          <div className="flex items-center gap-3.5 pb-5 mb-6 border-b border-[#EFECE7] dark:border-[#2E252A]">
            <div className="w-12 h-12 rounded-xl bg-[#7C1222] p-1.5 flex items-center justify-center shrink-0">
              <img
                src={crestTransparent}
                alt={STORE_INFO.shortName}
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h1 className="font-cinzel font-bold text-lg text-[#181314] dark:text-[#F7F3F1]">
                ORTUKILL Command Center
              </h1>
              <p className="text-xs text-[#6B6063] dark:text-[#A89CA1]">
                {requiresSetup
                  ? 'Konfigurasi Awal Passcode Admin'
                  : 'Portal Kasir POS, Stok, Keuangan & Analitik'}
              </p>
            </div>
          </div>

          {loadingStatus ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-[#6B6063] dark:text-[#A89CA1]">
              <Loader2 className="w-4 h-4 animate-spin text-[#8B1528] dark:text-[#F0647C]" />
              <span>Memeriksa status keamanan server...</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {requiresSetup && (
                <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/35 text-xs text-amber-900 dark:text-amber-300 leading-relaxed">
                  Belum ada passcode admin yang tersimpan. Buat passcode pertama untuk mengamankan
                  akses kasir POS dan Google Sheets.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-800 dark:text-rose-300 font-medium"
                >
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="staff-operator" className="block text-xs font-semibold text-[#534A4D] dark:text-[#C0B5BA] mb-1.5">
                  Nama Operator / Kasir
                </label>
                <input
                  id="staff-operator"
                  type="text"
                  required
                  value={operatorName}
                  onChange={(e) => setOperatorName(e.target.value)}
                  placeholder="Contoh: Didiet / Kasir Shift Malam"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] text-sm text-[#181314] dark:text-[#F7F3F1] focus:outline-none focus:border-[#8B1528] dark:focus:border-[#F0647C] focus:bg-white dark:focus:bg-[#1C161A]"
                />
              </div>

              {!requiresSetup && (
                <div>
                  <span className="block text-xs font-semibold text-[#534A4D] dark:text-[#C0B5BA] mb-1.5">Peran Akses</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['ADMIN', 'KASIR'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                          role === r
                            ? 'bg-[#8B1528] border-[#8B1528] text-white'
                            : 'bg-[#FAF9F7] dark:bg-[#221B1F] border-[#DCD6CE] dark:border-[#362B31] text-[#534A4D] dark:text-[#C0B5BA] hover:text-[#181314] dark:hover:text-white'
                        }`}
                      >
                        {r === 'ADMIN' ? 'Owner / Admin' : 'Kasir Shift'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="staff-passcode" className="block text-xs font-semibold text-[#534A4D] dark:text-[#C0B5BA] mb-1.5">
                  {requiresSetup ? 'Buat Passcode Admin (Min. 4 karakter)' : 'Passcode Staf'}
                </label>
                <div className="relative">
                  <KeyRound
                    className="w-4 h-4 text-[#786E71] dark:text-[#9C9096] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="staff-passcode"
                    type="password"
                    required
                    minLength={4}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Masukkan passcode"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] text-sm text-[#181314] dark:text-[#F7F3F1] focus:outline-none focus:border-[#8B1528] dark:focus:border-[#F0647C] focus:bg-white dark:focus:bg-[#1C161A]"
                  />
                </div>
              </div>

              {requiresSetup && (
                <div>
                  <label htmlFor="staff-confirm-passcode" className="block text-xs font-semibold text-[#534A4D] dark:text-[#C0B5BA] mb-1.5">
                    Konfirmasi Passcode
                  </label>
                  <input
                    id="staff-confirm-passcode"
                    type="password"
                    required
                    minLength={4}
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder="Ulangi passcode"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F7] dark:bg-[#221B1F] border border-[#DCD6CE] dark:border-[#362B31] text-sm text-[#181314] dark:text-[#F7F3F1] focus:outline-none focus:border-[#8B1528] dark:focus:border-[#F0647C] focus:bg-white dark:focus:bg-[#1C161A]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 py-3 rounded-xl bg-[#8B1528] hover:bg-[#A61B32] text-sm font-bold text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-sm"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
                <span>
                  {submitting
                    ? 'Memverifikasi...'
                    : requiresSetup
                    ? 'Simpan Passcode & Masuk'
                    : 'Masuk Command Center'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
