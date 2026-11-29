import { dbQuery } from '@/lib/db';
import { requireStudentPage } from '@/lib/auth/session';
import { STUDENT_NAV_LINKS } from '@/lib/student-nav';
import { getStudentOnboardingState } from '@/modules/academic/service';
import { listStudentImportJobs } from '@/modules/integrations/importer';
import { getPlatformConfig } from '@/modules/platform/settings';
import { AppShellHeader } from '@/components/layout/AppShellHeader';
import { ImportsClient } from './ImportsClient';

export const dynamic = 'force-dynamic';

export default async function StudentImportsPage() {
  const session = await requireStudentPage();
  const studentId = session.studentProfile!.id;

  const [cfg, onboarding, jobs, classesRes, annRes] = await Promise.all([
    getPlatformConfig(),
    getStudentOnboardingState(studentId),
    listStudentImportJobs(session.user.id),
    dbQuery<{
      id: string;
      name: string;
      invite_code: string;
      teacher_name: string;
      subject_name: string | null;
    }>(
      `SELECT tc.id, tc.name, tc.invite_code, tp.full_name AS teacher_name, s.name_ar AS subject_name
       FROM public.class_members cm
       JOIN public.teacher_classes tc ON tc.id = cm.class_id
       JOIN public.teacher_profiles tp ON tp.id = tc.teacher_id
       LEFT JOIN public.subjects s ON s.id = tc.subject_id
       WHERE cm.student_id = $1 AND cm.membership_status = 'active'`,
      [studentId],
    ),
    dbQuery<{ id: string; class_name: string; title: string; body: string; published_at: string }>(
      `SELECT tan.id, tc.name AS class_name, tan.title, tan.body, tan.published_at::text
       FROM public.teacher_announcements tan
       JOIN public.teacher_classes tc ON tc.id = tan.class_id
       JOIN public.class_members cm ON cm.class_id = tc.id
       WHERE cm.student_id = $1 AND cm.membership_status = 'active'
       ORDER BY tan.published_at DESC LIMIT 10`,
      [studentId],
    ),
  ]);

  return (
    <div className="min-h-screen">
      <AppShellHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        homeHref="/student"
        userName={session.user.fullName}
        roleLabel="الاستيراد والمجموعات"
        codeBadge={onboarding.profile!.student_code}
        navLinks={STUDENT_NAV_LINKS}
        showBottomDock
      />
      <main className="mx-auto max-w-7xl px-4 pt-5 pb-28 sm:px-6 md:pb-12 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            استيراد الملفات والانضمام لمجموعات المدرسين
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            استورد درجاتك وجدولك مع معاينة مسبقة، أو انضم لمجموعة مدرسك باستخدام كود الدعوة الخاص.
          </p>
        </div>

        <ImportsClient
          initialJobs={jobs}
          initialClasses={classesRes.rows}
          initialAnnouncements={annRes.rows}
        />
      </main>
    </div>
  );
}
