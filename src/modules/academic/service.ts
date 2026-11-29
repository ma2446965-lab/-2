import { getOrSetCached, invalidateCacheByPrefix } from '@/lib/cache';
import { dbQuery, withTransaction } from '@/lib/db';
import { writeAuditLog } from '@/lib/security/audit';

export type AcademicSystemItem = AcademicTaxonomyBundle['systems'][number];
export type GradeItem = AcademicTaxonomyBundle['grades'][number];
export type TrackItem = AcademicTaxonomyBundle['tracks'][number];
export type SubjectItem = AcademicTaxonomyBundle['subjects'][number];
export type AcademicTaxonomy = AcademicTaxonomyBundle;

export interface AcademicTaxonomyBundle {
  systems: Array<{ id: string; code: string; name_ar: string; name_en: string; description_ar: string | null; is_active: boolean }>;
  years: Array<{ id: string; code: string; label_ar: string; label_en: string; is_current: boolean; is_active: boolean }>;
  tracks: Array<{ id: string; code: string; name_ar: string; name_en: string; is_active: boolean }>;
  grades: Array<{ id: string; academic_system_id: string; code: string; name_ar: string; name_en: string; requires_track: boolean; is_active: boolean }>;
  subjects: Array<{
    id: string;
    academic_system_id: string | null;
    grade_id: string | null;
    track_id: string | null;
    code: string;
    name_ar: string;
    name_en: string;
    color_hex: string;
    is_core: boolean;
    is_active: boolean;
  }>;
}

export async function getAcademicTaxonomy(includeInactive = false): Promise<AcademicTaxonomyBundle> {
  return getOrSetCached(`taxonomy:${includeInactive ? 'all' : 'active'}`, 300_000, async () => {
    const filter = includeInactive ? '' : 'WHERE is_active = true';
    const [systems, years, tracks, grades, subjects] = await Promise.all([
      dbQuery<{ id: string; code: string; name_ar: string; name_en: string; description_ar: string | null; is_active: boolean }>(
        `SELECT id, code, name_ar, name_en, description_ar, is_active FROM public.academic_systems ${filter} ORDER BY sort_order, name_ar`,
      ),
      dbQuery<{ id: string; code: string; label_ar: string; label_en: string; is_current: boolean; is_active: boolean }>(
        `SELECT id, code, label_ar, label_en, is_current, is_active FROM public.academic_years ${filter} ORDER BY starts_at DESC`,
      ),
      dbQuery<{ id: string; code: string; name_ar: string; name_en: string; is_active: boolean }>(
        `SELECT id, code, name_ar, name_en, is_active FROM public.academic_tracks ${filter} ORDER BY sort_order`,
      ),
      dbQuery<{ id: string; academic_system_id: string; code: string; name_ar: string; name_en: string; requires_track: boolean; is_active: boolean }>(
        `SELECT id, academic_system_id, code, name_ar, name_en, requires_track, is_active FROM public.grades ${filter} ORDER BY sort_order`,
      ),
      dbQuery<{
        id: string;
        academic_system_id: string | null;
        grade_id: string | null;
        track_id: string | null;
        code: string;
        name_ar: string;
        name_en: string;
        color_hex: string;
        is_core: boolean;
        is_active: boolean;
      }>(
        `SELECT id, academic_system_id, grade_id, track_id, code, name_ar, name_en, color_hex, is_core, is_active
         FROM public.subjects ${filter} ORDER BY sort_order, name_ar`,
      ),
    ]);

    return {
      systems: systems.rows,
      years: years.rows,
      tracks: tracks.rows,
      grades: grades.rows,
      subjects: subjects.rows,
    };
  });
}

export async function getStudentOnboardingState(studentId: string) {
  const [profileRes, subjectsRes] = await Promise.all([
    dbQuery<{
      id: string;
      student_code: string;
      full_name: string;
      academic_system_id: string | null;
      academic_year_id: string | null;
      grade_id: string | null;
      track_id: string | null;
      daily_study_capacity_mins: number;
      preferred_study_window: string;
      onboarding_completed_at: string | null;
      guardian_consent_status: string;
      system_name: string | null;
      grade_name: string | null;
      track_name: string | null;
    }>(
      `SELECT sp.id, sp.student_code, sp.full_name, sp.academic_system_id, sp.academic_year_id,
              sp.grade_id, sp.track_id, sp.daily_study_capacity_mins, sp.preferred_study_window,
              sp.onboarding_completed_at::text, sp.guardian_consent_status,
              asys.name_ar AS system_name, gr.name_ar AS grade_name, trk.name_ar AS track_name
       FROM public.student_profiles sp
       LEFT JOIN public.academic_systems asys ON asys.id = sp.academic_system_id
       LEFT JOIN public.grades gr ON gr.id = sp.grade_id
       LEFT JOIN public.academic_tracks trk ON trk.id = sp.track_id
       WHERE sp.id = $1 LIMIT 1`,
      [studentId],
    ),
    dbQuery<{
      id: string;
      subject_id: string;
      name_ar: string;
      name_en: string;
      color_hex: string;
      target_score: number;
      priority_weight: number;
      teacher_display_name: string | null;
      study_platform_name: string | null;
      topics_count: number;
    }>(
      `SELECT ss.id, ss.subject_id, s.name_ar, s.name_en, s.color_hex,
              ss.target_score::float8, ss.priority_weight,
              ss.teacher_display_name, ss.study_platform_name,
              (SELECT count(*)::int FROM public.topics t WHERE t.subject_id = s.id) AS topics_count
       FROM public.student_subjects ss
       JOIN public.subjects s ON s.id = ss.subject_id
       WHERE ss.student_id = $1 AND ss.is_archived = false
       ORDER BY s.sort_order, s.name_ar`,
      [studentId],
    ),
  ]);

  const profile = profileRes.rows[0] ?? null;

  let availableSubjects: AcademicTaxonomyBundle['subjects'] = [];
  if (profile) {
    const availRes = await dbQuery<AcademicTaxonomyBundle['subjects'][number]>(
      `SELECT id, academic_system_id, grade_id, track_id, code, name_ar, name_en, color_hex, is_core, is_active
       FROM public.subjects
       WHERE is_active = true
         AND (academic_system_id IS NULL OR academic_system_id = $1)
         AND (grade_id IS NULL OR grade_id = $2)
         AND (track_id IS NULL OR $3::uuid IS NULL OR track_id = $3)
       ORDER BY is_core DESC, sort_order, name_ar`,
      [profile.academic_system_id, profile.grade_id, profile.track_id],
    );
    availableSubjects = availRes.rows;
  }

  return {
    profile,
    student: profile,
    enrolledSubjects: subjectsRes.rows,
    availableSubjects,
  };
}

