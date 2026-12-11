import React from 'react';
import { desc, eq } from 'drizzle-orm';
import { db } from '../src/db/index.ts';
import { cmsSettings, products } from '../src/db/schema.ts';
import { ensureSeedData } from '../src/db/seed.ts';
import { StorefrontHome } from '../components/StorefrontHome';
import type { CmsSettings, Product } from '../src/types/aura';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  await ensureSeedData();
  const [cmsRows, productRows] = await Promise.all([
    db.select().from(cmsSettings).where(eq(cmsSettings.key, 'homepage_hero')).limit(1),
    db.select().from(products).orderBy(desc(products.createdAt)),
  ]);

  const initialCms: CmsSettings = cmsRows[0]
    ? {
        heroEyebrow: cmsRows[0].heroEyebrow,
        heroHeadline: cmsRows[0].heroHeadline,
        heroSubtitle: cmsRows[0].heroSubtitle,
        heroDescription: cmsRows[0].heroDescription,
        heroPrimaryCta: cmsRows[0].heroPrimaryCta,
        heroSecondaryCta: cmsRows[0].heroSecondaryCta,
        featuredCollections: JSON.parse(cmsRows[0].featuredCollectionsJson) as string[],
        announcementText: cmsRows[0].announcementText,
      }
    : {
        heroEyebrow: 'AURA',
        heroHeadline: 'DEFINING EXTRAORDINARY',
        heroSubtitle: 'THE WINTER EDIT',
        heroDescription:
          "Bespoke collections from the world's most venerable luxury houses, curated exclusively for Aura members.",
        heroPrimaryCta: 'DISCOVER THE EDIT',
        heroSecondaryCta: 'EXPLORE PRIVATE SALON',
        featuredCollections: ['Curated Exclusives', 'High Jewelry', 'Maison Archives', 'New Arrivals'],
        announcementText: 'AURA PRIVÉ  •  BESPOKE GLOBAL CONCIERGE  •  WORLDWIDE ATELIER DELIVERY',
      };

  const initialProducts: Product[] = productRows.map((p) => ({
    ...p,
    createdAt: p.createdAt.toISOString(),
    gallery: (() => {
      try {
        return JSON.parse(p.galleryUrls) as string[];
      } catch {
        return [p.imageUrl];
      }
    })(),
  }));

  return <StorefrontHome initialCms={initialCms} initialProducts={initialProducts} />;
}
