import { NextResponse } from 'next/server';
import { ilike } from 'drizzle-orm';
import { DatabaseUnavailableError, db } from '../../../src/db/index.ts';
import { products } from '../../../src/db/schema.ts';
import { sanitizeText } from '../../../src/lib/security.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const rawCert = searchParams.get('cert') || '';
    const cert = sanitizeText(rawCert, 48).toUpperCase();

    if (!cert) {
      const sampleRows = await db
        .select({
          certificateId: products.certificateId,
          name: products.name,
          maison: products.maison,
          category: products.category,
        })
        .from(products)
        .limit(6);
      return NextResponse.json({ verified: false, samples: sampleRows });
    }

    const found = await db
      .select()
      .from(products)
      .where(ilike(products.certificateId, cert))
      .limit(1);

    if (!found[0]) {
      return NextResponse.json(
        {
          verified: false,
          error: `Certificate "${cert}" was not located in the AURA Provenance Registry.`,
        },
        { status: 404 },
      );
    }

    const p = found[0];
    return NextResponse.json({
      verified: true,
      certificate: {
        certificateId: p.certificateId,
        nfcHash: p.nfcHash,
        status: 'AUTHENTICATED — MAISON ORIGIN VERIFIED',
        name: p.name,
        maison: p.maison,
        category: p.category,
        material: p.material,
        editionLabel: p.editionLabel,
        provenance: p.provenance,
        artisanName: p.artisanName,
        originAtelier: p.originAtelier,
        craftingHours: p.craftingHours,
        imageUrl: p.imageUrl,
        registeredAt: p.createdAt,
      },
    });
  } catch (error) {
    console.error('Certificate verification failed:', error);
    const status = error instanceof DatabaseUnavailableError ? 503 : 503;
    return NextResponse.json(
      {
        verified: false,
        dbUnavailable: true,
        error: 'The AURA Provenance Registry is temporarily unavailable. Please try again shortly.',
      },
      { status },
    );
  }
}
