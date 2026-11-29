import { dbQuery, withTransaction } from '@/lib/db';
import { writeAuditLog } from '@/lib/security/audit';

export interface ScheduleBlock {
  id: string;
  kind: 'lesson' | 'backlog_recovery' | 'task' | 'exam_revision' | 'break';
  title: string;
  subjectName: string;
  subjectColor: string;
  startTime: string;
  durationMins: number;
  refId: string;
  priority: string;
  status: string;
}

const WINDOW_START_HOUR: Record<string, number> = {
  morning: 7,
  afternoon: 13,
  evening: 17,
  late_night: 21,
};

function formatClock(totalMinutesFromMidnight: number): string {
  const normalized = ((totalMinutesFromMidnight % 1440) + 1440) % 1440;
  const hh = String(Math.floor(normalized / 60)).padStart(2, '0');
  const mm = String(normalized % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export async function listStudentWorkspaceOverview(studentId: string) {
  const today = new Date().toISOString().slice(0, 10);

  const [lessonsRes, tasksRes, scheduleRes, examsRes, focusStatsRes] = await Promise.all([
    dbQuery<{
      id: string;
      student_subject_id: string;
      subject_name: string;
      color_hex: string;
      title: string;
      instructor_name: string | null;
      location_or_url: string | null;
      starts_at: string;
      duration_mins: number;
      attendance_status: string;
      notes: string | null;
    }>(
      `SELECT l.id, l.student_subject_id, s.name_ar AS subject_name, s.color_hex,
              l.title, l.instructor_name, l.location_or_url, l.starts_at::text,
              l.duration_mins, l.attendance_status, l.notes
       FROM public.lessons l
       JOIN public.student_subjects ss ON ss.id = l.student_subject_id
       JOIN public.subjects s ON s.id = ss.subject_id
       WHERE l.student_id = $1
       ORDER BY l.starts_at ASC
       LIMIT 60`,
      [studentId],
    ),
    dbQuery<{
      id: string;
      student_subject_id: string | null;
      subject_name: string | null;
      color_hex: string | null;
      lesson_id: string | null;
      title: string;
      description: string | null;
      priority: string;
      estimated_mins: number;
      due_at: string | null;
      scheduled_for_date: string | null;
      status: string;
      is_backlog: boolean;
      reschedule_count: number;
      completed_at: string | null;
    }>(
      `SELECT t.id, t.student_subject_id, s.name_ar AS subject_name, s.color_hex,
              t.lesson_id, t.title, t.description, t.priority, t.estimated_mins,
              t.due_at::text, t.scheduled_for_date::text, t.status, t.is_backlog,
              t.reschedule_count, t.completed_at::text
       FROM public.tasks t
       LEFT JOIN public.student_subjects ss ON ss.id = t.student_subject_id
       LEFT JOIN public.subjects s ON s.id = ss.subject_id
       WHERE t.student_id = $1
       ORDER BY (t.status = 'completed') ASC,
                CASE t.priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
                t.due_at ASC NULLS LAST,
                t.created_at DESC
       LIMIT 100`,
      [studentId],
    ),
    dbQuery<{
      id: string;
      plan_date: string;
      available_minutes: number;
      generated_by: string;
      blocks_json: ScheduleBlock[];
      completion_rate: number;
      last_rebalanced_at: string | null;
    }>(
      `SELECT id, plan_date::text, available_minutes, generated_by, blocks_json,
              completion_rate::float8, last_rebalanced_at::text
       FROM public.schedules
       WHERE student_id = $1 AND plan_date = $2::date
       LIMIT 1`,
      [studentId, today],
    ),
    dbQuery<{
      id: string;
      title: string;
      subject_name: string;
      color_hex: string;
      exam_date: string;
      max_score: number;
      status: string;
      revision_plan_status: string;
    }>(
      `SELECT e.id, e.title, s.name_ar AS subject_name, s.color_hex,
              e.exam_date::text, e.max_score::float8, e.status, e.revision_plan_status
       FROM public.exams e
       JOIN public.student_subjects ss ON ss.id = e.student_subject_id
       JOIN public.subjects s ON s.id = ss.subject_id
       WHERE e.student_id = $1 AND e.status = 'upcoming'
       ORDER BY e.exam_date ASC
       LIMIT 10`,
      [studentId],
    ),
    dbQuery<{ mins_7d: number; sessions_7d: number }>(
      `SELECT COALESCE(SUM(actual_mins), 0)::int AS mins_7d,
              count(*)::int AS sessions_7d
       FROM public.focus_sessions
       WHERE student_id = $1 AND status = 'completed' AND started_at >= now() - interval '7 days'`,
      [studentId],
    ),
  ]);

  let todaySchedule = scheduleRes.rows[0] || null;
  if (!todaySchedule) {
    todaySchedule = await generateOrRebalanceDailyPlan(studentId, today);
  }

  return {
    lessons: lessonsRes.rows,
    tasks: tasksRes.rows,
    todaySchedule,
    upcomingExams: examsRes.rows,
    focusStats: focusStatsRes.rows[0] || { mins_7d: 0, sessions_7d: 0 },
  };
}

export async function generateOrRebalanceDailyPlan(studentId: string, planDateIso?: string) {
  const planDate = planDateIso || new Date().toISOString().slice(0, 10);

  const [profileRes, lessonsRes, tasksRes, examsRes] = await Promise.all([
    dbQuery<{ daily_study_capacity_mins: number; preferred_study_window: string }>(
      'SELECT daily_study_capacity_mins, preferred_study_window FROM public.student_profiles WHERE id = $1',
      [studentId],
    ),
    dbQuery<{
      id: string;
      title: string;
      starts_at: string;
      duration_mins: number;
      attendance_status: string;
      subject_name: string;
      color_hex: string;
    }>(
      `SELECT l.id, l.title, l.starts_at::text, l.duration_mins, l.attendance_status,
              s.name_ar AS subject_name, s.color_hex
       FROM public.lessons l
       JOIN public.student_subjects ss ON ss.id = l.student_subject_id
       JOIN public.subjects s ON s.id = ss.subject_id
       WHERE l.student_id = $1 AND l.starts_at::date = $2::date AND l.attendance_status != 'missed'
       ORDER BY l.starts_at ASC`,
      [studentId, planDate],
    ),
    dbQuery<{
      id: string;
      title: string;
      priority: string;
      estimated_mins: number;
      status: string;
      is_backlog: boolean;
      subject_name: string | null;
      color_hex: string | null;
    }>(
      `SELECT t.id, t.title, t.priority, t.estimated_mins, t.status, t.is_backlog,
              s.name_ar AS subject_name, s.color_hex
       FROM public.tasks t
       LEFT JOIN public.student_subjects ss ON ss.id = t.student_subject_id
       LEFT JOIN public.subjects s ON s.id = ss.subject_id
       WHERE t.student_id = $1
         AND t.status IN ('todo', 'in_progress', 'overdue')
       ORDER BY t.is_backlog DESC,
                CASE t.priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
                t.due_at ASC NULLS LAST
       LIMIT 16`,
      [studentId],
    ),
    dbQuery<{
      id: string;
      title: string;
      exam_date: string;
      subject_name: string;
      color_hex: string;
    }>(
      `SELECT e.id, e.title, e.exam_date::text, s.name_ar AS subject_name, s.color_hex
       FROM public.exams e
       JOIN public.student_subjects ss ON ss.id = e.student_subject_id
       JOIN public.subjects s ON s.id = ss.subject_id
       WHERE e.student_id = $1
         AND e.status = 'upcoming'
         AND e.exam_date >= now()
         AND e.exam_date <= now() + interval '7 days'
       ORDER BY e.exam_date ASC
       LIMIT 3`,
      [studentId],
    ),
  ]);

  const capacity = profileRes.rows[0]?.daily_study_capacity_mins || 240;
  const startHour = WINDOW_START_HOUR[profileRes.rows[0]?.preferred_study_window || 'evening'] ?? 17;
  let cursorMinutes = startHour * 60;
  let remainingCapacity = capacity;

  const blocks: ScheduleBlock[] = [];

  // 1. Scheduled lessons for today
  for (const lesson of lessonsRes.rows) {
    const dt = new Date(lesson.starts_at);
    const startClock = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    blocks.push({
      id: `blk-les-${lesson.id}`,
      kind: 'lesson',
      title: lesson.title,
      subjectName: lesson.subject_name,
      subjectColor: lesson.color_hex,
      startTime: startClock,
      durationMins: lesson.duration_mins,
      refId: lesson.id,
      priority: 'high',
      status: lesson.attendance_status,
    });
  }

  // 2. Urgent Exam Revision Blocks (exams within 7 days)
  for (const exam of examsRes.rows) {
    if (remainingCapacity < 35) break;
    const dur = Math.min(45, remainingCapacity);
    blocks.push({
      id: `blk-ex-${exam.id}`,
      kind: 'exam_revision',
      title: `مراجعة مركزة: ${exam.title}`,
      subjectName: exam.subject_name,
      subjectColor: exam.color_hex,
      startTime: formatClock(cursorMinutes),
      durationMins: dur,
      refId: exam.id,
      priority: 'critical',
      status: 'todo',
    });
    cursorMinutes += dur + 10;
    remainingCapacity -= dur;
  }

  // 3. Backlog Recovery & Prioritized Tasks bounded by student capacity
  for (const task of tasksRes.rows) {
    if (remainingCapacity < 20) break;
    const dur = Math.min(task.estimated_mins || 40, remainingCapacity);
    blocks.push({
      id: `blk-tsk-${task.id}`,
      kind: task.is_backlog ? 'backlog_recovery' : 'task',
      title: task.title,
      subjectName: task.subject_name || 'مذاكرة عامة',
      subjectColor: task.color_hex || '#0D9488',
      startTime: formatClock(cursorMinutes),
      durationMins: dur,
      refId: task.id,
      priority: task.priority,
      status: task.status,
    });
    cursorMinutes += dur + 10;
    remainingCapacity -= dur;
  }

  const allCompleted = await dbQuery<{ total: number; done: number }>(
    `SELECT count(*)::int AS total,
            count(*) FILTER (WHERE status = 'completed')::int AS done
     FROM public.tasks WHERE student_id = $1`,
    [studentId],
  );
  const tStat = allCompleted.rows[0] || { total: 0, done: 0 };
  const completionRate = tStat.total > 0 ? Math.round((tStat.done / tStat.total) * 100) : 0;

  const upsert = await dbQuery<{
    id: string;
    plan_date: string;
    available_minutes: number;
    generated_by: string;
    blocks_json: ScheduleBlock[];
    completion_rate: number;
    last_rebalanced_at: string | null;
  }>(
    `INSERT INTO public.schedules (
      student_id, plan_date, available_minutes, generated_by, blocks_json, completion_rate, last_rebalanced_at
    )
    VALUES ($1, $2::date, $3, 'deterministic_engine', $4::jsonb, $5, now())
    ON CONFLICT (student_id, plan_date) DO UPDATE
      SET available_minutes = EXCLUDED.available_minutes,
          blocks_json = EXCLUDED.blocks_json,
          completion_rate = EXCLUDED.completion_rate,
          last_rebalanced_at = now()
    RETURNING id, plan_date::text, available_minutes, generated_by, blocks_json,
              completion_rate::float8, last_rebalanced_at::text`,
    [studentId, planDate, capacity, JSON.stringify(blocks), completionRate],
  );

  return upsert.rows[0];
}

export async function createStudentLesson(params: {
  studentId: string;
  studentSubjectId: string;
  title: string;
  instructorName?: string;
  locationOrUrl?: string;
  startsAt: string;
  durationMins: number;
  notes?: string;
}) {
  const res = await dbQuery<{ id: string }>(
    `INSERT INTO public.lessons (
      student_id, student_subject_id, title, instructor_name, location_or_url,
      starts_at, duration_mins, attendance_status, notes
    )
    VALUES ($1, $2, $3, $4, $5, $6::timestamptz, $7, 'upcoming', $8)
    RETURNING id`,
    [
      params.studentId,
      params.studentSubjectId,
      params.title.trim(),
      params.instructorName?.trim() || null,
      params.locationOrUrl?.trim() || null,
      params.startsAt,
      params.durationMins,
      params.notes?.trim() || null,
    ],
  );
  await generateOrRebalanceDailyPlan(params.studentId);
  return res.rows[0].id;
}

/**
 * Missed Lesson Recovery Engine:
 * Marking a lesson as `missed` automatically divides recovery into bite-sized
 * backlog tasks so the student never faces an overwhelming wall of missed classes.
 */
export async function updateLessonAttendance(params: {
  studentId: string;
  userId: string;
  lessonId: string;
  attendanceStatus: 'upcoming' | 'attended' | 'missed' | 'rescheduled';
}) {
  const result = await withTransaction(async (tx) => {
    const lesRes = await tx.query<{
      id: string;
      student_subject_id: string;
      title: string;
      duration_mins: number;
      attendance_status: string;
    }>(
      'SELECT id, student_subject_id, title, duration_mins, attendance_status FROM public.lessons WHERE id = $1 AND student_id = $2 FOR UPDATE',
      [params.lessonId, params.studentId],
    );
    const lesson = lesRes.rows[0];
    if (!lesson) throw new Error('الحصة غير موجودة');

    await tx.query('UPDATE public.lessons SET attendance_status = $2 WHERE id = $1', [
      lesson.id,
      params.attendanceStatus,
    ]);

    let recoveryTasksCreated = 0;
    if (params.attendanceStatus === 'missed') {
      const existingBacklog = await tx.query<{ c: number }>(
        'SELECT count(*)::int AS c FROM public.tasks WHERE student_id = $1 AND lesson_id = $2 AND is_backlog = true',
        [params.studentId, lesson.id],
      );
      if ((existingBacklog.rows[0]?.c ?? 0) === 0) {
        const chunkCount = lesson.duration_mins >= 80 ? 2 : 1;
        const perChunkMins = Math.max(30, Math.round(lesson.duration_mins / chunkCount));
        for (let i = 0; i < chunkCount; i++) {
          const schedDate = new Date(Date.now() + (i + 1) * 86400000).toISOString().slice(0, 10);
          await tx.query(
            `INSERT INTO public.tasks (
              student_id, student_subject_id, lesson_id, title, description,
              priority, estimated_mins, scheduled_for_date, due_at, status, is_backlog
            )
            VALUES ($1, $2, $3, $4, $5, 'high', $6, $7::date, $8::timestamptz, 'todo', true)`,
            [
              params.studentId,
              lesson.student_subject_id,
              lesson.id,
              chunkCount > 1
                ? `تدارك درس فائت (${i + 1}/${chunkCount}): ${lesson.title}`
                : `تدارك درس فائت: ${lesson.title}`,
              'تم التقسيم تلقائياً من محرك تعويض الدروس الفائتة لتسهيل الاستدراك بدون ضغط.',
              perChunkMins,
              schedDate,
              new Date(Date.now() + (i + 2) * 86400000).toISOString(),
            ],
          );
          recoveryTasksCreated++;
        }
      }
    }

    await writeAuditLog(
      {
        actorUserId: params.userId,
        actorRole: 'student',
        action: `student.lesson.${params.attendanceStatus}`,
        targetEntity: 'lessons',
        targetId: lesson.id,
        afterState: { recoveryTasksCreated },
      },
      tx,
    );

    return { recoveryTasksCreated };
  });

  await generateOrRebalanceDailyPlan(params.studentId);
  return result;
}

export async function createStudentTask(params: {
  studentId: string;
  studentSubjectId?: string | null;
  title: string;
  description?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  estimatedMins: number;
  dueAt?: string | null;
  isBacklog?: boolean;
}) {
  const res = await dbQuery<{ id: string }>(
    `INSERT INTO public.tasks (
      student_id, student_subject_id, title, description, priority,
      estimated_mins, due_at, scheduled_for_date, status, is_backlog
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz, CURRENT_DATE, 'todo', $8)
    RETURNING id`,
    [
      params.studentId,
      params.studentSubjectId || null,
      params.title.trim(),
      params.description?.trim() || null,
      params.priority,
      params.estimatedMins,
      params.dueAt || null,
      Boolean(params.isBacklog),
    ],
  );
  await generateOrRebalanceDailyPlan(params.studentId);
  return res.rows[0].id;
}

export async function updateStudentTask(params: {
  studentId: string;
  taskId: string;
  status?: 'todo' | 'in_progress' | 'completed' | 'overdue' | 'deferred';
  priority?: 'low' | 'medium' | 'high' | 'critical';
  scheduledForDate?: string;
  splitIntoSubtasks?: boolean;
}) {
  await withTransaction(async (tx) => {
    const taskRes = await tx.query<{
      id: string;
      student_subject_id: string | null;
      title: string;
      estimated_mins: number;
      priority: string;
      is_backlog: boolean;
    }>('SELECT id, student_subject_id, title, estimated_mins, priority, is_backlog FROM public.tasks WHERE id = $1 AND student_id = $2 FOR UPDATE', [
      params.taskId,
      params.studentId,
    ]);
    const task = taskRes.rows[0];
    if (!task) throw new Error('المهمة غير موجودة');

    if (params.splitIntoSubtasks && task.estimated_mins >= 40) {
      const half = Math.max(20, Math.round(task.estimated_mins / 2));
      for (let i = 1; i <= 2; i++) {
        await tx.query(
          `INSERT INTO public.tasks (
            student_id, student_subject_id, parent_task_id, title, priority,
            estimated_mins, scheduled_for_date, status, is_backlog
          )
          VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE, 'todo', $7)`,
          [
            params.studentId,
            task.student_subject_id,
            task.id,
            `${task.title} — جزء ${i}`,
            task.priority,
            half,
            task.is_backlog,
          ],
        );
      }
      await tx.query("UPDATE public.tasks SET status = 'deferred' WHERE id = $1", [task.id]);
      return;
    }

    const rescheduleBump = params.status === 'deferred' || Boolean(params.scheduledForDate) ? 1 : 0;
    await tx.query(
      `UPDATE public.tasks
       SET status = COALESCE($3, status),
           priority = COALESCE($4, priority),
           scheduled_for_date = COALESCE($5::date, scheduled_for_date),
           reschedule_count = reschedule_count + $6,
           completed_at = CASE WHEN $3::text = 'completed' THEN now() ELSE completed_at END
       WHERE id = $1 AND student_id = $2`,
      [
        params.taskId,
        params.studentId,
        params.status ?? null,
        params.priority ?? null,
        params.scheduledForDate ?? null,
        rescheduleBump,
      ],
    );
  });

  await generateOrRebalanceDailyPlan(params.studentId);
}
