'use client';

import { useState } from 'react';
import { Award, BookOpenCheck, Plus, ShieldCheck } from 'lucide-react';
import { formatArabicDateTime } from '@/lib/utils';

interface SubjectOption {
  id: string;
  subject_id: string;
  name_ar: string;
  color_hex: string;
}

interface ExamItem {
  id: string;
  student_subject_id: string;
  subject_id: string;
  subject_name: string;
  title: string;
  exam_date: string;
  max_score: number;
  status: string;
}

interface ResultItem {
  id: string;
  exam_title: string;
  subject_name: string;
  score_obtained: number;
  max_score: number;
  percentage: number;
  source: string;
  is_estimated: boolean;
  recorded_at: string;
}

interface SubjectAvg {
  subject_name: string;
  color_hex: string;
  verified_count: number;
  actual_avg: number | null;
}

interface MasteryItem {
  topic_id: string;
  topic_title: string;
  subject_name: string;
  actual_score_avg: number | null;
  mastery_level: string;
  ai_confidence_note: string | null;
}

interface TopicOption {
  id: string;
  subject_id: string;
  title_ar: string;
}

export function ExamsClient({
  enrolledSubjects,
  availableTopics,
  initialExams,
  initialResults,
  initialSubjectAverages,
  initialTopicMastery,
}: {
  enrolledSubjects: SubjectOption[];
  availableTopics: TopicOption[];
  initialExams: ExamItem[];
  initialResults: ResultItem[];
  initialSubjectAverages: SubjectAvg[];
  initialTopicMastery: MasteryItem[];
}) {
  const [exams, setExams] = useState(initialExams);
  const [results, setResults] = useState(initialResults);
  const [subjectAvgs, setSubjectAvgs] = useState(initialSubjectAverages);
  const [mastery, setMastery] = useState(initialTopicMastery);

  const [exSubId, setExSubId] = useState(enrolledSubjects[0]?.id || '');
  const [exTitle, setExTitle] = useState('');
  const [exDate, setExDate] = useState(() => new Date().toISOString().slice(0, 16));
  const [exMax, setExMax] = useState(100);
  const [selectedTopicId, setSelectedTopicId] = useState('');

  const [resExamId, setResExamId] = useState(initialExams[0]?.id || '');
  const [resScore, setResScore] = useState(85);
  const [resMax, setResMax] = useState(100);
  const [resWeakTopicId, setResWeakTopicId] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const reload = async () => {
    const r = await fetch('/api/v1/student/exams');
    if (r.ok) {
      const d = await r.json();
      setExams(d.exams || []);
      setResults(d.results || []);
      setSubjectAvgs(d.subjectAverages || []);
      setMastery(d.topicMastery || []);
      if (!resExamId && d.exams?.length > 0) setResExamId(d.exams[0].id);
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch('/api/v1/student/exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'create_exam',
        studentSubjectId: exSubId,
        title: exTitle,
        examDate: new Date(exDate).toISOString(),
        maxScore: Number(exMax),
        coveredTopicIds: selectedTopicId ? [selectedTopicId] : [],
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg({ type: 'err', text: d.error || 'تعذر إضافة الامتحان' });
      return;
    }
    setExTitle('');
    setResExamId(d.examId);
    await reload();
    setMsg({ type: 'ok', text: 'تم تسجيل الامتحان في جدول المراجعة.' });
  };

  const handleRecordResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resExamId) return;
    setMsg(null);
    const res = await fetch('/api/v1/student/exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'record_result',
        examId: resExamId,
        scoreObtained: Number(resScore),
        maxScore: Number(resMax),
        weakTopicIds: resWeakTopicId ? [resWeakTopicId] : [],
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setMsg({ type: 'err', text: d.error || 'تعذر حفظ النتيجة' });
      return;
    }
    await reload();
    setMsg({ type: 'ok', text: `تم تسجيل الدرجة الفعلية (${d.percentage}%) بدقة في سجلك.` });
  };

  const currentExamSub = enrolledSubjects.find((s) => s.id === exSubId);
  const matchingTopics = availableTopics.filter((t) => t.subject_id === currentExamSub?.subject_id);

  const masteryLabel: Record<string, { text: string; cls: string }> = {
    strong: { text: 'إتقان قوي (بيانات موثقة)', cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
    developing: { text: 'يتحسن باستمرار', cls: 'bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300' },
    weak: { text: 'يحتاج مراجعة إضافية', cls: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
    insufficient_data: {
      text: 'بيانات غير كافية بعد (أقل من اختبارين)',
      cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    },
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-xs text-teal-900 dark:border-teal-900 dark:bg-teal-950/30 dark:text-teal-200">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" />
        <div>
          <p className="font-bold">سياسة الأمانة الرقمية للدرجات:</p>
          <p className="mt-0.5 leading-relaxed">
            كل الأرقام الظاهرة هنا تمثل <strong>درجات فعلية موثقة</strong> (من إدخالك أو من مدرسك). لا
            نخلط الدرجات الحقيقية بأي تقدير ذكاء اصطناعي، ولا نُصدر حكماً على مستوى إتقان أي درس قبل
            وجود اختبارين موثقين على الأقل.
          </p>
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            msg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Forms: Add Exam + Record Actual Score */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleCreateExam}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Plus className="h-4 w-4 text-teal-600" />
            إضافة امتحان / كويز قادم
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={exSubId}
              onChange={(e) => setExSubId(e.target.value)}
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
              placeholder="اسم الامتحان (مثال: امتحان شهري أكتوبر)"
              value={exTitle}
              onChange={(e) => setExTitle(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="datetime-local"
              value={exDate}
              onChange={(e) => setExDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <select
              value={selectedTopicId}
              onChange={(e) => setSelectedTopicId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">الوحدة المغطاة (اختياري)</option>
              {matchingTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title_ar}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={1000}
              value={exMax}
              onChange={(e) => setExMax(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={enrolledSubjects.length === 0}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600"
            >
              حفظ في رادار الامتحانات
            </button>
          </div>
        </form>

        <form
          onSubmit={handleRecordResult}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
            <Award className="h-4 w-4 text-emerald-600" />
            تسجيل درجة فعلية لامتحان
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={resExamId}
              onChange={(e) => {
                setResExamId(e.target.value);
                const found = exams.find((x) => x.id === e.target.value);
                if (found) setResMax(found.max_score);
              }}
              className="sm:col-span-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">اختر الامتحان</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} — {ex.subject_name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={0}
              step="0.5"
              placeholder="الدرجة المحققة"
              value={resScore}
              onChange={(e) => setResScore(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="number"
              min={1}
              step="0.5"
              placeholder="النهاية العظمى"
              value={resMax}
              onChange={(e) => setResMax(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <select
              value={resWeakTopicId}
              onChange={(e) => setResWeakTopicId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">أكثر وحدة أخطأت فيها (اختياري)</option>
              {availableTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title_ar}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!resExamId}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              اعتماد الدرجة الفعلية
            </button>
          </div>
        </form>
      </div>

      {/* Subject Averages */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-3 text-base font-bold text-slate-900 dark:text-slate-100">
          متوسطاتك الفعلية حسب المادة
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {subjectAvgs.map((sa) => (
            <div
              key={sa.subject_name}
              className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800"
            >
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: sa.color_hex }} />
                <span className="text-xs font-bold">{sa.subject_name}</span>
              </div>
              <p className="tabular-nums mt-2 text-2xl font-extrabold text-slate-900 dark:text-slate-50">
                {sa.actual_avg !== null ? `${sa.actual_avg}%` : '—'}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {sa.verified_count > 0 ? `${sa.verified_count} اختبار فعلي موثق` : 'لا توجد درجات بعد'}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Gradebook + Topic Mastery */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            سجل الدرجات الفعلية ({results.length})
          </h3>
          {results.length === 0 ? (
            <p className="text-xs text-slate-500">سجّل أول نتيجة امتحان فعلية لتظهر هنا.</p>
          ) : (
            <div className="space-y-2">
              {results.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-slate-100">
                      {r.exam_title} — {r.subject_name}
                    </p>
                    <p className="text-slate-500">
                      {formatArabicDateTime(r.recorded_at)} • المصدر: {r.source}
                    </p>
                  </div>
                  <div className="text-left">
                    <span className="tabular-nums text-sm font-extrabold text-teal-600">
                      {r.score_obtained}/{r.max_score} ({r.percentage}%)
                    </span>
                    <span className="mt-0.5 block rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      {r.is_estimated ? 'تقدير' : 'درجة فعلية موثقة'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
            <BookOpenCheck className="h-4 w-4 text-teal-600" />
            تحليل إتقان الوحدات
          </h3>
          {mastery.length === 0 ? (
            <p className="text-xs text-slate-500">يتم تحديث مستوى الوحدات تلقائياً عند تسجيل درجات الامتحانات.</p>
          ) : (
            <div className="space-y-2.5">
              {mastery.map((m) => {
                const badge = masteryLabel[m.mastery_level] || masteryLabel.insufficient_data;
                return (
                  <div
                    key={m.topic_id}
                    className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {m.topic_title} ({m.subject_name})
                      </p>
                      <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}>
                        {badge.text}
                      </span>
                    </div>
                    {m.ai_confidence_note && (
                      <p className="mt-1 text-[11px] text-slate-500">{m.ai_confidence_note}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
