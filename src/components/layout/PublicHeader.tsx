'use client';

import { FloatingHeaderShell, type DrawerNavItem } from '@/components/layout/FloatingHeaderShell';

const PUBLIC_NAV_ITEMS: DrawerNavItem[] = [
  { href: '/', label: 'الرئيسية', desc: 'نظرة سريعة على منصة تادريك', iconKey: 'home', exact: true },
  { href: '/features', label: 'المميزات', desc: 'أدوات تنظيم الجدول والدروس والتركيز', iconKey: 'sparkles' },
  { href: '/how-it-works', label: 'كيف يعمل', desc: '4 خطوات من التشتت للانضباط', iconKey: 'compass' },
  { href: '/pricing', label: 'الباقات والأسعار', desc: 'تجربة 7 أيام مجاناً وباقات واضحة', iconKey: 'creditCard' },
  { href: '/for-teachers', label: 'للمدرسين والسناتر', desc: 'إدارة المجموعات ورفع الدرجات', iconKey: 'users' },
  { href: '/for-parents', label: 'لأولياء الأمور', desc: 'متابعة آمنة وموثقة لانتظام الأبناء', iconKey: 'shield' },
  { href: '/faq', label: 'الأسئلة الشائعة', desc: 'إجابات سريعة عن الاشتراك والخصوصية', iconKey: 'help' },
  { href: '/about', label: 'عن تادريك', desc: 'قصتنا ورسالتنا لطلاب الثانوية', iconKey: 'info' },
  { href: '/status', label: 'حالة النظام', desc: 'جاهزية الخوادم وقواعد البيانات', iconKey: 'activity' },
];

export function PublicHeader({
  brandAr = 'تادريك',
  brandEn = 'Tadrik',
  isAuthenticated = false,
  dashboardHref = '/student',
}: {
  brandAr?: string;
  brandEn?: string;
  isAuthenticated?: boolean;
  dashboardHref?: string;
}) {
  return (
    <FloatingHeaderShell
      brandAr={brandAr}
      brandEn={brandEn}
      homeHref="/"
      mode="public"
      isAuthenticated={isAuthenticated}
      dashboardHref={dashboardHref}
      navItems={PUBLIC_NAV_ITEMS}
    />
  );
}
