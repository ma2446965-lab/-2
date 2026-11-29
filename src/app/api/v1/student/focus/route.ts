import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentSession } from '@/lib/auth/session';
import { assertStudentWorkspaceAccess } from '@/modules/workspace/entitlements';
import {
  finishFocusSession,
  getFocusHistoryAndStats,
  startFocusSession,
} from '@/modules/workspace/focus';

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.studentProfile) {
    return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
  }
  const data = await getFocusHistoryAndStats(session.studentProfile.id);
  return NextResponse.json(data);
}

const focusSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('start'),
    taskId: z.string().uuid().nullable().optional(),
    studentSubjectId: z.string().uuid().nullable().optional(),
    plannedMins: z.number().int().min(5).max(180).default(25),
    breakMins: z.number().int().min(0).max(30).default(5),
  }),
  z.object({
    kind: z.literal('finish'),
    sessionId: z.string().uuid(),
    actualMins: z.number().int().min(1).max(300),
    status: z.enum(['completed', 'interrupted']),
    markTaskCompleted: z.boolean().optional(),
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
    const parsed = focusSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });

    if (parsed.data.kind === 'start') {
      const sessionId = await startFocusSession({
        studentId: session.studentProfile.id,
        taskId: parsed.data.taskId,
        studentSubjectId: parsed.data.studentSubjectId,
        plannedMins: parsed.data.plannedMins,
        breakMins: parsed.data.breakMins,
      });
      return NextResponse.json({ ok: true, sessionId }, { status: 201 });
    }

    await finishFocusSession({
      studentId: session.studentProfile.id,
      sessionId: parsed.data.sessionId,
      actualMins: parsed.data.actualMins,
      status: parsed.data.status,
      markTaskCompleted: parsed.data.markTaskCompleted,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = (err as Error).message;
    return NextResponse.json({ error: msg }, { status: msg.startsWith('WORKSPACE_LOCKED') ? 402 : 400 });
  }
}
