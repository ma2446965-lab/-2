import { NextResponse } from 'next/server';
import { requireSuperAdminApi } from '@/lib/auth/session';
import { listAdminAuditLogs } from '@/modules/admin/service';

export async function GET() {
  const guard = await requireSuperAdminApi();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
  const logs = await listAdminAuditLogs(150);
  return NextResponse.json({ logs });
}
