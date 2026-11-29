import Link from 'next/link';
import { PublicPageShell } from '@/components/layout/PublicPageShell';

export const dynamic = 'force-dynamic';

export default async function ForTeachersPage() {
  return (
    <PublicPageShell
      title="تادريك للمدرسين والسناتر"
      subtitle="شريكك التنظيمي لمتابعة التزام طلاب مجموعاتك — بدون تعقيد وبدون سحب أي صلاحية على محتواك."
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">إدارة المجموعات بدعوات آمنة</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            أنشئ مجموعاتك وشارك كود الانضمام مع طلابك. المدرس يرى فقط بيانات الطلاب المنضمين فعلياً لمجموعته وبموافقتهم الصريحة.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">رفع الدرجات عبر Excel / CSV</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            ارفع كشوف امتحانات السنتر أو الأونلاين دفعة واحدة ليظهر أثرها فوراً في رادار مستوى كل طالب وخطته الأسبوعية.
          </p>
        </div>
      </div>
      <div className="mt-8">
        <Link href="/auth/register?role=teacher" className="inline-flex rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-700">
          قدّم طلب انضمام كمدرس
        </Link>
      </div>
    </PublicPageShell>
  );
}
