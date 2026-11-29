import Link from 'next/link';
import { requireSuperAdminPage } from '@/lib/auth/session';
import { getAdminOverviewData, listAdminSubscriptionsOverview } from '@/modules/admin/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { AdminSidebarShell } from '@/components/admin/AdminSidebarShell';
import { AdminChartsClient } from '@/components/admin/AdminChartsClient';
import { StatusBadge } from '@/components/ui/StatusBadge';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  const session = await requireSuperAdminPage();
  const [cfg, overview, subsOverview] = await Promise.all([
    getPlatformConfig(),
    getAdminOverviewData(),
    listAdminSubscriptionsOverview(),
  ]);

  const k = overview.kpis;
  const kpiCards = [
    { label: 'إجمالي الطلاب', value: k.totalStudents, tone: 'text-slate-900 dark:text-slate-50' },
    { label: 'الطلاب النشطون (14 يوم)', value: k.activeStudents, tone: 'text-teal-600' },
    { label: 'التجارب المجانية النشطة', value: k.trialStudents, tone: 'text-sky-600' },
    { label: 'المشتركون النشطون', value: k.activeSubscriptions, tone: 'text-emerald-600' },
    { label: 'ينتهي خلال 7 أيام', value: k.expiringSoonCount, tone: 'text-orange-600' },
    { label: 'الاشتراكات المنتهية', value: k.expiredSubscriptions, tone: 'text-rose-600' },
    { label: 'الحسابات الموقوفة', value: k.suspendedSubscriptions, tone: 'text-red-600' },
    { label: 'طلبات واتساب المعلقة', value: k.newSubscriptionRequests, tone: 'text-amber-600' },
    { label: 'المدرسون المسجلون', value: k.totalTeachers, tone: 'text-indigo-600' },
    { label: 'المجموعات الدراسية النشطة', value: k.totalClasses, tone: 'text-teal-700 dark:text-teal-400' },
    { label: 'اشتراكات جديدة هذا الشهر', value: k.newSubscriptionsThisMonth, tone: 'text-sky-700 dark:text-sky-400' },
    { label: 'إيراد الشهر / الإجمالي', value: `${k.monthlyRevenueEgp.toLocaleString()} / ${k.totalRevenueEgp.toLocaleString()} ج.م`, tone: 'text-emerald-700 dark:text-emerald-400' },
  ];

  const pendingRequests = subsOverview.requests.filter((r) => r.status === 'pending_review');

  return (
    <AdminSidebarShell
      brandAr={cfg.brand.name_ar}
      brandEn={cfg.brand.name_en}
      adminEmail={session.user.email}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            مركز التحكم العام (Super Admin)
          </h1>
          <p className="text-xs text-slate-500">
            مراقبة شاملة للطلاب، التجارب المجانية، الاشتراكات، الإيرادات، وأمان المنصة.
          </p>
        </div>
        <Link
          href="/admin/students"
          className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          إدارة الطلاب ({k.totalStudents})
        </Link>
      </div>

      {/* 12 KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
        {kpiCards.map((c) => (
          <div
            key={c.label}
            className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{c.label}</p>
            <p className={`tabular-nums mt-2 text-2xl font-bold ${c.tone}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* 6 Charts */}
      <AdminChartsClient charts={overview.charts} />

      {/* Pending WhatsApp Subscription Requests Quick Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            طلبات الاشتراك المعلقة ({pendingRequests.length})
          </h2>
          <Link href="/admin/subscriptions" className="text-xs font-semibold text-teal-600 hover:underline">
            عرض الكل ←
          </Link>
        </div>

        {pendingRequests.length === 0 ? (
          <p className="text-xs text-slate-500">لا توجد طلبات اشتراك معلقة حالياً.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2">رقم الطلب</th>
                  <th className="py-2">الطالب</th>
                  <th className="py-2">Student ID</th>
                  <th className="py-2">الباقة</th>
                  <th className="py-2">السعر</th>
                  <th className="py-2">الحالة</th>
                  <th className="py-2">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingRequests.slice(0, 8).map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 font-mono-code font-semibold">{r.request_code}</td>
                    <td className="py-2.5 font-medium">{r.full_name_snapshot}</td>
                    <td className="py-2.5 font-mono-code text-teal-600">{r.student_code_snapshot}</td>
                    <td className="py-2.5">{r.plan_name}</td>
                    <td className="py-2.5 tabular-nums">{r.plan_price} ج.م</td>
                    <td className="py-2.5"><StatusBadge status={r.status} /></td>
                    <td className="py-2.5">
                      <Link
                        href={`/admin/students/${r.student_id}`}
                        className="rounded-lg bg-teal-50 px-2.5 py-1 font-semibold text-teal-700 hover:bg-teal-100 dark:bg-teal-950 dark:text-teal-300"
                      >
                        مراجعة وتفعيل
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminSidebarShell>
  );
}
