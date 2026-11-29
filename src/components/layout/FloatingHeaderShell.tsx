'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  BarChart3,
  BookOpen,
  Brain,
  CalendarClock,
  Check,
  Compass,
  Copy,
  CreditCard,
  FileUp,
  GraduationCap,
  HelpCircle,
  Home,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageCircle,
  Settings,
  ShieldAlert,
  Sparkles,
  Timer,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export type NavIconName =
  | 'home'
  | 'planner'
  | 'focus'
  | 'exams'
  | 'ai'
  | 'imports'
  | 'onboarding'
  | 'subscription'
  | 'sparkles'
  | 'compass'
  | 'creditCard'
  | 'users'
  | 'shield'
  | 'help'
  | 'info'
  | 'activity'
  | 'barChart'
  | 'graduation'
  | 'book'
  | 'settings'
  | 'alert'
  | 'dashboard';

export interface DrawerNavItem {
  href: string;
  label: string;
  shortLabel?: string;
  desc?: string;
  iconKey?: NavIconName;
  inBottomDock?: boolean;
  exact?: boolean;
}

function renderNavIcon(key: NavIconName | undefined, className = 'h-4 w-4') {
  switch (key) {
    case 'home':
      return <Home className={className} />;
    case 'planner':
      return <CalendarClock className={className} />;
    case 'focus':
      return <Timer className={className} />;
    case 'exams':
      return <TrendingUp className={className} />;
    case 'ai':
      return <Brain className={className} />;
    case 'imports':
      return <FileUp className={className} />;
    case 'onboarding':
      return <BookOpen className={className} />;
    case 'subscription':
      return <CreditCard className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'creditCard':
      return <CreditCard className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'shield':
      return <ShieldAlert className={className} />;
    case 'help':
      return <HelpCircle className={className} />;
    case 'info':
      return <Info className={className} />;
    case 'activity':
      return <Activity className={className} />;
    case 'barChart':
      return <BarChart3 className={className} />;
    case 'graduation':
      return <GraduationCap className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'settings':
      return <Settings className={className} />;
    case 'alert':
      return <ShieldAlert className={className} />;
    case 'dashboard':
    default:
      return <LayoutDashboard className={className} />;
  }
}

