import { dbQuery, withTransaction } from '@/lib/db';
import { writeAuditLog } from '@/lib/security/audit';

export async function linkParentToStudent(params: {
  parentUserId: string;
  studentCode: string;
  guardianPhoneLast4?: string;
}) {
  return withTransaction(async (tx) => {
    const parentRes = await tx.query<{ id: string }>(
      'SELECT id FROM public.parent_profiles WHERE user_id = $1 LIMIT 1',
      [params.parentUserId],
    );
    const parent = parentRes.rows[0];
    if (!parent) throw new Error('حساب ولي الأمر غير موجود');

    const stuRes = await tx.query<{
      id: string;
      user_id: string;
      full_name: string;
      guardian_contact_phone: string | null;
    }>(
      'SELECT id, user_id, full_name, guardian_contact_phone FROM public.student_profiles WHERE upper(student_code) = $1 LIMIT 1',
      [params.studentCode.trim().toUpperCase()],
    );
    const student = stuRes.rows[0];
    if (!student) throw new Error('لم يتم العثور على الطالب بهذا الكود');

    // Verify student consented to parent_portal_link (PDPL Law 151/2020)
    const consentRes = await tx.query<{ id: string; status: string }>(
      `SELECT id, status FROM public.consent_records
       WHERE subject_user_id = $1 AND consent_type = 'parent_portal_link'
       ORDER BY created_at DESC LIMIT 1`,
      [student.user_id],
    );
    if (consentRes.rows[0]?.status !== 'granted') {
      throw new Error('لم يقم الطالب بتفعيل موافقة ربط ولي الأمر في إعدادات الخصوصية بعد.');
    }

    if (
      params.guardianPhoneLast4 &&
      student.guardian_contact_phone &&
      !student.guardian_contact_phone.endsWith(params.guardianPhoneLast4.trim())
    ) {
      throw new Error('آخر 4 أرقام من هاتف ولي الأمر المسجل غير مطابقة.');
    }

    await tx.query(
      `INSERT INTO public.guardian_links (
        parent_id, student_id, link_status, consent_record_id,
        can_view_schedule, can_view_grades, can_view_adherence
      )
      VALUES ($1, $2, 'active', $3, true, true, true)
      ON CONFLICT (parent_id, student_id) DO UPDATE
        SET link_status = 'active',
            consent_record_id = EXCLUDED.consent_record_id,
            updated_at = now()`,
      [parent.id, student.id, consentRes.rows[0].id],
    );

    await writeAuditLog(
      {
        actorUserId: params.parentUserId,
        actorRole: 'parent',
        action: 'parent.student.linked',
        targetEntity: 'guardian_links',
        targetId: student.id,
      },
      tx,
    );

    return { studentId: student.id, studentName: student.full_name };
  });
}

export async function getParentPortalSummary(parentUserId: string) {
  const linksRes = await dbQuery<{
    student_id: string;
    student_code: string;
    full_name: string;
    grade_name: string | null;
    link_status: string;
    can_view_schedule: boolean;
    can_view_grades: boolean;
    can_view_adherence: boolean;
  }>(
    `SELECT sp.id AS student_id, sp.student_code, sp.full_name, gr.name_ar AS grade_name,
            gl.link_status, gl.can_view_schedule, gl.can_view_grades, gl.can_view_adherence
     FROM public.parent_profiles pp
     JOIN public.guardian_links gl ON gl.parent_id = pp.id
     JOIN public.student_profiles sp ON sp.id = gl.student_id
     LEFT JOIN public.grades gr ON gr.id = sp.grade_id
     WHERE pp.user_id = $1 AND gl.link_status = 'active'`,
    [parentUserId],
  );

  const children = [];
  for (const link of linksRes.rows) {
    const [adherenceRes, gradeRes, upcomingExamsRes] = await Promise.all([
      link.can_view_adherence
        ? dbQuery<{ completed: number; total: number; focus_mins: number }>(
            `SELECT
              count(*) FILTER (WHERE status = 'completed')::int AS completed,
              count(*)::int AS total,
              (SELECT COALESCE(SUM(actual_mins), 0)::int FROM public.focus_sessions WHERE student_id = $1 AND status = 'completed' AND started_at >= now() - interval '7 days') AS focus_mins
             FROM public.tasks WHERE student_id = $1`,
            [link.student_id],
          )
        : Promise.resolve({ rows: [] }),
      link.can_view_grades
        ? dbQuery<{ subject_name: string; avg_pct: number }>(
            `SELECT s.name_ar AS subject_name, ROUND(AVG(er.percentage), 1)::float8 AS avg_pct
             FROM public.exam_results er
             JOIN public.exams ex ON ex.id = er.exam_id
             JOIN public.student_subjects ss ON ss.id = ex.student_subject_id
             JOIN public.subjects s ON s.id = ss.subject_id
             WHERE er.student_id = $1 AND er.is_estimated = false
             GROUP BY s.name_ar`,
            [link.student_id],
          )
        : Promise.resolve({ rows: [] }),
      link.can_view_schedule
        ? dbQuery<{ title: string; exam_date: string }>(
            `SELECT title, exam_date::text FROM public.exams
             WHERE student_id = $1 AND status = 'upcoming'
             ORDER BY exam_date ASC LIMIT 5`,
            [link.student_id],
          )
        : Promise.resolve({ rows: [] }),
    ]);

    children.push({
      ...link,
      adherence: adherenceRes.rows[0] || null,
      subjectAverages: gradeRes.rows,
      upcomingExams: upcomingExamsRes.rows,
    });
  }

  return children;
}
