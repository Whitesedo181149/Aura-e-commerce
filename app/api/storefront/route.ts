import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '../../../src/db/index.ts';
import { cmsSettings, products } from '../../../src/db/schema.ts';

export const dynamic = 'force-dynamic';

const DEFAULT_CMS = {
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

export async function GET() {
  try {
    const [cmsRows, productRows] = await Promise.all([
      db.select().from(cmsSettings).where(eq(cmsSettings.key, 'homepage_hero')).limit(1),
      db.select().from(products).orderBy(desc(products.createdAt)),
    ]);

    const cms = cmsRows[0]
      ? {
          ...cmsRows[0],
          featuredCollections: (() => {
            try {
              return JSON.parse(cmsRows[0].featuredCollectionsJson) as string[];
            } catch {
              return DEFAULT_CMS.featuredCollections;
            }
          })(),
        }
      : DEFAULT_CMS;

    const parsedProducts = productRows.map((p) => ({
      ...p,
      gallery: (() => {
        try {
          return JSON.parse(p.galleryUrls) as string[];
        } catch {
          return [p.imageUrl];
        }
      })(),
    }));

    return NextResponse.json({ cms, products: parsedProducts, dbUnavailable: false });
  } catch (error) {
    console.warn(
      'Storefront GET failed (serving fallback):',
      error instanceof Error ? error.message : String(error),
    );
    return NextResponse.json({
      cms: DEFAULT_CMS,
      products: [],
      dbUnavailable: true,
      message: 'Store catalog is temporarily unavailable.',
    });
  }
}
