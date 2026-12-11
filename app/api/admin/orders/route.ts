import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { orders } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { requireAdmin, writeAuditLog } from '../../../../src/lib/auth-server.ts';
import { orderStatusSchema } from '../../../../src/lib/security.ts';

const patchSchema = orderStatusSchema.extend({
  id: z.number().int().positive(),
});

export async function PATCH(req: Request) {
  try {
    await ensureSeedData();
    const auth = await requireAdmin(req, 'manage_orders');
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid bespoke production stage.' }, { status: 400 });
    }

    const updated = await db
      .update(orders)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(eq(orders.id, parsed.data.id))
      .returning();

    if (!updated[0]) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    await writeAuditLog({
      actorEmail: auth.ctx.email,
      actorRole: auth.ctx.role,
      action: 'ORDER_STAGE_UPDATED',
      targetResource: `/api/admin/orders/${updated[0].orderNumber}`,
      details: `Transitioned bespoke acquisition ${updated[0].orderNumber} to "${parsed.data.status}".`,
      ipDeviceTag: auth.ctx.ipDeviceTag,
      status: 'VERIFIED',
    });

    return NextResponse.json({ order: updated[0] });
  } catch (error) {
    console.error('Order status update failed:', error);
    return NextResponse.json({ error: 'Unable to update bespoke production stage.' }, { status: 500 });
  }
}
