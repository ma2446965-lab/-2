import { PublicPageShell } from '@/components/layout/PublicPageShell';

export const dynamic = 'force-dynamic';

export default async function FaqPage() {
  const faqs = [
    {
      q: 'هل تادريك يبيع دروس شرح أو يغني عن المدرسين؟',
      a: 'لا إطلاقاً. تادريك لا يقدم محتوى شرح ولا ينافس مدرسك؛ دوره هو تنظيم جدولك عند كل مدرسيك، حساب دروسك الفائتة، ومتابعة درجاتك ومذاكرتك في مكان واحد.',
    },
    {
      q: 'ماذا يحدث بعد انتهاء الـ 7 أيام المجانية؟',
      a: 'تبقى بياناتك وجدولك محفوظة بالكامل، وتقدر في أي وقت تطلب الاشتراك من صفحة الاشتراك عبر واتساب، ولن يُخصم منك أي مبلغ تلقائياً.',
    },
    {
      q: 'هل يستطيع مدرس مادة أخرى الاطلاع على درجاتي في باقي المواد؟',
      a: 'مستحيل. كل مدرس يرى فقط طلاب مجموعته والمادة الخاصة به وبموافقة صريحة منك.',
    },
    {
      q: 'كيف يتم تفعيل الاشتراك عبر واتساب؟',
      a: 'عند الضغط على طلب الاشتراك من حسابك، تُسجَّل بيانات الطلب (بما فيها معرّف الطالب) في قاعدة البيانات، وتُجهَّز لك رسالة واتساب مباشرة للإدارة على 01148469161 للتفعيل اليدوي الفوري.',
    },
  ];

  return (
    <PublicPageShell title="الأسئلة الشائعة" subtitle="إجابات سريعة وصريحة عن كل ما يخص تادريك.">
      <div className="space-y-4">
        {faqs.map((f) => (
          <div
            key={f.q}
            className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">{f.q}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{f.a}</p>
          </div>
        ))}
      </div>
    </PublicPageShell>
  );
}
