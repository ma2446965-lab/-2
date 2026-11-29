import { dbQuery, withTransaction } from '@/lib/db';
import { getStudentFeatureQuotas } from '@/modules/workspace/entitlements';
import { generateOrRebalanceDailyPlan } from '@/modules/workspace/planner';

export interface AiDiagnosticPayload {
  dataCompletenessScore: number;
  isDataSufficientForLevelClaim: boolean;
  adherenceNotice: string;
  actualMetrics: {
    verifiedExamsCount: number;
    actualAveragePct: number | null;
    backlogTasksCount: number;
    missedLessonsCount: number;
    completedTasksCount: number;
    focusMinsLast7d: number;
  };
  aiAdvisoryEstimate: {
    confidenceLabel: 'منخفضة — بيانات غير مكتملة' | 'متوسطة' | 'عالية';
    prioritySubjectNames: string[];
    recommendedDailyFocusMins: number;
    actionableSteps: string[];
  };
}

export async function assertAiConsentAndQuota(studentId: string, userId: string) {
  const [consentRes, quota] = await Promise.all([
    dbQuery<{ status: string }>(
      `SELECT status FROM public.consent_records
       WHERE subject_user_id = $1 AND consent_type = 'ai_analysis'
       ORDER BY created_at DESC LIMIT 1`,
      [userId],
    ),
    getStudentFeatureQuotas(studentId),
  ]);

  if (consentRes.rows[0]?.status === 'withdrawn') {
    throw new Error(
      'تم إيقاف تحليلات الذكاء الدراسي بناءً على تفضيلات الخصوصية الخاصة بك. يمكنك إعادة تفعيلها من حسابك.',
    );
  }
  if (!quota.allowed) {
    throw new Error(quota.reason || 'الصلاحية غير مفعلة حالياً.');
  }
  if (quota.usedToday >= quota.dailyLimit) {
    throw new Error(
      `وصلت للحد اليومي لتحليلات الذكاء الدراسي (${quota.usedToday}/${quota.dailyLimit}). يتجدد الحد غداً أو عند الترقية لباقة أعلى.`,
    );
  }
  return quota;
}

export async function getStudentAiWorkspaceData(studentId: string) {
  const [insightsRes, chatRes, quota] = await Promise.all([
    dbQuery<{
      id: string;
      insight_type: string;
      data_completeness_score: number;
      payload_json: AiDiagnosticPayload;
      explanation_ar: string;
      user_feedback: string;
      provider_name: string;
      created_at: string;
    }>(
      `SELECT id, insight_type, data_completeness_score::float8, payload_json,
              explanation_ar, user_feedback, provider_name, created_at::text
       FROM public.ai_insights_logs
       WHERE student_id = $1
       ORDER BY created_at DESC
       LIMIT 15`,
      [studentId],
    ),
    dbQuery<{ id: string; role: string; content: string; created_at: string }>(
      `SELECT id, role, content, created_at::text
       FROM public.ai_chat_messages
       WHERE student_id = $1
       ORDER BY created_at ASC
       LIMIT 40`,
      [studentId],
    ),
    getStudentFeatureQuotas(studentId),
  ]);

  return {
    insights: insightsRes.rows,
    messages: chatRes.rows,
    quota,
  };
}

