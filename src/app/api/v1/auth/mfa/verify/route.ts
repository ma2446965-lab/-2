import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery } from '@/lib/db';
import { getCurrentSession, getHomePathForSession, getRequestMeta, markCurrentSessionMfaVerified } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import { checkRateLimit, decryptSecret, sha256Hex, verifyTotpCode } from '@/lib/security/crypto';

const verifySchema = z.object({
  code: z.string().trim().min(6, 'أدخل رمز المصادقة').max(20),
});

export async function POST(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });

    const meta = await getRequestMeta();
    const rate = checkRateLimit(`mfa:${session.user.id}`, 8, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'محاولات كثيرة، انتظر قليلاً' }, { status: 429 });
    }

    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
    }

    const userRes = await dbQuery<{
      mfa_enabled: boolean;
      mfa_secret_encrypted: string | null;
      mfa_recovery_hashes: string[];
    }>(
      'SELECT mfa_enabled, mfa_secret_encrypted, mfa_recovery_hashes FROM public.users WHERE id = $1 LIMIT 1',
      [session.user.id],
    );
    const row = userRes.rows[0];
    if (!row || !row.mfa_enabled || !row.mfa_secret_encrypted) {
      return NextResponse.json({ error: 'المصادقة متعددة العوامل غير مفعلة لهذا الحساب' }, { status: 400 });
    }

    const code = parsed.data.code.trim().toUpperCase();
    const secret = decryptSecret(row.mfa_secret_encrypted);
    let verified = verifyTotpCode(secret, code);

    if (!verified && Array.isArray(row.mfa_recovery_hashes)) {
      const hash = sha256Hex(code);
      const idx = row.mfa_recovery_hashes.indexOf(hash);
      if (idx !== -1) {
        verified = true;
        const nextHashes = row.mfa_recovery_hashes.filter((_, i) => i !== idx);
        await dbQuery('UPDATE public.users SET mfa_recovery_hashes = $2::jsonb WHERE id = $1', [
          session.user.id,
          JSON.stringify(nextHashes),
        ]);
      }
    }

    if (!verified) {
      await writeAuditLog({
        actorUserId: session.user.id,
        actorRole: session.primaryRole,
        action: 'security.mfa.failed',
        targetEntity: 'users',
        targetId: session.user.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return NextResponse.json({ error: 'رمز التحقق غير صحيح' }, { status: 400 });
    }

    await markCurrentSessionMfaVerified(session.sessionId);
    await writeAuditLog({
      actorUserId: session.user.id,
      actorRole: session.primaryRole,
      action: 'security.mfa.verified',
      targetEntity: 'users',
      targetId: session.user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const refreshed = await getCurrentSession();
    return NextResponse.json({
      ok: true,
      redirectTo: refreshed ? getHomePathForSession(refreshed) : '/admin',
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
