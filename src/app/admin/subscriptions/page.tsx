import { requireSuperAdminPage } from '@/lib/auth/session';
import { listAdminSubscriptionsOverview } from '@/modules/admin/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { AdminSidebarShell } from '@/components/admin/AdminSidebarShell';
import { SubscriptionsAdminClient } from './SubscriptionsAdminClient';

export const dynamic = 'force-dynamic';

export default async function AdminSubscriptionsPage() {
  const session = await requireSuperAdminPage();
  const [cfg, data] = await Promise.all([getPlatformConfig(), listAdminSubscriptionsOverview()]);

  return (
    <AdminSidebarShell
      brandAr={cfg.brand.name_ar}
      brandEn={cfg.brand.name_en}
      adminEmail={session.user.email}
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
          الباقات، طلبات الواتساب، والمدفوعات
        </h1>
        <p className="text-xs text-slate-500">
          إدارة أسعار الباقات ومراجعة طلبات التفعيل اليدوية والتحصيل.
        </p>
      </div>
      <SubscriptionsAdminClient
        plans={data.plans}
        requests={data.requests}
        payments={data.payments}
      />
    </AdminSidebarShell>
  );
}
