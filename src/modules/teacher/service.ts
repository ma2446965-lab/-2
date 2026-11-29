import { dbQuery, withTransaction } from '@/lib/db';
import { writeAuditLog } from '@/lib/security/audit';
import { generatePublicCode } from '@/lib/security/crypto';
import { parseDelimitedRows } from '@/modules/integrations/importer';

export async function getTeacherDashboardData(userId: string) {
  const profileRes = await dbQuery<{
    id: string;
    teacher_code: string;
    full_name: string;
    specialization: string;
    approval_status: string;
  }>(
    'SELECT id, teacher_code, full_name, specialization, approval_status FROM public.teacher_profiles WHERE user_id = $1 LIMIT 1',
    [userId],
  );
  const teacher = profileRes.rows[0];
  if (!teacher) return null;

  const [classesRes, assignmentsRes, examsRes, announcementsRes, importsRes] = await Promise.all([
    dbQuery<{
      id: string;
      name: string;
      invite_code: string;
      schedule_summary: string | null;
      subject_name: string | null;
      grade_name: string | null;
      member_count: number;
    }>(
      `SELECT tc.id, tc.name, tc.invite_code, tc.schedule_summary,
              s.name_ar AS subject_name, gr.name_ar AS grade_name,
              (SELECT count(*)::int FROM public.class_members cm WHERE cm.class_id = tc.id AND cm.membership_status = 'active') AS member_count
       FROM public.teacher_classes tc
       LEFT JOIN public.subjects s ON s.id = tc.subject_id
       LEFT JOIN public.grades gr ON gr.id = tc.grade_id
       WHERE tc.teacher_id = $1
       ORDER BY tc.created_at DESC`,
      [teacher.id],
    ),
    dbQuery<{ id: string; class_id: string; class_name: string; title: string; due_at: string | null; published_at: string }>(
      `SELECT ta.id, ta.class_id, tc.name AS class_name, ta.title, ta.due_at::text, ta.published_at::text
       FROM public.teacher_assignments ta
       JOIN public.teacher_classes tc ON tc.id = ta.class_id
       WHERE tc.teacher_id = $1
       ORDER BY ta.published_at DESC LIMIT 20`,
      [teacher.id],
    ),
    dbQuery<{ id: string; class_id: string; class_name: string; title: string; exam_date: string; max_score: number }>(
      `SELECT te.id, te.class_id, tc.name AS class_name, te.title, te.exam_date::text, te.max_score::float8
       FROM public.teacher_exams te
       JOIN public.teacher_classes tc ON tc.id = te.class_id
       WHERE tc.teacher_id = $1
       ORDER BY te.exam_date DESC LIMIT 20`,
      [teacher.id],
    ),
    dbQuery<{ id: string; class_name: string; title: string; body: string; published_at: string }>(
      `SELECT tan.id, tc.name AS class_name, tan.title, tan.body, tan.published_at::text
       FROM public.teacher_announcements tan
       JOIN public.teacher_classes tc ON tc.id = tan.class_id
       WHERE tan.teacher_id = $1
       ORDER BY tan.published_at DESC LIMIT 15`,
      [teacher.id],
    ),
    dbQuery<{
      id: string;
      class_id: string;
      raw_student_identifier: string;
      score: number | null;
      max_score: number | null;
      status: string;
      error_message: string | null;
      student_name: string | null;
    }>(
      `SELECT tgi.id, tgi.class_id, tgi.raw_student_identifier, tgi.score::float8,
              tgi.max_score::float8, tgi.status, tgi.error_message, sp.full_name AS student_name
       FROM public.teacher_grade_imports tgi
       LEFT JOIN public.student_profiles sp ON sp.id = tgi.matched_student_id
       WHERE tgi.teacher_id = $1
       ORDER BY tgi.created_at DESC LIMIT 50`,
      [teacher.id],
    ),
  ]);

  // Enrolled consented members per teacher's classes ONLY (strictly isolated)
  const membersRes = await dbQuery<{
    class_id: string;
    student_id: string;
    student_code: string;
    full_name: string;
    joined_at: string | null;
  }>(
    `SELECT cm.class_id, sp.id AS student_id, sp.student_code, sp.full_name, cm.joined_at::text
     FROM public.class_members cm
     JOIN public.teacher_classes tc ON tc.id = cm.class_id
     JOIN public.student_profiles sp ON sp.id = cm.student_id
     WHERE tc.teacher_id = $1 AND cm.membership_status = 'active'
     ORDER BY cm.joined_at DESC`,
    [teacher.id],
  );

  return {
    teacher,
    classes: classesRes.rows,
    members: membersRes.rows,
    assignments: assignmentsRes.rows,
    exams: examsRes.rows,
    announcements: announcementsRes.rows,
    gradeImports: importsRes.rows,
  };
}

