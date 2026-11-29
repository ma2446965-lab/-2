import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentSession } from '@/lib/auth/session';
import { dbQuery } from '@/lib/db';
import { assertStudentWorkspaceAccess } from '@/modules/workspace/entitlements';
import { studentJoinClassByCode } from '@/modules/teacher/service';

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.studentProfile) {
    return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
  }
  const [classesRes, announcementsRes] = await Promise.all([
    dbQuery<{
      id: string;
      name: string;
      invite_code: string;
      teacher_name: string;
      subject_name: string | null;
      joined_at: string | null;
    }>(
      `SELECT tc.id, tc.name, tc.invite_code, tp.full_name AS teacher_name,
              s.name_ar AS subject_name, cm.joined_at::text
       FROM public.class_members cm
       JOIN public.teacher_classes tc ON tc.id = cm.class_id
       JOIN public.teacher_profiles tp ON tp.id = tc.teacher_id
       LEFT JOIN public.subjects s ON s.id = tc.subject_id
       WHERE cm.student_id = $1 AND cm.membership_status = 'active'`,
      [session.studentProfile.id],
    ),
    dbQuery<{ id: string; class_name: string; title: string; body: string; published_at: string }>(
      `SELECT tan.id, tc.name AS class_name, tan.title, tan.body, tan.published_at::text
       FROM public.teacher_announcements tan
       JOIN public.teacher_classes tc ON tc.id = tan.class_id
       JOIN public.class_members cm ON cm.class_id = tc.id
       WHERE cm.student_id = $1 AND cm.membership_status = 'active'
       ORDER BY tan.published_at DESC
       LIMIT 15`,
      [session.studentProfile.id],
    ),
  ]);

  return NextResponse.json({ classes: classesRes.rows, announcements: announcementsRes.rows });
}

const joinSchema = z.object({
  inviteCode: z.string().trim().min(4).max(32),
});

export async function POST(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session || !session.studentProfile) {
      return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
    }
    await assertStudentWorkspaceAccess(session.studentProfile.id);

    const body = await req.json();
    const parsed = joinSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'كود المجموعة غير صالح' }, { status: 400 });

    const res = await studentJoinClassByCode({
      studentId: session.studentProfile.id,
      userId: session.user.id,
      inviteCode: parsed.data.inviteCode,
    });
    return NextResponse.json({ ok: true, ...res }, { status: 201 });
  } catch (err) {
    const msg = (err as Error).message;
    return NextResponse.json({ error: msg }, { status: msg.startsWith('WORKSPACE_LOCKED') ? 402 : 400 });
  }
}
