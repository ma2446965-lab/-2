import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentSession } from '@/lib/auth/session';
import { dbQuery } from '@/lib/db';
import { writeAuditLog } from '@/lib/security/audit';

const CONSENT_TYPES = [
  'ai_analysis',
  'teacher_data_sharing',
  'parent_portal_link',
  'product_analytics',
] as const;

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.studentProfile) {
    return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
  }

  const res = await dbQuery<{ consent_type: string; status: string; granted_at: string | null; withdrawn_at: string | null }>(
    `SELECT DISTINCT ON (consent_type) consent_type, status, granted_at::text, withdrawn_at::text
     FROM public.consent_records
     WHERE subject_user_id = $1 AND consent_type = ANY($2::text[])
     ORDER BY consent_type, created_at DESC`,
    [session.user.id, [...CONSENT_TYPES]],
  );

  const map: Record<string, string> = {
    ai_analysis: 'granted',
    teacher_data_sharing: 'withdrawn',
    parent_portal_link: 'withdrawn',
    product_analytics: 'withdrawn',
  };
  for (const row of res.rows) {
    map[row.consent_type] = row.status;
  }

  return NextResponse.json({ consents: map, history: res.rows });
}

const consentSchema = z.object({
  consentType: z.enum(CONSENT_TYPES),
  status: z.enum(['granted', 'withdrawn']),
});

export async function POST(req: Request) {
  const session = await getCurrentSession();
  if (!session || !session.studentProfile) {
    return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
  }
  const body = await req.json();
  const parsed = consentSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });

  const nowIso = new Date().toISOString();
  const isGranted = parsed.data.status === 'granted';
  await dbQuery(
    `INSERT INTO public.consent_records (
      subject_user_id, consent_type, status, granted_at, withdrawn_at
    )
    VALUES ($1, $2, $3, $4::timestamptz, $5::timestamptz)`,
    [
      session.user.id,
      parsed.data.consentType,
      parsed.data.status,
      isGranted ? nowIso : null,
      isGranted ? null : nowIso,
    ],
  );

  if (parsed.data.consentType === 'parent_portal_link' && parsed.data.status === 'withdrawn') {
    await dbQuery(
      "UPDATE public.guardian_links SET link_status = 'revoked' WHERE student_id = $1",
      [session.studentProfile.id],
    );
  }
  if (parsed.data.consentType === 'teacher_data_sharing' && parsed.data.status === 'withdrawn') {
    await dbQuery(
      "UPDATE public.class_members SET membership_status = 'left' WHERE student_id = $1",
      [session.studentProfile.id],
    );
  }

  await writeAuditLog({
    actorUserId: session.user.id,
    actorRole: 'student',
    action: `student.consent.${parsed.data.status}`,
    targetEntity: 'consent_records',
    targetId: parsed.data.consentType,
    afterState: parsed.data,
  });

  return NextResponse.json({ ok: true });
}
