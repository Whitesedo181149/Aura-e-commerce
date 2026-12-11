import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { DatabaseUnavailableError, db } from '../../../src/db/index.ts';
import { appointments } from '../../../src/db/schema.ts';
import {
  getClientDeviceTag,
  upsertFirebaseUser,
  verifyFirebaseRequest,
  writeAuditLog,
} from '../../../src/lib/auth-server.ts';
import { appointmentCreateSchema, sanitizeText } from '../../../src/lib/security.ts';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = appointmentCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please provide valid Private Salon appointment details.', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const data = parsed.data;
    let linkedUserId: number | null = null;
    const firebaseUser = await verifyFirebaseRequest(req);
    if (firebaseUser) {
      const synced = await upsertFirebaseUser(firebaseUser);
      linkedUserId = synced.id;
    }

    const referenceCode = `SLN-2026-${crypto.randomInt(100, 999)}`;
    const stylists = ['Camille Laurent', 'Julien Marchand', 'Soraia Mendes'];
    const assignedStylist = stylists[crypto.randomInt(0, stylists.length)];

    const created = await db
      .insert(appointments)
      .values({
        referenceCode,
        userId: linkedUserId,
        clientName: sanitizeText(data.clientName, 100),
        clientEmail: sanitizeText(data.clientEmail, 120),
        clientPhone: sanitizeText(data.clientPhone, 40),
        salonType: data.salonType,
        boutiqueLocation: sanitizeText(data.boutiqueLocation, 120),
        preferredDate: sanitizeText(data.preferredDate, 30),
        preferredTime: sanitizeText(data.preferredTime, 30),
        productName: sanitizeText(data.productName || 'General Winter Edit Private Viewing', 150),
        stylingNotes: sanitizeText(data.stylingNotes || '', 600),
        assignedStylist,
        status: 'Pending',
      })
      .returning();

    await writeAuditLog({
      actorEmail: sanitizeText(data.clientEmail, 120),
      actorRole: 'client',
      action: 'PRIVATE_SALON_BOOKED',
      targetResource: `/api/appointments/${referenceCode}`,
      details: `${data.salonType} requested for ${data.preferredDate} at ${data.preferredTime} (${data.boutiqueLocation}).`,
      ipDeviceTag: getClientDeviceTag(req),
      status: 'VERIFIED',
    });

    return NextResponse.json({ appointment: created[0] }, { status: 201 });
  } catch (error) {
    console.error('Appointment booking failed:', error);
    const status = error instanceof DatabaseUnavailableError ? 503 : 500;
    return NextResponse.json(
      {
        error:
          status === 503
            ? 'Private Salon scheduling is temporarily unavailable.'
            : 'Unable to schedule Private Salon appointment.',
      },
      { status },
    );
  }
}
