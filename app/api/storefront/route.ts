import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { db } from '../../../src/db/index.ts';
import { cmsSettings, products } from '../../../src/db/schema.ts';
import { ensureSeedData } from '../../../src/db/seed.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await ensureSeedData();
    const [cmsRows, productRows] = await Promise.all([
      db.select().from(cmsSettings).where(eq(cmsSettings.key, 'homepage_hero')).limit(1),
      db.select().from(products).orderBy(desc(products.createdAt)),
    ]);

    const cms = cmsRows[0]
      ? {
          ...cmsRows[0],
          featuredCollections: JSON.parse(cmsRows[0].featuredCollectionsJson) as string[],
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

    return NextResponse.json({ cms, products: parsedProducts });
  } catch (error) {
    console.error('Storefront GET failed:', error);
    return NextResponse.json(
      { error: 'Unable to retrieve the AURA catalog at this time.' },
      { status: 500 },
    );
  }
}
