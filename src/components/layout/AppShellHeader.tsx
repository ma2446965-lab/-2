'use client';

import { FloatingHeaderShell, type DrawerNavItem } from '@/components/layout/FloatingHeaderShell';
import type { StudentNavItem } from '@/lib/student-nav';

export function AppShellHeader({
  brandAr = 'تادريك',
  brandEn = 'Tadrik',
  homeHref = '/student',
  userName,
  roleLabel,
  codeBadge,
  navLinks = [],
  showBottomDock,
}: {
  brandAr?: string;
  brandEn?: string;
  homeHref?: string;
  userName: string;
  roleLabel: string;
  codeBadge?: string | null;
  navLinks?: (StudentNavItem | { href: string; label: string })[];
  showBottomDock?: boolean;
}) {
  const mappedItems: DrawerNavItem[] =
    navLinks.length > 0
      ? navLinks.map((n) => ({
          href: n.href,
          label: n.label,
          shortLabel: 'shortLabel' in n ? n.shortLabel : n.label,
          desc: 'desc' in n ? n.desc : undefined,
          iconKey: 'iconKey' in n ? n.iconKey : 'dashboard',
          inBottomDock: 'inBottomDock' in n ? n.inBottomDock : false,
          exact: n.href === '/student',
        }))
      : [
          {
            href: homeHref,
            label: 'لوحة التحكم',
            desc: 'مساحة العمل الرئيسية',
            iconKey: 'dashboard',
            exact: true,
          },
        ];

  return (
    <FloatingHeaderShell
      brandAr={brandAr}
      brandEn={brandEn}
      homeHref={homeHref}
      mode="workspace"
      isAuthenticated
      dashboardHref={homeHref}
      userName={userName}
      roleLabel={roleLabel}
      codeBadge={codeBadge}
      navItems={mappedItems}
      showBottomDock={showBottomDock ?? mappedItems.some((i) => i.inBottomDock)}
    />
  );
}
