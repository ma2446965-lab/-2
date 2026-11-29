import { PublicPageShell } from '@/components/layout/PublicPageShell';
import { dbQuery, getDbDriverName } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function StatusPage() {
  let driver = 'unknown';
  let statusText = 'Operational';
  let subjectsCount = 0;
  let plansCount = 0;
  let errorDetail: string | null = null;

  try {
    driver = await getDbDriverName();
    const [subRes, planRes] = await Promise.all([
      dbQuery<{ c: number }>('SELECT count(*)::int AS c FROM public.subjects'),
      dbQuery<{ c: number }>('SELECT count(*)::int AS c FROM public.subscription_plans'),
    ]);
    subjectsCount = subRes.rows[0]?.c ?? 0;
    plansCount = planRes.rows[0]?.c ?? 0;
  } catch {
    statusText = 'Degraded';
    errorDetail = 'تعذر الوصول إلى قاعدة البيانات مؤقتاً.';
  }

  return (
    <PublicPageShell title="حالة النظام" subtitle="مؤشر الجاهزية الفورية لخوادم تادريك وقواعد البيانات.">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">الحالة العامة</dt>
            <dd className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">{statusText}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">محرك قاعدة البيانات</dt>
            <dd className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">{driver}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">المواد الدراسية</dt>
            <dd className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">{subjectsCount}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">الباقات المتاحة</dt>
            <dd className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">{plansCount}</dd>
          </div>
        </dl>
        {errorDetail ? (
          <p className="mt-4 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300" dir="ltr">
            {errorDetail}
          </p>
        ) : null}
      </div>
    </PublicPageShell>
  );
}
