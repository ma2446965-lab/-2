import { dbQuery, withTransaction } from '@/lib/db';
import { generateOrRebalanceDailyPlan } from './planner';

export async function getStudentExamsAndAnalytics(studentId: string) {
  const [examsRes, resultsRes, subjectAvgRes, masteryRes, topicsRes] = await Promise.all([
    dbQuery<{
      id: string;
      student_subject_id: string;
      subject_id: string;
      subject_name: string;
      color_hex: string;
      title: string;
      exam_date: string;
      max_score: number;
      revision_plan_status: string;
      status: string;
    }>(
      `SELECT e.id, e.student_subject_id, ss.subject_id, s.name_ar AS subject_name, s.color_hex,
              e.title, e.exam_date::text, e.max_score::float8, e.revision_plan_status, e.status
       FROM public.exams e
       JOIN public.student_subjects ss ON ss.id = e.student_subject_id
       JOIN public.subjects s ON s.id = ss.subject_id
       WHERE e.student_id = $1
       ORDER BY e.exam_date ASC
       LIMIT 60`,
      [studentId],
    ),
    dbQuery<{
      id: string;
      exam_id: string;
      exam_title: string;
      subject_name: string;
      color_hex: string;
      score_obtained: number;
      max_score: number;
      percentage: number;
      source: string;
      is_estimated: boolean;
      notes: string | null;
      recorded_at: string;
    }>(
      `SELECT er.id, er.exam_id, ex.title AS exam_title, s.name_ar AS subject_name, s.color_hex,
              er.score_obtained::float8, er.max_score::float8, er.percentage::float8,
              er.source, er.is_estimated, er.notes, er.recorded_at::text
       FROM public.exam_results er
       JOIN public.exams ex ON ex.id = er.exam_id
       JOIN public.student_subjects ss ON ss.id = ex.student_subject_id
       JOIN public.subjects s ON s.id = ss.subject_id
       WHERE er.student_id = $1
       ORDER BY er.recorded_at DESC
       LIMIT 60`,
      [studentId],
    ),
    dbQuery<{
      subject_name: string;
      color_hex: string;
      verified_count: number;
      actual_avg: number | null;
      latest_score: number | null;
    }>(
      `SELECT s.name_ar AS subject_name,
              s.color_hex,
              count(er.id) FILTER (WHERE er.is_estimated = false)::int AS verified_count,
              ROUND(AVG(CASE WHEN er.is_estimated = false THEN er.percentage END), 1)::float8 AS actual_avg,
              (ARRAY_AGG(er.percentage::float8 ORDER BY er.recorded_at DESC) FILTER (WHERE er.is_estimated = false))[1] AS latest_score
       FROM public.student_subjects ss
       JOIN public.subjects s ON s.id = ss.subject_id
       LEFT JOIN public.exams ex ON ex.student_subject_id = ss.id AND ex.student_id = ss.student_id
       LEFT JOIN public.exam_results er ON er.exam_id = ex.id
       WHERE ss.student_id = $1 AND ss.is_archived = false
       GROUP BY s.id, s.name_ar, s.color_hex
       ORDER BY s.name_ar`,
      [studentId],
    ),
    dbQuery<{
      topic_id: string;
      topic_title: string;
      subject_name: string;
      actual_score_avg: number | null;
      error_frequency: number;
      mastery_level: string;
      ai_confidence_note: string | null;
    }>(
      `SELECT tm.topic_id, t.title_ar AS topic_title, s.name_ar AS subject_name,
              tm.actual_score_avg::float8, tm.error_frequency, tm.mastery_level, tm.ai_confidence_note
       FROM public.topic_mastery tm
       JOIN public.topics t ON t.id = tm.topic_id
       JOIN public.subjects s ON s.id = t.subject_id
       WHERE tm.student_id = $1
       ORDER BY tm.actual_score_avg ASC NULLS LAST`,
      [studentId],
    ),
    dbQuery<{ id: string; subject_id: string; title_ar: string }>(
      `SELECT t.id, t.subject_id, t.title_ar
       FROM public.topics t
       JOIN public.student_subjects ss ON ss.subject_id = t.subject_id
       WHERE ss.student_id = $1 AND ss.is_archived = false
       ORDER BY t.unit_order ASC`,
      [studentId],
    ),
  ]);

  return {
    exams: examsRes.rows,
    results: resultsRes.rows,
    subjectAverages: subjectAvgRes.rows,
    topicMastery: masteryRes.rows,
    availableTopics: topicsRes.rows,
  };
}

