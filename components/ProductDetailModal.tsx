'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  ChevronDown,
  ExternalLink,
  Heart,
  RotateCw,
  ShieldCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import { useAura } from './AuraProvider';
import { formatUsd } from '../lib/utils';
import type { Product } from '../src/types/aura';

interface ProductDetailViewProps {
  product: Product;
  onClose?: () => void;
  standalone?: boolean;
}

export function ProductDetailView({
  product,
  onClose,
  standalone = false,
}: ProductDetailViewProps) {
  const { addToCart, openSalon, toggleWishlist, wishlistIds } = useAura();
  const isWishlisted = wishlistIds.includes(product.id);

  const gallery = useMemo(() => {
    if (product.gallery && product.gallery.length > 0) return product.gallery;
    try {
      const parsed = product.galleryUrls ? (JSON.parse(product.galleryUrls) as string[]) : [];
      return parsed.length > 0 ? parsed : [product.imageUrl];
    } catch {
      return [product.imageUrl];
    }
  }, [product]);

  const [activeImgIdx, setActiveImgIdx] = useState(0);
  const [macroZoom, setMacroZoom] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });
  const [turntableMode, setTurntableMode] = useState(false);
  const [turntableAngle, setTurntableAngle] = useState(0);
  const [openAccordion, setOpenAccordion] = useState<'craft' | 'sizing' | 'delivery'>('craft');

  const activeImage = gallery[activeImgIdx] || product.imageUrl;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!macroZoom || turntableMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({ x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)) });
  };

  return (
    <div className={`bg-[#141414] text-[#F5EFE6] ${standalone ? 'min-h-screen pt-28 pb-20' : ''}`}>
      <div className={standalone ? 'mx-auto max-w-[1360px] px-6 lg:px-10' : 'p-6 lg:p-10'}>
        {!standalone && onClose && (
          <div className="mb-6 flex items-center justify-between border-b border-[#8C734B]/25 pb-4">
            <div className="flex items-center gap-3 text-[11px] tracking-[0.18em] text-[#A39E93] uppercase">
              <span>{product.maison}</span>
              <span>·</span>
              <span className="text-[#D4AF37]">{product.category}</span>
            </div>
            <div className="flex items-center gap-4">
              <Link
                href={`/product/${product.slug}`}
                onClick={onClose}
                className="flex items-center gap-1.5 text-[11px] tracking-[0.14em] text-[#A39E93] hover:text-[#D4AF37]"
              >
                <span>FULL DOSSIER</span>
                <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.25} />
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-[#A39E93] hover:text-[#F5EFE6]"
                aria-label="Close piece detail"
              >
                <X className="h-5 w-5" strokeWidth={1.25} />
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: High-Resolution Gallery with Macro-Zoom & 360° Turntable */}
          <div className="lg:col-span-7 space-y-4">
            <div
              onMouseMove={handleMouseMove}
              onClick={() => !turntableMode && setMacroZoom((z) => !z)}
              className={`relative aspect-[4/3] w-full overflow-hidden border border-[#2A2A2A] bg-[#0E0E0E] ${
                macroZoom && !turntableMode ? 'cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            >
              <div
                className="relative h-full w-full transition-transform duration-500 ease-out"
                style={
                  turntableMode
                    ? {
                        transform: `perspective(1100px) rotateY(${turntableAngle}deg) scale(0.96)`,
                      }
                    : macroZoom
                      ? {
                          transform: 'scale(2.15)',
                          transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                        }
                      : undefined
                }
              >
                <Image
                  src={activeImage}
                  alt={product.name}
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
              </div>

              {/* Inspection Controls Overlay */}
              <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setTurntableMode(false);
                      setMacroZoom((prev) => !prev);
                    }}
                    className={`flex items-center gap-1.5 border px-3 py-1.5 text-[10px] tracking-[0.16em] uppercase backdrop-blur-md transition-colors ${
                      macroZoom && !turntableMode
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0E0E0E]'
                        : 'border-[#8C734B]/50 bg-[#0E0E0E]/80 text-[#F5EFE6] hover:border-[#D4AF37]'
                    }`}
                  >
                    <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.25} />
                    <span>{macroZoom ? 'Exit Macro 2.2×' : 'Macro Loupe'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMacroZoom(false);
                      setTurntableMode((prev) => !prev);
                    }}
                    className={`flex items-center gap-1.5 border px-3 py-1.5 text-[10px] tracking-[0.16em] uppercase backdrop-blur-md transition-colors ${
                      turntableMode
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0E0E0E]'
                        : 'border-[#8C734B]/50 bg-[#0E0E0E]/80 text-[#F5EFE6] hover:border-[#D4AF37]'
                    }`}
                  >
                    <RotateCw className="h-3.5 w-3.5" strokeWidth={1.25} />
                    <span>360° Atelier View</span>
                  </button>
                </div>

                {product.badge && (
                  <span className="border border-[#D4AF37]/60 bg-[#0E0E0E]/85 px-3 py-1 text-[10px] tracking-[0.18em] text-[#D4AF37]">
                    {product.badge}
                  </span>
                )}
              </div>
            </div>

            {/* 360° Angle Slider when active */}
            {turntableMode && (
              <div className="border border-[#8C734B]/30 bg-[#1A1A1A] px-5 py-3.5">
                <div className="flex items-center justify-between text-[10px] tracking-[0.16em] text-[#A39E93] uppercase">
                  <span>360° Atelier Inspection Angle</span>
                  <span className="font-luxury-mono text-[#D4AF37]">{turntableAngle}°</span>
                </div>
                <input
                  type="range"
                  min={-45}
                  max={45}
                  value={turntableAngle}
                  onChange={(e) => setTurntableAngle(Number(e.target.value))}
                  className="mt-2 w-full accent-[#D4AF37]"
                />
              </div>
            )}

            {/* Gallery Thumbnails */}
            {gallery.length > 1 && (
              <div className="flex gap-3">
                {gallery.map((url, idx) => (
                  <button
                    key={url + idx}
                    type="button"
                    onClick={() => {
                      setActiveImgIdx(idx);
                      setMacroZoom(false);
                    }}
                    className={`relative h-20 w-24 overflow-hidden border transition-colors ${
                      activeImgIdx === idx
                        ? 'border-[#D4AF37]'
                        : 'border-[#2A2A2A] opacity-65 hover:opacity-100'
                    }`}
                  >
                    <Image
                      src={url}
                      alt={`${product.name} perspective ${idx + 1}`}
                      fill
                      sizes="96px"
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Digital Authenticity Certificate Preview */}
            <div className="border border-[#8C734B]/35 bg-[#1A1A1A] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#8C734B]/20 pb-3">
                <div className="flex items-center gap-2 text-[11px] tracking-[0.18em] text-[#D4AF37] uppercase">
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.25} />
                  <span>Digital Authenticity Certificate</span>
                </div>
                <Link
                  href={`/verify?cert=${encodeURIComponent(product.certificateId)}`}
                  onClick={onClose}
                  className="text-[10px] tracking-[0.16em] text-[#F5EFE6] underline decoration-[#D4AF37]/60 underline-offset-4 hover:text-[#D4AF37]"
                >
                  VERIFY ON REGISTRY →
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div>
                  <div className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                    Serial Certificate ID
                  </div>
                  <div className="font-luxury-mono mt-1 text-[#F5EFE6]">{product.certificateId}</div>
                </div>
                <div>
                  <div className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                    NFC / Provenance Hash
                  </div>
                  <div className="font-luxury-mono mt-1 truncate text-[#A39E93]">
                    {product.nfcHash}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                    Master Artisan
                  </div>
                  <div className="mt-1 text-[#F5EFE6]">
                    {product.artisanName} · {product.craftingHours}h
                  </div>
                </div>
                <div>
                  <div className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                    Origin Atelier
                  </div>
                  <div className="mt-1 text-[#F5EFE6]">{product.originAtelier}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
            <div>
              <div className="flex items-center justify-between text-[11px] tracking-[0.18em] text-[#8C734B] uppercase">
                <span>{product.maison}</span>
                <span>{product.editionLabel}</span>
              </div>
              <h1 className="font-editorial mt-2 text-3xl leading-tight tracking-[0.06em] text-[#F5EFE6] sm:text-4xl">
                {product.name}
              </h1>
              <div className="mt-4 flex items-baseline justify-between border-y border-[#8C734B]/20 py-4">
                <span className="font-luxury-mono text-2xl text-[#D4AF37]">
                  {formatUsd(product.price)}
                </span>
                <span className="text-[11px] tracking-[0.14em] text-[#A39E93] uppercase">
                  {product.availability} · {product.stock > 0 ? `${product.stock} Available` : 'Vault Waitlist'}
                </span>
              </div>
              <p className="mt-5 text-sm leading-relaxed text-[#F5EFE6]/85">
                {product.description}
              </p>
              <p className="mt-3 text-xs leading-relaxed text-[#A39E93]">
                {product.provenance}
              </p>
            </div>

            {/* Dual Action Buttons */}
            <div className="space-y-3">
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => {
                    addToCart(product);
                    if (onClose) onClose();
                  }}
                  className="flex-1 bg-[#D4AF37] px-6 py-4 text-xs font-medium tracking-[0.2em] text-[#0E0E0E] transition-colors hover:bg-[#e1be4c] disabled:opacity-50"
                >
                  {product.stock > 0 ? 'ACQUIRE PIECE' : 'CURRENTLY ALLOCATED'}
                </button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id, product.name)}
                  className={`flex items-center justify-center border px-4 transition-colors ${
                    isWishlisted
                      ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                      : 'border-[#8C734B]/40 text-[#A39E93] hover:border-[#D4AF37] hover:text-[#D4AF37]'
                  }`}
                  aria-label="Save piece to wishlist"
                >
                  <Heart
                    className="h-4 w-4"
                    strokeWidth={1.25}
                    fill={isWishlisted ? '#D4AF37' : 'none'}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (onClose) onClose();
                  openSalon(product.name, 'booking');
                }}
                className="group relative flex w-full items-center justify-center gap-2 overflow-hidden border border-[#D4AF37]/60 px-6 py-3.5 text-xs tracking-[0.18em] text-[#D4AF37] transition-colors duration-300 hover:text-[#0E0E0E]"
              >
                <span className="absolute inset-0 -translate-x-full bg-[#D4AF37] transition-transform duration-300 ease-out group-hover:translate-x-0" />
                <Calendar className="relative z-10 h-3.5 w-3.5" strokeWidth={1.25} />
                <span className="relative z-10">BOOK PRIVATE VIEWING</span>
              </button>
            </div>

            {/* Accordion Specifications */}
            <div className="divide-y divide-[#8C734B]/20 border-y border-[#8C734B]/20">
              {(
                [
                  {
                    id: 'craft',
                    title: 'Craftsmanship & Materials',
                    body: `${product.material}. ${product.craftsmanshipDetails}`,
                  },
                  {
                    id: 'sizing',
                    title: 'Bespoke Sizing & Measurements',
                    body: product.sizingDetails,
                  },
                  {
                    id: 'delivery',
                    title: 'White-Glove Insured Delivery',
                    body: product.deliveryDetails,
                  },
                ] as const
              ).map((tab) => {
                const isOpen = openAccordion === tab.id;
                return (
                  <div key={tab.id}>
                    <button
                      type="button"
                      onClick={() => setOpenAccordion(tab.id)}
                      className="flex w-full items-center justify-between py-4 text-left text-xs tracking-[0.14em] text-[#F5EFE6] uppercase hover:text-[#D4AF37]"
                    >
                      <span>{tab.title}</span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#D4AF37] transition-transform duration-300 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        strokeWidth={1.25}
                      />
                    </button>
                    {isOpen && (
                      <div className="pb-4 text-xs leading-relaxed text-[#A39E93]">{tab.body}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProductDetailModal({
  product,
  onClose,
}: {
  product: Product | null;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {product && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[82] flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-6xl overflow-y-auto border border-[#8C734B]/40 bg-[#141414] shadow-2xl"
          >
            <ProductDetailView product={product} onClose={onClose} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
