import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { desc, eq } from 'drizzle-orm';
import { ArrowLeft } from 'lucide-react';
import { db } from '../../../src/db/index.ts';
import { cmsSettings, products } from '../../../src/db/schema.ts';
import { ensureSeedData } from '../../../src/db/seed.ts';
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
  await ensureSeedData();
  const { slug } = await params;

  const [foundRows, allProducts, cmsRows] = await Promise.all([
    db.select().from(products).where(eq(products.slug, slug)).limit(1),
    db.select().from(products).orderBy(desc(products.createdAt)),
    db.select().from(cmsSettings).where(eq(cmsSettings.key, 'homepage_hero')).limit(1),
  ]);

  if (!foundRows[0]) {
    notFound();
  }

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

  const product = mapProduct(foundRows[0]);
  const mappedAll = allProducts.map(mapProduct);
  const announcementText =
    cmsRows[0]?.announcementText ??
    'AURA PRIVÉ  •  BESPOKE GLOBAL CONCIERGE  •  WORLDWIDE ATELIER DELIVERY';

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
      <ProductDetailView product={product} standalone />
      <LuxuryBagDrawer />
      <PrivateSalonModal />
      <MembershipModal />
    </div>
  );
}
