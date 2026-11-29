import Link from 'next/link';
import { PublicPageShell } from '@/components/layout/PublicPageShell';

export const dynamic = 'force-dynamic';

export default async function DemoPage() {
  return (
    <PublicPageShell
      title="معاينة النظام الدراسي الذكي"
      subtitle="جرّب التجربة الكاملة لحسابك الحقيقي مجاناً لمدة 7 أيام أو شاهد نظرة سريعة على واجهات تادريك."
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-teal-600">مثال: وحدة تعويض الدروس الفائتة</p>
          <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">توزيع ذكي بلا ضغط</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            عند تحديد أي درس فائت (مثل: الحث الكهرومغناطيسي — 90 دقيقة)، يقسمه المحرك إلى 3 جلسات على مدار الأسبوع داخل ساعات فراغك دون إرباك باقي المواد.
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-semibold text-indigo-600">مثال: فصل الدرجة الحقيقية عن التقدير</p>
          <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">شفافية كاملة في التقييم</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            درجات امتحانات السنتر والمنصات تُعرض كبيانات موثقة (Actual)، بينما تبقى توقعات الإتقان كإشارة استرشادية قابلة للتعديل (AI Estimate).
          </p>
        </div>
      </div>
      <div className="mt-8 flex gap-3">
        <Link href="/auth/register" className="rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-700">
          ابدأ رحلتك مجاناً لمدة 7 أيام
        </Link>
      </div>
    </PublicPageShell>
  );
}
