import { NextResponse } from 'next/server';
import { requireSuperAdminApi } from '@/lib/auth/session';
import { getAdminOverviewData } from '@/modules/admin/service';

export async function GET() {
  const guard = await requireSuperAdminApi();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

  const data = await getAdminOverviewData();
  return NextResponse.json(data);
}
