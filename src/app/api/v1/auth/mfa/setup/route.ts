import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery } from '@/lib/db';
import { getCurrentSession, getHomePathForSession, getRequestMeta, markCurrentSessionMfaVerified } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import {
  decryptSecret,
  encryptSecret,
  generateRecoveryCodes,
  generateTotpQrDataUrl,
  generateTotpSecret,
  verifyTotpCode,
} from '@/lib/security/crypto';
import { getPlatformConfig } from '@/modules/platform/settings';

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });
  if (session.user.mustChangePassword) {
    return NextResponse.json({ error: 'يجب تغيير كلمة المرور الأولية أولاً' }, { status: 403 });
  }

  const userRes = await dbQuery<{ mfa_enabled: boolean; mfa_secret_encrypted: string | null }>(
    'SELECT mfa_enabled, mfa_secret_encrypted FROM public.users WHERE id = $1 LIMIT 1',
    [session.user.id],
  );
  const row = userRes.rows[0];
  if (!row) return NextResponse.json({ error: 'المستخدم غير موجود' }, { status: 404 });

  if (row.mfa_enabled) {
    return NextResponse.json({ alreadyEnabled: true });
  }

  const secretBase32 = row.mfa_secret_encrypted
    ? decryptSecret(row.mfa_secret_encrypted)
    : generateTotpSecret(20);

  if (!row.mfa_secret_encrypted) {
    await dbQuery('UPDATE public.users SET mfa_secret_encrypted = $2 WHERE id = $1', [
      session.user.id,
      encryptSecret(secretBase32),
    ]);
  }

  const cfg = await getPlatformConfig();
  const { otpauthUrl, qrDataUrl } = await generateTotpQrDataUrl({
    email: session.user.email,
    issuer: cfg.brand.name_en || 'Tadrik',
    secretBase32,
  });

  return NextResponse.json({
    alreadyEnabled: false,
    secretBase32,
    otpauthUrl,
    qrDataUrl,
  });
}

const confirmSchema = z.object({
  code: z.string().trim().min(6, 'أدخل رمز التحقق المكون من 6 أرقام').max(8),
});

export async function POST(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });

    const body = await req.json();
    const parsed = confirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    const userRes = await dbQuery<{ mfa_secret_encrypted: string | null }>(
      'SELECT mfa_secret_encrypted FROM public.users WHERE id = $1 LIMIT 1',
      [session.user.id],
    );
    const enc = userRes.rows[0]?.mfa_secret_encrypted;
    if (!enc) {
      return NextResponse.json({ error: 'لم يتم تهيئة سر المصادقة بعد' }, { status: 400 });
    }

    const secret = decryptSecret(enc);
    if (!verifyTotpCode(secret, parsed.data.code)) {
      return NextResponse.json({ error: 'رمز التحقق غير صحيح أو منتهي الصلاحية' }, { status: 400 });
    }

    const recovery = generateRecoveryCodes(8);
    await dbQuery(
      'UPDATE public.users SET mfa_enabled = true, mfa_recovery_hashes = $2::jsonb WHERE id = $1',
      [session.user.id, JSON.stringify(recovery.hashes)],
    );
    await markCurrentSessionMfaVerified(session.sessionId);

    const meta = await getRequestMeta();
    await writeAuditLog({
      actorUserId: session.user.id,
      actorRole: session.primaryRole,
      action: 'security.mfa.enabled',
      targetEntity: 'users',
      targetId: session.user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const refreshed = await getCurrentSession();
    return NextResponse.json({
      ok: true,
      recoveryCodes: recovery.plain,
      redirectTo: refreshed ? getHomePathForSession(refreshed) : '/admin',
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