export async function createTeacherClass(params: {
  userId: string;
  name: string;
  subjectId?: string | null;
  gradeId?: string | null;
  scheduleSummary?: string;
}) {
  const teacherRes = await dbQuery<{ id: string; approval_status: string }>(
    'SELECT id, approval_status FROM public.teacher_profiles WHERE user_id = $1 LIMIT 1',
    [params.userId],
  );
  const teacher = teacherRes.rows[0];
  if (!teacher) throw new Error('ملف المدرس غير موجود');
  if (teacher.approval_status !== 'approved') {
    throw new Error('لا يمكن إنشاء مجموعات قبل اعتماد حساب المدرس من الإدارة.');
  }

  const inviteCode = generatePublicCode('CLS', 5);
  const ins = await dbQuery<{ id: string }>(
    `INSERT INTO public.teacher_classes (teacher_id, subject_id, grade_id, name, invite_code, schedule_summary)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [
      teacher.id,
      params.subjectId || null,
      params.gradeId || null,
      params.name.trim(),
      inviteCode,
      params.scheduleSummary?.trim() || null,
    ],
  );
  return { classId: ins.rows[0].id, inviteCode };
}

export async function studentJoinClassByCode(params: {
  studentId: string;
  userId: string;
  inviteCode: string;
}) {
  return withTransaction(async (tx) => {
    const clsRes = await tx.query<{
      id: string;
      name: string;
      teacher_name: string;
      subject_id: string | null;
    }>(
      `SELECT tc.id, tc.name, tp.full_name AS teacher_name, tc.subject_id
       FROM public.teacher_classes tc
       JOIN public.teacher_profiles tp ON tp.id = tc.teacher_id
       WHERE upper(tc.invite_code) = $1 AND tc.is_active = true
       LIMIT 1`,
      [params.inviteCode.trim().toUpperCase()],
    );
    const cls = clsRes.rows[0];
    if (!cls) throw new Error('كود المجموعة غير صحيح أو غير نشط');

    // Record explicit PDPL consent for sharing progress with this teacher group
    const consentIns = await tx.query<{ id: string }>(
      `INSERT INTO public.consent_records (
        subject_user_id, consent_type, status, granted_at, expires_at
      )
      VALUES ($1, 'teacher_data_sharing', 'granted', now(), now() + interval '365 days')
      RETURNING id`,
      [params.userId],
    );

    await tx.query(
      `INSERT INTO public.class_members (class_id, student_id, membership_status, consent_record_id, joined_at)
       VALUES ($1, $2, 'active', $3, now())
       ON CONFLICT (class_id, student_id) DO UPDATE
         SET membership_status = 'active',
             consent_record_id = EXCLUDED.consent_record_id,
             joined_at = now()`,
      [cls.id, params.studentId, consentIns.rows[0].id],
    );

    await writeAuditLog(
      {
        actorUserId: params.userId,
        actorRole: 'student',
        action: 'student.class.joined',
        targetEntity: 'teacher_classes',
        targetId: cls.id,
        afterState: { className: cls.name, inviteCode: params.inviteCode },
      },
      tx,
    );

    return { classId: cls.id, className: cls.name, teacherName: cls.teacher_name };
  });
}

export async function publishTeacherAssignment(params: {
  userId: string;
  classId: string;
  title: string;
  description?: string;
  dueAt?: string;
}) {
  return withTransaction(async (tx) => {
    const clsRes = await tx.query<{ id: string; teacher_id: string; subject_id: string | null; name: string }>(
      `SELECT tc.id, tc.teacher_id, tc.subject_id, tc.name
       FROM public.teacher_classes tc
       JOIN public.teacher_profiles tp ON tp.id = tc.teacher_id
       WHERE tc.id = $1 AND tp.user_id = $2`,
      [params.classId, params.userId],
    );
    const cls = clsRes.rows[0];
    if (!cls) throw new Error('المجموعة غير موجودة أو غير مصرح بها');

    const assignIns = await tx.query<{ id: string }>(
      `INSERT INTO public.teacher_assignments (class_id, title, description, due_at)
       VALUES ($1, $2, $3, $4::timestamptz) RETURNING id`,
      [cls.id, params.title.trim(), params.description?.trim() || null, params.dueAt || null],
    );
    const assignmentId = assignIns.rows[0].id;

    // Sync assignment ONLY to active consented students in this group
    const members = await tx.query<{ student_id: string; user_id: string }>(
      `SELECT cm.student_id, sp.user_id
       FROM public.class_members cm
       JOIN public.student_profiles sp ON sp.id = cm.student_id
       WHERE cm.class_id = $1 AND cm.membership_status = 'active'`,
      [cls.id],
    );

    for (const m of members.rows) {
      const stuSub = cls.subject_id
        ? await tx.query<{ id: string }>(
            'SELECT id FROM public.student_subjects WHERE student_id = $1 AND subject_id = $2 AND is_archived = false LIMIT 1',
            [m.student_id, cls.subject_id],
          )
        : { rows: [] };

      await tx.query(
        `INSERT INTO public.tasks (
          student_id, student_subject_id, teacher_assignment_id, title, description,
          priority, estimated_mins, due_at, scheduled_for_date, status
        )
        VALUES ($1, $2, $3, $4, $5, 'high', 45, $6::timestamptz, CURRENT_DATE, 'todo')`,
        [
          m.student_id,
          stuSub.rows[0]?.id ?? null,
          assignmentId,
          `واجب (${cls.name}): ${params.title.trim()}`,
          params.description?.trim() || null,
          params.dueAt || null,
        ],
      );
      await tx.query(
        `INSERT INTO public.notifications (user_id, type, channel, title, body, action_url)
         VALUES ($1, 'homework', 'in_app', $2, $3, '/student/planner')`,
        [m.user_id, `واجب جديد في ${cls.name}`, params.title.trim()],
      );
    }

    return { assignmentId, syncedStudents: members.rows.length };
  });
}

export async function publishTeacherAnnouncement(params: {
  userId: string;
  classId: string;
  title: string;
  body: string;
}) {
  return withTransaction(async (tx) => {
    const clsRes = await tx.query<{ id: string; teacher_id: string; name: string }>(
      `SELECT tc.id, tc.teacher_id, tc.name
       FROM public.teacher_classes tc
       JOIN public.teacher_profiles tp ON tp.id = tc.teacher_id
       WHERE tc.id = $1 AND tp.user_id = $2`,
      [params.classId, params.userId],
    );
    const cls = clsRes.rows[0];
    if (!cls) throw new Error('المجموعة غير موجودة أو غير مصرح بها');

    const ann = await tx.query<{ id: string }>(
      `INSERT INTO public.teacher_announcements (class_id, teacher_id, title, body)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [cls.id, cls.teacher_id, params.title.trim(), params.body.trim()],
    );

    const members = await tx.query<{ user_id: string }>(
      `SELECT sp.user_id FROM public.class_members cm
       JOIN public.student_profiles sp ON sp.id = cm.student_id
       WHERE cm.class_id = $1 AND cm.membership_status = 'active'`,
      [cls.id],
    );

    for (const m of members.rows) {
      await tx.query(
        `INSERT INTO public.notifications (user_id, type, channel, title, body, action_url)
         VALUES ($1, 'teacher_announcement', 'in_app', $2, $3, '/student')`,
        [m.user_id, `إعلان من ${cls.name}: ${params.title.trim()}`, params.body.trim()],
      );
    }

    return { announcementId: ann.rows[0].id, notifiedCount: members.rows.length };
  });
}

