'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion } from 'motion/react';
import {
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useAura } from './AuraProvider';
import { formatUsd } from '../lib/utils';
import type { Product } from '../src/types/aura';

interface StorefrontHeaderProps {
  announcementText: string;
  products: Product[];
  onSelectCategory?: (category: string) => void;
  onSelectProduct?: (product: Product) => void;
}

const NAV_ITEMS = [
  { label: 'NEW ARRIVALS', category: 'ALL' },
  { label: 'DESIGNERS', category: 'DESIGNERS' },
  { label: 'HAUTE COUTURE', category: 'HAUTE COUTURE' },
  { label: 'HIGH JEWELRY', category: 'HIGH JEWELRY' },
  { label: 'LEATHER GOODS', category: 'LEATHER GOODS' },
  { label: 'AURA ARCHIVE', category: 'AURA ARCHIVE' },
];

export function StorefrontHeader({
  announcementText,
  products,
  onSelectCategory,
  onSelectProduct,
}: StorefrontHeaderProps) {
  const {
    cartCount,
    wishlistIds,
    openBag,
    openSalon,
    isSearchOpen,
    openSearch,
    closeSearch,
    openMembership,
    memberProfile,
  } = useAura();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 4);
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.maison.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.certificateId.toLowerCase().includes(q),
    );
  }, [products, searchQuery]);

  const handleNavClick = (category: string) => {
    setMobileMenuOpen(false);
    if (onSelectCategory) {
      onSelectCategory(category);
      const el = document.getElementById('aura-collections');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
          scrolled
            ? 'border-b border-[#8C734B]/30 bg-[#0E0E0E]/85 backdrop-blur-md'
            : 'border-b border-[#8C734B]/20 bg-[#0E0E0E]/95'
        }`}
      >
        {/* Top Announcement Micro-Bar — collapses smoothly on scroll to respect 15% mobile sticky cap */}
        <div
          className={`overflow-hidden border-b border-[#8C734B]/20 bg-[#0B0B0B] transition-all duration-300 ${
            scrolled ? 'max-h-0 border-b-0 opacity-0' : 'max-h-9 opacity-100'
          }`}
        >
          <div className="mx-auto flex max-w-[1440px] items-center justify-center px-4 py-2 text-center text-[10px] tracking-[0.22em] text-[#A39E93] sm:text-[11px]">
            <span className="truncate">{announcementText}</span>
          </div>
        </div>

        {/* Main Navigation Bar */}
        <div
          className={`mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 transition-all duration-300 lg:px-10 ${
            scrolled ? 'h-16' : 'h-20'
          }`}
        >
          {/* Left: Brand Monogram */}
          <Link
            href="/"
            className="flex shrink-0 flex-col border-r border-[#8C734B]/25 pr-5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D4AF37]"
          >
            <span className="font-editorial text-2xl tracking-[0.22em] text-[#D4AF37] sm:text-[28px] leading-none">
              AURA
            </span>
            <span className="mt-1 text-[8px] tracking-[0.3em] text-[#A39E93] whitespace-nowrap">
              LUXURY PLATFORM
            </span>
          </Link>

          {/* Center: Editorial Navigation Links */}
          <nav
            aria-label="Primary Collections"
            className="hidden xl:flex items-center gap-6 text-[11px] font-normal tracking-[0.14em] text-[#F5EFE6]/85"
          >
            {NAV_ITEMS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNavClick(item.category)}
                className="relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#D4AF37] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[1px] after:origin-left after:scale-x-0 after:bg-[#D4AF37] after:transition-transform after:duration-300 hover:after:scale-x-100"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => openSalon(undefined, 'booking')}
              className="relative py-1 whitespace-nowrap shrink-0 transition-colors hover:text-[#D4AF37] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[1px] after:origin-left after:scale-x-0 after:bg-[#D4AF37] after:transition-transform after:duration-300 hover:after:scale-x-100"
            >
              CONCIERGE
            </button>
          </nav>

          {/* Right: Utility Actions */}
          <div className="flex items-center gap-4 sm:gap-5 text-[11px] tracking-[0.14em] text-[#F5EFE6]/85 shrink-0">
            <button
              type="button"
              onClick={openSearch}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:text-[#D4AF37]"
              aria-label="Search collections"
            >
              <Search className="h-3.5 w-3.5" strokeWidth={1.25} />
              <span className="hidden md:inline">SEARCH</span>
            </button>

            <button
              type="button"
              onClick={openMembership}
              className="hidden sm:flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:text-[#D4AF37]"
            >
              <User className="h-3.5 w-3.5" strokeWidth={1.25} />
              <span>{memberProfile ? 'PRIVÉ' : 'MEMBERSHIP'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('WISHLIST')}
              className="hidden md:flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors hover:text-[#D4AF37]"
              aria-label="Wishlist"
            >
              <Heart className="h-3.5 w-3.5" strokeWidth={1.25} />
              <span>
                WISHLIST{wishlistIds.length > 0 ? ` (${wishlistIds.length})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={openBag}
              className="flex items-center gap-1.5 whitespace-nowrap shrink-0 text-[#F5EFE6] transition-colors hover:text-[#D4AF37]"
              aria-label="Open Luxury Bag"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-[#D4AF37]" strokeWidth={1.25} />
              <span className="font-luxury-mono text-[11px]">BAG ({cartCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="xl:hidden p-1.5 text-[#F5EFE6] hover:text-[#D4AF37]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" strokeWidth={1.25} />
            </button>
          </div>
        </div>
      </header>

      {/* Slide-Down Editorial Search Overlay */}
      <AnimatePresence>
        {isSearchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm"
            onClick={closeSearch}
          >
            <motion.div
              initial={{ y: -40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -40, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="border-b border-[#8C734B]/30 bg-[#141414] px-6 py-8 lg:px-12"
            >
              <div className="mx-auto max-w-5xl">
                <div className="flex items-center justify-between border-b border-[#8C734B]/40 pb-4">
                  <div className="flex flex-1 items-center gap-4">
                    <Search className="h-5 w-5 text-[#D4AF37]" strokeWidth={1.25} />
                    <input
                      type="text"
                      autoFocus
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search pieces, maisons, materials, or AURA-CERT ID..."
                      className="w-full bg-transparent text-base text-[#F5EFE6] placeholder-[#A39E93]/70 focus:outline-none sm:text-lg"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={closeSearch}
                    className="ml-4 p-2 text-[#A39E93] hover:text-[#F5EFE6]"
                    aria-label="Close search"
                  >
                    <X className="h-5 w-5" strokeWidth={1.25} />
                  </button>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {searchResults.slice(0, 4).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        closeSearch();
                        if (onSelectProduct) onSelectProduct(item);
                      }}
                      className="group flex items-center gap-3.5 border border-[#2A2A2A] bg-[#1A1A1A] p-3 text-left transition-colors hover:border-[#D4AF37]/60"
                    >
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden bg-[#121212]">
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          fill
                          sizes="64px"
                          referrerPolicy="no-referrer"
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[10px] tracking-[0.14em] text-[#8C734B] uppercase">
                          {item.maison}
                        </div>
                        <div className="truncate font-editorial text-base text-[#F5EFE6]">
                          {item.name}
                        </div>
                        <div className="font-luxury-mono mt-0.5 text-xs text-[#D4AF37]">
                          {formatUsd(item.price)}
                        </div>
                      </div>
                    </button>
                  ))}
                  {searchResults.length === 0 && (
                    <div className="col-span-full py-6 text-center text-sm text-[#A39E93]">
                      No archival or winter edit pieces match &ldquo;{searchQuery}&rdquo;.
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-sm xl:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="ml-auto flex h-full w-full max-w-xs flex-col border-l border-[#8C734B]/30 bg-[#141414] p-6"
            >
              <div className="flex items-center justify-between border-b border-[#8C734B]/20 pb-4">
                <span className="font-editorial text-2xl tracking-[0.22em] text-[#D4AF37]">
                  AURA
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 text-[#A39E93] hover:text-[#F5EFE6]"
                  aria-label="Close navigation menu"
                >
                  <X className="h-5 w-5" strokeWidth={1.25} />
                </button>
              </div>
              <div className="mt-6 flex flex-col gap-4">
                {NAV_ITEMS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleNavClick(item.category)}
                    className="py-2 text-left text-xs tracking-[0.18em] text-[#F5EFE6] transition-colors hover:text-[#D4AF37]"
                  >
                    {item.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openSalon(undefined, 'booking');
                  }}
                  className="py-2 text-left text-xs tracking-[0.18em] text-[#D4AF37]"
                >
                  PRIVATE SALON CONCIERGE
                </button>
              </div>
              <div className="mt-auto space-y-3 border-t border-[#8C734B]/20 pt-5 text-xs tracking-[0.14em]">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openMembership();
                  }}
                  className="flex w-full items-center gap-2 py-2 text-[#F5EFE6] hover:text-[#D4AF37]"
                >
                  <User className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.25} />
                  <span>AURA PRIVÉ MEMBERSHIP</span>
                </button>
                <Link
                  href="/verify"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 py-2 text-[#A39E93] hover:text-[#D4AF37]"
                >
                  <ShieldCheck className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.25} />
                  <span>VERIFY CERTIFICATE</span>
                </Link>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
