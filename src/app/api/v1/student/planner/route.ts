import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentSession } from '@/lib/auth/session';
import { assertStudentWorkspaceAccess } from '@/modules/workspace/entitlements';
import {
  createStudentLesson,
  createStudentTask,
  generateOrRebalanceDailyPlan,
  listStudentWorkspaceOverview,
  updateLessonAttendance,
  updateStudentTask,
} from '@/modules/workspace/planner';

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.studentProfile) {
    return NextResponse.json({ error: 'حساب الطالب مطلوب' }, { status: 401 });
  }
  const data = await listStudentWorkspaceOverview(session.studentProfile.id);
  return NextResponse.json(data);
}

const plannerActionSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('create_lesson'),
    studentSubjectId: z.string().uuid(),
    title: z.string().trim().min(2).max(200),
    instructorName: z.string().max(150).optional(),
    locationOrUrl: z.string().max(500).optional(),
    startsAt: z.string(),
    durationMins: z.number().int().min(15).max(360).default(90),
    notes: z.string().max(1000).optional(),
  }),
  z.object({
    kind: z.literal('lesson_attendance'),
    lessonId: z.string().uuid(),
    attendanceStatus: z.enum(['upcoming', 'attended', 'missed', 'rescheduled']),
  }),
  z.object({
    kind: z.literal('create_task'),
    studentSubjectId: z.string().uuid().nullable().optional(),
    title: z.string().trim().min(2).max(200),
    description: z.string().max(1000).optional(),
    priority: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
    estimatedMins: z.number().int().min(10).max(360).default(45),
    dueAt: z.string().nullable().optional(),
    isBacklog: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal('update_task'),
    taskId: z.string().uuid(),
    status: z.enum(['todo', 'in_progress', 'completed', 'overdue', 'deferred']).optional(),
    priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
    scheduledForDate: z.string().optional(),
    splitIntoSubtasks: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal('rebalance_today'),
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
    const parsed = plannerActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'بيانات غير صالحة' },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const studentId = session.studentProfile.id;

    if (d.kind === 'create_lesson') {
      const lessonId = await createStudentLesson({ studentId, ...d });
      return NextResponse.json({ ok: true, lessonId }, { status: 201 });
    }
    if (d.kind === 'lesson_attendance') {
      const res = await updateLessonAttendance({
        studentId,
        userId: session.user.id,
        lessonId: d.lessonId,
        attendanceStatus: d.attendanceStatus,
      });
      return NextResponse.json({ ok: true, ...res });
    }
    if (d.kind === 'create_task') {
      const taskId = await createStudentTask({ studentId, ...d });
      return NextResponse.json({ ok: true, taskId }, { status: 201 });
    }
    if (d.kind === 'update_task') {
      await updateStudentTask({ studentId, ...d });
      return NextResponse.json({ ok: true });
    }
    if (d.kind === 'rebalance_today') {
      const schedule = await generateOrRebalanceDailyPlan(studentId);
      return NextResponse.json({ ok: true, schedule });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = (err as Error).message;
    return NextResponse.json({ error: msg }, { status: msg.startsWith('WORKSPACE_LOCKED') ? 402 : 400 });
  }
}
