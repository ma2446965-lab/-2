import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { dbQuery } from '@/lib/db';
import { generateOpaqueToken, sha256Hex, signValue, verifySignedValue } from '@/lib/security/crypto';

export type RoleCode = 'super_admin' | 'student' | 'teacher' | 'parent';

export const SESSION_COOKIE_NAME = 'tadrik_session';
const SESSION_TTL_DAYS = 14;

export interface SessionContext {
  sessionId: string;
  mfaVerified: boolean;
  user: {
    id: string;
    email: string;
    phoneE164: string;
    fullName: string;
    accountStatus: string;
    mustChangePassword: boolean;
    mfaEnabled: boolean;
  };
  roles: RoleCode[];
  primaryRole: RoleCode;
  studentProfile: {
    id: string;
    studentCode: string;
    gradeId: string | null;
    academicSystemId: string | null;
    academicYearId: string | null;
    trackId: string | null;
    trialStatus: string;
    trialEndsAt: string | null;
    onboardingCompletedAt: string | null;
  } | null;
  teacherProfile: {
    id: string;
    teacherCode: string;
    approvalStatus: string;
    specialization: string;
  } | null;
  parentProfile: {
    id: string;
    relationType: string;
  } | null;
  settings: {
    themeMode: 'light' | 'dark' | 'system';
    locale: 'ar-EG' | 'en';
  };
}

export async function getRequestMeta() {
  const hdrs = await headers();
  const forwarded = hdrs.get('x-forwarded-for');
  const ipAddress = forwarded ? forwarded.split(',')[0]?.trim() || '127.0.0.1' : hdrs.get('x-real-ip') || '127.0.0.1';
  const userAgent = hdrs.get('user-agent') || 'unknown';
  const proto = hdrs.get('x-forwarded-proto') || (process.env.VERCEL ? 'https' : 'http');
  return { ipAddress, userAgent, isHttps: proto === 'https' };
}

