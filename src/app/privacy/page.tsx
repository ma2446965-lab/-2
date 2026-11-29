import { PublicPageShell } from '@/components/layout/PublicPageShell';

export const dynamic = 'force-dynamic';

export default async function PrivacyPage() {
  return (
    <PublicPageShell
      title="سياسة الخصوصية وحماية بيانات الطلاب"
      subtitle="ملتزمون بالكامل بأحكام قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020 ولائحته التنفيذية."
    >
      <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 text-sm leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <div>
          <h2 className="mb-2 text-base font-bold text-slate-900 dark:text-slate-100">1. عدم بيع البيانات أو استغلالها إعلانياً</h2>
          <p>لا نبيع بيانات الطلاب أو أولياء الأمور أو المدرسين لأي طرف ثالث، ولا نستخدم أي بيانات دراسية في إعلانات موجهة أو تسويق خارجي.</p>
        </div>
        <div>
          <h2 className="mb-2 text-base font-bold text-slate-900 dark:text-slate-100">2. حماية بيانات القُصّر وموافقة ولي الأمر</h2>
          <p>يُشترط للطلاب القُصّر توثيق موافقة ولي الأمر وتحديد نطاق زمني واضح لمعالجة البيانات، مع إتاحة سحب الموافقة الاختيارية في أي وقت من إعدادات الحساب.</p>
        </div>
        <div>
          <h2 className="mb-2 text-base font-bold text-slate-900 dark:text-slate-100">3. العزل الصارم للوصول (Data Isolation)</h2>
          <p>البيانات معزولة تماماً على مستوى قاعدة البيانات (Row Level Security): لا يطلع أي مدرس على بيانات طالب إلا بانضمام موثق لمجموعته وبموافقة الطالب.</p>
        </div>
        <div>
          <h2 className="mb-2 text-base font-bold text-slate-900 dark:text-slate-100">4. الحذف والاحتفاظ بالبيانات</h2>
          <p>يمكن للطالب أو ولي الأمر طلب تصدير البيانات أو حذف الحساب في أي وقت مع الاحتفاظ فقط بسجلات الفوترة والأمان الإلزامية وفق القانون.</p>
        </div>
      </div>
    </PublicPageShell>
  );
}
