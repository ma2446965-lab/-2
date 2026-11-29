import { requireSuperAdminPage } from '@/lib/auth/session';
import { getPlatformConfig } from '@/modules/platform/settings';
import { AdminSidebarShell } from '@/components/admin/AdminSidebarShell';
import { SettingsAdminClient } from './SettingsAdminClient';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const session = await requireSuperAdminPage();
  const cfg = await getPlatformConfig();

  return (
    <AdminSidebarShell
      brandAr={cfg.brand.name_ar}
      brandEn={cfg.brand.name_en}
      adminEmail={session.user.email}
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">إعدادات المنصة العامة</h1>
        <p className="text-xs text-slate-500">
          تعديل اسم البراند، مدة التجربة المجانية، وحدود الاستخدام ورقم واتساب الدعم.
        </p>
      </div>
      <SettingsAdminClient config={cfg} />
    </AdminSidebarShell>
  );
}
