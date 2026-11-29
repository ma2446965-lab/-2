import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

export async function seedPhase3PreviewData() {
  const dataDir = path.resolve(process.cwd(), '.pglite-data');
  const db = new PGlite(dataDir);

  const check = await db.query('SELECT count(*)::int AS c FROM public.lessons');
  if (check.rows[0].c > 0) {
    console.log('Phase 3 preview records already populated.');
    await db.close();
    return;
  }

  const stuRes = await db.query(
    `SELECT sp.id, sp.user_id, sp.academic_system_id, sp.grade_id
     FROM public.student_profiles sp
     ORDER BY sp.created_at ASC
     LIMIT 6`,
  );

  for (const stu of stuRes.rows) {
    const subsRes = await db.query(
      `SELECT id FROM public.subjects
       WHERE academic_system_id = $1 AND grade_id = $2
       ORDER BY sort_order ASC LIMIT 4`,
      [stu.academic_system_id, stu.grade_id],
    );

    const enrolledIds = [];
    for (const s of subsRes.rows) {
      const ins = await db.query(
        `INSERT INTO public.student_subjects (student_id, subject_id, priority_weight)
         VALUES ($1, $2, 2)
         ON CONFLICT (student_id, subject_id) DO UPDATE SET is_archived = false
         RETURNING id`,
        [stu.id, s.id],
      );
      enrolledIds.push(ins.rows[0].id);
    }

    if (enrolledIds.length === 0) continue;

    // 2 lessons (1 attended, 1 missed with recovery backlog)
    await db.query(
      `INSERT INTO public.lessons (student_id, student_subject_id, title, instructor_name, starts_at, duration_mins, attendance_status)
       VALUES ($1, $2, 'حصة المراجعة الأولى', 'أ. كريم محمود', now() - interval '2 days', 90, 'attended')`,
      [stu.id, enrolledIds[0]],
    );
    const missedLesson = await db.query(
      `INSERT INTO public.lessons (student_id, student_subject_id, title, instructor_name, starts_at, duration_mins, attendance_status)
       VALUES ($1, $2, 'درس التوازن الكيميائي', 'د. ندى طارق', now() - interval '1 day', 90, 'missed') RETURNING id`,
      [stu.id, enrolledIds[1] || enrolledIds[0]],
    );

    await db.query(
      `INSERT INTO public.tasks (student_id, student_subject_id, lesson_id, title, priority, estimated_mins, scheduled_for_date, status, is_backlog)
       VALUES
         ($1, $2, $3, 'تعويض حصة (1/2): درس التوازن الكيميائي', 'high', 35, CURRENT_DATE, 'todo', true),
         ($1, $2, $3, 'تعويض حصة (2/2): درس التوازن الكيميائي', 'high', 35, CURRENT_DATE + 1, 'todo', true),
         ($1, $4, NULL, 'حل 25 مسألة تطبيقية', 'medium', 45, CURRENT_DATE, 'completed', false)`,
      [stu.id, enrolledIds[1] || enrolledIds[0], missedLesson.rows[0].id, enrolledIds[0]],
    );

    // Focus session
    await db.query(
      `INSERT INTO public.focus_sessions (student_id, student_subject_id, planned_mins, actual_mins, break_mins, started_at, ended_at, status)
       VALUES ($1, $2, 50, 50, 10, now() - interval '3 hours', now() - interval '2 hours', 'completed')`,
      [stu.id, enrolledIds[0]],
    );

    // 2 Exams + Verified results
    const ex1 = await db.query(
      `INSERT INTO public.exams (student_id, student_subject_id, title, exam_date, max_score, status)
       VALUES ($1, $2, 'كويز أكتوبر الموثق', now() - interval '5 days', 50, 'completed') RETURNING id`,
      [stu.id, enrolledIds[0]],
    );
    await db.query(
      `INSERT INTO public.exam_results (exam_id, student_id, score_obtained, max_score, percentage, source, is_estimated)
       VALUES ($1, $2, 44, 50, 88.00, 'manual_student', false)`,
      [ex1.rows[0].id, stu.id],
    );
    await db.query(
      `INSERT INTO public.exams (student_id, student_subject_id, title, exam_date, max_score, status)
       VALUES ($1, $2, 'امتحان شامل نهاية الوحدة', now() + interval '4 days', 100, 'upcoming')`,
      [stu.id, enrolledIds[0]],
    );
  }

  await db.close();
  console.log('Phase 3 demo preview dataset seeded.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedPhase3PreviewData().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
