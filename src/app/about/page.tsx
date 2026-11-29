import { PublicPageShell } from '@/components/layout/PublicPageShell';

export const dynamic = 'force-dynamic';

export default async function AboutPage() {
  return (
    <PublicPageShell
      title="عن منصة تادريك (Tadrik)"
      subtitle="وُلدت الفكرة من مشكلة حقيقية يعيشها كل طالب ثانوية في مصر: تشتت الدروس والمهام بين عشرات الجروبات والمنصات."
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 space-y-4 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <p>
          الاسم مستوحى من <strong>التدارُك</strong> و<strong>الإدراك</strong>: أن تدرك مستواك الحقيقي بدقة، وتُتدارك ما فاتك قبل أن يتراكم.
        </p>
        <p>
          بنينا تادريك كمنصة مستقلة محايدة تقف في صف الطالب أولاً، وتتكامل باحترام مع المدرسين وأولياء الأمور لتقليل التوتر اليومي وتحويل السنة الدراسية إلى خطة قابلة للتنفيذ.
        </p>
      </div>
    </PublicPageShell>
  );
}
