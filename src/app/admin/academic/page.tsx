import { requireSuperAdminPage } from '@/lib/auth/session';
import { getAcademicTaxonomy } from '@/modules/academic/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { AdminSidebarShell } from '@/components/admin/AdminSidebarShell';
import { AcademicAdminClient } from './AcademicAdminClient';

export const dynamic = 'force-dynamic';

export default async function AdminAcademicPage() {
  const session = await requireSuperAdminPage();
  const [cfg, taxonomy] = await Promise.all([getPlatformConfig(), getAcademicTaxonomy(true)]);

  return (
    <AdminSidebarShell
      brandAr={cfg.brand.name_ar}
      brandEn={cfg.brand.name_en}
      adminEmail={session.user.email}
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">الأنظمة التعليمية والمواد</h1>
        <p className="text-xs text-slate-500">
          إدارة الأنظمة (ثانوي عام، لغات، أزهر، STEM، دولي) والمواد المرجعية.
        </p>
      </div>
      <AcademicAdminClient taxonomy={taxonomy} />
    </AdminSidebarShell>
  );
}
