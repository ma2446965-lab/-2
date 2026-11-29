import Link from 'next/link';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Brain,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileUp,
  Sparkles,
  Timer,
} from 'lucide-react';
import { dbQuery } from '@/lib/db';
import { requireStudentPage } from '@/lib/auth/session';
import { STUDENT_NAV_LINKS } from '@/lib/student-nav';
import { getStudentOnboardingState } from '@/modules/academic/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { getStudentEffectiveEntitlement } from '@/modules/subscriptions/service';
import { listStudentWorkspaceOverview } from '@/modules/workspace/planner';
import { AppShellHeader } from '@/components/layout/AppShellHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { ConsentManagerClient, CopyCodeButton } from './StudentDashboardClient';

export const dynamic = 'force-dynamic';

export default async function StudentDashboardPage() {
  const session = await requireStudentPage();
  const studentId = session.studentProfile!.id;

  const [cfg, onboarding, entitlement, workspace, consentsRes, notificationsRes] = await Promise.all([
    getPlatformConfig(),
    getStudentOnboardingState(studentId),
    getStudentEffectiveEntitlement(studentId),
    listStudentWorkspaceOverview(studentId),
    dbQuery<{ consent_type: string; status: string }>(
      `SELECT DISTINCT ON (consent_type) consent_type, status
       FROM public.consent_records
       WHERE subject_user_id = $1
       ORDER BY consent_type, created_at DESC`,
      [session.user.id],
    ),
    dbQuery<{ id: string; title: string; body: string; created_at: string }>(
      `SELECT id, title, body, created_at::text
       FROM public.notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 6`,
      [session.user.id],
    ),
  ]);

  const student = onboarding.profile!;
  const consentMap: Record<string, string> = {};
  for (const row of consentsRes.rows) {
    consentMap[row.consent_type] = row.status;
  }

  const badgeStatus =
    entitlement.subscriptionStatus === 'active'
      ? 'active'
      : entitlement.trialStatus === 'active'
        ? 'trial_active'
        : entitlement.subscriptionStatus;

  const backlogTasks = workspace.tasks.filter((t) => t.is_backlog && t.status !== 'completed');
  const todayBlocks = workspace.todaySchedule?.blocks_json || [];
  const totalPlannedMins = todayBlocks.reduce((acc, b) => acc + b.durationMins, 0);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <AppShellHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        homeHref="/student"
        userName={session.user.fullName}
        roleLabel={`${student.grade_name || 'طالب'} • ${student.system_name || ''}`}
        codeBadge={student.student_code}
        navLinks={STUDENT_NAV_LINKS}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Banner: Student ID + 5-State Subscription Entitlement */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
                مرحباً يا {session.user.fullName}
              </h1>
              <StatusBadge status={badgeStatus} labelOverride={entitlement.effectiveAccessLabel} />
              <CopyCodeButton code={student.student_code} />
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {entitlement.subscriptionStatus === 'active'
                ? `اشتراكك نشط (${entitlement.activePlanName}) — متبقي ${entitlement.subscriptionDaysRemaining} يوم.`
                : entitlement.trialStatus === 'active'
                  ? `أنت في فترة التجربة المجانية لمدة 7 أيام — متبقي ${entitlement.trialDaysRemaining} يوم.`
                  : 'فترة التجربة أو الاشتراك انتهت. يمكنك إرسال طلب تجديد عبر واتساب في ثوانٍ.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/student/focus"
              className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
            >
              <Timer className="h-4 w-4" />
              ابدأ جلسة تركيز الآن
            </Link>
            <Link
              href="/student/subscription"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
            >
              <CreditCard className="h-4 w-4" />
              {entitlement.subscriptionStatus === 'active' ? 'إدارة الاشتراك' : 'اشترك الآن عبر واتساب'}
            </Link>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>مهام اليوم المجدولة</span>
              <CalendarClock className="h-4 w-4 text-teal-600" />
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold">{todayBlocks.length}</p>
            <p className="mt-1 text-[11px] text-slate-400">
              {workspace.todaySchedule
                ? `${totalPlannedMins} دقيقة من أصل ${workspace.todaySchedule.available_minutes}د`
                : 'اضغط إعادة تنظيم في المخطط'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>متراكم الدروس الفائتة</span>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold">{backlogTasks.length}</p>
            <p className="mt-1 text-[11px] text-slate-400">توزيع تلقائي ذكي على أيام الأسبوع</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>تركيز آخر 7 أيام</span>
              <Timer className="h-4 w-4 text-indigo-600" />
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold">{workspace.focusStats.mins_7d} دقيقة</p>
            <p className="mt-1 text-[11px] text-slate-400">موثقة عبر وضع التركيز</p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>امتحانات قادمة</span>
              <Sparkles className="h-4 w-4 text-sky-600" />
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold">{workspace.upcomingExams.length}</p>
            <p className="mt-1 text-[11px] text-slate-400">أولوية آلية في جدول المذاكرة</p>
          </div>
        </div>

        {/* Today's Execution Hub + Quick Workspace Shortcuts */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                خطة اليوم الموزّعة حسب سعتك ({student.daily_study_capacity_mins} دقيقة)
              </h2>
              <Link href="/student/planner" className="text-xs font-semibold text-teal-600 hover:underline">
                فتح المخطط الكامل ←
              </Link>
            </div>

            {todayBlocks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
                لا توجد مهام مجدولة اليوم بعد.{' '}
                <Link href="/student/planner" className="font-semibold text-teal-600 underline">
                  أضف حصصك أو مهامك ليتم ترتيب اليوم تلقائياً
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {todayBlocks.map((b, idx) => (
                  <div
                    key={`${b.refId}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {b.title}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span>{b.subjectName}</span>
                          <span>• {b.startTime} ({b.durationMins} دقيقة)</span>
                          {b.kind === 'backlog_recovery' && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                              تعويض درس فائت
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <Link
                      href="/student/focus"
                      className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-teal-600 hover:text-white dark:bg-slate-800 dark:text-slate-200"
                    >
                      ذاكر الآن
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/student/planner"
                className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-teal-400 dark:border-slate-800 dark:bg-slate-900"
              >
                <ClipboardList className="h-5 w-5 text-teal-600" />
                <p className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-100">المخطط والمتراكم</p>
                <p className="mt-0.5 text-[11px] text-slate-500">تسجيل حضور الحصص وتعويض الفائت</p>
              </Link>
              <Link
                href="/student/exams"
                className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-teal-400 dark:border-slate-800 dark:bg-slate-900"
              >
                <BookOpen className="h-5 w-5 text-indigo-600" />
                <p className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-100">الامتحانات والدرجات</p>
                <p className="mt-0.5 text-[11px] text-slate-500">درجاتك الفعلية ونقاط الإتقان</p>
              </Link>
              <Link
                href="/student/ai"
                className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-teal-400 dark:border-slate-800 dark:bg-slate-900"
              >
                <Brain className="h-5 w-5 text-sky-600" />
                <p className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-100">المساعد الذكي</p>
                <p className="mt-0.5 text-[11px] text-slate-500">توصيات شفافة يمكنك تعديلها</p>
              </Link>
              <Link
                href="/student/imports"
                className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-teal-400 dark:border-slate-800 dark:bg-slate-900"
              >
                <FileUp className="h-5 w-5 text-emerald-600" />
                <p className="mt-2 text-sm font-bold text-slate-900 dark:text-slate-100">الاستيراد والمجموعات</p>
                <p className="mt-0.5 text-[11px] text-slate-500">استيراد CSV/PDF والانضمام لمدرس</p>
              </Link>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">آخر التنبيهات</h2>
                <Bell className="h-4 w-4 text-slate-400" />
              </div>
              <div className="space-y-2">
                {notificationsRes.rows.length === 0 ? (
                  <p className="text-xs text-slate-500">لا توجد تنبيهات حالياً.</p>
                ) : (
                  notificationsRes.rows.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{n.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{n.body}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Enrolled Subjects */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">موادك الدراسية ومدرسوك</h2>
            <Link href="/student/onboarding" className="text-xs font-semibold text-teal-600 hover:underline">
              تحديث المواد والجدول ←
            </Link>
          </div>
          {onboarding.enrolledSubjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
              لم تختر موادك بعد.{' '}
              <Link href="/student/onboarding" className="font-semibold text-teal-600 underline">
                أكمل الإعداد السريع الآن
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {onboarding.enrolledSubjects.map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: sub.color_hex }}
                    />
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {sub.name_ar}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    المدرس: {sub.teacher_display_name || 'لم يُحدد بعد'}
                  </p>
                  {sub.study_platform_name && (
                    <p className="text-[11px] text-slate-400">المنصة / السنتر: {sub.study_platform_name}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <ConsentManagerClient initialMap={consentMap} />
      </main>
    </div>
  );
}