/**
 * Strictly isolated Teacher Grade CSV Import:
 * Only matches Student IDs (`ST-26-...`) of ACTIVE consented members inside `classId`.
 * Non-member IDs remain `staged_unclaimed` and NEVER expose student profiles.
 */
export async function stageAndCommitTeacherGradeCsv(params: {
  userId: string;
  classId: string;
  examTitle: string;
  maxScore: number;
  csvText: string;
  commitNow: boolean;
}) {
  return withTransaction(async (tx) => {
    const clsRes = await tx.query<{ id: string; teacher_id: string; subject_id: string | null; name: string }>(
      `SELECT tc.id, tc.teacher_id, tc.subject_id, tc.name
       FROM public.teacher_classes tc
       JOIN public.teacher_profiles tp ON tp.id = tc.teacher_id
       WHERE tc.id = $1 AND tp.user_id = $2`,
      [params.classId, params.userId],
    );
    const cls = clsRes.rows[0];
    if (!cls) throw new Error('المجموعة غير مصرح بها');

    const parsedRows = parseDelimitedRows(params.csvText);
    if (parsedRows.length === 0) throw new Error('الملف فارغ');
    const firstLower = parsedRows[0].join(' ').toLowerCase();
    const dataRows =
      firstLower.includes('student') || firstLower.includes('كود') || firstLower.includes('score')
        ? parsedRows.slice(1)
        : parsedRows;

    const teacherExamIns = await tx.query<{ id: string }>(
      `INSERT INTO public.teacher_exams (class_id, title, exam_date, max_score)
       VALUES ($1, $2, now(), $3) RETURNING id`,
      [cls.id, params.examTitle.trim(), params.maxScore],
    );
    const teacherExamId = teacherExamIns.rows[0].id;

    const jobIns = await tx.query<{ id: string }>(
      `INSERT INTO public.data_import_jobs (user_id, source_type, status, total_rows)
       VALUES ($1, 'teacher_portal', $2, $3) RETURNING id`,
      [params.userId, params.commitNow ? 'committed' : 'awaiting_review', dataRows.length],
    );
    const jobId = jobIns.rows[0].id;

    let matchedCount = 0;
    let unclaimedCount = 0;

    for (const cols of dataRows) {
      const rawCode = (cols[0] || '').trim().toUpperCase();
      const score = Number(cols[1]);
      if (!rawCode || Number.isNaN(score) || score < 0 || score > params.maxScore) {
        await tx.query(
          `INSERT INTO public.teacher_grade_imports (
            teacher_id, class_id, teacher_exam_id, import_job_id, raw_student_identifier,
            score, max_score, status, error_message
          )
          VALUES ($1, $2, $3, $4, $5, NULL, $6, 'error', 'بيانات كود الطالب أو الدرجة غير صالحة')`,
          [cls.teacher_id, cls.id, teacherExamId, jobId, rawCode || 'فارغ', params.maxScore],
        );
        continue;
      }

      // STRICT GROUP ISOLATION: Match ONLY if student is an active consented member of THIS class
      const memberRes = await tx.query<{ student_id: string; stu_sub_id: string | null }>(
        `SELECT cm.student_id,
                (SELECT ss.id FROM public.student_subjects ss
                 WHERE ss.student_id = cm.student_id
                   AND ($3::uuid IS NULL OR ss.subject_id = $3)
                   AND ss.is_archived = false
                 LIMIT 1) AS stu_sub_id
         FROM public.class_members cm
         JOIN public.student_profiles sp ON sp.id = cm.student_id
         WHERE cm.class_id = $1
           AND cm.membership_status = 'active'
           AND upper(sp.student_code) = $2
         LIMIT 1`,
        [cls.id, rawCode, cls.subject_id],
      );

      const member = memberRes.rows[0];
      if (!member) {
        unclaimedCount++;
        await tx.query(
          `INSERT INTO public.teacher_grade_imports (
            teacher_id, class_id, teacher_exam_id, import_job_id, raw_student_identifier,
            score, max_score, status, error_message
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, 'staged_unclaimed', 'الطالب غير منضم لهذه المجموعة بموافقة نشطة')`,
          [cls.teacher_id, cls.id, teacherExamId, jobId, rawCode, score, params.maxScore],
        );
        continue;
      }

      matchedCount++;
      const importStatus = params.commitNow ? 'committed' : 'matched_pending_review';
      await tx.query(
        `INSERT INTO public.teacher_grade_imports (
          teacher_id, class_id, teacher_exam_id, import_job_id, raw_student_identifier,
          matched_student_id, score, max_score, status
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          cls.teacher_id,
          cls.id,
          teacherExamId,
          jobId,
          rawCode,
          member.student_id,
          score,
          params.maxScore,
          importStatus,
        ],
      );

      if (params.commitNow && member.stu_sub_id) {
        const examIns = await tx.query<{ id: string }>(
          `INSERT INTO public.exams (student_id, student_subject_id, teacher_exam_id, title, exam_date, max_score, status)
           VALUES ($1, $2, $3, $4, now(), $5, 'completed') RETURNING id`,
          [member.student_id, member.stu_sub_id, teacherExamId, `${cls.name}: ${params.examTitle.trim()}`, params.maxScore],
        );
        const pct = Math.round((score / params.maxScore) * 10000) / 100;
        await tx.query(
          `INSERT INTO public.exam_results (
            exam_id, student_id, score_obtained, max_score, percentage, source, is_estimated
          )
          VALUES ($1, $2, $3, $4, $5, 'teacher_upload', false)`,
          [examIns.rows[0].id, member.student_id, score, params.maxScore, pct],
        );
      }
    }

    await tx.query(
      'UPDATE public.data_import_jobs SET valid_rows = $2, error_rows = $3 WHERE id = $1',
      [jobId, matchedCount, unclaimedCount],
    );

    await writeAuditLog(
      {
        actorUserId: params.userId,
        actorRole: 'teacher',
        action: 'teacher.grades.import',
        targetEntity: 'teacher_classes',
        targetId: cls.id,
        afterState: { matchedCount, unclaimedCount, commitNow: params.commitNow },
      },
      tx,
    );

    return { jobId, matchedCount, unclaimedCount };
  });
}
