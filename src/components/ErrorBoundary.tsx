import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('ORTUKILL UI error caught by boundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F7] text-[#181314] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl border border-[#E6E1DA] bg-white p-7 text-center shadow-sm">
            <h1 className="font-cinzel font-bold text-xl text-[#181314] mb-2">
              Terjadi Gangguan Tampilan
            </h1>
            <p className="text-sm text-[#6B6063] mb-6">
              Halaman mengalami kendala sementara. Muat ulang untuk melanjutkan menggunakan katalog
              atau kasir ORTUKILL KEDIRI.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#8B1528] hover:bg-[#A61B32] text-xs font-semibold text-white transition-colors"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
