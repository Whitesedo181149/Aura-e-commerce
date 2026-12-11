import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { db } from '../../../../src/db/index.ts';
import { orders } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { upsertFirebaseUser, verifyFirebaseRequest } from '../../../../src/lib/auth-server.ts';

export async function POST(req: Request) {
  try {
    await ensureSeedData();
    const decoded = await verifyFirebaseRequest(req);
    if (!decoded) {
      return NextResponse.json({ error: 'Unauthorized: Valid sign-in required.' }, { status: 401 });
    }
    const user = await upsertFirebaseUser(decoded);
    const userOrders = await db
      .select({
        orderNumber: orders.orderNumber,
        status: orders.status,
        totalAmount: orders.totalAmount,
        createdAt: orders.createdAt,
        packagingOption: orders.packagingOption,
      })
      .from(orders)
      .where(eq(orders.clientEmail, user.email));

    return NextResponse.json({
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        vipTier: user.vipTier,
        assignedStylist: user.assignedStylist,
        totalSpend: user.totalSpend,
      },
      orders: userOrders,
    });
  } catch (error) {
    console.error('Auth sync error:', error);
    return NextResponse.json({ error: 'Failed to synchronize member profile.' }, { status: 500 });
  }
}
