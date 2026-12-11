'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { RefreshCw, ShieldAlert } from 'lucide-react';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[AURA Error Boundary]:', error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0E0E0E] px-6 py-16 text-center text-[#F5EFE6]">
      <div className="flex h-14 w-14 items-center justify-center border border-[#D4AF37]/60 bg-[#1A1A1A] text-[#D4AF37]">
        <ShieldAlert className="h-6 w-6" strokeWidth={1.25} />
      </div>
      <div className="mt-6 text-[10px] tracking-[0.3em] text-[#8C734B] uppercase">
        AURA — LUXURY PLATFORM
      </div>
      <h1 className="font-editorial mt-3 text-3xl font-light tracking-[0.14em] uppercase sm:text-4xl">
        MOMENTARY INTERRUPTION
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-[#A39E93]">
        An unexpected error occurred while preparing this atelier view. Please refresh or return to the main storefront.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center gap-2 bg-[#D4AF37] px-7 py-3 text-[11px] font-medium tracking-[0.2em] text-[#0E0E0E] uppercase transition-colors hover:bg-[#e1be4c]"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Try Again</span>
        </button>
        <Link
          href="/"
          className="border border-[#8C734B]/50 px-7 py-3 text-[11px] tracking-[0.2em] text-[#F5EFE6] uppercase transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}
