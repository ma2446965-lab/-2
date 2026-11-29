'use client';

import { useState } from 'react';
import { Link2, ShieldCheck } from 'lucide-react';

interface ChildSummary {
  student_id: string;
  student_code: string;
  full_name: string;
  grade_name: string | null;
  adherence: { completed: number; total: number; focus_mins: number } | null;
  subjectAverages: { subject_name: string; avg_pct: number }[];
  upcomingExams: { title: string; exam_date: string }[];
}

export function ParentClient({ initialChildren }: { initialChildren: ChildSummary[] }) {
  const [children, setChildren] = useState(initialChildren);
  const [studentCode, setStudentCode] = useState('');
  const [last4, setLast4] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch('/api/v1/parent/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentCode,
          guardianPhoneLast4: last4 || undefined,
        }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'تعذر ربط الطالب');
      const refresh = await fetch('/api/v1/parent/portal');
      if (refresh.ok) {
        const rd = await refresh.json();
        setChildren(rd.children || []);
      }
      setStudentCode('');
      setLast4('');
      setMsg({ type: 'ok', text: `تم ربط الطالب (${d.studentName}) بنجاح.` });
    } catch (e) {
      setMsg({ type: 'err', text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleLink}
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Link2 className="h-4 w-4 text-teal-600" />
          ربط طالب جديد بكود الطالب والموافقة
        </h2>
        <p className="text-xs text-slate-500">
          يشترط وجود موافقة مفعّلة من الطالب في إعدادات الخصوصية («ملخص ولي الأمر») طبقاً للقانون 151/2020.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            required
            placeholder="كود الطالب (مثال: ST-26-...)"
            value={studentCode}
            onChange={(e) => setStudentCode(e.target.value)}
            className="font-mono-code flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs uppercase dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            maxLength={4}
            placeholder="آخر 4 أرقام لهاتف ولي الأمر (اختياري)"
            value={last4}
            onChange={(e) => setLast4(e.target.value)}
            className="w-56 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-700"
          >
            {busy ? 'جارٍ الربط...' : 'ربط ومتابعة'}
          </button>
        </div>
        {msg && (
          <p className={`text-xs font-semibold ${msg.type === 'ok' ? 'text-emerald-600' : 'text-rose-600'}`}>
            {msg.text}
          </p>
        )}
      </form>

      {children.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          لا يوجد طلاب مرتبطون بحسابك حالياً.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {children.map((ch) => (
            <div
              key={ch.student_id}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold">{ch.full_name}</h3>
                  <p className="text-xs text-slate-500">
                    {ch.grade_name || ''} • <span className="font-mono-code">{ch.student_code}</span>
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  مرتبط بموافقة
                </span>
              </div>

              {ch.adherence && (
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950">
                  <div>
                    <span className="text-slate-500">إنجاز المهام:</span>{' '}
                    <strong className="tabular-nums">
                      {ch.adherence.completed} / {ch.adherence.total}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">تركيز الأسبوع:</span>{' '}
                    <strong className="tabular-nums">{ch.adherence.focus_mins} دقيقة</strong>
                  </div>
                </div>
              )}

              {ch.subjectAverages.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                    المتوسطات الفعلية في المواد:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {ch.subjectAverages.map((sa) => (
                      <span
                        key={sa.subject_name}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs dark:border-slate-800"
                      >
                        {sa.subject_name}: <strong>{sa.avg_pct}%</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