export async function saveStudentOnboarding(params: {
  studentId: string;
  userId: string;
  trackId: string | null;
  dailyStudyCapacityMins: number;
  preferredStudyWindow: string;
  subjects: Array<{
    subjectId: string;
    teacherDisplayName?: string;
    studyPlatformName?: string;
    priorityWeight?: number;
  }>;
}) {
  return withTransaction(async (tx) => {
    await tx.query(
      `UPDATE public.student_profiles
       SET track_id = COALESCE($2, track_id),
           daily_study_capacity_mins = $3,
           preferred_study_window = $4,
           onboarding_completed_at = COALESCE(onboarding_completed_at, now())
       WHERE id = $1`,
      [
        params.studentId,
        params.trackId,
        params.dailyStudyCapacityMins,
        params.preferredStudyWindow,
      ],
    );

    await tx.query(
      'UPDATE public.student_subjects SET is_archived = true WHERE student_id = $1',
      [params.studentId],
    );

    for (const item of params.subjects) {
      await tx.query(
        `INSERT INTO public.student_subjects (
          student_id, subject_id, priority_weight, teacher_display_name, study_platform_name, is_archived
        )
        VALUES ($1, $2, $3, $4, $5, false)
        ON CONFLICT (student_id, subject_id) DO UPDATE
          SET priority_weight = EXCLUDED.priority_weight,
              teacher_display_name = EXCLUDED.teacher_display_name,
              study_platform_name = EXCLUDED.study_platform_name,
              is_archived = false`,
        [
          params.studentId,
          item.subjectId,
          item.priorityWeight ?? 3,
          item.teacherDisplayName?.trim() || null,
          item.studyPlatformName?.trim() || null,
        ],
      );
    }

    await writeAuditLog(
      {
        actorUserId: params.userId,
        actorRole: 'student',
        action: 'student.onboarding.completed',
        targetEntity: 'student_profiles',
        targetId: params.studentId,
        afterState: {
          subjectCount: params.subjects.length,
          dailyStudyCapacityMins: params.dailyStudyCapacityMins,
        },
      },
      tx,
    );
  });
}

export async function adminCreateSubject(params: {
  academicSystemId: string;
  gradeId: string;
  trackId: string | null;
  code: string;
  nameAr: string;
  nameEn: string;
  colorHex: string;
  isCore: boolean;
  adminUserId: string;
}) {
  const res = await dbQuery<{ id: string }>(
    `INSERT INTO public.subjects (
      academic_system_id, grade_id, track_id, code, name_ar, name_en, color_hex, is_core, is_active
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true)
    RETURNING id`,
    [
      params.academicSystemId,
      params.gradeId,
      params.trackId,
      params.code.trim().toLowerCase(),
      params.nameAr.trim(),
      params.nameEn.trim(),
      params.colorHex || '#0D9488',
      params.isCore,
    ],
  );
  await writeAuditLog({
    actorUserId: params.adminUserId,
    actorRole: 'super_admin',
    action: 'admin.academic.subject.create',
    targetEntity: 'subjects',
    targetId: res.rows[0].id,
    afterState: { nameAr: params.nameAr, code: params.code },
  });
  invalidateCacheByPrefix('taxonomy:');
  return res.rows[0].id;
}

export async function adminCreateTopic(params: {
  subjectId: string;
  titleAr: string;
  titleEn?: string;
  unitOrder: number;
  adminUserId: string;
}) {
  const res = await dbQuery<{ id: string }>(
    `INSERT INTO public.topics (subject_id, title_ar, title_en, unit_order, is_canonical, created_by_user_id)
     VALUES ($1, $2, $3, $4, true, $5)
     RETURNING id`,
    [params.subjectId, params.titleAr.trim(), params.titleEn?.trim() || null, params.unitOrder, params.adminUserId],
  );
  await writeAuditLog({
    actorUserId: params.adminUserId,
    actorRole: 'super_admin',
    action: 'admin.academic.topic.create',
    targetEntity: 'topics',
    targetId: res.rows[0].id,
    afterState: { subjectId: params.subjectId, titleAr: params.titleAr },
  });
  return res.rows[0].id;
}
