import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery } from '@/lib/db';
import { createSession, getHomePathForSession, getCurrentSession, getRequestMeta } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import { checkRateLimit, normalizeEgyptianPhone, verifyPassword } from '@/lib/security/crypto';

const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'أدخل البريد الإلكتروني أو رقم الهاتف'),
  password: z.string().min(1, 'أدخل كلمة المرور'),
});

export async function POST(req: Request) {
  try {
    const meta = await getRequestMeta();
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'بيانات الدخول غير صحيحة' },
        { status: 400 },
      );
    }

    const identifier = parsed.data.identifier.trim();
    const rate = checkRateLimit(`login:${meta.ipAddress}:${identifier.toLowerCase()}`, 12, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `تم تجاوز عدد محاولات الدخول. جرّب مرة أخرى بعد ${rate.resetInSec} ثانية.` },
        { status: 429 },
      );
    }

    const phoneAttempt = normalizeEgyptianPhone(identifier);
    const userRes = await dbQuery<{
      id: string;
      email: string;
      password_hash: string;
      account_status: string;
      must_change_password: boolean;
      mfa_enabled: boolean;
      failed_login_attempts: number;
      locked_until: string | null;
    }>(
      `SELECT id, email, password_hash, account_status, must_change_password,
              mfa_enabled, failed_login_attempts, locked_until::text
       FROM public.users
       WHERE (lower(email) = $1 OR ($2::text IS NOT NULL AND phone_e164 = $2))
         AND deleted_at IS NULL
       LIMIT 1`,
      [identifier.toLowerCase(), phoneAttempt],
    );

    const user = userRes.rows[0];
    if (!user) {
      return NextResponse.json({ error: 'بيانات الدخول غير صحيحة.' }, { status: 401 });
    }

    if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
      return NextResponse.json(
        { error: 'تم قفل الحساب مؤقتاً لكثرة المحاولات الخاطئة. حاول بعد دقائق.' },
        { status: 429 },
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.password_hash);
    if (!valid) {
      const nextFails = user.failed_login_attempts + 1;
      const lockClause = nextFails >= 6 ? ", locked_until = now() + interval '10 minutes'" : '';
      await dbQuery(
        `UPDATE public.users SET failed_login_attempts = $2 ${lockClause} WHERE id = $1`,
        [user.id, nextFails],
      );
      await writeAuditLog({
        actorUserId: user.id,
        action: 'auth.login.failed',
        targetEntity: 'users',
        targetId: user.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return NextResponse.json({ error: 'بيانات الدخول غير صحيحة.' }, { status: 401 });
    }

    if (user.account_status === 'suspended') {
      return NextResponse.json(
        { error: 'تم إيقاف هذا الحساب مؤقتاً من الإدارة. تواصل مع الدعم.' },
        { status: 403 },
      );
    }

    await dbQuery(
      'UPDATE public.users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = now() WHERE id = $1',
      [user.id],
    );

    await createSession({
      userId: user.id,
      mfaVerified: !user.mfa_enabled,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      isHttps: meta.isHttps,
    });

    const session = await getCurrentSession();
    const redirectTo = session ? getHomePathForSession(session) : '/';

    await writeAuditLog({
      actorUserId: user.id,
      actorRole: session?.primaryRole || 'unknown',
      action: 'auth.login.success',
      targetEntity: 'users',
      targetId: user.id,
      afterState: { redirectTo, mfaRequired: user.mfa_enabled },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return NextResponse.json({
      ok: true,
      redirectTo,
      mustChangePassword: user.must_change_password,
      mfaRequired: user.mfa_enabled,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
