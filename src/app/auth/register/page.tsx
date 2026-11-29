import { redirect } from 'next/navigation';
import { getCurrentSession, getHomePathForSession } from '@/lib/auth/session';
import { getAcademicTaxonomy } from '@/modules/academic/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { RegisterClient } from './RegisterClient';

export const dynamic = 'force-dynamic';

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const session = await getCurrentSession().catch(() => null);
  if (session) redirect(getHomePathForSession(session));

  const params = await searchParams;
  const defaultRole =
    params.role === 'teacher' || params.role === 'parent' ? params.role : 'student';

  const [taxonomy, cfg] = await Promise.all([
    getAcademicTaxonomy(false),
    getPlatformConfig(),
  ]);

  return (
    <div className="min-h-screen">
      <PublicHeader brandAr={cfg.brand.name_ar} brandEn={cfg.brand.name_en} />
      <div className="px-4 py-8">
        <div className="tadrik-card mx-auto max-w-2xl p-6 sm:p-8">
        <div className="mb-6 space-y-1">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">إنشاء حساب جديد</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            خطوة واحدة تفصلك عن تنظيم موادك الدراسية ومواعيدك في مكان واحد.
          </p>
        </div>

        <RegisterClient
          systems={taxonomy.systems}
          grades={taxonomy.grades}
          tracks={taxonomy.tracks}
          defaultRole={defaultRole}
          trialDays={cfg.trial.duration_days}
        />
        </div>
      </div>
    </div>
  );
}
