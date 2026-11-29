import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { PublicPageShell } from '@/components/layout/PublicPageShell';
import { getPlatformConfig } from '@/modules/platform/settings';
import { getSubscriptionPlans } from '@/modules/subscriptions/service';

export const dynamic = 'force-dynamic';

export default async function PricingPage() {
  const [cfg, plans] = await Promise.all([getPlatformConfig(), getSubscriptionPlans(false)]);

  return (
    <PublicPageShell
      title="الباقات والأسعار"
      subtitle={`ابدأ بتجربة مجانية ${cfg.trial.duration_days} أيام أولاً. عند الاشتراك يمكنك اختيار الباقة المناسبة وإرسال الطلب عبر واتساب (${cfg.support.whatsapp_display}) للتفعيل السريع.`}
    >
      <div className="grid gap-6 md:grid-cols-3">
        {plans.map((p) => (
          <div
            key={p.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{p.name_ar}</h2>
              <p className="mt-1 text-xs text-slate-500">{p.description_ar}</p>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="tabular-nums text-3xl font-bold text-slate-900 dark:text-slate-50">
                  {p.price_egp}
                </span>
                <span className="text-sm text-slate-500">ج.م / {p.duration_days} يوم</span>
              </div>
              <ul className="mt-5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-600" />جميع أدوات التنظيم والمؤقتات</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-600" />خطة مذاكرة يومية وتقارير أداء</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-600" />دعم مباشر وتفعيل يدوي مؤكد</li>
              </ul>
            </div>
            <Link
              href="/auth/register"
              className="mt-6 block rounded-xl bg-teal-600 py-2.5 text-center text-sm font-semibold text-white hover:bg-teal-700"
            >
              ابدأ التجربة المجانية 7 أيام
            </Link>
          </div>
        ))}
      </div>
    </PublicPageShell>
  );
}
