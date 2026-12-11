'use client';

import React, { useEffect } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[AURA Global Error Boundary]:', error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="flex min-h-screen flex-col items-center justify-center bg-[#0E0E0E] px-6 py-16 text-center text-[#F5EFE6] antialiased">
        <div className="flex h-14 w-14 items-center justify-center border border-[#D4AF37]/60 bg-[#1A1A1A] text-[#D4AF37]">
          <ShieldAlert className="h-6 w-6" strokeWidth={1.25} />
        </div>
        <div className="mt-6 text-[10px] tracking-[0.3em] text-[#8C734B] uppercase">
          AURA — LUXURY PLATFORM
        </div>
        <h1 className="mt-3 font-serif text-3xl font-light tracking-[0.14em] uppercase sm:text-4xl">
          SERVICE TEMPORARILY UNAVAILABLE
        </h1>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-[#A39E93]">
          We encountered a temporary service interruption. Our concierge team has been notified. Please try again shortly.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 bg-[#D4AF37] px-7 py-3 text-[11px] font-medium tracking-[0.2em] text-[#0E0E0E] uppercase transition-colors hover:bg-[#e1be4c]"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Reload Storefront</span>
          </button>
        </div>
      </body>
    </html>
  );
}
