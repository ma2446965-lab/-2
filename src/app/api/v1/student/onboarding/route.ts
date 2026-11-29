import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentSession } from '@/lib/auth/session';
import { getStudentOnboardingState, saveStudentOnboarding } from '@/modules/academic/service';

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.studentProfile) {
    return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
  }
  const data = await getStudentOnboardingState(session.studentProfile.id);
  return NextResponse.json(data);
}

const onboardingSchema = z.object({
  trackId: z.string().uuid().nullable().optional(),
  dailyStudyCapacityMins: z.number().int().min(60).max(720),
  preferredStudyWindow: z.enum(['morning', 'afternoon', 'evening', 'late_night']),
  subjects: z
    .array(
      z.object({
        subjectId: z.string().uuid(),
        teacherDisplayName: z.string().max(150).optional(),
        studyPlatformName: z.string().max(150).optional(),
        priorityWeight: z.number().int().min(1).max(5).optional(),
      }),
    )
    .min(1, 'اختر مادة واحدة على الأقل'),
});

export async function POST(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session || !session.studentProfile) {
      return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
    }
    const body = await req.json();
    const parsed = onboardingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'بيانات الإعداد غير صالحة' },
        { status: 400 },
      );
    }

    await saveStudentOnboarding({
      studentId: session.studentProfile.id,
      userId: session.user.id,
      trackId: parsed.data.trackId ?? session.studentProfile.trackId,
      dailyStudyCapacityMins: parsed.data.dailyStudyCapacityMins,
      preferredStudyWindow: parsed.data.preferredStudyWindow,
      subjects: parsed.data.subjects,
    });

    return NextResponse.json({ ok: true, redirectTo: '/student' });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