export async function createSession(params: {
  userId: string;
  mfaVerified: boolean;
  ipAddress?: string;
  userAgent?: string;
  isHttps?: boolean;
}): Promise<string> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 86400 * 1000);

  await dbQuery(
    `INSERT INTO public.sessions (user_id, token_hash, mfa_verified, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      params.userId,
      tokenHash,
      params.mfaVerified,
      params.ipAddress ?? null,
      params.userAgent ?? null,
      expiresAt.toISOString(),
    ],
  );

  const signed = signValue(rawToken);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: params.isHttps ? 'none' : 'lax',
    secure: Boolean(params.isHttps),
    path: '/',
    expires: expiresAt,
  });

  return rawToken;
}

export async function markCurrentSessionMfaVerified(sessionId: string): Promise<void> {
  await dbQuery('UPDATE public.sessions SET mfa_verified = true WHERE id = $1', [sessionId]);
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawSigned = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawSigned) {
    const rawToken = verifySignedValue(rawSigned);
    if (rawToken) {
      await dbQuery('UPDATE public.sessions SET revoked_at = now() WHERE token_hash = $1', [
        sha256Hex(rawToken),
      ]);
    }
  }
  const { isHttps } = await getRequestMeta();
  cookieStore.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 0,
  });
}

export async function getCurrentSession(): Promise<SessionContext | null> {
  const cookieStore = await cookies();
  const rawSigned = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawSigned) return null;

  const rawToken = verifySignedValue(rawSigned);
  if (!rawToken) return null;

  const tokenHash = sha256Hex(rawToken);
  const sessionRes = await dbQuery<{
    session_id: string;
    mfa_verified: boolean;
    user_id: string;
    email: string;
    phone_e164: string;
    full_name: string;
    account_status: string;
    must_change_password: boolean;
    mfa_enabled: boolean;
    theme_mode: string | null;
    locale: string | null;
  }>(
    `SELECT
      s.id AS session_id,
      s.mfa_verified,
      u.id AS user_id,
      u.email,
      u.phone_e164,
      u.full_name,
      u.account_status,
      u.must_change_password,
      u.mfa_enabled,
      us.theme_mode,
      us.locale
    FROM public.sessions s
    JOIN public.users u ON u.id = s.user_id
    LEFT JOIN public.user_settings us ON us.user_id = u.id
    WHERE s.token_hash = $1
      AND s.revoked_at IS NULL
      AND s.expires_at > now()
      AND u.deleted_at IS NULL
    LIMIT 1`,
    [tokenHash],
  );

  const row = sessionRes.rows[0];
  if (!row) return null;

  const rolesRes = await dbQuery<{ code: RoleCode }>(
    `SELECT r.code
     FROM public.user_roles ur
     JOIN public.roles r ON r.id = ur.role_id
     WHERE ur.user_id = $1`,
    [row.user_id],
  );

  const roles = rolesRes.rows.map((r) => r.code);
  if (roles.length === 0) return null;

  const priorityOrder: RoleCode[] = ['super_admin', 'teacher', 'parent', 'student'];
  const primaryRole = priorityOrder.find((r) => roles.includes(r)) || roles[0];

  let studentProfile: SessionContext['studentProfile'] = null;
  let teacherProfile: SessionContext['teacherProfile'] = null;
  let parentProfile: SessionContext['parentProfile'] = null;

  if (roles.includes('student')) {
    const sp = await dbQuery<{
      id: string;
      student_code: string;
      grade_id: string | null;
      academic_system_id: string | null;
      academic_year_id: string | null;
      track_id: string | null;
      trial_status: string;
      trial_ends_at: string | null;
      onboarding_completed_at: string | null;
    }>(
      `SELECT id, student_code, grade_id, academic_system_id, academic_year_id, track_id,
              trial_status, trial_ends_at::text, onboarding_completed_at::text
       FROM public.student_profiles
       WHERE user_id = $1 LIMIT 1`,
      [row.user_id],
    );
    if (sp.rows[0]) {
      const p = sp.rows[0];
      studentProfile = {
        id: p.id,
        studentCode: p.student_code,
        gradeId: p.grade_id,
        academicSystemId: p.academic_system_id,
        academicYearId: p.academic_year_id,
        trackId: p.track_id,
        trialStatus: p.trial_status,
        trialEndsAt: p.trial_ends_at,
        onboardingCompletedAt: p.onboarding_completed_at,
      };
    }
  }

  if (roles.includes('teacher')) {
    const tp = await dbQuery<{
      id: string;
      teacher_code: string;
      approval_status: string;
      specialization: string;
    }>(
      `SELECT id, teacher_code, approval_status, specialization
       FROM public.teacher_profiles WHERE user_id = $1 LIMIT 1`,
      [row.user_id],
    );
    if (tp.rows[0]) {
      teacherProfile = {
        id: tp.rows[0].id,
        teacherCode: tp.rows[0].teacher_code,
        approvalStatus: tp.rows[0].approval_status,
        specialization: tp.rows[0].specialization,
      };
    }
  }

  if (roles.includes('parent')) {
    const pp = await dbQuery<{ id: string; relation_type: string }>(
      `SELECT id, relation_type FROM public.parent_profiles WHERE user_id = $1 LIMIT 1`,
      [row.user_id],
    );
    if (pp.rows[0]) {
      parentProfile = { id: pp.rows[0].id, relationType: pp.rows[0].relation_type };
    }
  }

  return {
    sessionId: row.session_id,
    mfaVerified: row.mfa_verified,
    user: {
      id: row.user_id,
      email: row.email,
      phoneE164: row.phone_e164,
      fullName: row.full_name,
      accountStatus: row.account_status,
      mustChangePassword: row.must_change_password,
      mfaEnabled: row.mfa_enabled,
    },
    roles,
    primaryRole,
    studentProfile,
    teacherProfile,
    parentProfile,
    settings: {
      themeMode: (row.theme_mode as 'light' | 'dark' | 'system') || 'system',
      locale: (row.locale as 'ar-EG' | 'en') || 'ar-EG',
    },
  };
}

export function getHomePathForSession(session: SessionContext): string {
  if (session.user.mustChangePassword) return '/auth/force-password-change';
  if (session.roles.includes('super_admin')) {
    if (!session.user.mfaEnabled) return '/auth/mfa-setup';
    if (!session.mfaVerified) return '/auth/mfa-verify';
    return '/admin';
  }
  if (session.roles.includes('student')) {
    if (session.studentProfile && !session.studentProfile.onboardingCompletedAt) {
      return '/student/onboarding';
    }
    return '/student';
  }
  if (session.roles.includes('teacher')) return '/teacher';
  if (session.roles.includes('parent')) return '/parent';
  return '/';
}

export async function requireAuthenticatedPage(): Promise<SessionContext> {
  const session = await getCurrentSession();
  if (!session) redirect('/login');
  if (session.user.accountStatus === 'suspended') redirect('/login?error=suspended');
  return session;
}

export async function requireSuperAdminPage(): Promise<SessionContext> {
  const session = await getCurrentSession();
  if (!session) redirect('/login?next=/admin');
  if (!session.roles.includes('super_admin')) redirect('/unauthorized');
  if (session.user.accountStatus !== 'active') redirect('/login?error=suspended');
  if (session.user.mustChangePassword) redirect('/auth/force-password-change');
  if (!session.user.mfaEnabled) redirect('/auth/mfa-setup');
  if (!session.mfaVerified) redirect('/auth/mfa-verify');
  return session;
}

export async function requireStudentPage(): Promise<SessionContext> {
  const session = await getCurrentSession();
  if (!session) redirect('/login');
  if (!session.roles.includes('student') || !session.studentProfile) redirect('/unauthorized');
  if (session.user.accountStatus === 'suspended') redirect('/login?error=suspended');
  if (session.user.mustChangePassword) redirect('/auth/force-password-change');
  return session;
}

export async function requireSuperAdminApi(): Promise<
  { ok: true; session: SessionContext } | { ok: false; status: 401 | 403; error: string }
> {
  const session = await getCurrentSession();
  if (!session) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }
  if (!session.roles.includes('super_admin')) {
    return { ok: false, status: 403, error: 'Forbidden: Super Admin privileges required' };
  }
  if (session.user.accountStatus !== 'active') {
    return { ok: false, status: 403, error: 'Account is suspended' };
  }
  if (session.user.mustChangePassword) {
    return { ok: false, status: 403, error: 'Initial password change required before accessing Admin API' };
  }
  if (!session.user.mfaEnabled || !session.mfaVerified) {
    return { ok: false, status: 403, error: 'MFA verification required for Admin API' };
  }
  return { ok: true, session };
}
