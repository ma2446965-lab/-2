import Link from 'next/link';
import { BrandMark } from '@/components/ui/BrandMark';

export function PublicFooter({
  brandAr = 'تادريك',
  brandEn = 'Tadrik',
  supportPhone = '01148469161',
  whatsappLink = 'https://wa.me/201148469161',
}: {
  brandAr?: string;
  brandEn?: string;
  supportPhone?: string;
  whatsappLink?: string;
}) {
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-3 md:col-span-1">
            <BrandMark nameAr={brandAr} nameEn={brandEn} />
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              منصة ذكية لإدارة الحياة الدراسية لطلاب الثانوية المصرية. لا نبيع مناهج ولا ننافس مدرسك — نحن نجمع شتات يومك الدراسي في مكان واحد.
            </p>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">المنصة</h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href="/features" className="hover:text-teal-600">المميزات الأساسية</Link></li>
              <li><Link href="/how-it-works" className="hover:text-teal-600">كيف يعمل تادريك</Link></li>
              <li><Link href="/pricing" className="hover:text-teal-600">الباقات والأسعار</Link></li>
              <li><Link href="/demo" className="hover:text-teal-600">معاينة تفاعلية</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">الأطراف والشراكة</h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href="/for-teachers" className="hover:text-teal-600">بوابة المدرسين والسناتر</Link></li>
              <li><Link href="/for-parents" className="hover:text-teal-600">بوابة ولي الأمر الآمنة</Link></li>
              <li><Link href="/about" className="hover:text-teal-600">عن تادريك</Link></li>
              <li><Link href="/contact" className="hover:text-teal-600">تواصل معنا ({supportPhone})</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-slate-100">الخصوصية والقانون</h3>
            <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><Link href="/privacy" className="hover:text-teal-600">سياسة الخصوصية (قانون 151 لسنة 2020)</Link></li>
              <li><Link href="/terms" className="hover:text-teal-600">شروط الاستخدام</Link></li>
              <li>
                <a
                  href={whatsappLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-teal-700 hover:underline dark:text-teal-400"
                >
                  واتساب الدعم المباشر: {supportPhone}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row dark:border-slate-800 dark:text-slate-400">
          <p>© {new Date().getFullYear()} {brandAr} ({brandEn}). جميع الحقوق محفوظة.</p>
          <p>متوافق مع ضوابط حماية البيانات الشخصية المصرية — لا نبيع بيانات الطلاب ولا نعرض إعلانات موجهة.</p>
        </div>
      </div>
    </footer>
  );
}
