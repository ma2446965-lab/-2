import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery, withTransaction } from '@/lib/db';
import { getRequestMeta } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import { checkRateLimit, hashPassword } from '@/lib/security/crypto';

const ADMIN_EMAIL = (process.env.ADMIN_BOOTSTRAP_EMAIL || 'ma2446965@gmail.com').trim().toLowerCase();

export async function GET() {
  const res = await dbQuery<{ c: number }>(
    `SELECT count(*)::int AS c
     FROM public.user_roles ur
     JOIN public.roles r ON r.id = ur.role_id
     WHERE r.code = 'super_admin'`,
  );
  return NextResponse.json({
    bootstrapped: (res.rows[0]?.c ?? 0) > 0,
    adminEmail: ADMIN_EMAIL,
  });
}

const setupSchema = z.object({
  setupToken: z.string().trim().min(8),
  initialPassword: z.string().min(10, 'كلمة المرور الأولية لازم تكون 10 أحرف على الأقل').max(128),
  confirmPassword: z.string(),
});

export async function POST(req: Request) {
  try {
    const meta = await getRequestMeta();
    const rate = checkRateLimit(`admin-bootstrap:${meta.ipAddress}`, 5, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'محاولات كثيرة، انتظر قبل إعادة المحاولة.' }, { status: 429 });
    }

    const expectedToken = process.env.ADMIN_SETUP_TOKEN?.trim();
    if (!expectedToken) {
      return NextResponse.json(
        { error: 'تهيئة الويب معطلة لعدم ضبط ADMIN_SETUP_TOKEN في متغيرات البيئة. استخدم npm run bootstrap:admin من الطرفية.' },
        { status: 403 },
      );
    }

    const existing = await dbQuery<{ c: number }>(
      `SELECT count(*)::int AS c
       FROM public.user_roles ur
       JOIN public.roles r ON r.id = ur.role_id
       WHERE r.code = 'super_admin'`,
    );
    if ((existing.rows[0]?.c ?? 0) > 0) {
      return NextResponse.json(
        { error: 'حساب الإدارة العام مهيأ بالفعل. مسار التهيئة مغلق نهائياً.' },
        { status: 409 },
      );
    }

    const body = await req.json();
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    if (parsed.data.initialPassword !== parsed.data.confirmPassword) {
      return NextResponse.json({ error: 'تأكيد كلمة المرور غير متطابق' }, { status: 400 });
    }

    const a = Buffer.from(parsed.data.setupToken);
    const b = Buffer.from(expectedToken);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'رمز التهيئة الأمني (Setup Token) غير صحيح.' }, { status: 403 });
    }

    const pwHash = await hashPassword(parsed.data.initialPassword);
    await withTransaction(async (tx) => {
      const roleRes = await tx.query<{ id: string }>(
        "SELECT id FROM public.roles WHERE code = 'super_admin' LIMIT 1",
      );
      const roleId = roleRes.rows[0]?.id;
      if (!roleId) throw new Error('super_admin role missing');

      const ins = await tx.query<{ id: string }>(
        `INSERT INTO public.users (
          email, normalized_email, phone_e164, password_hash, full_name,
          account_status, email_verified_at, phone_verified_at, must_change_password, mfa_enabled
        )
        VALUES ($1, $1, '+201148469161', $2, 'مدير المنصة العام', 'active', now(), now(), true, false)
        RETURNING id`,
        [ADMIN_EMAIL, pwHash],
      );
      const userId = ins.rows[0].id;
      await tx.query('INSERT INTO public.user_roles (user_id, role_id) VALUES ($1, $2)', [userId, roleId]);
      await tx.query('INSERT INTO public.user_settings (user_id) VALUES ($1)', [userId]);

      await writeAuditLog(
        {
          actorUserId: userId,
          actorRole: 'super_admin',
          action: 'security.admin.web_bootstrap',
          targetEntity: 'users',
          targetId: userId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });

    return NextResponse.json({ ok: true, adminEmail: ADMIN_EMAIL });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
