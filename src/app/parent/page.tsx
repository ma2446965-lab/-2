import { redirect } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { requireAuthenticatedPage } from '@/lib/auth/session';
import { getPlatformConfig } from '@/modules/platform/settings';
import { getParentPortalSummary } from '@/modules/parent/service';
import { AppShellHeader } from '@/components/layout/AppShellHeader';
import { ParentClient } from './ParentClient';

export const dynamic = 'force-dynamic';

export default async function ParentPortalPage() {
  const session = await requireAuthenticatedPage();
  if (!session.roles.includes('parent') && !session.roles.includes('super_admin')) {
    redirect('/student');
  }

  const [cfg, children] = await Promise.all([
    getPlatformConfig(),
    getParentPortalSummary(session.user.id),
  ]);

  return (
    <div className="min-h-screen">
      <AppShellHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        homeHref="/parent"
        userName={session.user.fullName}
        roleLabel="بوابة ولي الأمر"
        navLinks={[
          { href: '/parent', label: 'متابعة الأبناء' },
          { href: '/', label: 'الرئيسية' },
          { href: '/for-parents', label: 'دليل ولي الأمر' },
        ]}
      />

      <main className="mx-auto max-w-5xl min-w-0 space-y-6 px-4 pt-5 pb-16 sm:px-6">
        <div className="tadrik-card p-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">متابعة ولي الأمر الآمنة</h1>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            يُعرض هنا ملخص التزام الأبناء المرتبطين بحسابك بعد توثيق الموافقة طبقاً لقانون حماية البيانات الشخصية رقم 151 لسنة 2020.
          </p>
        </div>

        <ParentClient initialChildren={children} />
      </main>
    </div>
  );
}
