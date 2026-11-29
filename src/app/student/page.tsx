import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BookOpen,
  Brain,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileUp,
  Play,
  SlidersHorizontal,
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
  const firstFocusBlock = todayBlocks.find((b) => b.kind !== 'break');
  const firstFocusHref =
    firstFocusBlock && firstFocusBlock.kind !== 'lesson'
      ? `/student/focus?taskId=${encodeURIComponent(firstFocusBlock.refId)}`
      : '/student/focus';

  // Smart single-step guidance for effortless student flow
  const hasSubjects = onboarding.enrolledSubjects.length > 0;
  const smartNextStep = !hasSubjects
    ? {
        badge: 'الخطوة 1 • إعداد في 30 ثانية',
        title: 'اختر موادك وحدد ساعات مذاكرتك اليومية',
        desc: 'بمجرد اختيار موادك ومدرسيك، تادريك هيرتّب لك جدولك تلقائياً كل يوم بدون تعقيد.',
        href: '/student/onboarding',
        cta: 'ابدأ اختيار المواد الآن',
      }
    : todayBlocks.length === 0
      ? {
          badge: 'الخطوة التالية • تنظيم اليوم',
          title: 'سجّل حصصك أو مهامك ليترتب جدول اليوم بضغطة واحدة',
          desc: 'أضف أي حصة فاتتك أو واجب مطلوب منك، ودع المخطط يوزّعها على وقت فراغك.',
          href: '/student/planner',
          cta: 'افتح المخطط ورتّب يومك',
        }
      : {
          badge: 'جاهز للمذاكرة الآن',
          title: `أول مهمة في يومك: ${firstFocusBlock?.title || 'جلسة تركيز جديدة'}`,
          desc: `${firstFocusBlock?.subjectName || 'مذاكرة مركزة'} • ${firstFocusBlock?.durationMins || 25} دقيقة — اضغط ابدأ وسجّل وقتك الفعلي تلقائياً.`,
          href: firstFocusHref,
          cta: 'ابدأ وضع التركيز الآن',
        };

  return (
    <div className="min-h-screen">
      <AppShellHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        homeHref="/student"
        userName={session.user.fullName}
        roleLabel={`${student.grade_name || 'طالب'} • ${student.system_name || ''}`}
        codeBadge={student.student_code}
        navLinks={STUDENT_NAV_LINKS}
        showBottomDock
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-4 pb-28 sm:px-6 md:pb-12 lg:px-8">
        {/* Welcome + Student ID + Next Smart Step Hero */}
        <section className="tadrik-card relative overflow-hidden p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-xl font-bold text-slate-900 sm:text-2xl dark:text-slate-50">
                  مرحباً يا {session.user.fullName}
                </h1>
                <StatusBadge status={badgeStatus} labelOverride={entitlement.effectiveAccessLabel} />
                <CopyCodeButton code={student.student_code} />
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {entitlement.subscriptionStatus === 'active'
                  ? `اشتراكك نشط (${entitlement.activePlanName}) — متبقي ${entitlement.subscriptionDaysRemaining} يوم.`
                  : entitlement.trialStatus === 'active'
                    ? `أنت في فترة التجربة المجانية — متبقي ${entitlement.trialDaysRemaining} يوم من المزايا الكاملة.`
                    : 'فترة التجربة أو الاشتراك انتهت. يمكنك إرسال طلب تجديد عبر واتساب في ثوانٍ.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href={firstFocusHref}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-l from-teal-600 to-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-teal-600/20 transition-all hover:scale-[1.02] hover:opacity-95 active:scale-95"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                ابدأ جلسة تركيز الآن
              </Link>
              <Link
                href="/student/subscription"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/90 px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-teal-300 hover:bg-white dark:border-white/10 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <CreditCard className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                {entitlement.subscriptionStatus === 'active' ? 'إدارة الاشتراك' : 'اشترك الآن عبر واتساب'}
              </Link>
            </div>
          </div>

          {/* Effortless Guided Next Action Strip */}
          <div className="mt-5 flex flex-col justify-between gap-4 rounded-2xl border border-teal-200/70 bg-gradient-to-l from-teal-50/90 via-white/95 to-emerald-50/70 p-4 sm:flex-row sm:items-center dark:border-teal-500/20 dark:from-teal-950/40 dark:via-slate-900/90 dark:to-emerald-950/30">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-600/10 px-2.5 py-0.5 text-[11px] font-bold text-teal-700 dark:bg-teal-400/15 dark:text-teal-300">
                <Sparkles className="h-3 w-3" />
                {smartNextStep.badge}
              </span>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-50">{smartNextStep.title}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300">{smartNextStep.desc}</p>
            </div>
            <Link
              href={smartNextStep.href}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-700 dark:bg-white dark:text-slate-900 dark:hover:bg-teal-300"
            >
              {smartNextStep.cta}
              <ArrowLeft className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        {/* Summary KPI Metrics — All clickable */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/student/planner" className="tadrik-card tadrik-card-hover block p-4.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>مهام اليوم المجدولة</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/70 dark:text-teal-400">
                <CalendarClock className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
              {todayBlocks.length}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {workspace.todaySchedule
                ? `${totalPlannedMins} دقيقة من أصل ${workspace.todaySchedule.available_minutes}د`
                : 'اضغط لإضافة حصصك اليوم'}
            </p>
          </Link>

          <Link href="/student/planner" className="tadrik-card tadrik-card-hover block p-4.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>متراكم الدروس الفائتة</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-400">
                <AlertTriangle className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
              {backlogTasks.length}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">توزيع تلقائي ذكي على أيام الأسبوع</p>
          </Link>

          <Link href="/student/focus" className="tadrik-card tadrik-card-hover block p-4.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>تركيز آخر 7 أيام</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                <Timer className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
              {workspace.focusStats.mins_7d} دقيقة
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">موثقة عبر وضع التركيز</p>
          </Link>

          <Link href="/student/exams" className="tadrik-card tadrik-card-hover block p-4.5">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>امتحانات قادمة</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400">
                <Sparkles className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900 dark:text-slate-50">
              {workspace.upcomingExams.length}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">أولوية آلية في جدول المذاكرة</p>
          </Link>
        </section>

        {/* Today's Execution Hub + Effortless Quick Shortcuts */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="tadrik-card space-y-4 p-5 sm:p-6 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  خطة اليوم الموزّعة حسب سعتك ({student.daily_study_capacity_mins} دقيقة)
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  اضغط &ldquo;ذاكر الآن&rdquo; أمام أي بلوك لفتح المؤقت على المهمة فوراً.
                </p>
              </div>
              <Link
                href="/student/planner"
                className="shrink-0 rounded-full bg-teal-50 px-3.5 py-1.5 text-xs font-bold text-teal-700 transition hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-300"
              >
                فتح المخطط ←
              </Link>
            </div>

            {todayBlocks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300/90 p-7 text-center text-sm text-slate-500 dark:border-slate-700">
                لا توجد مهام مجدولة اليوم بعد.{' '}
                <Link href="/student/planner" className="font-bold text-teal-600 underline dark:text-teal-400">
                  أضف حصصك أو مهامك ليتم ترتيب اليوم تلقائياً
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {todayBlocks.map((b, idx) => {
                  const focusLink =
                    b.kind !== 'lesson' && b.kind !== 'break'
                      ? `/student/focus?taskId=${encodeURIComponent(b.refId)}`
                      : '/student/focus';
                  return (
                    <div
                      key={`${b.refId}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 transition hover:border-teal-300 dark:border-white/10 dark:bg-slate-950/50 dark:hover:border-teal-500/40"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="h-9 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: b.subjectColor || '#0d9488' }}
                        />
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{b.title}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-medium">{b.subjectName}</span>
                            <span>
                              • {b.startTime} ({b.durationMins} دقيقة)
                            </span>
                            {b.kind === 'backlog_recovery' && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                                تعويض درس فائت
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <Link
                        href={focusLink}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-teal-600 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-teal-500"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        ذاكر الآن
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="grid grid-cols-2 gap-3">
              <Link href="/student/planner" className="tadrik-card tadrik-card-hover block p-4">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/70 dark:text-teal-400">
                  <ClipboardList className="h-4.5 w-4.5" />
                </span>
                <p className="mt-2.5 text-sm font-bold text-slate-900 dark:text-slate-100">المخطط والمتراكم</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  تسجيل حضور الحصص وتعويض الفائت
                </p>
              </Link>
              <Link href="/student/exams" className="tadrik-card tadrik-card-hover block p-4">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                  <BookOpen className="h-4.5 w-4.5" />
                </span>
                <p className="mt-2.5 text-sm font-bold text-slate-900 dark:text-slate-100">الامتحانات والدرجات</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  درجاتك الفعلية ونقاط الإتقان
                </p>
              </Link>
              <Link href="/student/ai" className="tadrik-card tadrik-card-hover block p-4">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/70 dark:text-sky-400">
                  <Brain className="h-4.5 w-4.5" />
                </span>
                <p className="mt-2.5 text-sm font-bold text-slate-900 dark:text-slate-100">المساعد الذكي</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  توصيات شفافة يمكنك تعديلها
                </p>
              </Link>
              <Link href="/student/imports" className="tadrik-card tadrik-card-hover block p-4">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
                  <FileUp className="h-4.5 w-4.5" />
                </span>
                <p className="mt-2.5 text-sm font-bold text-slate-900 dark:text-slate-100">الاستيراد والمجموعات</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  استيراد CSV/PDF والانضمام لمدرس
                </p>
              </Link>
            </div>

            <div className="tadrik-card space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">آخر التنبيهات</h2>
                <Bell className="h-4 w-4 text-slate-400" />
              </div>
              <div className="space-y-2">
                {notificationsRes.rows.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">لا توجد تنبيهات حالياً — يومك هادئ ومنظم.</p>
                ) : (
                  notificationsRes.rows.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-slate-100 bg-slate-50/90 p-3 dark:border-white/5 dark:bg-slate-950/60"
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
        <section className="tadrik-card space-y-4 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">موادك الدراسية ومدرسوك</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                كل مادة مرتبطة بمدرسها ومواعيدها لتوليد خطتك بدقة.
              </p>
            </div>
            <Link
              href="/student/onboarding"
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-slate-700 transition hover:bg-teal-50 hover:text-teal-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-teal-950/60 dark:hover:text-teal-300"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              تحديث المواد والجدول
            </Link>
          </div>
          {onboarding.enrolledSubjects.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
              لم تختر موادك بعد.{' '}
              <Link href="/student/onboarding" className="font-bold text-teal-600 underline dark:text-teal-400">
                أكمل الإعداد السريع الآن
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {onboarding.enrolledSubjects.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-white/80 p-3.5 dark:border-white/10 dark:bg-slate-950/50"
                >
                  <span
                    className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full shadow-xs"
                    style={{ backgroundColor: sub.color_hex }}
                  />
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                      {sub.name_ar}
                    </span>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      المدرس: {sub.teacher_display_name || 'لم يُحدد بعد'}
                    </p>
                    {sub.study_platform_name && (
                      <p className="text-[11px] text-slate-400">المنصة / السنتر: {sub.study_platform_name}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <ConsentManagerClient initialMap={consentMap} />
      </main>
    </div>
  );
}
