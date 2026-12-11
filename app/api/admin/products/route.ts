import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { products } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { requireAdmin, writeAuditLog } from '../../../../src/lib/auth-server.ts';
import {
  generateCertificateId,
  generateNfcHash,
  productSchema,
  sanitizeSafeImageUrl,
  sanitizeText,
} from '../../../../src/lib/security.ts';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) +
    '-' +
    Math.floor(100 + Math.random() * 900)
  );
}

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const auth = await requireAdmin(req, 'manage_products');
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid piece specifications.', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const certificateId = generateCertificateId();
    const nfcHash = generateNfcHash(certificateId);
    const safeImg = sanitizeSafeImageUrl(d.imageUrl);

    const created = await db
      .insert(products)
      .values({
        slug: slugify(d.name),
        name: sanitizeText(d.name, 120),
        maison: sanitizeText(d.maison, 80),
        category: d.category,
        collection: d.collection,
        material: sanitizeText(d.material, 120),
        price: d.price,
        stock: d.stock,
        editionLabel: sanitizeText(d.editionLabel, 60),
        badge: d.badge ?? null,
        availability: d.availability,
        certificateId,
        nfcHash,
        provenance: sanitizeText(d.provenance, 300),
        artisanName: sanitizeText(d.artisanName, 80),
        originAtelier: sanitizeText(d.originAtelier, 100),
        craftingHours: d.craftingHours,
        description: sanitizeText(d.description, 1200),
        craftsmanshipDetails: sanitizeText(d.craftsmanshipDetails, 1200),
        sizingDetails: sanitizeText(d.sizingDetails, 800),
        deliveryDetails: sanitizeText(d.deliveryDetails, 800),
        imageUrl: safeImg,
        galleryUrls: JSON.stringify([safeImg]),
        featured: d.featured,
      })
      .returning();

    await writeAuditLog({
      actorEmail: auth.ctx.email,
      actorRole: auth.ctx.role,
      action: 'CATALOG_PIECE_CREATED',
      targetResource: `/api/admin/products/${created[0].id}`,
      details: `Created "${created[0].name}" ($${created[0].price.toLocaleString()}) with certificate ${certificateId}.`,
      ipDeviceTag: auth.ctx.ipDeviceTag,
      status: 'VERIFIED',
    });

    return NextResponse.json({ product: created[0] }, { status: 201 });
  } catch (error) {
    console.error('Create product failed:', error);
    return NextResponse.json({ error: 'Unable to register new atelier piece.' }, { status: 500 });
  }
}

const patchProductSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(2).max(120).optional(),
  maison: z.string().min(2).max(80).optional(),
  price: z.number().int().min(500).max(50000000).optional(),
  stock: z.number().int().min(0).max(500).optional(),
  badge: z.enum(['NEW SEASON', 'ARCHIVE']).nullable().optional(),
  availability: z.enum(['In Atelier', 'Made to Order', 'Private Vault']).optional(),
  imageUrl: z.string().min(1).max(500).optional(),
  featured: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  try {
    await ensureSeedData();
    const auth = await requireAdmin(req, 'manage_products');
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json();
    const parsed = patchProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid product update payload.' }, { status: 400 });
    }

    const { id, ...fields } = parsed.data;
    const updateData: Record<string, unknown> = {};
    if (fields.name !== undefined) updateData['name'] = sanitizeText(fields.name, 120);
    if (fields.maison !== undefined) updateData['maison'] = sanitizeText(fields.maison, 80);
    if (fields.price !== undefined) updateData['price'] = fields.price;
    if (fields.stock !== undefined) updateData['stock'] = fields.stock;
    if (fields.badge !== undefined) updateData['badge'] = fields.badge;
    if (fields.availability !== undefined) updateData['availability'] = fields.availability;
    if (fields.featured !== undefined) updateData['featured'] = fields.featured;
    if (fields.imageUrl !== undefined) {
      const safeImg = sanitizeSafeImageUrl(fields.imageUrl);
      updateData['imageUrl'] = safeImg;
    }

    const updated = await db
      .update(products)
      .set(updateData)
      .where(eq(products.id, id))
      .returning();

    if (!updated[0]) {
      return NextResponse.json({ error: 'Piece not found.' }, { status: 404 });
    }

    await writeAuditLog({
      actorEmail: auth.ctx.email,
      actorRole: auth.ctx.role,
      action: 'CATALOG_PIECE_UPDATED',
      targetResource: `/api/admin/products/${id}`,
      details: `Updated "${updated[0].name}" (Price: $${updated[0].price.toLocaleString()}, Stock: ${updated[0].stock}, Badge: ${updated[0].badge ?? 'None'}).`,
      ipDeviceTag: auth.ctx.ipDeviceTag,
      status: 'VERIFIED',
    });

    return NextResponse.json({ product: updated[0] });
  } catch (error) {
    console.error('Update product failed:', error);
    return NextResponse.json({ error: 'Unable to update piece.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await ensureSeedData();
    const auth = await requireAdmin(req, 'delete_products');
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Invalid piece ID.' }, { status: 400 });
    }

    const deleted = await db.delete(products).where(eq(products.id, id)).returning();
    if (!deleted[0]) {
      return NextResponse.json({ error: 'Piece not found.' }, { status: 404 });
    }

    await writeAuditLog({
      actorEmail: auth.ctx.email,
      actorRole: auth.ctx.role,
      action: 'CATALOG_PIECE_REMOVED',
      targetResource: `/api/admin/products/${id}`,
      details: `Removed "${deleted[0].name}" (${deleted[0].certificateId}) from active catalog.`,
      ipDeviceTag: auth.ctx.ipDeviceTag,
      status: 'ELEVATED',
    });

    return NextResponse.json({ deletedId: id });
  } catch (error) {
    console.error('Delete product failed:', error);
    return NextResponse.json({ error: 'Unable to remove piece.' }, { status: 500 });
  }
}
