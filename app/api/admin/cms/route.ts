import { NextResponse } from 'next/server';
import { db } from '../../../../src/db/index.ts';
import { cmsSettings } from '../../../../src/db/schema.ts';
import { requireAdmin, writeAuditLog } from '../../../../src/lib/auth-server.ts';
import { cmsUpdateSchema, sanitizeText } from '../../../../src/lib/security.ts';

export const dynamic = 'force-dynamic';

export async function PATCH(req: Request) {
  try {
    const auth = await requireAdmin(req, 'manage_cms');
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json();
    const parsed = cmsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid homepage CMS values.' }, { status: 400 });
    }

    const d = parsed.data;
    const values = {
      heroEyebrow: sanitizeText(d.heroEyebrow, 60),
      heroHeadline: sanitizeText(d.heroHeadline, 100),
      heroSubtitle: sanitizeText(d.heroSubtitle, 80),
      heroDescription: sanitizeText(d.heroDescription, 400),
      heroPrimaryCta: sanitizeText(d.heroPrimaryCta, 40),
      heroSecondaryCta: sanitizeText(d.heroSecondaryCta, 50),
      announcementText: sanitizeText(d.announcementText, 200),
      featuredCollectionsJson: JSON.stringify(d.featuredCollections.map((c) => sanitizeText(c, 60))),
      updatedAt: new Date(),
    };

    const updated = await db
      .insert(cmsSettings)
      .values({
        key: 'homepage_hero',
        ...values,
      })
      .onConflictDoUpdate({
        target: cmsSettings.key,
        set: values,
      })
      .returning();

    await writeAuditLog({
      actorEmail: auth.ctx.email,
      actorRole: auth.ctx.role,
      action: 'CMS_HOMEPAGE_PUBLISHED',
      targetResource: '/api/admin/cms/homepage_hero',
      details: `Published live Hero Headline "${d.heroHeadline}" and Seasonal Edit "${d.heroSubtitle}".`,
      ipDeviceTag: auth.ctx.ipDeviceTag,
      status: 'VERIFIED',
    });

    return NextResponse.json({
      cms: {
        ...updated[0],
        featuredCollections: JSON.parse(updated[0].featuredCollectionsJson),
      },
    });
  } catch (error) {
    console.error('CMS update failed:', error);
    return NextResponse.json({ error: 'Unable to publish homepage CMS updates.' }, { status: 500 });
  }
}
