import { NextResponse } from 'next/server';
import { getCurrentSession, getRequestMeta, revokeCurrentSession } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';

export async function POST() {
  const session = await getCurrentSession();
  const meta = await getRequestMeta();
  if (session) {
    await writeAuditLog({
      actorUserId: session.user.id,
      actorRole: session.primaryRole,
      action: 'auth.logout',
      targetEntity: 'users',
      targetId: session.user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
  await revokeCurrentSession();
  return NextResponse.json({ ok: true });
}