export async function generateStudentDiagnosticInsight(params: {
  studentId: string;
  userId: string;
  insightType?: 'daily_priority' | 'backlog_recovery' | 'weak_topics' | 'performance_delta' | 'summary';
}) {
  await assertAiConsentAndQuota(params.studentId, params.userId);

  const [subCountRes, taskStatsRes, lessonMissedRes, examStatsRes, focusRes, lowSubjectsRes] =
    await Promise.all([
      dbQuery<{ c: number }>(
        'SELECT count(*)::int AS c FROM public.student_subjects WHERE student_id = $1 AND is_archived = false',
        [params.studentId],
      ),
      dbQuery<{ backlog: number; completed: number; total: number }>(
        `SELECT
          count(*) FILTER (WHERE is_backlog = true AND status != 'completed')::int AS backlog,
          count(*) FILTER (WHERE status = 'completed')::int AS completed,
          count(*)::int AS total
         FROM public.tasks WHERE student_id = $1`,
        [params.studentId],
      ),
      dbQuery<{ c: number }>(
        "SELECT count(*)::int AS c FROM public.lessons WHERE student_id = $1 AND attendance_status = 'missed'",
        [params.studentId],
      ),
      dbQuery<{ cnt: number; avg_pct: number | null }>(
        `SELECT count(*)::int AS cnt, ROUND(AVG(percentage), 1)::float8 AS avg_pct
         FROM public.exam_results WHERE student_id = $1 AND is_estimated = false`,
        [params.studentId],
      ),
      dbQuery<{ mins: number }>(
        `SELECT COALESCE(SUM(actual_mins), 0)::int AS mins
         FROM public.focus_sessions
         WHERE student_id = $1 AND status = 'completed' AND started_at >= now() - interval '7 days'`,
        [params.studentId],
      ),
      dbQuery<{ name_ar: string }>(
        `SELECT s.name_ar
         FROM public.student_subjects ss
         JOIN public.subjects s ON s.id = ss.subject_id
         LEFT JOIN public.exams ex ON ex.student_subject_id = ss.id AND ex.student_id = ss.student_id
         LEFT JOIN public.exam_results er ON er.exam_id = ex.id AND er.is_estimated = false
         WHERE ss.student_id = $1 AND ss.is_archived = false
         GROUP BY s.id, s.name_ar, ss.priority_weight
         ORDER BY AVG(er.percentage) ASC NULLS LAST, ss.priority_weight DESC
         LIMIT 3`,
        [params.studentId],
      ),
    ]);

  const subCount = subCountRes.rows[0]?.c ?? 0;
  const tasks = taskStatsRes.rows[0] || { backlog: 0, completed: 0, total: 0 };
  const missedCount = lessonMissedRes.rows[0]?.c ?? 0;
  const examStats = examStatsRes.rows[0] || { cnt: 0, avg_pct: null };
  const focusMins7d = focusRes.rows[0]?.mins ?? 0;

  let completeness = 0;
  if (subCount > 0) completeness += 0.25;
  if (tasks.total > 0) completeness += 0.25;
  if (examStats.cnt >= 2) completeness += 0.35;
  else if (examStats.cnt === 1) completeness += 0.15;
  if (focusMins7d > 0) completeness += 0.15;
  completeness = Math.round(completeness * 100) / 100;

  const isDataSufficient = examStats.cnt >= 2 && completeness >= 0.5;
  const prioritySubjectNames = lowSubjectsRes.rows.map((r) => r.name_ar);

  const adherenceNotice =
    tasks.backlog > 0 || missedCount > 0
      ? `لديك ${tasks.backlog} مهام متراكمة و${missedCount} حصص فائتة: هذا يعكس ضغطاً في الالتزام بالجدول فقط ولا يعني أبداً ضعفاً في مستواك العلمي.`
      : 'انتظامك في الحضور وإنجاز المهام مستقر حالياً.';

  const actionableSteps: string[] = [];
  if (tasks.backlog > 0) {
    actionableSteps.push(`ابدأ بتعويض ${Math.min(2, tasks.backlog)} مهمة من الدروس الفائتة اليوم بجلسات قصيرة (35 دقيقة).`);
  }
  if (!isDataSufficient) {
    actionableSteps.push('سجّل درجتين موثقتين على الأقل في صفحة الامتحانات حتى يرتفع مؤشر دقة التحليل.');
  } else if (prioritySubjectNames.length > 0) {
    actionableSteps.push(`امنح أولوية إضافية لمواد: ${prioritySubjectNames.join('، ')}.`);
  }
  if (focusMins7d < 120) {
    actionableSteps.push('استخدم وضع التركيز (Focus Mode) لجلسة 25 دقيقة يومياً لتوثيق وقت المذاكرة الفعلي.');
  }

  const payload: AiDiagnosticPayload = {
    dataCompletenessScore: completeness,
    isDataSufficientForLevelClaim: isDataSufficient,
    adherenceNotice,
    actualMetrics: {
      verifiedExamsCount: examStats.cnt,
      actualAveragePct: examStats.avg_pct,
      backlogTasksCount: tasks.backlog,
      missedLessonsCount: missedCount,
      completedTasksCount: tasks.completed,
      focusMinsLast7d: focusMins7d,
    },
    aiAdvisoryEstimate: {
      confidenceLabel: completeness >= 0.7 ? 'عالية' : completeness >= 0.45 ? 'متوسطة' : 'منخفضة — بيانات غير مكتملة',
      prioritySubjectNames,
      recommendedDailyFocusMins: tasks.backlog > 2 ? 270 : 210,
      actionableSteps,
    },
  };

  const explanationParts: string[] = [];
  if (!isDataSufficient) {
    explanationParts.push(
      `ملاحظة أمانة البيانات: البيانات المسجلة حالياً غير مكتملة (${Math.round(completeness * 100)}%)، لذا لا نصدر أي حكم قاطع على مستواك العلمي — التوصيات التالية استرشادية فقط ويمكنك تعديلها أو رفضها.`,
    );
  } else {
    explanationParts.push(
      `بناءً على ${examStats.cnt} اختبارات موثقة بمتوسط فعلي ${examStats.avg_pct}%، نوصي بترتيب أولوية اليوم لصالح: ${prioritySubjectNames.join('، ') || 'موادك الأساسية'}.`,
    );
  }
  explanationParts.push(adherenceNotice);

  const ins = await dbQuery<{ id: string }>(
    `INSERT INTO public.ai_insights_logs (
      student_id, insight_type, data_completeness_score, payload_json, explanation_ar, user_feedback, provider_name
    )
    VALUES ($1, $2, $3, $4::jsonb, $5, 'pending', 'deterministic')
    RETURNING id`,
    [
      params.studentId,
      params.insightType || 'daily_priority',
      completeness,
      JSON.stringify(payload),
      explanationParts.join('\n\n'),
    ],
  );

  return { insightId: ins.rows[0].id, payload, explanationAr: explanationParts.join('\n\n') };
}

