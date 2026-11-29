import { requireStudentPage } from '@/lib/auth/session';
import { STUDENT_NAV_LINKS } from '@/lib/student-nav';
import { getStudentOnboardingState } from '@/modules/academic/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { listStudentWorkspaceOverview } from '@/modules/workspace/planner';
import { AppShellHeader } from '@/components/layout/AppShellHeader';
import { PlannerClient } from './PlannerClient';

export const dynamic = 'force-dynamic';

export default async function StudentPlannerPage() {
  const session = await requireStudentPage();
  const studentId = session.studentProfile!.id;

  const [cfg, onboarding, overview] = await Promise.all([
    getPlatformConfig(),
    getStudentOnboardingState(studentId),
    listStudentWorkspaceOverview(studentId),
  ]);

  const student = onboarding.profile!;

  return (
    <div className="min-h-screen">
      <AppShellHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        homeHref="/student"
        userName={session.user.fullName}
        roleLabel="المخطط اليومي والمتراكم"
        codeBadge={student.student_code}
        navLinks={STUDENT_NAV_LINKS}
        showBottomDock
      />
      <main className="mx-auto max-w-7xl px-4 pt-5 pb-28 sm:px-6 md:pb-12 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            المخطط اليومي وتعويض الدروس الفائتة
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            رتّب حصصك ومهامك دون إرهاق — وإذا فاتتك حصة فسجّلها وسيتولى النظام توزيع تعويضها بذكاء.
          </p>
        </div>

        <PlannerClient
          enrolledSubjects={onboarding.enrolledSubjects.map((s) => ({
            id: s.id,
            name_ar: s.name_ar,
            color_hex: s.color_hex,
          }))}
          initialLessons={overview.lessons}
          initialTasks={overview.tasks}
          initialBlocks={overview.todaySchedule?.blocks_json || []}
          capacityMins={student.daily_study_capacity_mins}
        />
      </main>
    </div>
  );
}
