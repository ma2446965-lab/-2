import { requireStudentPage } from '@/lib/auth/session';
import { STUDENT_NAV_LINKS } from '@/lib/student-nav';
import { getStudentOnboardingState } from '@/modules/academic/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { getStudentExamsAndAnalytics } from '@/modules/workspace/exams';
import { AppShellHeader } from '@/components/layout/AppShellHeader';
import { ExamsClient } from './ExamsClient';

export const dynamic = 'force-dynamic';

export default async function StudentExamsPage() {
  const session = await requireStudentPage();
  const studentId = session.studentProfile!.id;

  const [cfg, onboarding, examData] = await Promise.all([
    getPlatformConfig(),
    getStudentOnboardingState(studentId),
    getStudentExamsAndAnalytics(studentId),
  ]);

  return (
    <div className="min-h-screen">
      <AppShellHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        homeHref="/student"
        userName={session.user.fullName}
        roleLabel="رادار الامتحانات والدرجات"
        codeBadge={onboarding.profile!.student_code}
        navLinks={STUDENT_NAV_LINKS}
        showBottomDock
      />
      <main className="mx-auto max-w-7xl px-4 pt-5 pb-28 sm:px-6 md:pb-12 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            رادار الامتحانات وسجل الدرجات الفعلية
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            تابع امتحاناتك القادمة وسجّل درجاتك الحقيقية بدقة لمعرفة مستوى إتقان كل وحدة بدون تضليل.
          </p>
        </div>

        <ExamsClient
          enrolledSubjects={onboarding.enrolledSubjects.map((s) => ({
            id: s.id,
            subject_id: s.subject_id,
            name_ar: s.name_ar,
            color_hex: s.color_hex,
          }))}
          availableTopics={examData.availableTopics}
          initialExams={examData.exams}
          initialResults={examData.results}
          initialSubjectAverages={examData.subjectAverages}
          initialTopicMastery={examData.topicMastery}
        />
      </main>
    </div>
  );
}
