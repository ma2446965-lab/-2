import Link from 'next/link';
import { PublicPageShell } from '@/components/layout/PublicPageShell';

export const dynamic = 'force-dynamic';

export default async function ForParentsPage() {
  return (
    <PublicPageShell
      title="بوابة ولي الأمر"
      subtitle="اطمئن على انتظام ابنك أو ابنتك الدراسي ومعدلات الإنجاز الأسبوعية — باحترام كامل للخصوصية وبموافقة موثقة."
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">كيف تحمي البوابة مصلحة الطالب وولي الأمر؟</h2>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          طبقاً لقانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 ولائحته التنفيذية، لا يتم ربط أي حساب ولي أمر إلا بعد تحقق وتوثيق الموافقة، مع إظهار مؤشرات الالتزام والنتائج العامة دون تحول المنصة لأداة مراقبة ضاغطة.
        </p>
        <Link href="/auth/register?role=parent" className="inline-flex rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700">
          إنشاء حساب ولي أمر
        </Link>
      </div>
    </PublicPageShell>
  );
}
