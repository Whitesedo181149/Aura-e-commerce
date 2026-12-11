import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { appointments } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { requireAdmin, writeAuditLog } from '../../../../src/lib/auth-server.ts';
import { appointmentUpdateSchema, sanitizeText } from '../../../../src/lib/security.ts';

const patchSchema = appointmentUpdateSchema.extend({
  id: z.number().int().positive(),
});

export async function PATCH(req: Request) {
  try {
    await ensureSeedData();
    const auth = await requireAdmin(req, 'manage_appointments');
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const body = await req.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid appointment update data.' }, { status: 400 });
    }

    const updateValues: Record<string, unknown> = { status: parsed.data.status };
    if (parsed.data.preferredDate) updateValues['preferredDate'] = sanitizeText(parsed.data.preferredDate, 30);
    if (parsed.data.preferredTime) updateValues['preferredTime'] = sanitizeText(parsed.data.preferredTime, 30);
    if (parsed.data.assignedStylist) updateValues['assignedStylist'] = sanitizeText(parsed.data.assignedStylist, 80);

    const updated = await db
      .update(appointments)
      .set(updateValues)
      .where(eq(appointments.id, parsed.data.id))
      .returning();

    if (!updated[0]) {
      return NextResponse.json({ error: 'Appointment not found.' }, { status: 404 });
    }

    await writeAuditLog({
      actorEmail: auth.ctx.email,
      actorRole: auth.ctx.role,
      action: 'SALON_APPOINTMENT_UPDATED',
      targetResource: `/api/admin/appointments/${updated[0].referenceCode}`,
      details: `Marked appointment ${updated[0].referenceCode} as ${parsed.data.status} (${updated[0].preferredDate} ${updated[0].preferredTime}).`,
      ipDeviceTag: auth.ctx.ipDeviceTag,
      status: 'VERIFIED',
    });

    return NextResponse.json({ appointment: updated[0] });
  } catch (error) {
    console.error('Appointment update failed:', error);
    return NextResponse.json({ error: 'Unable to update Private Salon appointment.' }, { status: 500 });
  }
}
