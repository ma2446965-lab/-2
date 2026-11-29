'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export function AppShellHeader({
  brandAr = 'تادريك',
  brandEn = 'Tadrik',
  homeHref = '/student',
  userName,
  roleLabel,
  codeBadge,
  navLinks = [],
}: {
  brandAr?: string;
  brandEn?: string;
  homeHref?: string;
  userName: string;
  roleLabel: string;
  codeBadge?: string | null;
  navLinks?: { href: string; label: string }[];
}) {
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = async () => {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    router.push('/auth/login');
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-5">
          <BrandMark nameAr={brandAr} nameEn={brandEn} href={homeHref} />
          {navLinks.length > 0 && (
            <nav className="hidden items-center gap-1 lg:flex">
              {navLinks.map((n) => {
                const active = pathname === n.href;
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {n.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {codeBadge && (
            <span className="font-mono-code hidden rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 sm:inline-flex dark:border-teal-900 dark:bg-teal-950 dark:text-teal-300">
              {codeBadge}
            </span>
          )}
          <div className="hidden text-left sm:block">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{userName}</p>
            <p className="text-[11px] text-slate-500">{roleLabel}</p>
          </div>
          <ThemeToggle />
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">خروج</span>
          </button>
        </div>
      </div>

      {navLinks.length > 0 && (
        <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 lg:hidden dark:border-slate-800">
          {navLinks.map((n) => {
            const active = pathname === n.href;
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                  active
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                {n.label}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
