import { requireSuperAdminPage } from '@/lib/auth/session';
import { listAdminTeachers } from '@/modules/admin/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { AdminSidebarShell } from '@/components/admin/AdminSidebarShell';
import { TeachersAdminClient } from './TeachersAdminClient';

export const dynamic = 'force-dynamic';

export default async function AdminTeachersPage() {
  const session = await requireSuperAdminPage();
  const [cfg, teachers] = await Promise.all([getPlatformConfig(), listAdminTeachers()]);

  return (
    <AdminSidebarShell
      brandAr={cfg.brand.name_ar}
      brandEn={cfg.brand.name_en}
      adminEmail={session.user.email}
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">إدارة المدرسين</h1>
        <p className="text-xs text-slate-500">
          اعتماد المدرسين الجدد، مراجعة مجموعاتهم، أو إيقاف أي حساب عند المخالفة.
        </p>
      </div>
      <TeachersAdminClient teachers={teachers} />
    </AdminSidebarShell>
  );
}
