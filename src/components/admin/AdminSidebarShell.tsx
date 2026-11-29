'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  CreditCard,
  GraduationCap,
  LogOut,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const ADMIN_NAV = [
  { href: '/admin', label: 'نظرة عامة', icon: BarChart3 },
  { href: '/admin/students', label: 'الطلاب والاشتراكات', icon: GraduationCap },
  { href: '/admin/teachers', label: 'المدرسون', icon: Users },
  { href: '/admin/subscriptions', label: 'طلبات الواتساب والباقات', icon: CreditCard },
  { href: '/admin/academic', label: 'الأنظمة والمواد', icon: BookOpen },
  { href: '/admin/settings', label: 'إعدادات المنصة', icon: Settings },
  { href: '/admin/audit-logs', label: 'سجل التدقيق', icon: ShieldAlert },
];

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
  const router = useRouter();

  const handleLogout = async () => {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    router.push('/auth/login');
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandMark nameAr={brandAr} nameEn={`${brandEn} Admin`} href="/admin" />
            <span className="hidden rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 sm:inline-flex dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-300">
              Super Admin
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden font-mono-code text-xs text-slate-500 md:inline">
              {adminEmail}
            </span>
            <ThemeToggle />
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              خروج
            </button>
          </div>
        </div>

        {/* Mobile Horizontal Tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-slate-200 px-4 py-2 lg:hidden dark:border-slate-800">
          {ADMIN_NAV.map((item) => {
            const active =
              item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  active
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px] gap-6 px-4 py-6 sm:px-6">
        {/* Desktop Sidebar */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <nav className="sticky top-22 space-y-1 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-teal-50 font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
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
