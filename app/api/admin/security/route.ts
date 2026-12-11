import { NextResponse } from 'next/server';
import { desc } from 'drizzle-orm';
import { db } from '../../../../src/db/index.ts';
import { auditLogs } from '../../../../src/db/schema.ts';
import { ensureSeedData } from '../../../../src/db/seed.ts';
import { requireAdmin } from '../../../../src/lib/auth-server.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    await ensureSeedData();
    const auth = await requireAdmin(req, 'view_audit');
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const logs = await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(150);

    return NextResponse.json({ logs });
  } catch (error) {
    console.error('Security audit log GET failed:', error);
    return NextResponse.json({ error: 'Unable to retrieve security audit logs.' }, { status: 500 });
  }
}
