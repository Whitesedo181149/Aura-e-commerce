'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Lenis from 'lenis';
import { motion } from 'motion/react';
import { formatUsd } from '../lib/utils';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Preloader } from './Preloader';
import { StorefrontHeader } from './StorefrontHeader';
import { LuxuryBagDrawer } from './LuxuryBagDrawer';
import { PrivateSalonModal } from './PrivateSalonModal';
import { MembershipModal } from './MembershipModal';
import { ProductDetailModal } from './ProductDetailModal';
import { useAura } from './AuraProvider';
import type { CmsSettings, Product } from '../src/types/aura';

interface StorefrontHomeProps {
  initialCms: CmsSettings;
  initialProducts: Product[];
  dbUnavailable?: boolean;
}

export function StorefrontHome({
  initialCms,
  initialProducts,
  dbUnavailable = false,
}: StorefrontHomeProps) {
  const { openSalon, openMembership, wishlistIds, toggleWishlist } = useAura();
  const [cms, setCms] = useState<CmsSettings>(initialCms);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [storeUnavailable, setStoreUnavailable] = useState<boolean>(dbUnavailable);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Carousel state
  const [carouselOffset, setCarouselOffset] = useState(0);

  // Catalog Filters
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [maisonFilter, setMaisonFilter] = useState<string>('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('ALL');
  const [materialFilter, setMaterialFilter] = useState<string>('ALL');

  // Hydration-safe 0.85x parallax scroll via compositor transform ref
  const heroBgRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let rafId = 0;
    const updateParallax = () => {
      if (heroBgRef.current) {
        const y = Math.min(window.scrollY * 0.15, 160);
        heroBgRef.current.style.transform = `translate3d(0, ${y}px, 0)`;
      }
      rafId = 0;
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateParallax);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Weighted Smooth Inertia Scroll via Lenis
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  // Re-fetch live storefront state on focus so live Admin CMS / Catalog edits reflect immediately
  useEffect(() => {
    const refreshStorefront = async () => {
      try {
        const res = await fetch('/api/storefront', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (data.cms) setCms(data.cms);
        if (Array.isArray(data.products)) setProducts(data.products);
        if (typeof data.dbUnavailable === 'boolean') setStoreUnavailable(data.dbUnavailable);
      } catch {
        // keep current state
      }
    };
    window.addEventListener('focus', refreshStorefront);
    return () => window.removeEventListener('focus', refreshStorefront);
  }, []);

  const featuredProducts = useMemo(() => {
    const active = products.filter(
      (p) =>
        p.featured &&
        (cms.featuredCollections.length === 0 || cms.featuredCollections.includes(p.collection)),
    );
    return active.length >= 3 ? active : products;
  }, [products, cms.featuredCollections]);

  const visibleCarouselProducts = useMemo(() => {
    if (featuredProducts.length === 0) return [];
    const count = Math.min(3, featuredProducts.length);
    const slice: Product[] = [];
    for (let i = 0; i < count; i++) {
      slice.push(featuredProducts[(carouselOffset + i) % featuredProducts.length]);
    }
    return slice;
  }, [featuredProducts, carouselOffset]);

  const maisons = useMemo(
    () => Array.from(new Set(products.map((p) => p.maison))).sort(),
    [products],
  );
  const availabilities = useMemo(
    () => Array.from(new Set(products.map((p) => p.availability))).sort(),
    [products],
  );
  const materialGroups = ['ALL', 'Gold', 'Emerald', 'Velvet', 'Crocodile', 'Platinum'];

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter === 'WISHLIST' && !wishlistIds.includes(p.id)) return false;
      if (
        categoryFilter !== 'ALL' &&
        categoryFilter !== 'DESIGNERS' &&
        categoryFilter !== 'WISHLIST' &&
        p.category !== categoryFilter
      ) {
        return false;
      }
      if (maisonFilter !== 'ALL' && p.maison !== maisonFilter) return false;
      if (availabilityFilter !== 'ALL' && p.availability !== availabilityFilter) return false;
      if (
        materialFilter !== 'ALL' &&
        !p.material.toLowerCase().includes(materialFilter.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [products, categoryFilter, maisonFilter, availabilityFilter, materialFilter, wishlistIds]);

  const handleHeroScroll = () => {
    const el = document.getElementById('aura-exclusives');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#0E0E0E] text-[#F5EFE6]">
      <Preloader />
      <StorefrontHeader
        announcementText={cms.announcementText}
        products={products}
        onSelectCategory={(cat) => setCategoryFilter(cat)}
        onSelectProduct={(p) => setSelectedProduct(p)}
      />

      <main>
        {/* 1. FULL-BLEED EDITORIAL HERO */}
        <section
          className="relative flex min-h-[92vh] items-center overflow-hidden pt-28 pb-16 lg:min-h-[94vh]"
        >
          {/* Parallax Editorial Photography */}
          <div
            ref={heroBgRef}
            className="pointer-events-none absolute inset-0 z-0 will-change-transform"
          >
            <Image
              src="/images/aura_hero_palace_couture_1796968920836.jpg"
              alt="AURA Haute Couture Winter Edit in a Parisian palace salon"
              fill
              priority
              sizes="100vw"
              referrerPolicy="no-referrer"
              className="object-cover object-[72%_center] lg:object-right"
            />
            {/* Measured Obsidian Scrim for seamless typography blend */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0E0E0E] via-[#0E0E0E]/82 to-transparent lg:via-[#0E0E0E]/68" />
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0E0E0E] to-transparent" />
          </div>

          {/* Left-Aligned Editorial Typography */}
          <div className="relative z-10 mx-auto w-full max-w-[1440px] px-6 lg:px-14">
            <div className="max-w-xl">
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="text-xs tracking-[0.34em] text-[#D4AF37] uppercase"
              >
                {cms.heroEyebrow}
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="font-editorial text-gold-shimmer text-balance mt-4 text-5xl font-light leading-[1.04] tracking-[0.11em] uppercase sm:text-6xl lg:text-[68px]"
              >
                {cms.heroHeadline}
              </motion.h1>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="mt-5 text-lg font-light tracking-[0.26em] text-[#F5EFE6]/90 uppercase sm:text-xl"
              >
                {cms.heroSubtitle}
              </motion.div>

              <motion.p
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, delay: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="mt-5 max-w-md text-sm font-light leading-relaxed text-[#A39E93]"
              >
                {cms.heroDescription}
              </motion.p>

              {/* Hero CTAs */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.75, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="mt-9 flex flex-wrap items-center gap-4"
              >
                <button
                  type="button"
                  onClick={handleHeroScroll}
                  className="bg-[#D4AF37] px-7 py-3.5 text-[11px] font-medium tracking-[0.18em] text-[#0E0E0E] uppercase whitespace-nowrap shrink-0 transition-all duration-300 hover:bg-[#e3c253] hover:shadow-[0_0_24px_rgba(212,175,55,0.3)]"
                >
                  {cms.heroPrimaryCta}
                </button>

                <button
                  type="button"
                  onClick={() => openSalon(undefined, 'booking')}
                  className="group relative inline-flex items-center gap-3 overflow-hidden border border-[#D4AF37]/65 px-7 py-3.5 text-[11px] tracking-[0.18em] text-[#D4AF37] uppercase whitespace-nowrap shrink-0 transition-colors duration-300 hover:text-[#0E0E0E]"
                >
                  <span className="absolute inset-0 -translate-x-full bg-[#D4AF37] transition-transform duration-300 ease-out group-hover:translate-x-0" />
                  <span className="relative z-10">{cms.heroSecondaryCta}</span>
                  <ArrowRight
                    className="relative z-10 h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1"
                    strokeWidth={1.5}
                  />
                </button>
              </motion.div>
            </div>
          </div>
        </section>

        {/* 2. CURATED EXCLUSIVES CAROUSEL */}
        <section
          id="aura-exclusives"
          className="relative border-t border-[#8C734B]/15 bg-[#0E0E0E] py-16 lg:py-24"
        >
          <div className="mx-auto max-w-[1440px] px-6 lg:px-14">
            {storeUnavailable && (
              <div className="mb-10 border border-[#D4AF37]/45 bg-[#1A1A1A] px-6 py-5 text-center">
                <div className="text-[10px] tracking-[0.26em] text-[#D4AF37] uppercase">
                  ATELIER VAULT NOTICE
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#F5EFE6]/85">
                  The AURA Vault catalog is temporarily unavailable while our database reconnects. Please check back shortly or contact our Private Salon Concierge.
                </p>
              </div>
            )}

            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-[11px] tracking-[0.26em] text-[#8C734B] uppercase">
                  SEASONAL CURATION
                </div>
                <h2 className="font-editorial mt-2 text-3xl font-light tracking-[0.12em] text-[#F5EFE6] uppercase sm:text-4xl">
                  CURATED EXCLUSIVES
                </h2>
              </div>

              {/* Circular Arrow Controls + Pagination Dots */}
              <div className="flex items-center gap-4">
                <div className="hidden items-center gap-2 sm:flex">
                  {featuredProducts.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setCarouselOffset(idx)}
                      aria-label={`View slide ${idx + 1}`}
                      className={`h-2 w-2 rounded-full transition-all ${
                        carouselOffset % featuredProducts.length === idx
                          ? 'bg-[#D4AF37] scale-110'
                          : 'border border-[#8C734B]/70 bg-transparent hover:border-[#D4AF37]'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCarouselOffset(
                        (prev) => (prev - 1 + featuredProducts.length) % featuredProducts.length,
                      )
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#8C734B]/45 bg-[#1A1A1A] text-[#F5EFE6] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
                    aria-label="Previous curated pieces"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.25} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCarouselOffset((prev) => (prev + 1) % featuredProducts.length)
                    }
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[#8C734B]/45 bg-[#1A1A1A] text-[#F5EFE6] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
                    aria-label="Next curated pieces"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={1.25} />
                  </button>
                </div>
              </div>
            </div>

            {/* 3-Column Luxury Carousel Cards (matching Design Guide hover state) */}
            <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
              {visibleCarouselProducts.map((item) => (
                <article
                  key={item.id}
                  onClick={() => setSelectedProduct(item)}
                  className="group relative flex cursor-pointer flex-col overflow-hidden border border-[#2A2A2A] bg-[#161616] transition-all duration-500 hover:border-[#D4AF37] hover:shadow-[0_0_32px_rgba(212,175,55,0.14)]"
                >
                  {/* Top Metadata Bar */}
                  <div className="flex items-start justify-between gap-4 px-6 pt-6">
                    <div className="min-w-0">
                      <h3 className="font-editorial truncate text-xl tracking-[0.12em] text-[#F5EFE6] uppercase">
                        {item.collection}
                      </h3>
                      <div className="mt-1.5 min-h-[24px]">
                        {item.badge ? (
                          <span className="inline-block border border-[#D4AF37]/60 px-2.5 py-0.5 text-[9px] tracking-[0.2em] text-[#D4AF37] uppercase">
                            {item.badge}
                          </span>
                        ) : (
                          <span className="text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                            {item.maison}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="font-luxury-mono shrink-0 text-sm text-[#D4AF37]">
                      {formatUsd(item.price)}
                    </div>
                  </div>

                  {/* Product Photography with 1.05x luxury zoom */}
                  <div className="relative mx-4 my-4 aspect-[4/3] overflow-hidden bg-[#121212]">
                    <Image
                      src={item.imageUrl}
                      alt={item.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      referrerPolicy="no-referrer"
                      className="object-cover transition-transform duration-[600ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                    />
                  </div>

                  {/* Piece Caption */}
                  <div className="px-6 pb-6">
                    <div className="font-editorial text-lg text-[#F5EFE6]">{item.name}</div>
                    <div className="mt-1 text-[11px] text-[#A39E93]">
                      {item.maison} · {item.editionLabel}
                    </div>
                  </div>

                  {/* Sliding Golden CTA Bar on Hover */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-full transition-transform duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:pointer-events-auto group-hover:translate-y-0">
                    <div className="bg-[#D4AF37] py-3.5 text-center text-[11px] font-medium tracking-[0.2em] text-[#0E0E0E] uppercase">
                      DISCOVER PIECE
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 3. COLLECTIONS & MINIMALIST HORIZONTAL CATALOG FILTER */}
        <section
          id="aura-collections"
          className="border-t border-[#8C734B]/15 bg-[#111111] py-16 lg:py-24"
        >
          <div className="mx-auto max-w-[1440px] px-6 lg:px-14">
            <div className="flex flex-col justify-between gap-6 border-b border-[#8C734B]/20 pb-8 lg:flex-row lg:items-end">
              <div>
                <div className="text-[11px] tracking-[0.26em] text-[#8C734B] uppercase">
                  THE COMPLETE VAULT
                </div>
                <h2 className="font-editorial mt-2 text-3xl font-light tracking-[0.12em] text-[#F5EFE6] uppercase sm:text-4xl">
                  MAISON COLLECTIONS
                </h2>
              </div>

              {/* Minimalist Horizontal Category Tabs */}
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    'ALL',
                    'HIGH JEWELRY',
                    'HAUTE COUTURE',
                    'LEATHER GOODS',
                    'HOROLOGY',
                    'AURA ARCHIVE',
                    'WISHLIST',
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`border px-3.5 py-2 text-[10px] tracking-[0.16em] uppercase whitespace-nowrap shrink-0 transition-colors ${
                      categoryFilter === cat
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#0E0E0E] font-medium'
                        : 'border-[#2A2A2A] bg-[#1A1A1A] text-[#A39E93] hover:border-[#8C734B] hover:text-[#F5EFE6]'
                    }`}
                  >
                    {cat === 'ALL'
                      ? 'All Pieces'
                      : cat === 'WISHLIST'
                        ? `Wishlist (${wishlistIds.length})`
                        : cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Secondary Filter Bar: Maison, Material, Availability */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2">
                  <span className="text-[10px] tracking-[0.16em] text-[#8C734B] uppercase">
                    Maison
                  </span>
                  <select
                    value={maisonFilter}
                    onChange={(e) => setMaisonFilter(e.target.value)}
                    className="border border-[#2A2A2A] bg-[#1A1A1A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="ALL">All Maisons</option>
                    {maisons.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2">
                  <span className="text-[10px] tracking-[0.16em] text-[#8C734B] uppercase">
                    Material
                  </span>
                  <select
                    value={materialFilter}
                    onChange={(e) => setMaterialFilter(e.target.value)}
                    className="border border-[#2A2A2A] bg-[#1A1A1A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                  >
                    {materialGroups.map((mat) => (
                      <option key={mat} value={mat}>
                        {mat === 'ALL' ? 'All Materials' : mat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2">
                  <span className="text-[10px] tracking-[0.16em] text-[#8C734B] uppercase">
                    Availability
                  </span>
                  <select
                    value={availabilityFilter}
                    onChange={(e) => setAvailabilityFilter(e.target.value)}
                    className="border border-[#2A2A2A] bg-[#1A1A1A] px-3 py-2 text-xs text-[#F5EFE6] focus:border-[#D4AF37] focus:outline-none"
                  >
                    <option value="ALL">All Allocations</option>
                    {availabilities.map((av) => (
                      <option key={av} value={av}>
                        {av}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex items-center gap-4 text-[11px] text-[#A39E93]">
                <span className="font-luxury-mono">
                  {filteredProducts.length}{' '}
                  {filteredProducts.length === 1 ? 'Piece' : 'Pieces'}
                </span>
                {(categoryFilter !== 'ALL' ||
                  maisonFilter !== 'ALL' ||
                  materialFilter !== 'ALL' ||
                  availabilityFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('ALL');
                      setMaisonFilter('ALL');
                      setMaterialFilter('ALL');
                      setAvailabilityFilter('ALL');
                    }}
                    className="text-[#D4AF37] underline underline-offset-4 hover:text-[#F5EFE6]"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            </div>

            {/* Catalog Grid */}
            <div className="mt-8 grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((product) => {
                const wishlisted = wishlistIds.includes(product.id);
                return (
                  <article
                    key={product.id}
                    className="group relative flex flex-col overflow-hidden border border-[#2A2A2A] bg-[#1A1A1A] transition-all duration-500 hover:border-[#D4AF37] hover:shadow-[0_0_28px_rgba(212,175,55,0.12)]"
                  >
                    <div
                      onClick={() => setSelectedProduct(product)}
                      className="relative aspect-[4/3] cursor-pointer overflow-hidden bg-[#121212]"
                    >
                      <Image
                        src={product.imageUrl}
                        alt={product.name}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        referrerPolicy="no-referrer"
                        className="object-cover transition-transform duration-[600ms] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                      />
                      {product.badge && (
                        <span className="absolute left-4 top-4 border border-[#D4AF37]/70 bg-[#0E0E0E]/85 px-2.5 py-1 text-[9px] tracking-[0.2em] text-[#D4AF37]">
                          {product.badge}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWishlist(product.id, product.name);
                        }}
                        aria-label={`Toggle wishlist for ${product.name}`}
                        className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center border border-[#8C734B]/40 bg-[#0E0E0E]/80 text-[#F5EFE6] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
                      >
                        <Heart
                          className="h-4 w-4"
                          strokeWidth={1.25}
                          fill={wishlisted ? '#D4AF37' : 'none'}
                        />
                      </button>

                      {/* Hover Quick View Slide Bar */}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:pointer-events-auto group-hover:translate-y-0">
                        <div className="bg-[#D4AF37] py-3 text-center text-[10px] font-medium tracking-[0.2em] text-[#0E0E0E] uppercase">
                          QUICK VIEW · INSPECT PROVENANCE
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-6">
                      <div className="flex items-center justify-between gap-2 text-[10px] tracking-[0.16em] text-[#8C734B] uppercase">
                        <span className="truncate">{product.maison}</span>
                        <span className="shrink-0">{product.availability}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedProduct(product)}
                        className="font-editorial mt-2 text-left text-2xl tracking-[0.04em] text-[#F5EFE6] transition-colors hover:text-[#D4AF37]"
                      >
                        {product.name}
                      </button>

                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#A39E93]">
                        {product.material}
                      </p>

                      <div className="mt-auto flex items-center justify-between border-t border-[#8C734B]/20 pt-4">
                        <span className="font-luxury-mono text-base text-[#D4AF37]">
                          {formatUsd(product.price)}
                        </span>
                        <Link
                          href={`/product/${product.slug}`}
                          className="text-[10px] tracking-[0.18em] text-[#F5EFE6]/80 uppercase transition-colors hover:text-[#D4AF37]"
                        >
                          VIEW DOSSIER →
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}

              {filteredProducts.length === 0 && (
                <div className="col-span-full border border-[#2A2A2A] bg-[#1A1A1A] py-16 text-center">
                  <p className="font-editorial text-2xl tracking-[0.1em] text-[#F5EFE6]">
                    NO PIECES MATCH YOUR SELECTION
                  </p>
                  <p className="mt-2 text-xs text-[#A39E93]">
                    Adjust your filters or consult our Private Salon Concierge for off-catalog vault requests.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 4. THE ATELIER CRAFTSMANSHIP STORY (Split-Screen Editorial) */}
        <section className="border-t border-[#8C734B]/15 bg-[#0E0E0E] py-16 lg:py-28">
          <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-stretch gap-10 px-6 lg:grid-cols-12 lg:gap-14 lg:px-14">
            <div className="relative min-h-[380px] overflow-hidden border border-[#8C734B]/30 lg:col-span-6 lg:min-h-[540px]">
              <Image
                src="/images/aura_atelier_craftsmanship_1796968897980.jpg"
                alt="Master Parisian jeweler hand-setting an octagonal Colombian emerald in 18k champagne gold"
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>

            <div className="flex flex-col justify-center lg:col-span-6">
              <div className="text-[11px] tracking-[0.26em] text-[#D4AF37] uppercase">
                SAVOIR-FAIRE & HERITAGE PROVENANCE
              </div>
              <h2 className="font-editorial mt-3 text-4xl font-light leading-tight tracking-[0.1em] text-[#F5EFE6] uppercase sm:text-5xl">
                THE ATELIER CRAFTSMANSHIP
              </h2>
              <p className="mt-6 text-sm leading-relaxed text-[#A39E93]">
                Every creation housed within AURA passes through generations of Parisian and Genevan mastery. From unheated Muzo Colombian emeralds set under 40× microscopes at Place Vendôme to hand-burnished Niloticus hides stitched on Faubourg Saint-Honoré, each piece carries an immutable cryptographic NFC passport.
              </p>

              {/* Quantitative Craftsmanship Proof Row */}
              <div className="mt-8 grid grid-cols-3 gap-6 border-y border-[#8C734B]/25 py-6">
                <div>
                  <div className="font-editorial text-3xl text-[#D4AF37] sm:text-4xl">640h</div>
                  <div className="mt-1 text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                    High Jewelry Craft
                  </div>
                </div>
                <div>
                  <div className="font-editorial text-3xl text-[#D4AF37] sm:text-4xl">100%</div>
                  <div className="mt-1 text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                    NFC Certified Origin
                  </div>
                </div>
                <div>
                  <div className="font-editorial text-3xl text-[#D4AF37] sm:text-4xl">4</div>
                  <div className="mt-1 text-[10px] tracking-[0.14em] text-[#A39E93] uppercase">
                    Global Private Salons
                  </div>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/verify"
                  className="inline-flex items-center gap-2.5 border border-[#D4AF37]/65 px-6 py-3.5 text-[11px] tracking-[0.18em] text-[#D4AF37] uppercase transition-colors hover:bg-[#D4AF37] hover:text-[#0E0E0E]"
                >
                  <ShieldCheck className="h-4 w-4" strokeWidth={1.25} />
                  <span>VERIFY AUTHENTICITY CERTIFICATE</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 5. AURA PRIVÉ MEMBERSHIP BANNER */}
        <section className="border-t border-[#8C734B]/20 bg-[#141414] py-20 lg:py-24">
          <div className="mx-auto max-w-4xl px-6 text-center">
            <div className="text-[11px] tracking-[0.3em] text-[#D4AF37] uppercase">
              BY INVITATION & PRIVATE APPLICATION
            </div>
            <h2 className="font-editorial mt-3 text-4xl font-light tracking-[0.12em] text-[#F5EFE6] uppercase sm:text-5xl">
              AURA PRIVÉ MEMBERSHIP
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-[#A39E93]">
              Unlock private vault previews 72 hours ahead of public seasonal edits, dedicated Place Vendôme personal stylists, armored white-glove courier service worldwide, and direct access to our AI Styling Concierge.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                onClick={openMembership}
                className="bg-[#D4AF37] px-8 py-3.5 text-[11px] font-medium tracking-[0.2em] text-[#0E0E0E] uppercase transition-colors hover:bg-[#e1be4c]"
              >
                ENTER AURA PRIVÉ
              </button>
              <button
                type="button"
                onClick={() => openSalon(undefined, 'concierge')}
                className="inline-flex items-center gap-2 border border-[#8C734B]/60 px-7 py-3.5 text-[11px] tracking-[0.18em] text-[#F5EFE6] uppercase transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#D4AF37]" strokeWidth={1.25} />
                <span>CONSULT AI STYLING CONCIERGE</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* EDITORIAL FOOTER */}
      <footer className="border-t border-[#8C734B]/25 bg-[#0A0A0A] py-14 text-xs text-[#A39E93]">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-10 px-6 md:grid-cols-4 lg:px-14">
          <div>
            <div className="font-editorial text-2xl tracking-[0.24em] text-[#D4AF37]">AURA</div>
            <div className="mt-1 text-[9px] tracking-[0.3em] text-[#8C734B] uppercase">
              LUXURY PLATFORM
            </div>
            <p className="mt-4 max-w-xs text-xs leading-relaxed text-[#A39E93]">
              12 Place Vendôme, Paris · Via Montenapoleone, Milan · Mayfair, London · Fifth Avenue, New York.
            </p>
          </div>

          <div>
            <div className="text-[10px] tracking-[0.2em] text-[#F5EFE6] uppercase">Collections</div>
            <ul className="mt-4 space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('HIGH JEWELRY');
                    document.getElementById('aura-collections')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="hover:text-[#D4AF37]"
                >
                  High Jewelry
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('HAUTE COUTURE');
                    document.getElementById('aura-collections')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="hover:text-[#D4AF37]"
                >
                  Haute Couture
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('LEATHER GOODS');
                    document.getElementById('aura-collections')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="hover:text-[#D4AF37]"
                >
                  Exotic Leather Goods
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('AURA ARCHIVE');
                    document.getElementById('aura-collections')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="hover:text-[#D4AF37]"
                >
                  Maison Archives
                </button>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-[10px] tracking-[0.2em] text-[#F5EFE6] uppercase">
              Client Services
            </div>
            <ul className="mt-4 space-y-2.5">
              <li>
                <button
                  type="button"
                  onClick={() => openSalon(undefined, 'booking')}
                  className="hover:text-[#D4AF37]"
                >
                  Book Private Salon
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => openSalon(undefined, 'concierge')}
                  className="hover:text-[#D4AF37]"
                >
                  AI Styling Concierge
                </button>
              </li>
              <li>
                <Link href="/verify" className="hover:text-[#D4AF37]">
                  Authenticity Verification Portal
                </Link>
              </li>
              <li>
                <button type="button" onClick={openMembership} className="hover:text-[#D4AF37]">
                  Aura Privé Membership
                </button>
              </li>
            </ul>
          </div>

          <div>
            <div className="text-[10px] tracking-[0.2em] text-[#F5EFE6] uppercase">
              Maison Governance
            </div>
            <ul className="mt-4 space-y-2.5">
              <li>
                <Link href="/admin" className="hover:text-[#D4AF37]">
                  Executive Admin Command Center
                </Link>
              </li>
              <li>
                <Link href="/admin/security" className="hover:text-[#D4AF37]">
                  Immutable Security Audit Ledger
                </Link>
              </li>
              <li>
                <Link href="/verify" className="hover:text-[#D4AF37]">
                  NFC Provenance Registry
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-12 flex max-w-[1440px] flex-col items-center justify-between gap-4 border-t border-[#8C734B]/15 px-6 pt-8 text-[11px] text-[#8C734B] sm:flex-row lg:px-14">
          <span>© 2026 AURA Luxury Platform. All rights reserved.</span>
          <span>Insured Worldwide Atelier Delivery · Place Vendôme, Paris</span>
        </div>
      </footer>

      {/* Modals & Slide-Over Drawers */}
      <LuxuryBagDrawer />
      <PrivateSalonModal />
      <MembershipModal />
      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
}
