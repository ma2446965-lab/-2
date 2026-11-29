import { requireStudentPage } from '@/lib/auth/session';
import { STUDENT_NAV_LINKS } from '@/lib/student-nav';
import { getStudentOnboardingState } from '@/modules/academic/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { getFocusHistoryAndStats } from '@/modules/workspace/focus';
import { listStudentWorkspaceOverview } from '@/modules/workspace/planner';
import { AppShellHeader } from '@/components/layout/AppShellHeader';
import { FocusClient } from './FocusClient';

export const dynamic = 'force-dynamic';

export default async function StudentFocusPage({
  searchParams,
}: {
  searchParams: Promise<{ taskId?: string }>;
}) {
  const [{ taskId }, session] = await Promise.all([searchParams, requireStudentPage()]);
  const studentId = session.studentProfile!.id;

  const [cfg, onboarding, overview, focusData] = await Promise.all([
    getPlatformConfig(),
    getStudentOnboardingState(studentId),
    listStudentWorkspaceOverview(studentId),
    getFocusHistoryAndStats(studentId),
  ]);

  const openTasks = overview.tasks.filter((t) => t.status !== 'completed');
  const initialTaskId = taskId && openTasks.some((t) => t.id === taskId) ? taskId : undefined;

  return (
    <div className="min-h-screen">
      <AppShellHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        homeHref="/student"
        userName={session.user.fullName}
        roleLabel="وضع التركيز والمؤقت"
        codeBadge={onboarding.profile!.student_code}
        navLinks={STUDENT_NAV_LINKS}
        showBottomDock
      />
      <main className="mx-auto max-w-7xl px-4 pt-5 pb-28 sm:px-6 md:pb-12 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">وضع التركيز وتوثيق المذاكرة</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            وثّق ساعات مذاكرتك الفعلية واربطها مباشرة بمهامك اليومية.
          </p>
        </div>

        <FocusClient
          tasks={openTasks.map((t) => ({
            id: t.id,
            title: t.title,
            subject_name: t.subject_name,
            student_subject_id: t.student_subject_id,
          }))}
          initialTaskId={initialTaskId}
          initialSessions={focusData.sessions}
          initialSummary={focusData.summary}
          initialBySubject={focusData.bySubject}
        />
      </main>
    </div>
  );
}
