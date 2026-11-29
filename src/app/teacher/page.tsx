import { redirect } from 'next/navigation';
import { dbQuery } from '@/lib/db';
import { requireAuthenticatedPage } from '@/lib/auth/session';
import { getPlatformConfig } from '@/modules/platform/settings';
import { getTeacherDashboardData } from '@/modules/teacher/service';
import { AppShellHeader } from '@/components/layout/AppShellHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { TeacherClient } from './TeacherClient';

export const dynamic = 'force-dynamic';

export default async function TeacherWorkspacePage() {
  const session = await requireAuthenticatedPage();
  if (!session.roles.includes('teacher') && !session.roles.includes('super_admin')) {
    redirect('/student');
  }

  const [cfg, dash, subjectsRes, gradesRes] = await Promise.all([
    getPlatformConfig(),
    getTeacherDashboardData(session.user.id),
    dbQuery<{ id: string; name_ar: string }>(
      'SELECT DISTINCT ON (name_ar) id, name_ar FROM public.subjects ORDER BY name_ar LIMIT 40',
    ),
    dbQuery<{ id: string; name_ar: string }>(
      'SELECT id, name_ar FROM public.grades ORDER BY sort_order ASC',
    ),
  ]);

  const teacher = dash?.teacher;

  return (
    <div className="min-h-screen">
      <AppShellHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        homeHref="/teacher"
        userName={session.user.fullName}
        roleLabel={`بوابة المدرس • ${teacher?.specialization || ''}`}
        codeBadge={teacher?.teacher_code}
        navLinks={[
          { href: '/teacher', label: 'لوحة المدرس' },
          { href: '/', label: 'الرئيسية' },
          { href: '/for-teachers', label: 'دليل المدرسين' },
        ]}
      />

      <main className="mx-auto max-w-6xl min-w-0 space-y-6 px-4 pt-5 pb-16 sm:px-6">
        <div className="tadrik-card flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">لوحة المدرس</h1>
              <StatusBadge status={teacher?.approval_status || 'pending'} />
            </div>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              تُعرض هنا فقط درجات ومهام الطلاب المنضمين فعلياً لمجموعاتك بموافقة صريحة.
            </p>
          </div>
        </div>

        <TeacherClient
          approved={teacher?.approval_status === 'approved'}
          subjects={subjectsRes.rows}
          grades={gradesRes.rows}
          initialClasses={dash?.classes || []}
          initialMembers={dash?.members || []}
          initialAssignments={dash?.assignments || []}
          initialGradeImports={dash?.gradeImports || []}
        />
      </main>
    </div>
  );
}
