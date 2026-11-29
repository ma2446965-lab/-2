import { PublicPageShell } from '@/components/layout/PublicPageShell';

export const dynamic = 'force-dynamic';

export default async function TermsPage() {
  return (
    <PublicPageShell title="شروط الاستخدام" subtitle="ضوابط واضحة تحفظ حقوق الطالب والمدرس والمنصة.">
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <p><strong>1. طبيعة الخدمة:</strong> منصة تادريك أداة تنظيمية وإنتاجية وتحليلية للطلاب، ولا تبيع محتوى مناهج تعليمية ولا تستبدل المدرسين أو المنصات التعليمية الرسمية.</p>
        <p><strong>2. الاستخدام العادل للتجربة المجانية:</strong> يمنح كل طالب جديد تجربة مجانية لمدة 7 أيام لمرة واحدة، ويُحظر إنشاء حسابات متعددة للتحايل على فترة التجربة.</p>
        <p><strong>3. الاشتراكات في المرحلة الأولى:</strong> يتم طلب الاشتراك من داخل حساب الطالب وتأكيده وتفعيله يدوياً بعد مراجعة الإدارة، ولا يتم خصم أي مبالغ تلقائياً.</p>
        <p><strong>4. الشفافية في التحليلات الذكية:</strong> التقديرات التحليلية استرشادية لمساعدة الطالب على ترتيب أولوياته ويمكنه تعديلها أو رفضها في أي وقت.</p>
      </div>
    </PublicPageShell>
  );
}
