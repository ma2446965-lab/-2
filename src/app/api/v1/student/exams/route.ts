import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentSession } from '@/lib/auth/session';
import { assertStudentWorkspaceAccess } from '@/modules/workspace/entitlements';
import {
  createStudentExam,
  getStudentExamsAndAnalytics,
  recordVerifiedExamResult,
} from '@/modules/workspace/exams';

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.studentProfile) {
    return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
  }
  const data = await getStudentExamsAndAnalytics(session.studentProfile.id);
  return NextResponse.json(data);
}

const examSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('create_exam'),
    studentSubjectId: z.string().uuid(),
    title: z.string().trim().min(2).max(200),
    examDate: z.string(),
    maxScore: z.number().positive().max(1000).default(100),
    coveredTopicIds: z.array(z.string().uuid()).optional(),
  }),
  z.object({
    kind: z.literal('record_result'),
    examId: z.string().uuid(),
    scoreObtained: z.number().min(0),
    maxScore: z.number().positive(),
    weakTopicIds: z.array(z.string().uuid()).optional(),
    notes: z.string().max(1000).optional(),
  }),
]);

export async function POST(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session || !session.studentProfile) {
      return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
    }
    await assertStudentWorkspaceAccess(session.studentProfile.id);

    const body = await req.json();
    const parsed = examSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });

    if (parsed.data.kind === 'create_exam') {
      const examId = await createStudentExam({
        studentId: session.studentProfile.id,
        studentSubjectId: parsed.data.studentSubjectId,
        title: parsed.data.title,
        examDate: parsed.data.examDate,
        maxScore: parsed.data.maxScore,
        coveredTopicIds: parsed.data.coveredTopicIds,
      });
      return NextResponse.json({ ok: true, examId }, { status: 201 });
    }

    const res = await recordVerifiedExamResult({
      studentId: session.studentProfile.id,
      examId: parsed.data.examId,
      scoreObtained: parsed.data.scoreObtained,
      maxScore: parsed.data.maxScore,
      source: 'manual_student',
      weakTopicIds: parsed.data.weakTopicIds,
      notes: parsed.data.notes,
    });
    return NextResponse.json({ ok: true, ...res }, { status: 201 });
  } catch (err) {
    const msg = (err as Error).message;
    return NextResponse.json({ error: msg }, { status: msg.startsWith('WORKSPACE_LOCKED') ? 402 : 400 });
  }
}
