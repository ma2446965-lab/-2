import Link from 'next/link';
import { PublicPageShell } from '@/components/layout/PublicPageShell';

export const dynamic = 'force-dynamic';

export default async function HowItWorksPage() {
  const steps = [
    { num: '01', title: 'أنشئ حسابك واحصل على معرّف الطالب', desc: 'سجل باسمك ورقمك والصف والنظام التعليمي، واستلم فوراً معرّف الطالب الفريد (ST-26-...) وتجربة مجانية 7 أيام.' },
    { num: '02', title: 'اختر موادك ومدرسيك وساعات مذاكرتك', desc: 'حدد المواد التي تدرسها، اسم كل مدرس أو منصة تتابعها، ووقتك المفضل للمذاكرة.' },
    { num: '03', title: 'استلم خطتك اليومية وتدارك أي درس فائت', desc: 'كل صباح تجد مهامك مرتبة بالأولوية، وأي حصة فاتتك تدخل بسلاسة دون تراكم مخيف.' },
    { num: '04', title: 'اشترك وقتما تشاء عبر واتساب بضغطة واحدة', desc: 'اطلب الباقة من صفحة اشتراكك — تُسجَّل بياناتك في النظام فوراً وتصل رسالة جاهزة عبر واتساب الإدارة للتفعيل.' },
  ];

  return (
    <PublicPageShell title="كيف يعمل تادريك؟" subtitle="أربع خطوات واضحة من الفوضى إلى خطة دراسية منضبطة.">
      <div className="space-y-4">
        {steps.map((s) => (
          <div
            key={s.num}
            className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
          >
            <span className="font-mono-code text-2xl font-bold text-teal-600 dark:text-teal-400">{s.num}</span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{s.title}</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-8">
        <Link href="/auth/register" className="inline-flex rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-700">
          ابدأ رحلتك مجاناً لمدة 7 أيام
        </Link>
      </div>
    </PublicPageShell>
  );
}
