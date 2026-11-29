export type StudentNavIconKey =
  | 'home'
  | 'planner'
  | 'focus'
  | 'exams'
  | 'ai'
  | 'imports'
  | 'onboarding'
  | 'subscription';

export interface StudentNavItem {
  href: string;
  label: string;
  shortLabel: string;
  desc: string;
  iconKey: StudentNavIconKey;
  inBottomDock?: boolean;
}

export const STUDENT_NAV_LINKS: StudentNavItem[] = [
  {
    href: '/student',
    label: 'لوحة اليوم',
    shortLabel: 'اليوم',
    desc: 'ملخص يومك ومهامك الفورية',
    iconKey: 'home',
    inBottomDock: true,
  },
  {
    href: '/student/planner',
    label: 'المخطط والمتراكم',
    shortLabel: 'المخطط',
    desc: 'جدول الحصص وتعويض الدروس الفائتة',
    iconKey: 'planner',
    inBottomDock: true,
  },
  {
    href: '/student/focus',
    label: 'وضع التركيز',
    shortLabel: 'التركيز',
    desc: 'مؤقت المذاكرة وتوثيق الدقائق',
    iconKey: 'focus',
    inBottomDock: true,
  },
  {
    href: '/student/exams',
    label: 'الامتحانات والدرجات',
    shortLabel: 'الدرجات',
    desc: 'مواعيدك وسجل مستواك الحقيقي',
    iconKey: 'exams',
    inBottomDock: true,
  },
  {
    href: '/student/ai',
    label: 'المساعد الذكي',
    shortLabel: 'الذكي',
    desc: 'خطة مذاكرة ونصائح على قد وقتك',
    iconKey: 'ai',
    inBottomDock: true,
  },
  {
    href: '/student/imports',
    label: 'المجموعات والملفات',
    shortLabel: 'المجموعات',
    desc: 'انضم لمدرسك واستورد درجاتك',
    iconKey: 'imports',
  },
  {
    href: '/student/onboarding',
    label: 'موادي وساعات المذاكرة',
    shortLabel: 'موادي',
    desc: 'اختر المواد والمدرسين وساعتك اليومية',
    iconKey: 'onboarding',
  },
  {
    href: '/student/subscription',
    label: 'الاشتراك والتفعيل',
    shortLabel: 'الاشتراك',
    desc: 'متابعة الباقة أو الطلب عبر واتساب',
    iconKey: 'subscription',
  },
];
