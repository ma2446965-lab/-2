import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { requireSuperAdminPage } from '@/lib/auth/session';
import { getAdminStudentDetail16 } from '@/modules/admin/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { getSubscriptionPlans } from '@/modules/subscriptions/service';
import { AdminSidebarShell } from '@/components/admin/AdminSidebarShell';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StudentDetailActionsClient } from './StudentDetailActionsClient';

export const dynamic = 'force-dynamic';

export default async function AdminStudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireSuperAdminPage();
  const { id } = await params;

  const [cfg, detail, plans] = await Promise.all([
    getPlatformConfig(),
    getAdminStudentDetail16(id),
    getSubscriptionPlans(true),
  ]);

  if (!detail) notFound();

  const p = detail.profile;
  const activeSub = detail.subscriptions.find((s) => s.status === 'active') || null;
  const pendingReqs = detail.requests
    .filter((r) => r.status === 'pending_review')
    .map((r) => ({ id: r.id, request_code: r.request_code, plan_id: r.plan_id, plan_name: r.plan_name }));

  return (
    <AdminSidebarShell
      brandAr={cfg.brand.name_ar}
      brandEn={cfg.brand.name_en}
      adminEmail={session.user.email}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link href="/admin/students" className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:underline">
            <ArrowRight className="h-3.5 w-3.5" />
            العودة لقائمة الطلاب
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">{p.full_name}</h1>
            <span className="font-mono-code rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-700 dark:bg-teal-950 dark:text-teal-300">
              {p.student_code}
            </span>
            <StatusBadge status={p.account_status} />
            <StatusBadge status={p.trial_status} />
          </div>
        </div>
      </div>

      {/* Interactive Admin Actions Bar + Modals */}
      <StudentDetailActionsClient
        studentId={p.id}
        studentCode={p.student_code}
        accountStatus={p.account_status}
        hasActiveSub={Boolean(activeSub)}
        activeSubEndsAt={activeSub?.ends_at || null}
        plans={plans.map((pl) => ({
          id: pl.id,
          name_ar: pl.name_ar,
          price_egp: pl.price_egp,
          duration_days: pl.duration_days,
        }))}
        pendingRequests={pendingReqs}
      />

      {/* 16 Structured Sections */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* 1. Personal & Contact */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">1. البيانات الشخصية والتواصل</h2>
          <p><span className="text-slate-500">الاسم:</span> {p.full_name}</p>
          <p><span className="text-slate-500">الهاتف:</span> <span className="font-mono-code" dir="ltr">{p.phone_e164}</span></p>
          <p><span className="text-slate-500">البريد:</span> <span dir="ltr">{p.email}</span></p>
          <p><span className="text-slate-500">قاصر؟:</span> {p.is_minor ? 'نعم' : 'لا'} — <span className="text-slate-500">موبايل ولي الأمر:</span> <span dir="ltr">{p.guardian_contact_phone || 'غير مسجل'}</span></p>
        </section>

        {/* 2. Account & Security */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">2. حالة الحساب والتحقق والأمان</h2>
          <p><span className="text-slate-500">الحالة:</span> <StatusBadge status={p.account_status} /></p>
          <p><span className="text-slate-500">تاريخ التسجيل:</span> <span className="tabular-nums">{p.created_at.slice(0, 16)}</span></p>
          <p><span className="text-slate-500">آخر دخول:</span> <span className="tabular-nums">{p.last_login_at ? p.last_login_at.slice(0, 16) : '—'}</span></p>
          <p><span className="text-slate-500">موافقة ولي الأمر:</span> <StatusBadge status={p.guardian_consent_status} /></p>
        </section>

        {/* 3. Academic Profile */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">3. البيانات الدراسية</h2>
          <p><span className="text-slate-500">النظام التعليمي:</span> {p.system_name || '—'}</p>
          <p><span className="text-slate-500">الصف الدراسي:</span> {p.grade_name || '—'}</p>
          <p><span className="text-slate-500">الشعبة:</span> {p.track_name || '—'}</p>
          <p><span className="text-slate-500">العام الدراسي:</span> {p.year_label || '—'}</p>
        </section>

        {/* 4. Subjects & Platforms */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">4. المواد والمدرسون ({detail.subjects.length})</h2>
          {detail.subjects.length === 0 ? (
            <p className="text-slate-500">لم يختر الطالب مواد بعد.</p>
          ) : (
            <ul className="space-y-1">
              {detail.subjects.map((s) => (
                <li key={s.id} className="flex justify-between">
                  <span className="font-semibold">{s.name_ar}</span>
                  <span className="text-slate-500">{s.teacher_display_name || '—'} ({s.study_platform_name || 'عام'})</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* 5. Linked Teacher Classes */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">5. مجموعات المدرسين المرتبطة ({detail.teachers.length})</h2>
          {detail.teachers.length === 0 ? (
            <p className="text-slate-500">غير منضم لأي مجموعة مدرس على المنصة.</p>
          ) : (
            detail.teachers.map((c) => (
              <div key={c.class_id} className="flex items-center justify-between border-b border-slate-100 pb-1 last:border-0 dark:border-slate-800">
                <span>{c.class_name} — {c.teacher_name}</span>
                <StatusBadge status={c.membership_status} />
              </div>
            ))
          )}
        </section>

        {/* 6. Lessons & Attendance */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">6. الحصص وحضور الدروس ({detail.lessons.length})</h2>
          {detail.lessons.length === 0 ? (
            <p className="text-slate-500">لا توجد حصص مسجلة بعد.</p>
          ) : (
            detail.lessons.slice(0, 6).map((l) => (
              <div key={l.id} className="flex justify-between border-b border-slate-100 pb-1 last:border-0 dark:border-slate-800">
                <span>{l.title}</span>
                <StatusBadge status={l.attendance_status} />
              </div>
            ))
          )}
        </section>

        {/* 7. Tasks & Backlog */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">7. المهام والمتراكمات ({detail.tasks.length})</h2>
          {detail.tasks.length === 0 ? (
            <p className="text-slate-500">لا توجد مهام مسجلة.</p>
          ) : (
            detail.tasks.slice(0, 6).map((t) => (
              <div key={t.id} className="flex justify-between border-b border-slate-100 pb-1 last:border-0 dark:border-slate-800">
                <span>{t.title} {t.is_backlog ? '(متراكم)' : ''}</span>
                <StatusBadge status={t.status} />
              </div>
            ))
          )}
        </section>

        {/* 8. Scheduled Exams */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">8. الامتحانات المجدولة ({detail.exams.length})</h2>
          {detail.exams.length === 0 ? (
            <p className="text-slate-500">لا توجد امتحانات مسجلة.</p>
          ) : (
            detail.exams.slice(0, 6).map((ex) => (
              <div key={ex.id} className="flex justify-between border-b border-slate-100 pb-1 last:border-0 dark:border-slate-800">
                <span>{ex.title}</span>
                <span className="tabular-nums text-slate-500">{ex.exam_date.slice(0, 10)}</span>
              </div>
            ))
          )}
        </section>

        {/* 9. Exam Results (Actual vs AI Estimate separation) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">9. الدرجات الفعلية مقابل التقديرات ({detail.results.length})</h2>
          {detail.results.length === 0 ? (
            <p className="text-slate-500">لا توجد نتائج اختبارات بعد.</p>
          ) : (
            detail.results.slice(0, 6).map((r) => (
              <div key={r.id} className="flex justify-between border-b border-slate-100 pb-1 last:border-0 dark:border-slate-800">
                <span>{r.exam_title} ({r.is_estimated ? 'تقدير ذكي' : 'درجة فعلية'})</span>
                <span className="tabular-nums font-bold">{r.percentage}%</span>
              </div>
            ))
          )}
        </section>

        {/* 10. Topic Mastery */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">10. إتقان الموضوعات الدراسية ({detail.mastery.length})</h2>
          {detail.mastery.length === 0 ? (
            <p className="text-slate-500">لا توجد مؤشرات إتقان مسجلة بعد.</p>
          ) : (
            detail.mastery.slice(0, 6).map((m, idx) => (
              <div key={idx} className="flex justify-between">
                <span>{m.topic_title}</span>
                <span className="font-semibold">{m.mastery_level}</span>
              </div>
            ))
          )}
        </section>

        {/* 11. Study Settings & Onboarding */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">11. تفضيلات الجدول والإعداد</h2>
          <p><span className="text-slate-500">سعة المذاكرة اليومية:</span> {p.daily_study_capacity_mins} دقيقة</p>
          <p><span className="text-slate-500">النافذة المفضلة:</span> {p.preferred_study_window}</p>
          <p><span className="text-slate-500">اكتمال Onboarding:</span> {p.onboarding_completed_at ? p.onboarding_completed_at.slice(0, 16) : 'غير مكتمل'}</p>
        </section>

        {/* 12. Free Trial Status */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">12. حالة التجربة المجانية 7 أيام</h2>
          <p><span className="text-slate-500">الحالة:</span> <StatusBadge status={p.trial_status} /></p>
          <p><span className="text-slate-500">بداية التجربة:</span> {p.trial_starts_at ? p.trial_starts_at.slice(0, 10) : '—'}</p>
          <p><span className="text-slate-500">نهاية التجربة:</span> {p.trial_ends_at ? p.trial_ends_at.slice(0, 10) : '—'}</p>
        </section>

        {/* 13. WhatsApp Subscription Requests */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">13. طلبات الاشتراك عبر واتساب ({detail.requests.length})</h2>
          {detail.requests.length === 0 ? (
            <p className="text-slate-500">لا توجد طلبات اشتراك.</p>
          ) : (
            detail.requests.map((r) => (
              <div key={r.id} className="flex items-center justify-between border-b border-slate-100 pb-1 last:border-0 dark:border-slate-800">
                <div>
                  <span className="font-mono-code font-bold">{r.request_code}</span> — {r.plan_name}
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))
          )}
        </section>

        {/* 14. Subscriptions History */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">14. الاشتراكات النشطة والسابقة ({detail.subscriptions.length})</h2>
          {detail.subscriptions.length === 0 ? (
            <p className="text-slate-500">لا توجد اشتراكات مسجلة.</p>
          ) : (
            detail.subscriptions.map((s) => (
              <div key={s.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5 last:border-0 dark:border-slate-800">
                <div>
                  <p className="font-semibold">{s.plan_name}</p>
                  <p className="tabular-nums text-[11px] text-slate-500">{s.starts_at.slice(0, 10)} ← {s.ends_at.slice(0, 10)}</p>
                </div>
                <StatusBadge status={s.status} />
              </div>
            ))
          )}
        </section>

        {/* 15. Payments History */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">15. سجل المدفوعات ({detail.payments.length})</h2>
          {detail.payments.length === 0 ? (
            <p className="text-slate-500">لا توجد مدفوعات موثقة.</p>
          ) : (
            detail.payments.map((pay) => (
              <div key={pay.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5 last:border-0 dark:border-slate-800">
                <div>
                  <p className="tabular-nums font-bold text-emerald-700 dark:text-emerald-400">{pay.amount_egp} ج.م</p>
                  <p className="text-[11px] text-slate-500">{pay.payment_method} • {pay.paid_at.slice(0, 10)}</p>
                </div>
                <StatusBadge status={pay.status} />
              </div>
            ))
          )}
        </section>

        {/* 16. PDPL Consents & Audit Trail */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs space-y-3 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">16. موافقات الخصوصية (PDPL) وسجل التدقيق</h2>
          <div className="space-y-1">
            {detail.consents.map((c) => (
              <div key={c.id} className="flex items-center justify-between">
                <span>{c.consent_type}</span>
                <StatusBadge status={c.status} />
              </div>
            ))}
          </div>
          <div className="border-t border-slate-200 pt-2 max-h-36 overflow-y-auto space-y-1 dark:border-slate-800">
            {detail.auditLogs.length === 0 ? (
              <p className="text-slate-500">لا توجد أحداث تدقيق بعد.</p>
            ) : (
              detail.auditLogs.map((log) => (
                <div key={log.id} className="flex justify-between">
                  <span className="font-mono-code font-semibold">{log.action}</span>
                  <span className="tabular-nums text-[11px] text-slate-400">{log.created_at.slice(0, 16)}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </AdminSidebarShell>
  );
}
