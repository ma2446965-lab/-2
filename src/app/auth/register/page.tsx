import { redirect } from 'next/navigation';
import { getCurrentSession, getHomePathForSession } from '@/lib/auth/session';
import { getAcademicTaxonomy } from '@/modules/academic/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { BrandMark } from '@/components/ui/BrandMark';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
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
    <div className="min-h-screen bg-slate-50 px-4 py-8 dark:bg-slate-950">
      <div className="mx-auto mb-6 flex max-w-2xl items-center justify-between">
        <BrandMark nameAr={cfg.brand.name_ar} nameEn={cfg.brand.name_en} />
        <ThemeToggle />
      </div>

      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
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
  );
}
