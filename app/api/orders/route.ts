import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { eq, inArray, sql } from 'drizzle-orm';
import { DatabaseUnavailableError, db } from '../../../src/db/index.ts';
import { orders, products, users } from '../../../src/db/schema.ts';
import {
  getClientDeviceTag,
  upsertFirebaseUser,
  verifyFirebaseRequest,
  writeAuditLog,
} from '../../../src/lib/auth-server.ts';
import { orderCreateSchema, sanitizeText } from '../../../src/lib/security.ts';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = orderCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please complete all required acquisition fields accurately.', details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const data = parsed.data;
    const productIds = data.items.map((item) => item.productId);
    const dbProducts = await db.select().from(products).where(inArray(products.id, productIds));

    if (dbProducts.length !== productIds.length) {
      return NextResponse.json({ error: 'One or more selected pieces are no longer available.' }, { status: 404 });
    }

    const productMap = new Map(dbProducts.map((p) => [p.id, p]));
    let totalAmount = 0;
    const lineItems = [];

    for (const reqItem of data.items) {
      const product = productMap.get(reqItem.productId)!;
      if (product.stock < reqItem.quantity) {
        return NextResponse.json(
          { error: `Insufficient atelier allocation for "${product.name}".` },
          { status: 409 },
        );
      }
      totalAmount += product.price * reqItem.quantity;
      lineItems.push({
        productId: product.id,
        name: product.name,
        maison: product.maison,
        price: product.price,
        quantity: reqItem.quantity,
        certificateId: product.certificateId,
        imageUrl: product.imageUrl,
      });
    }

    // Optional authenticated user link
    let linkedUserId: number | null = null;
    const firebaseUser = await verifyFirebaseRequest(req);
    if (firebaseUser) {
      const synced = await upsertFirebaseUser(firebaseUser);
      linkedUserId = synced.id;
      await db
        .update(users)
        .set({ totalSpend: sql`${users.totalSpend} + ${totalAmount}` })
        .where(eq(users.id, synced.id));
    }

    // Decrement product allocations
    for (const reqItem of data.items) {
      await db
        .update(products)
        .set({ stock: sql`GREATEST(${products.stock} - ${reqItem.quantity}, 0)` })
        .where(eq(products.id, reqItem.productId));
    }

    const orderNumber = `AUR-2026-${crypto.randomInt(5000, 9999)}`;
    const paymentReference = `${data.paymentMethod === 'Private Bank Wire' ? 'WIRE' : data.paymentMethod === 'Centurion Concierge' ? 'AMEX' : 'ESCR'}-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto.randomInt(1000, 9999)}`;

    const created = await db
      .insert(orders)
      .values({
        orderNumber,
        userId: linkedUserId,
        clientName: sanitizeText(data.clientName, 100),
        clientEmail: sanitizeText(data.clientEmail, 120),
        clientPhone: sanitizeText(data.clientPhone, 40),
        deliveryAddress: sanitizeText(data.deliveryAddress, 300),
        paymentMethod: data.paymentMethod,
        paymentReference,
        packagingOption: data.packagingOption,
        waxSealNote: sanitizeText(data.waxSealNote || '', 400),
        insuredCourier: data.insuredCourier,
        status: 'Order Verified',
        totalAmount,
        itemsJson: JSON.stringify(lineItems),
      })
      .returning();

    await writeAuditLog({
      actorEmail: sanitizeText(data.clientEmail, 120),
      actorRole: 'client',
      action: 'WHITE_GLOVE_ORDER_PLACED',
      targetResource: `/api/orders/${orderNumber}`,
      details: `Confirmed acquisition ${orderNumber} totaling $${totalAmount.toLocaleString()} via ${data.insuredCourier}.`,
      ipDeviceTag: getClientDeviceTag(req),
      status: 'VERIFIED',
    });

    return NextResponse.json(
      {
        order: {
          orderNumber: created[0].orderNumber,
          status: created[0].status,
          totalAmount: created[0].totalAmount,
          paymentReference: created[0].paymentReference,
          packagingOption: created[0].packagingOption,
          insuredCourier: created[0].insuredCourier,
          items: lineItems,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error('Order creation failed:', error);
    const status = error instanceof DatabaseUnavailableError ? 503 : 500;
    return NextResponse.json(
      {
        error:
          status === 503
            ? 'Store acquisition services are temporarily unavailable.'
            : 'Unable to process white-glove acquisition.',
      },
      { status },
    );
  }
}
