import { MessageCircle, Mail } from 'lucide-react';
import { PublicPageShell } from '@/components/layout/PublicPageShell';
import { getPlatformConfig } from '@/modules/platform/settings';

export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  const cfg = await getPlatformConfig();
  const waHref = `https://wa.me/${cfg.support.whatsapp_number}`;

  return (
    <PublicPageShell title="تواصل معنا" subtitle="فريق دعم تادريك جاهز لمساعدتك في الاشتراكات أو الاستفسارات التقنية.">
      <div className="grid gap-6 md:grid-cols-2">
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-teal-400 dark:border-slate-800 dark:bg-slate-900"
        >
          <MessageCircle className="h-6 w-6 text-teal-600 shrink-0" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">واتساب الإدارة والدعم المباشر</h2>
            <p className="mt-1 font-mono-code text-sm text-teal-600 dark:text-teal-400">{cfg.support.whatsapp_display}</p>
            <p className="mt-2 text-xs text-slate-500">مخصص لتأكيد طلبات الاشتراك والدعم السريع للطلاب والمدرسين.</p>
          </div>
        </a>

        <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <Mail className="h-6 w-6 text-indigo-600 shrink-0" />
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">البريد الرسمي للدعم والخصوصية</h2>
            <p className="mt-1 font-mono-code text-sm text-slate-700 dark:text-slate-300">{cfg.support.support_email}</p>
            <p className="mt-2 text-xs text-slate-500">لطلبات حماية البيانات (PDPL)، حذف الحساب، أو شراكات السناتر.</p>
          </div>
        </div>
      </div>
    </PublicPageShell>
  );
}
