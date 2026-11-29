'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import type { SubjectItem } from '@/modules/academic/service';

export function OnboardingClient({
  availableSubjects,
  initialSelectedIds,
  initialCapacityMins,
  initialWindow,
  trackId,
}: {
  availableSubjects: SubjectItem[];
  initialSelectedIds: string[];
  initialCapacityMins: number;
  initialWindow: string;
  trackId: string | null;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<
    Record<string, { checked: boolean; teacher: string; platform: string }>
  >(() => {
    const map: Record<string, { checked: boolean; teacher: string; platform: string }> = {};
    for (const s of availableSubjects) {
      const checked =
        initialSelectedIds.length > 0 ? initialSelectedIds.includes(s.id) : s.is_core;
      map[s.id] = { checked, teacher: '', platform: '' };
    }
    return map;
  });

  const [dailyMins, setDailyMins] = useState(initialCapacityMins || 240);
  const [studyWindow, setStudyWindow] = useState(initialWindow || 'evening');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleSubject = (id: string) => {
    setSelected((prev) => ({
      ...prev,
      [id]: { ...prev[id], checked: !prev[id]?.checked },
    }));
  };

  const updateField = (id: string, field: 'teacher' | 'platform', val: string) => {
    setSelected((prev) => ({
      ...prev,
      [id]: { ...prev[id], [field]: val },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const chosen = availableSubjects
      .filter((s) => selected[s.id]?.checked)
      .map((s) => ({
        subjectId: s.id,
        teacherDisplayName: selected[s.id]?.teacher || undefined,
        studyPlatformName: selected[s.id]?.platform || undefined,
      }));

    if (chosen.length === 0) {
      setError('اختر مادة واحدة على الأقل للمتابعة.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/v1/student/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackId,
          dailyStudyCapacityMins: dailyMins,
          preferredStudyWindow: studyWindow,
          subjects: chosen,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'تعذر حفظ الإعدادات');
        setLoading(false);
        return;
      }
      router.push(data.redirectTo || '/student');
      router.refresh();
    } catch {
      setError('تعذر الاتصال بالخادم');
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-1 text-base font-bold text-slate-900 dark:text-slate-100">
          1. اختر موادك الدراسية وحدد مدرسيك (اختياري)
        </h2>
        <p className="mb-4 text-xs text-slate-500">
          تقدر تضيف اسم المدرس أو المنصة التي تتابعها في كل مادة حتى نجمعهم لك في خطة واحدة.
        </p>

        <div className="space-y-3">
          {availableSubjects.map((s) => {
            const st = selected[s.id] || { checked: false, teacher: '', platform: '' };
            return (
              <div
                key={s.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  st.checked
                    ? 'border-teal-300 bg-teal-50/30 dark:border-teal-800 dark:bg-teal-950/20'
                    : 'border-slate-200 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-950/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <input
                      type="checkbox"
                      checked={st.checked}
                      onChange={() => toggleSubject(s.id)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-600"
                    />
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: s.color_hex }}
                    />
                    {s.name_ar}
                  </label>
                  <span className="text-[11px] text-slate-500">{s.name_en}</span>
                </div>

                {st.checked && (
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={st.teacher}
                      onChange={(e) => updateField(s.id, 'teacher', e.target.value)}
                      placeholder="اسم المدرس (مثال: أ. محمد صلاح)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <input
                      type="text"
                      value={st.platform}
                      onChange={(e) => updateField(s.id, 'platform', e.target.value)}
                      placeholder="السنتر أو المنصة (مثال: سنتر النخبة / يوتيوب)"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-base font-bold text-slate-900 dark:text-slate-100">
          2. وقت المذاكرة اليومي المفضل
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              ساعات المذاكرة المستهدفة يومياً ({Math.round((dailyMins / 60) * 10) / 10} ساعة)
            </label>
            <input
              type="range"
              min={60}
              max={600}
              step={30}
              value={dailyMins}
              onChange={(e) => setDailyMins(Number(e.target.value))}
              className="w-full accent-teal-600"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              فترة التركيز الأساسية
            </label>
            <select
              value={studyWindow}
              onChange={(e) => setStudyWindow(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="morning">صباحاً (بعد الفجر — الظهر)</option>
              <option value="afternoon">ظهراً — عصراً</option>
              <option value="evening">مساءً (5 — 11 م)</option>
              <option value="late_night">منتصف الليل</option>
            </select>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-3.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            جاري تجهيز ملفك الدراسي...
          </>
        ) : (
          <>
            <CheckCircle2 className="h-4 w-4" />
            حفظ الملف الدراسي والانتقال للوحة الطالب
          </>
        )}
      </button>
    </form>
  );
}