export async function createStudentExam(params: {
  studentId: string;
  studentSubjectId: string;
  title: string;
  examDate: string;
  maxScore: number;
  coveredTopicIds?: string[];
}) {
  const res = await dbQuery<{ id: string }>(
    `INSERT INTO public.exams (
      student_id, student_subject_id, title, exam_date, max_score, covered_topic_ids, status
    )
    VALUES ($1, $2, $3, $4::timestamptz, $5, $6::uuid[], 'upcoming')
    RETURNING id`,
    [
      params.studentId,
      params.studentSubjectId,
      params.title.trim(),
      params.examDate,
      params.maxScore,
      params.coveredTopicIds || [],
    ],
  );
  await generateOrRebalanceDailyPlan(params.studentId);
  return res.rows[0].id;
}

export async function recordVerifiedExamResult(params: {
  studentId: string;
  examId: string;
  scoreObtained: number;
  maxScore: number;
  source: 'manual_student' | 'teacher_upload' | 'csv_import' | 'excel_import' | 'pdf_extract' | 'api_sync';
  weakTopicIds?: string[];
  notes?: string;
}) {
  return withTransaction(async (tx) => {
    const exRes = await tx.query<{ id: string; max_score: number; covered_topic_ids: string[] }>(
      'SELECT id, max_score::float8, covered_topic_ids FROM public.exams WHERE id = $1 AND student_id = $2 FOR UPDATE',
      [params.examId, params.studentId],
    );
    const exam = exRes.rows[0];
    if (!exam) throw new Error('الامتحان غير موجود');

    const resolvedMax = params.maxScore > 0 ? params.maxScore : exam.max_score;
    const clampedScore = Math.max(0, Math.min(params.scoreObtained, resolvedMax));
    const percentage = Math.round((clampedScore / resolvedMax) * 10000) / 100;

    const ins = await tx.query<{ id: string }>(
      `INSERT INTO public.exam_results (
        exam_id, student_id, score_obtained, max_score, percentage,
        source, is_estimated, weak_topic_ids, notes
      )
      VALUES ($1, $2, $3, $4, $5, $6, false, $7::uuid[], $8)
      RETURNING id`,
      [
        exam.id,
        params.studentId,
        clampedScore,
        resolvedMax,
        percentage,
        params.source,
        params.weakTopicIds || [],
        params.notes?.trim() || null,
      ],
    );

    await tx.query("UPDATE public.exams SET status = 'completed' WHERE id = $1", [exam.id]);

    // Update topic mastery honestly: require >= 2 assessments before assigning strong/weak
    const topicsToUpdate =
      params.weakTopicIds && params.weakTopicIds.length > 0
        ? params.weakTopicIds
        : exam.covered_topic_ids || [];

    for (const topicId of topicsToUpdate) {
      const statsRes = await tx.query<{ cnt: number; avg_pct: number }>(
        `SELECT count(*)::int AS cnt, AVG(er.percentage)::float8 AS avg_pct
         FROM public.exam_results er
         JOIN public.exams ex ON ex.id = er.exam_id
         WHERE er.student_id = $1
           AND er.is_estimated = false
           AND ($2::uuid = ANY(ex.covered_topic_ids) OR $2::uuid = ANY(er.weak_topic_ids))`,
        [params.studentId, topicId],
      );
      const cnt = statsRes.rows[0]?.cnt ?? 1;
      const avgPct = Math.round((statsRes.rows[0]?.avg_pct ?? percentage) * 100) / 100;
      const isMarkedWeak = (params.weakTopicIds || []).includes(topicId);

      // Honest rule: never make assertive claims when data is incomplete (< 2 actual exams)
      let masteryLevel = 'insufficient_data';
      let note = 'تم تسجيل اختبار واحد فقط — نحتاج لاختبارين موثقين على الأقل قبل الحكم على مستوى الإتقان.';
      if (cnt >= 2) {
        if (avgPct >= 82 && !isMarkedWeak) {
          masteryLevel = 'strong';
          note = `متوسط فعلي ${avgPct}% عبر ${cnt} اختبارات موثقة.`;
        } else if (avgPct >= 62) {
          masteryLevel = 'developing';
          note = `مستوى متطور بمتوسط فعلي ${avgPct}% عبر ${cnt} اختبارات.`;
        } else {
          masteryLevel = 'weak';
          note = `يحتاج تركيزاً ومراجعة إضافية (متوسط فعلي ${avgPct}% عبر ${cnt} اختبارات).`;
        }
      }

      await tx.query(
        `INSERT INTO public.topic_mastery (
          student_id, topic_id, actual_score_avg, error_frequency, mastery_level, ai_confidence_note, last_assessed_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, now())
        ON CONFLICT (student_id, topic_id) DO UPDATE
          SET actual_score_avg = EXCLUDED.actual_score_avg,
              error_frequency = topic_mastery.error_frequency + $4,
              mastery_level = EXCLUDED.mastery_level,
              ai_confidence_note = EXCLUDED.ai_confidence_note,
              last_assessed_at = now()`,
        [params.studentId, topicId, avgPct, isMarkedWeak ? 1 : 0, masteryLevel, note],
      );
    }

    return { resultId: ins.rows[0].id, percentage };
  });
}
