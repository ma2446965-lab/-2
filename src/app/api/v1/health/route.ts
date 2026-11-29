import { NextResponse } from 'next/server';
import { dbQuery, getDbDriverName } from '@/lib/db';

export async function GET() {
  try {
    const driver = await getDbDriverName();
    await dbQuery('SELECT 1');
    return NextResponse.json({ ok: true, driver, timestamp: new Date().toISOString() });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error).message },
      { status: 500 },
    );
  }
}
