import { dbQuery } from '@/lib/db';
import { getPlatformConfig } from '@/modules/platform/settings';
import { getStudentEffectiveEntitlement } from '@/modules/subscriptions/service';

export interface QuotaCheckResult {
  allowed: boolean;
  reason?: string;
  usedToday: number;
  dailyLimit: number;
  pdfUsedMonth: number;
  pdfMonthlyLimit: number;
  isPaid: boolean;
}

export async function assertStudentWorkspaceAccess(studentId: string) {
  const entitlement = await getStudentEffectiveEntitlement(studentId);
  if (!entitlement.hasWorkspaceAccess) {
    throw new Error(
      `WORKSPACE_LOCKED: ${entitlement.effectiveAccessLabel}. يرجى تفعيل أو تجديد الاشتراك للمتابعة.`,
    );
  }
  return entitlement;
}

export async function getStudentFeatureQuotas(studentId: string): Promise<QuotaCheckResult> {
  const [entitlement, cfg, subPlanRes, usageRes] = await Promise.all([
    getStudentEffectiveEntitlement(studentId),
    getPlatformConfig(),
    dbQuery<{ quotas_json: { ai_daily_limit?: number; pdf_monthly_limit?: number } }>(
      `SELECT pl.quotas_json
       FROM public.subscriptions s
       JOIN public.subscription_plans pl ON pl.id = s.plan_id
       WHERE s.student_id = $1 AND s.status = 'active' AND s.ends_at > now()
       ORDER BY s.ends_at DESC LIMIT 1`,
      [studentId],
    ),
    dbQuery<{ ai_today: number; pdf_month: number }>(
      `SELECT
        (
          (SELECT count(*)::int FROM public.ai_insights_logs WHERE student_id = $1 AND created_at::date = CURRENT_DATE) +
          (SELECT count(*)::int FROM public.ai_chat_messages WHERE student_id = $1 AND role = 'user' AND created_at::date = CURRENT_DATE)
        )::int AS ai_today,
        (
          SELECT count(*)::int FROM public.data_import_jobs dj
          JOIN public.student_profiles sp ON sp.user_id = dj.user_id
          WHERE sp.id = $1
            AND dj.source_type = 'pdf'
            AND date_trunc('month', dj.created_at) = date_trunc('month', now())
        )::int AS pdf_month`,
      [studentId],
    ),
  ]);

  if (!entitlement.hasWorkspaceAccess) {
    return {
      allowed: false,
      reason: 'انتهت فترة التجربة المجانية أو الاشتراك.',
      usedToday: usageRes.rows[0]?.ai_today ?? 0,
      dailyLimit: 0,
      pdfUsedMonth: usageRes.rows[0]?.pdf_month ?? 0,
      pdfMonthlyLimit: 0,
      isPaid: false,
    };
  }

  const isPaid = entitlement.subscriptionStatus === 'active' && entitlement.subscriptionDaysRemaining > 0;
  const planQuotas = subPlanRes.rows[0]?.quotas_json;

  const dailyLimit = isPaid
    ? planQuotas?.ai_daily_limit ?? 30
    : cfg.trial.ai_daily_limit ?? 5;
  const pdfMonthlyLimit = isPaid
    ? planQuotas?.pdf_monthly_limit ?? 10
    : cfg.trial.pdf_monthly_limit ?? 1;

  const usedToday = usageRes.rows[0]?.ai_today ?? 0;
  const pdfUsedMonth = usageRes.rows[0]?.pdf_month ?? 0;

  return {
    allowed: true,
    usedToday,
    dailyLimit,
    pdfUsedMonth,
    pdfMonthlyLimit,
    isPaid,
  };
}
