import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { orders, users } from '../../../../src/db/schema.ts';
import { requireAdmin, writeAuditLog } from '../../../../src/lib/auth-server.ts';

export const dynamic = 'force-dynamic';

const unmaskSchema = z.object({
  entityType: z.enum(['client', 'order']),
  entityId: z.number().int().positive(),
});

export async function POST(req: Request) {
  try {
    // First confirm caller holds a valid executive session before parsing payload
    const baseAuth = await requireAdmin(req, 'view_overview');
    if (!baseAuth.ok) {
      return NextResponse.json({ error: baseAuth.error }, { status: baseAuth.status });
    }

    const body = await req.json();
    const parsed = unmaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid unmask request.' }, { status: 400 });
    }

    const requiredPermission = parsed.data.entityType === 'order' ? 'unmask_logistics' : 'unmask_pii';
    const auth = await requireAdmin(req, requiredPermission);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    if (parsed.data.entityType === 'client') {
      const found = await db.select().from(users).where(eq(users.id, parsed.data.entityId)).limit(1);
      if (!found[0]) {
        return NextResponse.json({ error: 'VIP client record not found.' }, { status: 404 });
      }
      await writeAuditLog({
        actorEmail: auth.ctx.email,
        actorRole: auth.ctx.role,
        action: 'VIP_PII_UNMASKED',
        targetResource: `/admin/clients/${found[0].id}`,
        details: `Revealed protected phone and residential address for VIP client ${found[0].displayName}.`,
        ipDeviceTag: auth.ctx.ipDeviceTag,
        status: 'ELEVATED',
      });
      return NextResponse.json({
        entityType: 'client',
        entityId: found[0].id,
        phone: found[0].phone,
        address: found[0].address,
      });
    }

    const foundOrder = await db.select().from(orders).where(eq(orders.id, parsed.data.entityId)).limit(1);
    if (!foundOrder[0]) {
      return NextResponse.json({ error: 'Order record not found.' }, { status: 404 });
    }
    await writeAuditLog({
      actorEmail: auth.ctx.email,
      actorRole: auth.ctx.role,
      action: 'ORDER_DISPATCH_PII_UNMASKED',
      targetResource: `/admin/orders/${foundOrder[0].orderNumber}`,
      details: `Revealed protected contact, delivery address, and settlement ref for ${foundOrder[0].orderNumber}.`,
      ipDeviceTag: auth.ctx.ipDeviceTag,
      status: 'ELEVATED',
    });

    return NextResponse.json({
      entityType: 'order',
      entityId: foundOrder[0].id,
      clientPhone: foundOrder[0].clientPhone,
      deliveryAddress: foundOrder[0].deliveryAddress,
      paymentReference: foundOrder[0].paymentReference,
    });
  } catch (error) {
    console.error('Unmask failed:', error);
    return NextResponse.json({ error: 'Unable to unmask protected VIP data.' }, { status: 500 });
  }
}