export async function respondToAiInsight(params: {
  studentId: string;
  insightId: string;
  decision: 'accepted' | 'modified' | 'rejected';
}) {
  await dbQuery(
    `UPDATE public.ai_insights_logs
     SET user_feedback = $3
     WHERE id = $1 AND student_id = $2`,
    [params.insightId, params.studentId, params.decision],
  );

  if (params.decision === 'accepted') {
    await generateOrRebalanceDailyPlan(params.studentId);
  }
}

export async function askAiStudyCoach(params: {
  studentId: string;
  userId: string;
  prompt: string;
}) {
  await assertAiConsentAndQuota(params.studentId, params.userId);

  const cleanPrompt = params.prompt.trim();
  if (!cleanPrompt) throw new Error('اكتب سؤالك أولاً');

  const [snapshotRes, examsRes] = await Promise.all([
    dbQuery<{
      backlog_count: number;
      upcoming_exams: number;
      focus_mins: number;
    }>(
      `SELECT
        (SELECT count(*)::int FROM public.tasks WHERE student_id = $1 AND is_backlog = true AND status != 'completed') AS backlog_count,
        (SELECT count(*)::int FROM public.exams WHERE student_id = $1 AND status = 'upcoming') AS upcoming_exams,
        (SELECT COALESCE(SUM(actual_mins), 0)::int FROM public.focus_sessions WHERE student_id = $1 AND status = 'completed' AND started_at >= now() - interval '7 days') AS focus_mins`,
      [params.studentId],
    ),
    dbQuery<{ cnt: number; avg_pct: number | null }>(
      'SELECT count(*)::int AS cnt, ROUND(AVG(percentage), 1)::float8 AS avg_pct FROM public.exam_results WHERE student_id = $1 AND is_estimated = false',
      [params.studentId],
    ),
  ]);

  const snap = snapshotRes.rows[0] || { backlog_count: 0, upcoming_exams: 0, focus_mins: 0 };
  const ex = examsRes.rows[0] || { cnt: 0, avg_pct: null };

  // Decoupled AI provider interface: optional external LLM API when env configured, deterministic fallback always safe
  let reply = '';
  const llmUrl = process.env.LLM_API_URL?.trim();
  const llmKey = process.env.LLM_API_KEY?.trim();

  if (llmUrl && llmKey) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 8000);
      const llmRes = await fetch(llmUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${llmKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: process.env.LLM_MODEL || 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'أنت مستشار تنظيمي دراسي في منصة تادريك لطلاب الثانوية المصرية. لا تبع مناهج ولا تشكك في قدرات الطالب بسبب تأخر الحصص، وافصل بوضوح بين الدرجات الفعلية والتقديرات الاسترشادية.',
            },
            {
              role: 'user',
              content: `بيانات الطالب الفعلية: متراكم=${snap.backlog_count}, امتحانات قادمة=${snap.upcoming_exams}, درجات موثقة=${ex.cnt} (متوسط=${ex.avg_pct ?? 'غير كافٍ'}), دقائق تركيز آخر 7 أيام=${snap.focus_mins}.\nسؤال الطالب: ${cleanPrompt}`,
            },
          ],
        }),
      });
      clearTimeout(t);
      if (llmRes.ok) {
        const json = (await llmRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        reply = json.choices?.[0]?.message?.content?.trim() || '';
      }
    } catch {
      // fall back cleanly to deterministic response
    }
  }

  if (!reply) {
    const lines: string[] = [];
    if (cleanPrompt.includes('متراكم') || cleanPrompt.includes('فائت') || snap.backlog_count > 0) {
      lines.push(
        `بخصوص الدروس المتراكمة (لديك ${snap.backlog_count} مهمة متراكمة حالياً): القاعدة الذهبية هي عدم محاولة إنهاء المتراكم دفعة واحدة. خذ حصة واحدة كل يومين بمدة 35 دقيقة قبل مذاكرة الدرس الجديد، وتذكر أن هذا تأخر تنظيمي وليس مؤشراً على ضعف مستواك.`,
      );
    }
    if (cleanPrompt.includes('امتحان') || cleanPrompt.includes('درج') || cleanPrompt.includes('مستو')) {
      lines.push(
        ex.cnt >= 2
          ? `متوسط درجاتك الموثقة فعلياً حتى الآن هو ${ex.avg_pct}% عبر ${ex.cnt} اختبارات، ولديك ${snap.upcoming_exams} امتحانات قادمة. ركّز في المراجعة على حل أسئلة التقييمات الفعلية السابقة.`
          : `لا تتوفر سوى ${ex.cnt} درجة موثقة حتى الآن، لذلك لا يمكن إعطاء تقييم رقمي قاطع للمستوى. أضف نتائج امتحاناتك الفعلية في صفحة الامتحانات أولاً.`,
      );
    }
    if (lines.length === 0) {
      lines.push(
        `إليك خطة سريعة بناءً على بياناتك الفعلية: لديك ${snap.upcoming_exams} امتحانات قادمة و${snap.backlog_count} مهام تعويض، وسجلت ${snap.focus_mins} دقيقة تركيز هذا الأسبوع. ابدأ بجلسة 25 دقيقة في Focus Mode للمهمة ذات الأولوية القصوى، ولك كامل الحرية في تعديل جدول اليوم كما يناسب طاقتك.`,
      );
    }
    reply = lines.join('\n\n');
  }

  return withTransaction(async (tx) => {
    await tx.query(
      "INSERT INTO public.ai_chat_messages (student_id, role, content) VALUES ($1, 'user', $2)",
      [params.studentId, cleanPrompt],
    );
    const ins = await tx.query<{ id: string; created_at: string }>(
      "INSERT INTO public.ai_chat_messages (student_id, role, content) VALUES ($1, 'assistant', $2) RETURNING id, created_at::text",
      [params.studentId, reply],
    );
    return { messageId: ins.rows[0].id, reply, createdAt: ins.rows[0].created_at };
  });
}
