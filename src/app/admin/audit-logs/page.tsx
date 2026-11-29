import { requireSuperAdminPage } from '@/lib/auth/session';
import { listAdminAuditLogs } from '@/modules/admin/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { AdminSidebarShell } from '@/components/admin/AdminSidebarShell';

export const dynamic = 'force-dynamic';

export default async function AdminAuditLogsPage() {
  const session = await requireSuperAdminPage();
  const [cfg, logs] = await Promise.all([getPlatformConfig(), listAdminAuditLogs(120)]);

  return (
    <AdminSidebarShell
      brandAr={cfg.brand.name_ar}
      brandEn={cfg.brand.name_en}
      adminEmail={session.user.email}
    >
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">سجل التدقيق الأمني (Audit Logs)</h1>
        <p className="text-xs text-slate-500">
          سجل غير قابل للتعديل لكافة عمليات التفعيل، الإيقاف، تغيير الإعدادات، ومحاولات الأمان.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                <th className="px-4 py-3">الوقت</th>
                <th className="px-4 py-3">الحدث</th>
                <th className="px-4 py-3">المنفذ</th>
                <th className="px-4 py-3">الكيان المستهدف</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 tabular-nums text-slate-500">{l.created_at.slice(0, 19).replace('T', ' ')}</td>
                  <td className="px-4 py-2.5 font-mono-code font-semibold text-teal-700 dark:text-teal-300">{l.action}</td>
                  <td className="px-4 py-2.5">{l.actor_email || l.actor_role || 'system'}</td>
                  <td className="px-4 py-2.5 font-mono-code text-slate-500">{l.target_entity} {l.target_id ? `(${l.target_id.slice(0, 8)}...)` : ''}</td>
                  <td className="px-4 py-2.5 font-mono-code text-slate-400">{l.ip_address || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminSidebarShell>
  );
}
