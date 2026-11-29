import { requireStudentPage } from '@/lib/auth/session';
import { STUDENT_NAV_LINKS } from '@/lib/student-nav';
import { getStudentOnboardingState } from '@/modules/academic/service';
import { getStudentAiWorkspaceData } from '@/modules/ai/engine';
import { getPlatformConfig } from '@/modules/platform/settings';
import { AppShellHeader } from '@/components/layout/AppShellHeader';
import { AiWorkspaceClient } from './AiWorkspaceClient';

export const dynamic = 'force-dynamic';

export default async function StudentAiPage() {
  const session = await requireStudentPage();
  const studentId = session.studentProfile!.id;

  const [cfg, onboarding, aiData] = await Promise.all([
    getPlatformConfig(),
    getStudentOnboardingState(studentId),
    getStudentAiWorkspaceData(studentId),
  ]);

  return (
    <div className="min-h-screen">
      <AppShellHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        homeHref="/student"
        userName={session.user.fullName}
        roleLabel="المساعد الذكي"
        codeBadge={onboarding.profile!.student_code}
        navLinks={STUDENT_NAV_LINKS}
        showBottomDock
      />
      <main className="mx-auto max-w-7xl px-4 pt-5 pb-28 sm:px-6 md:pb-12 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            تحليلات الذكاء الدراسي والمستشار الشخصي
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            تحليل منفصل تماماً عن الدرجات الفعلية، يراعي اكتمال بياناتك ولا يصدر أحكاماً جزافية.
          </p>
        </div>

        <AiWorkspaceClient
          initialInsights={aiData.insights}
          initialMessages={aiData.messages}
          initialQuota={aiData.quota}
        />
      </main>
    </div>
  );
}
