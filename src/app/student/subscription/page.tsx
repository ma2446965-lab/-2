import { dbQuery } from '@/lib/db';
import { requireStudentPage } from '@/lib/auth/session';
import { STUDENT_NAV_LINKS } from '@/lib/student-nav';
import { getStudentOnboardingState } from '@/modules/academic/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { getSubscriptionPlans } from '@/modules/subscriptions/service';
import { AppShellHeader } from '@/components/layout/AppShellHeader';
import { SubscriptionClient } from './SubscriptionClient';

export const dynamic = 'force-dynamic';

export default async function StudentSubscriptionPage() {
  const session = await requireStudentPage();
  const studentId = session.studentProfile!.id;

  const [cfg, onboarding, plans, reqRes] = await Promise.all([
    getPlatformConfig(),
    getStudentOnboardingState(studentId),
    getSubscriptionPlans(false),
    dbQuery<{
      id: string;
      request_code: string;
      plan_name: string;
      requested_duration_label: string;
      status: string;
      created_at: string;
      admin_notes: string | null;
    }>(
      `SELECT sr.id, sr.request_code, pl.name_ar AS plan_name,
              sr.requested_duration_label, sr.status, sr.created_at::text, sr.admin_notes
       FROM public.subscription_requests sr
       JOIN public.subscription_plans pl ON pl.id = sr.plan_id
       WHERE sr.student_id = $1
       ORDER BY sr.created_at DESC
       LIMIT 15`,
      [studentId],
    ),
  ]);

  const student = onboarding.profile!;

  return (
    <div className="min-h-screen">
      <AppShellHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        homeHref="/student"
        userName={session.user.fullName}
        roleLabel="الاشتراك والتفعيل"
        codeBadge={student.student_code}
        navLinks={STUDENT_NAV_LINKS}
        showBottomDock
      />
      <main className="mx-auto max-w-4xl px-4 pt-5 pb-28 sm:px-6 md:pb-12">
        <SubscriptionClient
          studentCode={student.student_code}
          fullName={session.user.fullName}
          phone={session.user.phoneE164}
          email={session.user.email}
          gradeName={student.grade_name || ''}
          systemName={student.system_name || ''}
          plans={plans}
          initialRequests={reqRes.rows}
          supportPhoneDisplay={cfg.support.whatsapp_display}
        />
      </main>
    </div>
  );
}
