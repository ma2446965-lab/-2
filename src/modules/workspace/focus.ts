import { dbQuery, withTransaction } from '@/lib/db';
import { generateOrRebalanceDailyPlan } from './planner';

export async function getFocusHistoryAndStats(studentId: string) {
  const [sessionsRes, summaryRes, bySubjectRes] = await Promise.all([
    dbQuery<{
      id: string;
      task_id: string | null;
      task_title: string | null;
      subject_name: string | null;
      color_hex: string | null;
      planned_mins: number;
      actual_mins: number;
      break_mins: number;
      started_at: string;
      ended_at: string | null;
      status: string;
    }>(
      `SELECT fs.id, fs.task_id, t.title AS task_title, s.name_ar AS subject_name, s.color_hex,
              fs.planned_mins, fs.actual_mins, fs.break_mins, fs.started_at::text, fs.ended_at::text, fs.status
       FROM public.focus_sessions fs
       LEFT JOIN public.tasks t ON t.id = fs.task_id
       LEFT JOIN public.student_subjects ss ON ss.id = fs.student_subject_id
       LEFT JOIN public.subjects s ON s.id = ss.subject_id
       WHERE fs.student_id = $1
       ORDER BY fs.started_at DESC
       LIMIT 30`,
      [studentId],
    ),
    dbQuery<{ today_mins: number; week_mins: number; completed_count: number }>(
      `SELECT
        COALESCE(SUM(CASE WHEN started_at::date = CURRENT_DATE AND status = 'completed' THEN actual_mins ELSE 0 END), 0)::int AS today_mins,
        COALESCE(SUM(CASE WHEN started_at >= now() - interval '7 days' AND status = 'completed' THEN actual_mins ELSE 0 END), 0)::int AS week_mins,
        count(*) FILTER (WHERE status = 'completed')::int AS completed_count
       FROM public.focus_sessions
       WHERE student_id = $1`,
      [studentId],
    ),
    dbQuery<{ subject_name: string; color_hex: string; minutes: number }>(
      `SELECT COALESCE(s.name_ar, 'مذاكرة حرة') AS subject_name,
              COALESCE(s.color_hex, '#0D9488') AS color_hex,
              COALESCE(SUM(fs.actual_mins), 0)::int AS minutes
       FROM public.focus_sessions fs
       LEFT JOIN public.student_subjects ss ON ss.id = fs.student_subject_id
       LEFT JOIN public.subjects s ON s.id = ss.subject_id
       WHERE fs.student_id = $1 AND fs.status = 'completed' AND fs.started_at >= now() - interval '30 days'
       GROUP BY 1, 2
       ORDER BY minutes DESC`,
      [studentId],
    ),
  ]);

  return {
    sessions: sessionsRes.rows,
    summary: summaryRes.rows[0] || { today_mins: 0, week_mins: 0, completed_count: 0 },
    bySubject: bySubjectRes.rows,
  };
}

export async function startFocusSession(params: {
  studentId: string;
  taskId?: string | null;
  studentSubjectId?: string | null;
  plannedMins: number;
  breakMins: number;
}) {
  return withTransaction(async (tx) => {
    // End any dangling in_progress session safely
    await tx.query(
      `UPDATE public.focus_sessions
       SET status = 'interrupted', ended_at = now()
       WHERE student_id = $1 AND status = 'in_progress'`,
      [params.studentId],
    );

    let resolvedSubjectId = params.studentSubjectId || null;
    if (params.taskId && !resolvedSubjectId) {
      const tRes = await tx.query<{ student_subject_id: string | null }>(
        'SELECT student_subject_id FROM public.tasks WHERE id = $1 AND student_id = $2',
        [params.taskId, params.studentId],
      );
      resolvedSubjectId = tRes.rows[0]?.student_subject_id ?? null;
    }

    if (params.taskId) {
      await tx.query(
        "UPDATE public.tasks SET status = 'in_progress' WHERE id = $1 AND student_id = $2 AND status = 'todo'",
        [params.taskId, params.studentId],
      );
    }

    const ins = await tx.query<{ id: string }>(
      `INSERT INTO public.focus_sessions (
        student_id, task_id, student_subject_id, planned_mins, break_mins, status
      )
      VALUES ($1, $2, $3, $4, $5, 'in_progress')
      RETURNING id`,
      [
        params.studentId,
        params.taskId || null,
        resolvedSubjectId,
        params.plannedMins,
        params.breakMins,
      ],
    );
    return ins.rows[0].id;
  });
}

export async function finishFocusSession(params: {
  studentId: string;
  sessionId: string;
  actualMins: number;
  status: 'completed' | 'interrupted';
  markTaskCompleted?: boolean;
}) {
  let completedTask = false;
  await withTransaction(async (tx) => {
    const fsRes = await tx.query<{ id: string; task_id: string | null }>(
      'SELECT id, task_id FROM public.focus_sessions WHERE id = $1 AND student_id = $2 FOR UPDATE',
      [params.sessionId, params.studentId],
    );
    const session = fsRes.rows[0];
    if (!session) throw new Error('جلسة التركيز غير موجودة');

    await tx.query(
      `UPDATE public.focus_sessions
       SET actual_mins = $2, status = $3, ended_at = now()
       WHERE id = $1`,
      [session.id, Math.max(1, params.actualMins), params.status],
    );

    if (params.markTaskCompleted && session.task_id) {
      await tx.query(
        "UPDATE public.tasks SET status = 'completed', completed_at = now() WHERE id = $1 AND student_id = $2",
        [session.task_id, params.studentId],
      );
      completedTask = true;
    }
  });

  if (completedTask) {
    await generateOrRebalanceDailyPlan(params.studentId);
  }
}
