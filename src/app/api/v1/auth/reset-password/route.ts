import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery, withTransaction } from '@/lib/db';
import { getRequestMeta } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import { hashPassword, sha256Hex } from '@/lib/security/crypto';

const resetSchema = z.object({
  token: z.string().min(10),
  newPassword: z.string().min(8, 'كلمة المرور لازم تكون 8 أحرف على الأقل').max(128),
  confirmPassword: z.string(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' }, { status: 400 });
    }
    if (parsed.data.newPassword !== parsed.data.confirmPassword) {
      return NextResponse.json({ error: 'تأكيد كلمة المرور غير متطابق' }, { status: 400 });
    }

    const tokenHash = sha256Hex(parsed.data.token);
    const meta = await getRequestMeta();

    await withTransaction(async (tx) => {
      const tokRes = await tx.query<{ id: string; user_id: string }>(
        `SELECT id, user_id FROM public.verification_tokens
         WHERE channel = 'password_reset'
           AND token_hash = $1
           AND consumed_at IS NULL
           AND expires_at > now()
         LIMIT 1 FOR UPDATE`,
        [tokenHash],
      );
      const tok = tokRes.rows[0];
      if (!tok) throw new Error('رابط إعادة التعيين غير صالح أو منتهي الصلاحية');

      const nextHash = await hashPassword(parsed.data.newPassword);
      await tx.query(
        'UPDATE public.users SET password_hash = $2, must_change_password = false, failed_login_attempts = 0, locked_until = NULL WHERE id = $1',
        [tok.user_id, nextHash],
      );
      await tx.query('UPDATE public.verification_tokens SET consumed_at = now() WHERE id = $1', [
        tok.id,
      ]);

      await writeAuditLog(
        {
          actorUserId: tok.user_id,
          action: 'auth.password.reset_completed',
          targetEntity: 'users',
          targetId: tok.user_id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
