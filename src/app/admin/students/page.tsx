import { requireSuperAdminPage } from '@/lib/auth/session';
import { listAdminStudents } from '@/modules/admin/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { AdminSidebarShell } from '@/components/admin/AdminSidebarShell';
import { AdminStudentsClient } from './AdminStudentsClient';

export const dynamic = 'force-dynamic';

export default async function AdminStudentsPage() {
  const session = await requireSuperAdminPage();
  const [cfg, students] = await Promise.all([
    getPlatformConfig(),
    listAdminStudents({ page: 1, pageSize: 20, sort: 'newest' }),
  ]);

  return (
    <AdminSidebarShell
      brandAr={cfg.brand.name_ar}
      brandEn={cfg.brand.name_en}
      adminEmail={session.user.email}
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
          إدارة الطلاب والاشتراكات
        </h1>
        <p className="text-xs text-slate-500">
          بحث شامل، فلترة حسب الصف والحالة، وتصدير CSV مع عرض التفاصيل الكاملة لكل طالب.
        </p>
      </div>

      <AdminStudentsClient initialItems={students.items} initialTotal={students.total} />
    </AdminSidebarShell>
  );
}
