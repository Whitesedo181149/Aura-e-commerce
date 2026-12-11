import { NextResponse } from 'next/server';
import { checkDatabaseHealth } from '../../../src/db/index.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const database = await checkDatabaseHealth();

  return NextResponse.json(
    {
      status: database.connected ? 'ok' : 'degraded',
      service: 'aura-luxury-platform',
      database,
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  );
}