export function FloatingHeaderShell({
  brandAr = 'تادريك',
  brandEn = 'Tadrik',
  homeHref = '/',
  navItems = [],
  mode = 'public',
  isAuthenticated = false,
  dashboardHref = '/student',
  userName,
  roleLabel,
  codeBadge,
  supportPhoneDisplay = '01148469161',
  whatsappHref = 'https://wa.me/201148469161',
  showBottomDock = false,
}: {
  brandAr?: string;
  brandEn?: string;
  homeHref?: string;
  navItems?: DrawerNavItem[];
  mode?: 'public' | 'workspace' | 'admin';
  isAuthenticated?: boolean;
  dashboardHref?: string;
  userName?: string;
  roleLabel?: string;
  codeBadge?: string | null;
  supportPhoneDisplay?: string;
  whatsappHref?: string;
  showBottomDock?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const targets = navItems.slice(0, 6);
    for (const item of targets) {
      if (item.href && item.href !== pathname) {
        router.prefetch(item.href);
      }
    }
  }, [navItems, pathname, router]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const handleCopyCode = async () => {
    if (!codeBadge) return;
    try {
      await navigator.clipboard.writeText(codeBadge);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    setOpen(false);
    router.push('/auth/login');
    router.refresh();
  };

  const isActiveLink = (item: DrawerNavItem) => {
    if (item.exact || item.href === '/' || item.href === '/student' || item.href === '/admin') {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const dockItems = navItems.filter((i) => i.inBottomDock);
  const initials = (userName || brandAr).trim().slice(0, 1);

  return (
    <>
      {/* Centered Floating Capsule Header with smooth top fade mask */}
      <header className="pointer-events-none sticky top-0 z-40 w-full bg-gradient-to-b from-[var(--bg-canvas)]/95 via-[var(--bg-canvas)]/75 to-transparent px-3 pt-3 pb-3 sm:px-6 sm:pt-4">
        <div className="animate-tadrik-pill pointer-events-auto mx-auto grid h-14 max-w-2xl grid-cols-[44px_1fr_44px] items-center rounded-full border border-slate-200/90 bg-white/95 px-2 shadow-[0_14px_38px_-12px_rgba(15,23,42,0.16)] backdrop-blur-xl transition-colors dark:border-white/10 dark:bg-slate-900/95 dark:shadow-[0_16px_42px_-12px_rgba(0,0,0,0.75)]">
          {/* Right side in RTL: 3-line Sidebar Drawer Trigger */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="فتح القائمة الجانبية"
            title="القائمة الجانبية"
            className="group inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-slate-100/80 text-slate-700 transition-all duration-200 hover:scale-[1.04] hover:border-teal-300 hover:bg-white active:scale-95 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-teal-500/40 dark:hover:bg-white/10"
          >
            <span className="flex flex-col items-end gap-[4.5px]" aria-hidden="true">
              <span className="h-[2px] w-[18px] rounded-full bg-current transition-all duration-200 group-hover:w-[18px]" />
              <span className="h-[2px] w-[13px] rounded-full bg-teal-600 transition-all duration-200 group-hover:w-[18px] dark:bg-teal-400" />
              <span className="h-[2px] w-[18px] rounded-full bg-current transition-all duration-200 group-hover:w-[15px]" />
            </span>
          </button>

          {/* Center: Brand Logo */}
          <div className="justify-self-center">
            <BrandMark nameAr={brandAr} nameEn={brandEn} href={homeHref} centered />
          </div>

          {/* Left side in RTL: Theme Mode Toggle */}
          <div className="justify-self-end">
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Luxury Slide-Over Right Sidebar Drawer */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-start"
          role="dialog"
          aria-modal="true"
          aria-label="القائمة الجانبية"
        >
          {/* Dimmed Backdrop */}
          <div
            onClick={() => setOpen(false)}
            className="animate-tadrik-fade fixed inset-0 bg-slate-950/45 backdrop-blur-xs"
          />

          {/* Right-docked Drawer Panel (in dir="rtl", justify-start anchors to RIGHT) */}
          <aside className="animate-tadrik-drawer relative z-10 flex h-full w-[min(88vw,348px)] flex-col border-l border-slate-200/80 bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-white/10 dark:bg-slate-950/95">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-white/10">
              <BrandMark nameAr={brandAr} nameEn={brandEn} href={homeHref} />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق القائمة"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* User Profile Card or Public Welcome Banner */}
            <div className="px-4 pt-4">
              {mode !== 'public' && userName ? (
                <div className="rounded-2xl border border-teal-200/70 bg-gradient-to-br from-teal-50/90 via-white to-emerald-50/60 p-4 dark:border-teal-500/20 dark:from-teal-950/50 dark:via-slate-900 dark:to-slate-900">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-base font-bold text-white shadow-sm">
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-50">
                        {userName}
                      </p>
                      {roleLabel && (
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {roleLabel}
                        </p>
                      )}
                    </div>
                  </div>
                  {codeBadge && (
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="mt-3 flex w-full items-center justify-between rounded-xl border border-teal-200/80 bg-white/90 px-3 py-2 text-xs font-semibold text-teal-800 transition hover:bg-teal-50 dark:border-teal-500/30 dark:bg-slate-950/80 dark:text-teal-300"
                    >
                      <span>معرّفك الخاص:</span>
                      <span className="font-mono-code inline-flex items-center gap-1.5">
                        {codeBadge}
                        {copied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 opacity-70" />
                        )}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-teal-200/70 bg-gradient-to-br from-teal-50/90 via-white to-indigo-50/50 p-4 dark:border-teal-500/20 dark:from-teal-950/40 dark:via-slate-900 dark:to-indigo-950/30">
                  <p className="text-xs font-bold text-teal-700 dark:text-teal-300">
                    نظام التشغيل الدراسي للثانوية
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    نظّم كل حصصك ومهامك ودرجاتك في مكان واحد بتجربة مجانية 7 أيام.
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {isAuthenticated ? (
                      <Link
                        href={dashboardHref}
                        onClick={() => setOpen(false)}
                        className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 px-3 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
                      >
                        <LayoutDashboard className="h-4 w-4" />
                        دخول مساحتك الدراسية
                      </Link>
                    ) : (
                      <>
                        <Link
                          href="/auth/register"
                          onClick={() => setOpen(false)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          ابدأ مجاناً
                        </Link>
                        <Link
                          href="/auth/login"
                          onClick={() => setOpen(false)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        >
                          <LogIn className="h-3.5 w-3.5" />
                          دخول
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Navigation Links */}
            <nav className="flex-1 space-y-1.5 overflow-y-auto px-4 py-4">
              {navItems.map((item) => {
                const active = isActiveLink(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`group flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition-all ${
                      active
                        ? 'border-teal-200/90 bg-teal-50/90 text-teal-800 shadow-xs dark:border-teal-500/30 dark:bg-teal-950/60 dark:text-teal-200'
                        : 'border-transparent text-slate-700 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-white/5'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        active
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 group-hover:bg-white group-hover:text-teal-600 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-slate-800 dark:group-hover:text-teal-400'
                      }`}
                    >
                      {renderNavIcon(item.iconKey)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{item.label}</span>
                      {item.desc && (
                        <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {item.desc}
                        </span>
                      )}
                    </span>
                  </Link>
                );
              })}
            </nav>

            {/* Drawer Footer */}
            <div className="border-t border-slate-200/80 p-4 dark:border-white/10">
              {mode !== 'public' ? (
                <div className="space-y-2">
                  <Link
                    href="/"
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-white/5"
                  >
                    <Home className="h-3.5 w-3.5" />
                    الصفحة الرئيسية للمنصة
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/80 px-3 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    تسجيل الخروج
                  </button>
                </div>
              ) : (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                  <MessageCircle className="h-4 w-4" />
                  واتساب الدعم المباشر: {supportPhoneDisplay}
                </a>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Effortless Mobile Bottom Quick-Dock for Student Workspace */}
      {showBottomDock && dockItems.length > 0 && (
        <nav
          aria-label="الوصول السريع"
          className="fixed inset-x-3 bottom-3 z-30 mx-auto max-w-md rounded-full border border-slate-200/90 bg-white/90 px-2 py-1.5 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.22)] backdrop-blur-xl md:hidden dark:border-white/10 dark:bg-slate-900/90 dark:shadow-[0_16px_40px_-10px_rgba(0,0,0,0.75)]"
        >
          <div className="grid grid-cols-5 gap-1">
            {dockItems.slice(0, 5).map((item) => {
              const active = isActiveLink(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-full py-1.5 text-[10px] font-bold transition-all ${
                    active
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-teal-700 dark:text-slate-300 dark:hover:text-teal-300'
                  }`}
                >
                  {renderNavIcon(item.iconKey, 'h-4 w-4')}
                  <span className="truncate">{item.shortLabel || item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
