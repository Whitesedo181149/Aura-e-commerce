import React from 'react';
import { desc, ilike } from 'drizzle-orm';
import { db } from '../../src/db/index.ts';
import { products } from '../../src/db/schema.ts';
import { sanitizeText } from '../../src/lib/security.ts';
import { VerifyPortalClient, type VerifiedCertificate } from '../../components/VerifyPortalClient';

export const dynamic = 'force-dynamic';

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ cert?: string }>;
}) {
  const params = await searchParams;
  const initialCert = sanitizeText(params.cert || '', 48).toUpperCase();

  let rows: Array<{
    certificateId: string;
    name: string;
    maison: string;
    category: string;
  }> = [];
  let initialResult: VerifiedCertificate | null = null;
  let initialError: string | null = null;

  try {
    const [sampleRows, foundRows] = await Promise.all([
      db
        .select({
          certificateId: products.certificateId,
          name: products.name,
          maison: products.maison,
          category: products.category,
        })
        .from(products)
        .orderBy(desc(products.createdAt))
        .limit(6),
      initialCert
        ? db.select().from(products).where(ilike(products.certificateId, initialCert)).limit(1)
        : Promise.resolve([]),
    ]);

    rows = sampleRows;

    if (initialCert) {
      if (foundRows[0]) {
        const p = foundRows[0];
        initialResult = {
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
          registeredAt: p.createdAt.toISOString(),
        };
      } else {
        initialError = `Certificate "${initialCert}" was not located in the AURA Provenance Registry.`;
      }
    }
  } catch (error) {
    console.warn(
      '[AURA VerifyPage] Database unreachable:',
      error instanceof Error ? error.message : String(error),
    );
    initialError =
      'The AURA Provenance Registry is temporarily unavailable. Please try again shortly.';
  }

  return (
    <VerifyPortalClient
      initialCert={initialCert}
      initialResult={initialResult}
      initialError={initialError}
      samples={rows}
    />
  );
}
