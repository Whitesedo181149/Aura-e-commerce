'use client';

import React, { useCallback, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Search, ShieldAlert, ShieldCheck } from 'lucide-react';

export interface VerifiedCertificate {
  certificateId: string;
  nfcHash: string;
  status: string;
  name: string;
  maison: string;
  category: string;
  material: string;
  editionLabel: string;
  provenance: string;
  artisanName: string;
  originAtelier: string;
  craftingHours: number;
  imageUrl: string;
  registeredAt: string;
}

interface SampleCert {
  certificateId: string;
  name: string;
  maison: string;
  category: string;
}

export function VerifyPortalClient({
  initialCert,
  initialResult = null,
  initialError = null,
  samples,
}: {
  initialCert: string;
  initialResult?: VerifiedCertificate | null;
  initialError?: string | null;
  samples: SampleCert[];
}) {
  const [certInput, setCertInput] = useState(initialCert);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifiedCertificate | null>(initialResult);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);

  const runVerification = useCallback(async (certId: string) => {
    const clean = certId.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);
    setResult(null);
    try {
      const res = await fetch(`/api/verify?cert=${encodeURIComponent(clean)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        setErrorMsg(data.error || 'Certificate not found in the AURA Provenance Registry.');
        return;
      }
      setResult(data.certificate);
    } catch {
      setErrorMsg('Unable to query the AURA Provenance Registry right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runVerification(certInput);
  };

  return (
    <div className="min-h-screen bg-[#0E0E0E] text-[#F5EFE6]">
      {/* Minimal Top Bar */}
      <header className="border-b border-[#8C734B]/20 bg-[#0E0E0E]/95">
        <div className="mx-auto flex h-20 max-w-[1320px] items-center justify-between px-6 lg:px-10">
          <Link href="/" className="flex items-center gap-4">
            <span className="font-editorial text-2xl tracking-[0.24em] text-[#D4AF37]">AURA</span>
            <span className="hidden border-l border-[#8C734B]/30 pl-4 text-[10px] tracking-[0.24em] text-[#A39E93] uppercase sm:inline">
              PROVENANCE & AUTHENTICITY PORTAL
            </span>
          </Link>
          <Link
            href="/"
            className="flex items-center gap-2 text-[11px] tracking-[0.16em] text-[#A39E93] uppercase hover:text-[#D4AF37]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.25} />
            <span>Return to Storefront</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-16 lg:py-24">
        <div className="text-center">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center border border-[#D4AF37]/60 bg-[#1A1A1A] text-[#D4AF37]">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.25} />
          </div>
          <div className="text-[11px] tracking-[0.28em] text-[#D4AF37] uppercase">
            CRYPTOGRAPHIC NFC & MAISON ORIGIN REGISTRY
          </div>
          <h1 className="font-editorial mt-3 text-4xl font-light tracking-[0.12em] uppercase sm:text-5xl">
            AUTHENTICITY VERIFICATION
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#A39E93]">
            Enter the engraved serial certificate identifier found inside your Obsidian Velvet presentation coffret or NFC provenance card to confirm official Maison origin.
          </p>
        </div>

        {/* Search Input */}
        <form onSubmit={handleSubmit} className="mt-10 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D4AF37]"
              strokeWidth={1.25}
            />
            <input
              type="text"
              value={certInput}
              onChange={(e) => setCertInput(e.target.value)}
              placeholder="Enter Certificate ID (e.g., AURA-CERT-9024-EM)"
              className="font-luxury-mono w-full border border-[#8C734B]/45 bg-[#1A1A1A] py-4 pl-11 pr-4 text-sm tracking-[0.1em] text-[#F5EFE6] placeholder-[#A39E93]/60 focus:border-[#D4AF37] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !certInput.trim()}
            className="bg-[#D4AF37] px-8 py-4 text-xs font-medium tracking-[0.2em] text-[#0E0E0E] uppercase whitespace-nowrap transition-colors hover:bg-[#e1be4c] disabled:opacity-50"
          >
            {loading ? 'VERIFYING...' : 'VERIFY ORIGIN'}
          </button>
        </form>

        {/* Quick-Inspect Registry Samples */}
        {samples.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] text-[#A39E93]">
            <span className="text-[10px] tracking-[0.16em] text-[#8C734B] uppercase">
              Active Registry Examples:
            </span>
            {samples.slice(0, 4).map((s) => (
              <button
                key={s.certificateId}
                type="button"
                onClick={() => {
                  setCertInput(s.certificateId);
                  runVerification(s.certificateId);
                }}
                className="font-luxury-mono text-[#D4AF37] underline decoration-[#D4AF37]/40 underline-offset-4 hover:text-[#F5EFE6]"
              >
                {s.certificateId}
              </button>
            ))}
          </div>
        )}

        {/* Error State */}
        {errorMsg && (
          <div className="mt-10 flex items-start gap-4 border border-red-500/40 bg-red-950/25 p-6 text-xs text-red-200">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-400" strokeWidth={1.25} />
            <div>
              <div className="font-medium tracking-[0.14em] uppercase">
                UNVERIFIED CERTIFICATE IDENTIFIER
              </div>
              <p className="mt-1 leading-relaxed text-red-200/80">{errorMsg}</p>
            </div>
          </div>
        )}

        {/* Official Verified Certificate Dossier */}
        {result && (
          <div className="mt-10 border border-[#D4AF37]/60 bg-[#1A1A1A] p-7 shadow-2xl sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#8C734B]/25 pb-5">
              <div className="flex items-center gap-3 text-emerald-400">
                <CheckCircle2 className="h-5 w-5" strokeWidth={1.5} />
                <span className="text-xs font-medium tracking-[0.18em] uppercase">
                  {result.status}
                </span>
              </div>
              <span className="font-luxury-mono text-sm text-[#D4AF37]">
                {result.certificateId}
              </span>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-8 md:grid-cols-12">
              <div className="relative aspect-[4/3] overflow-hidden border border-[#2A2A2A] bg-[#121212] md:col-span-5">
                <Image
                  src={result.imageUrl}
                  alt={result.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 40vw"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              </div>

              <div className="space-y-4 md:col-span-7">
                <div>
                  <div className="text-[10px] tracking-[0.2em] text-[#8C734B] uppercase">
                    {result.maison} · {result.category}
                  </div>
                  <h2 className="font-editorial mt-1 text-3xl text-[#F5EFE6]">{result.name}</h2>
                  <p className="mt-1 text-xs text-[#D4AF37]">{result.editionLabel}</p>
                </div>

                <p className="text-xs leading-relaxed text-[#A39E93]">{result.provenance}</p>

                <div className="grid grid-cols-1 gap-3 border-t border-[#8C734B]/20 pt-4 text-xs sm:grid-cols-2">
                  <div>
                    <div className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                      Master Artisan
                    </div>
                    <div className="mt-0.5 text-[#F5EFE6]">
                      {result.artisanName} ({result.craftingHours} Atelier Hours)
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                      Origin Atelier
                    </div>
                    <div className="mt-0.5 text-[#F5EFE6]">{result.originAtelier}</div>
                  </div>
                  <div className="sm:col-span-2">
                    <div className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                      Materials & Composition
                    </div>
                    <div className="mt-0.5 text-[#F5EFE6]">{result.material}</div>
                  </div>
                  <div className="sm:col-span-2">
                    <div className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                      Cryptographic NFC Ledger Hash
                    </div>
                    <div className="font-luxury-mono mt-0.5 break-all text-[11px] text-[#D4AF37]">
                      {result.nfcHash}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
