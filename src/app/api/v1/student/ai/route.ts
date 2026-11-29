import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentSession } from '@/lib/auth/session';
import {
  askAiStudyCoach,
  generateStudentDiagnosticInsight,
  getStudentAiWorkspaceData,
  respondToAiInsight,
} from '@/modules/ai/engine';

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.studentProfile) {
    return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
  }
  const data = await getStudentAiWorkspaceData(session.studentProfile.id);
  return NextResponse.json(data);
}

const aiSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('generate_insight'),
    insightType: z
      .enum(['daily_priority', 'backlog_recovery', 'weak_topics', 'performance_delta', 'summary'])
      .optional(),
  }),
  z.object({
    kind: z.literal('feedback'),
    insightId: z.string().uuid(),
    decision: z.enum(['accepted', 'modified', 'rejected']),
  }),
  z.object({
    kind: z.literal('chat'),
    prompt: z.string().trim().min(2).max(1500),
  }),
]);

export async function POST(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session || !session.studentProfile) {
      return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
    }
    const body = await req.json();
    const parsed = aiSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });

    const d = parsed.data;
    if (d.kind === 'generate_insight') {
      const res = await generateStudentDiagnosticInsight({
        studentId: session.studentProfile.id,
        userId: session.user.id,
        insightType: d.insightType,
      });
      return NextResponse.json({ ok: true, ...res }, { status: 201 });
    }
    if (d.kind === 'feedback') {
      await respondToAiInsight({
        studentId: session.studentProfile.id,
        insightId: d.insightId,
        decision: d.decision,
      });
      return NextResponse.json({ ok: true });
    }
    if (d.kind === 'chat') {
      const res = await askAiStudyCoach({
        studentId: session.studentProfile.id,
        userId: session.user.id,
        prompt: d.prompt,
      });
      return NextResponse.json({ ok: true, ...res }, { status: 201 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
