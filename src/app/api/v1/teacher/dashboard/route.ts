import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentSession } from '@/lib/auth/session';
import {
  createTeacherClass,
  getTeacherDashboardData,
  publishTeacherAnnouncement,
  publishTeacherAssignment,
  stageAndCommitTeacherGradeCsv,
} from '@/modules/teacher/service';

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.roles.includes('teacher')) {
    return NextResponse.json({ error: 'حساب المدرس مطلوب' }, { status: 403 });
  }
  const data = await getTeacherDashboardData(session.user.id);
  if (!data) return NextResponse.json({ error: 'ملف المدرس غير موجود' }, { status: 404 });
  return NextResponse.json(data);
}

const teacherActionSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('create_class'),
    name: z.string().trim().min(2).max(160),
    subjectId: z.string().uuid().nullable().optional(),
    gradeId: z.string().uuid().nullable().optional(),
    scheduleSummary: z.string().max(300).optional(),
  }),
  z.object({
    kind: z.literal('publish_assignment'),
    classId: z.string().uuid(),
    title: z.string().trim().min(2).max(200),
    description: z.string().max(1000).optional(),
    dueAt: z.string().optional(),
  }),
  z.object({
    kind: z.literal('publish_announcement'),
    classId: z.string().uuid(),
    title: z.string().trim().min(2).max(200),
    body: z.string().trim().min(2).max(2000),
  }),
  z.object({
    kind: z.literal('import_grades'),
    classId: z.string().uuid(),
    examTitle: z.string().trim().min(2).max(200),
    maxScore: z.number().positive().max(1000).default(100),
    csvText: z.string().min(3).max(100000),
    commitNow: z.boolean().default(true),
  }),
]);

export async function POST(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session || !session.roles.includes('teacher')) {
      return NextResponse.json({ error: 'حساب المدرس مطلوب' }, { status: 403 });
    }

    const body = await req.json();
    const parsed = teacherActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });
    }

    const d = parsed.data;
    if (d.kind === 'create_class') {
      const res = await createTeacherClass({ userId: session.user.id, ...d });
      return NextResponse.json({ ok: true, ...res }, { status: 201 });
    }
    if (d.kind === 'publish_assignment') {
      const res = await publishTeacherAssignment({ userId: session.user.id, ...d });
      return NextResponse.json({ ok: true, ...res }, { status: 201 });
    }
    if (d.kind === 'publish_announcement') {
      const res = await publishTeacherAnnouncement({ userId: session.user.id, ...d });
      return NextResponse.json({ ok: true, ...res }, { status: 201 });
    }
    if (d.kind === 'import_grades') {
      const res = await stageAndCommitTeacherGradeCsv({ userId: session.user.id, ...d });
      return NextResponse.json({ ok: true, ...res }, { status: 201 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
