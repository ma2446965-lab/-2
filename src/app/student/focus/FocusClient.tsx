'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Play, Square, Timer } from 'lucide-react';
import { formatArabicDateTime } from '@/lib/utils';

interface TaskOption {
  id: string;
  title: string;
  subject_name: string | null;
  student_subject_id: string | null;
}

interface SessionItem {
  id: string;
  task_title: string | null;
  subject_name: string | null;
  planned_mins: number;
  actual_mins: number;
  started_at: string;
  status: string;
}

export function FocusClient({
  tasks,
  initialTaskId,
  initialSessions,
  initialSummary,
  initialBySubject,
}: {
  tasks: TaskOption[];
  initialTaskId?: string;
  initialSessions: SessionItem[];
  initialSummary: { today_mins: number; week_mins: number; completed_count: number };
  initialBySubject: { subject_name: string; color_hex: string; minutes: number }[];
}) {
  const [presetMins, setPresetMins] = useState(25);
  const [selectedTaskId, setSelectedTaskId] = useState(initialTaskId || tasks[0]?.id || '');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [markDone, setMarkDone] = useState(true);
  const [sessions, setSessions] = useState(initialSessions);
  const [summary, setSummary] = useState(initialSummary);
  const [bySubject, setBySubject] = useState(initialBySubject);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
      setElapsedSeconds((e) => e + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [running]);

  const reloadFocus = async () => {
    const res = await fetch('/api/v1/student/focus');
    if (res.ok) {
      const data = await res.json();
      setSessions(data.sessions || []);
      setSummary(data.summary || { today_mins: 0, week_mins: 0, completed_count: 0 });
      setBySubject(data.bySubject || []);
    }
  };

  const handleStart = async () => {
    setMsg(null);
    const chosenTask = tasks.find((t) => t.id === selectedTaskId);
    const res = await fetch('/api/v1/student/focus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'start',
        taskId: selectedTaskId || null,
        studentSubjectId: chosenTask?.student_subject_id || null,
        plannedMins: presetMins,
        breakMins: presetMins >= 50 ? 10 : 5,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'تعذر بدء الجلسة');
      return;
    }
    setActiveSessionId(data.sessionId);
    setSecondsLeft(presetMins * 60);
    setElapsedSeconds(0);
    setRunning(true);
  };

  const handleFinish = async (status: 'completed' | 'interrupted') => {
    if (!activeSessionId) return;
    setRunning(false);
    const actualMins = Math.max(1, Math.round(elapsedSeconds / 60) || (status === 'completed' ? presetMins : 1));
    const res = await fetch('/api/v1/student/focus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'finish',
        sessionId: activeSessionId,
        actualMins,
        status,
        markTaskCompleted: status === 'completed' && markDone,
      }),
    });
    if (res.ok) {
      setActiveSessionId(null);
      setMsg(
        status === 'completed'
          ? `عاش! تم تسجيل ${actualMins} دقيقة تركيز فعلية في سجلك.`
          : `تم إيقاف الجلسة وحفظ ${actualMins} دقيقة.`,
      );
      await reloadFocus();
    }
  };

  const minsDisplay = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsDisplay = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 text-center lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap justify-center gap-2">
            {[25, 50, 90].map((m) => (
              <button
                key={m}
                type="button"
                disabled={Boolean(activeSessionId)}
                onClick={() => {
                  setPresetMins(m);
                  setSecondsLeft(m * 60);
                }}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  presetMins === m
                    ? 'bg-teal-600 text-white'
                    : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
                }`}
              >
                جلسة {m} دقيقة
              </button>
            ))}
          </div>

          <div className="mx-auto flex h-48 w-48 flex-col items-center justify-center rounded-full border-8 border-teal-500/20 bg-slate-50 dark:bg-slate-950">
            <span className="tabular-nums text-4xl font-extrabold tracking-wider text-slate-900 dark:text-slate-50">
              {minsDisplay}:{secsDisplay}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              {activeSessionId ? 'جلسة نشطة الآن' : 'جاهز للانطلاق'}
            </span>
          </div>

          <div className="mx-auto max-w-md space-y-3 text-right">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              اربط الجلسة بمهمة من جدولك (اختياري)
            </label>
            <select
              disabled={Boolean(activeSessionId)}
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">مذاكرة حرة بدون مهمة محددة</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} {t.subject_name ? `(${t.subject_name})` : ''}
                </option>
              ))}
            </select>

            {selectedTaskId && (
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={markDone}
                  onChange={(e) => setMarkDone(e.target.checked)}
                />
                تعليم المهمة كمكتملة تلقائياً عند إنهاء الجلسة بنجاح
              </label>
            )}
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {!activeSessionId ? (
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3 text-sm font-bold text-white hover:bg-teal-700"
              >
                <Play className="h-4 w-4" />
                ابدأ جلسة التركيز
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleFinish('completed')}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  إنهاء وحفظ الجلسة
                </button>
                <button
                  type="button"
                  onClick={() => handleFinish('interrupted')}
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                >
                  <Square className="h-4 w-4" />
                  إيقاف مؤقت / إنهاء مبكر
                </button>
              </>
            )}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[11px] text-slate-500">تركيز اليوم</p>
              <p className="tabular-nums mt-1 text-xl font-bold">{summary.today_mins}د</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[11px] text-slate-500">آخر 7 أيام</p>
              <p className="tabular-nums mt-1 text-xl font-bold">{summary.week_mins}د</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[11px] text-slate-500">الجلسات المكتملة</p>
              <p className="tabular-nums mt-1 text-xl font-bold">{summary.completed_count}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
              <Timer className="h-4 w-4 text-teal-600" />
              توزيع وقت المذاكرة الفعلي حسب المادة
            </h3>
            {bySubject.length === 0 ? (
              <p className="text-xs text-slate-500">ستظهر إحصائيات موادك بمجرد إتمام أول جلسة.</p>
            ) : (
              <div className="space-y-2.5">
                {bySubject.map((item) => (
                  <div key={item.subject_name} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold">{item.subject_name}</span>
                      <span className="tabular-nums text-slate-500">{item.minutes} دقيقة</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, Math.round((item.minutes / Math.max(60, summary.week_mins || 60)) * 100))}%`,
                          backgroundColor: item.color_hex,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-base font-bold text-slate-900 dark:text-slate-100">آخر جلسات التركيز</h3>
        <div className="space-y-2">
          {sessions.length === 0 ? (
            <p className="text-xs text-slate-500">لا توجد جلسات مسجلة بعد.</p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-slate-100">
                    {s.task_title || s.subject_name || 'مذاكرة حرة'}
                  </p>
                  <p className="text-slate-500">{formatArabicDateTime(s.started_at)}</p>
                </div>
                <div className="text-left">
                  <span className="tabular-nums font-bold text-teal-600">{s.actual_mins} دقيقة</span>
                  <p className="text-[11px] text-slate-400">
                    {s.status === 'completed' ? 'مكتملة' : s.status === 'interrupted' ? 'متوقفة' : 'جارية'}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
