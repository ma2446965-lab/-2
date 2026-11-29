'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Plus,
  RefreshCw,
  Scissors,
  XCircle,
} from 'lucide-react';
import { formatArabicDateTime } from '@/lib/utils';
import type { ScheduleBlock } from '@/modules/workspace/planner';

interface SubjectOption {
  id: string;
  name_ar: string;
  color_hex: string;
}

interface LessonItem {
  id: string;
  student_subject_id: string;
  subject_name: string;
  color_hex: string;
  title: string;
  instructor_name: string | null;
  starts_at: string;
  duration_mins: number;
  attendance_status: string;
}

interface TaskItem {
  id: string;
  student_subject_id: string | null;
  subject_name: string | null;
  color_hex: string | null;
  title: string;
  priority: string;
  estimated_mins: number;
  status: string;
  is_backlog: boolean;
  scheduled_for_date: string | null;
}

export function PlannerClient({
  enrolledSubjects,
  initialLessons,
  initialTasks,
  initialBlocks,
  capacityMins,
}: {
  enrolledSubjects: SubjectOption[];
  initialLessons: LessonItem[];
  initialTasks: TaskItem[];
  initialBlocks: ScheduleBlock[];
  capacityMins: number;
}) {
  const [lessons, setLessons] = useState(initialLessons);
  const [tasks, setTasks] = useState(initialTasks);
  const [blocks, setBlocks] = useState(initialBlocks);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // New lesson state
  const [lSubjectId, setLSubjectId] = useState(enrolledSubjects[0]?.id || '');
  const [lTitle, setLTitle] = useState('');
  const [lInstructor, setLInstructor] = useState('');
  const [lStartsAt, setLStartsAt] = useState(() => new Date().toISOString().slice(0, 16));
  const [lMins, setLMins] = useState(90);

  // New task state
  const [tSubjectId, setTSubjectId] = useState(enrolledSubjects[0]?.id || '');
  const [tTitle, setTTitle] = useState('');
  const [tPriority, setTPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');
  const [tMins, setTMins] = useState(45);

  const reloadOverview = async () => {
    const res = await fetch('/api/v1/student/planner');
    if (res.ok) {
      const data = await res.json();
      setLessons(data.lessons || []);
      setTasks(data.tasks || []);
      setBlocks(data.todaySchedule?.blocks_json || []);
    }
  };

  const callPlanner = async (payload: Record<string, unknown>, okMsg: string, busyKey: string) => {
    setBusy(busyKey);
    setFeedback(null);
    try {
      const res = await fetch('/api/v1/student/planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تنفيذ العملية');
      await reloadOverview();
      setFeedback({ type: 'ok', text: okMsg });
      return data;
    } catch (e) {
      setFeedback({ type: 'err', text: (e as Error).message });
      return null;
    } finally {
      setBusy(null);
    }
  };

  const handleCreateLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lSubjectId || !lTitle.trim()) return;
    const res = await callPlanner(
      {
        kind: 'create_lesson',
        studentSubjectId: lSubjectId,
        title: lTitle,
        instructorName: lInstructor,
        startsAt: new Date(lStartsAt).toISOString(),
        durationMins: Number(lMins),
      },
      'تمت إضافة الحصة وتحديث جدول اليوم.',
      'create_lesson',
    );
    if (res) {
      setLTitle('');
      setLInstructor('');
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tTitle.trim()) return;
    const res = await callPlanner(
      {
        kind: 'create_task',
        studentSubjectId: tSubjectId || null,
        title: tTitle,
        priority: tPriority,
        estimatedMins: Number(tMins),
      },
      'تمت إضافة المهمة وإعادة ترتيب الجدول تلقائياً.',
      'create_task',
    );
    if (res) setTTitle('');
  };

  const backlogTasks = tasks.filter((t) => t.is_backlog && t.status !== 'completed');
  const activeTasks = tasks.filter((t) => t.status !== 'completed');
  const completedTasks = tasks.filter((t) => t.status === 'completed');

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Top Row: Today's Capacity-Bounded Plan + Backlog Alert */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                خطة اليوم الذكية (سعتك: {capacityMins} دقيقة)
              </h2>
              <p className="text-xs text-slate-500">
                ترتب الحصص + المهام + أجزاء تعويض الدروس الفائتة بدون تكديس زائد.
              </p>
            </div>
            <button
              type="button"
              disabled={busy === 'rebalance'}
              onClick={() =>
                callPlanner({ kind: 'rebalance_today' }, 'تمت إعادة توزيع جدول اليوم بنجاح.', 'rebalance')
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {busy === 'rebalance' ? 'جارٍ التنظيم...' : 'إعادة ترتيب الجدول الآن'}
            </button>
          </div>

          {blocks.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500 dark:border-slate-700">
              لا توجد مهام أو حصص مجدولة لليوم. أضف مهمة أو حصة وسنوزعها تلقائياً.
            </p>
          ) : (
            <div className="space-y-2">
              {blocks.map((b, i) => (
                <div
                  key={`${b.refId}-${i}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{b.title}</p>
                    <p className="text-xs text-slate-500">
                      {b.subjectName} • {b.startTime} ({b.durationMins} دقيقة) •{' '}
                      {b.kind === 'lesson'
                        ? 'حصة'
                        : b.kind === 'backlog_recovery'
                          ? 'تعويض فائت'
                          : 'مهمة مذاكرة'}
                    </p>
                  </div>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                    {b.priority}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 lg:col-span-5 dark:border-amber-900 dark:bg-amber-950/30">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-bold text-amber-950 dark:text-amber-200">
              متراكم الدروس الفائتة ({backlogTasks.length})
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-amber-900/80 dark:text-amber-300/80">
            عندما تسجّل أي حصة بأنها «فائتة»، يقوم النظام بتقسيمها إلى جزأين قصيرين وتوزيعهما على
            الأيام المتاحة دون أن يرهق يومك أو يضيع جديدك.
          </p>
          <div className="max-h-56 space-y-2 overflow-y-auto">
            {backlogTasks.length === 0 ? (
              <p className="rounded-xl bg-white/80 p-3 text-xs text-emerald-700 dark:bg-slate-900/60 dark:text-emerald-300">
                ممتاز! لا توجد دروس متراكمة غير منجزة حالياً.
              </p>
            ) : (
              backlogTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5 dark:bg-slate-900"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{t.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {t.subject_name || 'مادة'} • {t.estimated_mins}د • مجدول: {t.scheduled_for_date || 'اليوم'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      callPlanner(
                        { kind: 'update_task', taskId: t.id, status: 'completed' },
                        'تم إنجاز جزء التعويض!',
                        `done-${t.id}`,
                      )
                    }
                    className="shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                  >
                    تم التعويض
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Add Lesson + Add Task Forms */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleCreateLesson}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <CalendarClock className="h-4 w-4 text-teal-600" />
            إضافة حصة / درس جديد
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={lSubjectId}
              onChange={(e) => setLSubjectId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {enrolledSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name_ar}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="عنوان الحصة (مثال: الباب الأول كيمياء)"
              value={lTitle}
              onChange={(e) => setLTitle(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              placeholder="اسم المدرس / المنصة (اختياري)"
              value={lInstructor}
              onChange={(e) => setLInstructor(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="datetime-local"
              value={lStartsAt}
              onChange={(e) => setLStartsAt(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="number"
              min={15}
              max={360}
              value={lMins}
              onChange={(e) => setLMins(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={busy === 'create_lesson' || enrolledSubjects.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-teal-600"
            >
              <Plus className="h-3.5 w-3.5" />
              حفظ الحصة
            </button>
          </div>
        </form>

        <form
          onSubmit={handleCreateTask}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Plus className="h-4 w-4 text-indigo-600" />
            إضافة مهمة مذاكرة / واجب
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={tSubjectId}
              onChange={(e) => setTSubjectId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">مذاكرة عامة</option>
              {enrolledSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name_ar}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="عنوان المهمة (مثال: حل 30 مسألة تفاضل)"
              value={tTitle}
              onChange={(e) => setTTitle(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <select
              value={tPriority}
              onChange={(e) => setTPriority(e.target.value as 'low' | 'medium' | 'high' | 'critical')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="low">أولوية منخفضة</option>
              <option value="medium">أولوية متوسطة</option>
              <option value="high">أولوية عالية</option>
              <option value="critical">أولوية قصوى</option>
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                min={10}
                max={360}
                value={tMins}
                onChange={(e) => setTMins(Number(e.target.value))}
                className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={busy === 'create_task'}
                className="flex-1 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                إضافة المهمة
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Lessons List with Attendance & Auto-Recovery Trigger */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          سجل الحصص وحالة الحضور ({lessons.length})
        </h3>
        <div className="space-y-2.5">
          {lessons.length === 0 ? (
            <p className="text-xs text-slate-500">لا توجد حصص مسجلة بعد.</p>
          ) : (
            lessons.map((l) => (
              <div
                key={l.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-3.5 sm:flex-row sm:items-center dark:border-slate-800"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: l.color_hex }} />
                    <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{l.title}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {l.subject_name}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatArabicDateTime(l.starts_at)} • {l.duration_mins} دقيقة
                    {l.instructor_name ? ` • ${l.instructor_name}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      callPlanner(
                        { kind: 'lesson_attendance', lessonId: l.id, attendanceStatus: 'attended' },
                        'تم تسجيل حضور الحصة.',
                        `att-${l.id}`,
                      )
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                      l.attendance_status === 'attended'
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 text-slate-700 hover:bg-emerald-50 dark:border-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    حضرت
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      callPlanner(
                        { kind: 'lesson_attendance', lessonId: l.id, attendanceStatus: 'missed' },
                        'تم تسجيل الحصة كفائتة وإنشاء مهام تعويض ذكية موزعة على جدولك!',
                        `miss-${l.id}`,
                      )
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                      l.attendance_status === 'missed'
                        ? 'bg-rose-600 text-white'
                        : 'border border-rose-200 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300'
                    }`}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    فاتتني (تعويض تلقائي)
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Tasks List with Complete & Split */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          قائمة المهام النشطة ({activeTasks.length}) — المنجزة ({completedTasks.length})
        </h3>
        <div className="space-y-2">
          {activeTasks.map((t) => (
            <div
              key={t.id}
              className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 p-3 sm:flex-row sm:items-center dark:border-slate-800"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.title}</p>
                <p className="text-xs text-slate-500">
                  {t.subject_name || 'عام'} • {t.estimated_mins} دقيقة • الأولوية: {t.priority}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {t.estimated_mins >= 40 && (
                  <button
                    type="button"
                    onClick={() =>
                      callPlanner(
                        { kind: 'update_task', taskId: t.id, splitIntoSubtasks: true },
                        'تم تقسيم المهمة لجزأين لتخفيف الضغط.',
                        `split-${t.id}`,
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    تقسيم لجزأين
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    callPlanner(
                      { kind: 'update_task', taskId: t.id, status: 'completed' },
                      'تم إنجاز المهمة!',
                      `comp-${t.id}`,
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  إنهاء
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
