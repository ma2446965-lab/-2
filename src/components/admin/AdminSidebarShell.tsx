'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  CreditCard,
  GraduationCap,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { FloatingHeaderShell, type DrawerNavItem } from '@/components/layout/FloatingHeaderShell';

const ADMIN_DRAWER_ITEMS: DrawerNavItem[] = [
  { href: '/admin', label: 'نظرة عامة', desc: 'إحصاءات المنصة والمشتركين', iconKey: 'barChart', exact: true },
  { href: '/admin/students', label: 'الطلاب والاشتراكات', desc: 'إدارة الحسابات والتفعيلات', iconKey: 'graduation' },
  { href: '/admin/teachers', label: 'المدرسون', desc: 'اعتماد حسابات المدرسين', iconKey: 'users' },
  { href: '/admin/subscriptions', label: 'طلبات الواتساب والباقات', desc: 'مراجعة الطلبات والأسعار', iconKey: 'creditCard' },
  { href: '/admin/academic', label: 'الأنظمة والمواد', desc: 'إدارة الصفوف والمواد والوحدات', iconKey: 'book' },
  { href: '/admin/settings', label: 'إعدادات المنصة', desc: 'الهوية والتجربة وواتساب الدعم', iconKey: 'settings' },
  { href: '/admin/audit-logs', label: 'سجل التدقيق', desc: 'سجل العمليات الأمنية والإدارية', iconKey: 'alert' },
];

const ADMIN_DESKTOP_ICONS = {
  '/admin': BarChart3,
  '/admin/students': GraduationCap,
  '/admin/teachers': Users,
  '/admin/subscriptions': CreditCard,
  '/admin/academic': BookOpen,
  '/admin/settings': Settings,
  '/admin/audit-logs': ShieldAlert,
} as const;

export function AdminSidebarShell({
  brandAr,
  brandEn,
  adminEmail,
  children,
}: {
  brandAr: string;
  brandEn: string;
  adminEmail: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen">
      <FloatingHeaderShell
        brandAr={brandAr}
        brandEn={`${brandEn} Admin`}
        homeHref="/admin"
        mode="admin"
        isAuthenticated
        dashboardHref="/admin"
        userName="الإدارة العامة"
        roleLabel="Super Admin"
        codeBadge={adminEmail}
        navItems={ADMIN_DRAWER_ITEMS}
      />

      <div className="mx-auto flex max-w-[1440px] gap-6 px-4 py-6 sm:px-6">
        {/* Desktop Quick Sidebar */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <nav className="tadrik-card sticky top-24 space-y-1 p-3">
            <div className="mb-2 flex items-center justify-between px-3 py-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                لوحة الإدارة
              </span>
              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                MFA Active
              </span>
            </div>
            {ADMIN_DRAWER_ITEMS.map((item) => {
              const Icon = ADMIN_DESKTOP_ICONS[item.href as keyof typeof ADMIN_DESKTOP_ICONS] ?? BarChart3;
              const active =
                item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    active
                      ? 'bg-teal-50 font-bold text-teal-700 shadow-xs dark:bg-teal-950/60 dark:text-teal-300'
                      : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 space-y-6">{children}</main>
      </div>
    </div>
  );
}
