import { requireStudentPage } from '@/lib/auth/session';
import { STUDENT_NAV_LINKS } from '@/lib/student-nav';
import { getStudentOnboardingState } from '@/modules/academic/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { AppShellHeader } from '@/components/layout/AppShellHeader';
import { OnboardingClient } from './OnboardingClient';

export const dynamic = 'force-dynamic';

export default async function StudentOnboardingPage() {
  const session = await requireStudentPage();
  const [state, cfg] = await Promise.all([
    getStudentOnboardingState(session.studentProfile!.id),
    getPlatformConfig(),
  ]);

  const student = state.profile!;

  return (
    <div className="min-h-screen">
      <AppShellHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        homeHref="/student"
        userName={session.user.fullName}
        roleLabel="إعداد الملف الدراسي"
        codeBadge={student.student_code}
        navLinks={STUDENT_NAV_LINKS}
        showBottomDock
      />
      <main className="mx-auto max-w-3xl px-4 pt-5 pb-28 sm:px-6 md:pb-12">
        <div className="mb-6 space-y-1">
          <p className="text-xs font-semibold text-teal-600">
            {student.system_name} • {student.grade_name} • {student.track_name}
          </p>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
            أهلاً {session.user.fullName} — لنجهز جدولك الذكي
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            معرّف الطالب الخاص بك هو{' '}
            <span className="font-mono-code font-bold text-teal-700 dark:text-teal-300">
              {student.student_code}
            </span>
          </p>
        </div>

        <OnboardingClient
          availableSubjects={state.availableSubjects}
          initialSelectedIds={state.enrolledSubjects.map((e) => e.subject_id)}
          initialCapacityMins={student.daily_study_capacity_mins}
          initialWindow={student.preferred_study_window}
          trackId={student.track_id}
        />
      </main>
    </div>
  );
}
