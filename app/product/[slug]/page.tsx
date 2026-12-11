import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { desc, eq } from 'drizzle-orm';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { db } from '../../../src/db/index.ts';
import { cmsSettings, products } from '../../../src/db/schema.ts';
import { StorefrontHeader } from '../../../components/StorefrontHeader';
import { ProductDetailView } from '../../../components/ProductDetailModal';
import { LuxuryBagDrawer } from '../../../components/LuxuryBagDrawer';
import { PrivateSalonModal } from '../../../components/PrivateSalonModal';
import { MembershipModal } from '../../../components/MembershipModal';
import type { Product } from '../../../src/types/aura';

export const dynamic = 'force-dynamic';

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let foundProduct: Product | null = null;
  let mappedAll: Product[] = [];
  let announcementText =
    'AURA PRIVÉ  •  BESPOKE GLOBAL CONCIERGE  •  WORLDWIDE ATELIER DELIVERY';
  let dbUnavailable = false;

  try {
    const [foundRows, allProducts, cmsRows] = await Promise.all([
      db.select().from(products).where(eq(products.slug, slug)).limit(1),
      db.select().from(products).orderBy(desc(products.createdAt)),
      db.select().from(cmsSettings).where(eq(cmsSettings.key, 'homepage_hero')).limit(1),
    ]);

    const mapProduct = (p: (typeof allProducts)[number]): Product => ({
      ...p,
      createdAt: p.createdAt.toISOString(),
      gallery: (() => {
        try {
          return JSON.parse(p.galleryUrls) as string[];
        } catch {
          return [p.imageUrl];
        }
      })(),
    });

    if (foundRows[0]) {
      foundProduct = mapProduct(foundRows[0]);
    }
    mappedAll = allProducts.map(mapProduct);
    if (cmsRows[0]?.announcementText) {
      announcementText = cmsRows[0].announcementText;
    }
  } catch (error) {
    console.warn(
      '[AURA ProductDetailPage] Database unreachable:',
      error instanceof Error ? error.message : String(error),
    );
    dbUnavailable = true;
  }

  if (dbUnavailable) {
    return (
      <div className="min-h-screen bg-[#0E0E0E] text-[#F5EFE6]">
        <StorefrontHeader announcementText={announcementText} products={[]} />
        <main className="mx-auto flex max-w-2xl flex-col items-center px-6 pt-40 pb-24 text-center">
          <div className="flex h-12 w-12 items-center justify-center border border-[#D4AF37]/50 bg-[#1A1A1A] text-[#D4AF37]">
            <ShieldAlert className="h-5 w-5" strokeWidth={1.25} />
          </div>
          <div className="mt-6 text-[10px] tracking-[0.28em] text-[#8C734B] uppercase">
            ATELIER ARCHIVE NOTICE
          </div>
          <h1 className="font-editorial mt-3 text-3xl font-light tracking-[0.12em] uppercase sm:text-4xl">
            STORE TEMPORARILY UNAVAILABLE
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#A39E93]">
            Our digital vault is momentarily unreachable. Please return shortly to view this bespoke piece dossier.
          </p>
          <Link
            href="/"
            className="mt-8 inline-flex items-center gap-2 border border-[#D4AF37]/60 px-6 py-3 text-[11px] tracking-[0.18em] text-[#D4AF37] uppercase transition-colors hover:bg-[#D4AF37] hover:text-[#0E0E0E]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.25} />
            <span>Return to Storefront</span>
          </Link>
        </main>
      </div>
    );
  }

  if (!foundProduct) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#0E0E0E] text-[#F5EFE6]">
      <StorefrontHeader announcementText={announcementText} products={mappedAll} />
      <div className="mx-auto max-w-[1360px] px-6 pt-32 lg:px-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[11px] tracking-[0.18em] text-[#A39E93] uppercase transition-colors hover:text-[#D4AF37]"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.25} />
          <span>Back to Aura Collections</span>
        </Link>
      </div>
      <ProductDetailView product={foundProduct} standalone />
      <LuxuryBagDrawer />
      <PrivateSalonModal />
      <MembershipModal />
    </div>
  );
}
