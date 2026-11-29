import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery } from '@/lib/db';
import { getCurrentSession, getRequestMeta } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import { normalizeEgyptianPhone } from '@/lib/security/crypto';
import { getStudentOnboardingState } from '@/modules/academic/service';
import { getStudentEffectiveEntitlement } from '@/modules/subscriptions/service';

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.studentProfile) {
    return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });
  }

  const [onboarding, entitlement, consents, notifications] = await Promise.all([
    getStudentOnboardingState(session.studentProfile.id),
    getStudentEffectiveEntitlement(session.studentProfile.id),
    dbQuery<{ id: string; consent_type: string; status: string; granted_at: string | null; withdrawn_at: string | null; guardian_contact: string | null }>(
      `SELECT id, consent_type, status, granted_at::text, withdrawn_at::text, guardian_contact
       FROM public.consent_records WHERE subject_user_id = $1 ORDER BY created_at DESC`,
      [session.user.id],
    ),
    dbQuery<{ id: string; type: string; title: string; body: string; read_at: string | null; created_at: string }>(
      `SELECT id, type, title, body, read_at::text, created_at::text
       FROM public.notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [session.user.id],
    ),
  ]);

  return NextResponse.json({
    user: session.user,
    ...onboarding,
    entitlement,
    consents: consents.rows,
    notifications: notifications.rows,
  });
}

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(3).max(150).optional(),
  dailyStudyCapacityMins: z.number().int().min(60).max(720).optional(),
  preferredStudyWindow: z.enum(['morning', 'afternoon', 'evening', 'late_night']).optional(),
  guardianContactPhone: z.string().trim().optional().nullable(),
  consentAction: z
    .object({
      consentType: z.enum(['ai_analysis', 'teacher_data_sharing', 'parent_portal_link', 'marketing_comms']),
      status: z.enum(['granted', 'withdrawn']),
    })
    .optional(),
});

export async function PATCH(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session || !session.studentProfile) {
      return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });
    }

    const meta = await getRequestMeta();
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });
    }

    if (parsed.data.fullName) {
      await dbQuery('UPDATE public.users SET full_name = $2 WHERE id = $1', [
        session.user.id,
        parsed.data.fullName,
      ]);
      await dbQuery('UPDATE public.student_profiles SET full_name = $2 WHERE id = $1', [
        session.studentProfile.id,
        parsed.data.fullName,
      ]);
    }

    if (parsed.data.dailyStudyCapacityMins || parsed.data.preferredStudyWindow) {
      await dbQuery(
        `UPDATE public.student_profiles
         SET daily_study_capacity_mins = COALESCE($2, daily_study_capacity_mins),
             preferred_study_window = COALESCE($3, preferred_study_window)
         WHERE id = $1`,
        [
          session.studentProfile.id,
          parsed.data.dailyStudyCapacityMins ?? null,
          parsed.data.preferredStudyWindow ?? null,
        ],
      );
    }

    if (parsed.data.guardianContactPhone !== undefined) {
      const normalized = parsed.data.guardianContactPhone
        ? normalizeEgyptianPhone(parsed.data.guardianContactPhone)
        : null;
      if (parsed.data.guardianContactPhone && !normalized) {
        return NextResponse.json({ error: 'رقم ولي الأمر غير صحيح' }, { status: 400 });
      }
      await dbQuery('UPDATE public.student_profiles SET guardian_contact_phone = $2 WHERE id = $1', [
        session.studentProfile.id,
        normalized,
      ]);
    }

    if (parsed.data.consentAction) {
      const { consentType, status } = parsed.data.consentAction;
      await dbQuery(
        `INSERT INTO public.consent_records (
          subject_user_id, consent_type, status, granted_at, withdrawn_at, expires_at, ip_address
        )
        VALUES (
          $1, $2, $3,
          CASE WHEN $3::text = 'granted' THEN now() ELSE NULL END,
          CASE WHEN $3::text = 'withdrawn' THEN now() ELSE NULL END,
          CASE WHEN $3::text = 'granted' THEN now() + interval '365 days' ELSE NULL END,
          $4
        )`,
        [session.user.id, consentType, status, meta.ipAddress],
      );
      await writeAuditLog({
        actorUserId: session.user.id,
        actorRole: 'student',
        action: `privacy.consent.${status}`,
        targetEntity: 'consent_records',
        targetId: consentType,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
