import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery } from '@/lib/db';
import { getCurrentSession, getHomePathForSession, getRequestMeta } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import { hashPassword, verifyPassword } from '@/lib/security/crypto';

const changePwSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(10, 'كلمة المرور الجديدة لازم تكون 10 أحرف على الأقل'),
  confirmNewPassword: z.string(),
});

export async function POST(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });

    const body = await req.json();
    const parsed = changePwSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' }, { status: 400 });
    }

    if (parsed.data.newPassword !== parsed.data.confirmNewPassword) {
      return NextResponse.json({ error: 'كلمة المرور الجديدة وتأكيدها غير متطابقين' }, { status: 400 });
    }
    if (parsed.data.currentPassword === parsed.data.newPassword) {
      return NextResponse.json({ error: 'يجب أن تختلف كلمة المرور الجديدة عن الحالية' }, { status: 400 });
    }

    const userRes = await dbQuery<{ password_hash: string }>(
      'SELECT password_hash FROM public.users WHERE id = $1 LIMIT 1',
      [session.user.id],
    );
    const currentHash = userRes.rows[0]?.password_hash;
    if (!currentHash || !(await verifyPassword(parsed.data.currentPassword, currentHash))) {
      return NextResponse.json({ error: 'كلمة المرور الحالية غير صحيحة' }, { status: 400 });
    }

    const nextHash = await hashPassword(parsed.data.newPassword);
    await dbQuery(
      'UPDATE public.users SET password_hash = $2, must_change_password = false WHERE id = $1',
      [session.user.id, nextHash],
    );

    const meta = await getRequestMeta();
    await writeAuditLog({
      actorUserId: session.user.id,
      actorRole: session.primaryRole,
      action: 'auth.password.changed',
      targetEntity: 'users',
      targetId: session.user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const refreshed = await getCurrentSession();
    return NextResponse.json({
      ok: true,
      redirectTo: refreshed ? getHomePathForSession(refreshed) : '/',
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
