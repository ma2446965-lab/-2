'use client';

import { useState } from 'react';
import { FileSpreadsheet, Megaphone, Plus, Send, Users } from 'lucide-react';

interface TeacherClass {
  id: string;
  name: string;
  invite_code: string;
  schedule_summary: string | null;
  subject_name: string | null;
  grade_name: string | null;
  member_count: number;
}

interface MemberItem {
  class_id: string;
  student_id: string;
  student_code: string;
  full_name: string;
}

interface AssignmentItem {
  id: string;
  class_name: string;
  title: string;
  published_at: string;
}

interface GradeImportRow {
  id: string;
  raw_student_identifier: string;
  score: number | null;
  max_score: number | null;
  status: string;
  error_message: string | null;
  student_name: string | null;
}

export function TeacherClient({
  approved,
  subjects,
  grades,
  initialClasses,
  initialMembers,
  initialAssignments,
  initialGradeImports,
}: {
  approved: boolean;
  subjects: { id: string; name_ar: string }[];
  grades: { id: string; name_ar: string }[];
  initialClasses: TeacherClass[];
  initialMembers: MemberItem[];
  initialAssignments: AssignmentItem[];
  initialGradeImports: GradeImportRow[];
}) {
  const [classes, setClasses] = useState(initialClasses);
  const [members, setMembers] = useState(initialMembers);
  const [assignments, setAssignments] = useState(initialAssignments);
  const [gradeImports, setGradeImports] = useState(initialGradeImports);

  const [className, setClassName] = useState('');
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [gradeId, setGradeId] = useState(grades[0]?.id || '');
  const [scheduleSummary, setScheduleSummary] = useState('');

  const [targetClassId, setTargetClassId] = useState(initialClasses[0]?.id || '');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDesc, setAssignDesc] = useState('');

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');

  const [examTitle, setExamTitle] = useState('اختبار شهري');
  const [maxScore, setMaxScore] = useState(50);
  const [csvText, setCsvText] = useState('StudentCode,Score\nST-26-DEMO01,46');

  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = async () => {
    const r = await fetch('/api/v1/teacher/dashboard');
    if (r.ok) {
      const d = await r.json();
      setClasses(d.classes || []);
      setMembers(d.members || []);
      setAssignments(d.assignments || []);
      setGradeImports(d.gradeImports || []);
      if (!targetClassId && d.classes?.length > 0) setTargetClassId(d.classes[0].id);
    }
  };

  const postAction = async (payload: Record<string, unknown>, okText: string) => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch('/api/v1/teacher/dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'تعذر تنفيذ العملية');
      await reload();
      setMsg({ type: 'ok', text: okText });
      return d;
    } catch (e) {
      setMsg({ type: 'err', text: (e as Error).message });
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await postAction(
      {
        kind: 'create_class',
        name: className,
        subjectId: subjectId || null,
        gradeId: gradeId || null,
        scheduleSummary,
      },
      'تم إنشاء المجموعة وإصدار كود الدعوة بنجاح!',
    );
    if (res) {
      setClassName('');
      setScheduleSummary('');
      if (res.classId) setTargetClassId(res.classId);
    }
  };

  const handlePublishAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetClassId) return;
    const res = await postAction(
      { kind: 'publish_assignment', classId: targetClassId, title: assignTitle, description: assignDesc },
      'تم إرسال الواجب تلقائياً لجداول طلاب المجموعة المنضمين!',
    );
    if (res) {
      setAssignTitle('');
      setAssignDesc('');
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetClassId) return;
    const res = await postAction(
      { kind: 'publish_announcement', classId: targetClassId, title: annTitle, body: annBody },
      'تم إرسال الإعلان لطلاب المجموعة.',
    );
    if (res) {
      setAnnTitle('');
      setAnnBody('');
    }
  };

  const handleImportGrades = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetClassId) return;
    const res = await postAction(
      {
        kind: 'import_grades',
        classId: targetClassId,
        examTitle,
        maxScore: Number(maxScore),
        csvText,
        commitNow: true,
      },
      'تمت معالجة الدرجات بنطاق العزل الكامل للمجموعة.',
    );
    if (res) {
      setMsg({
        type: 'ok',
        text: `تم حفظ ${res.matchedCount} درجة لطلاب منضمين للمجموعة. (${res.unclaimedCount} كود لم يُطابق لعدم الانضمام أو عدم وجود موافقة).`,
      });
    }
  };

  if (!approved) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        حسابك ما زال قيد مراجعة الإدارة. فور الاعتماد ستُفتح لك أدوات إنشاء المجموعات وإرسال الواجبات واستيراد الدرجات.
      </div>
    );
  }

  return (
    <div className="space-y-6">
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

      {/* Classes & Create Class */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleCreateClass}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Plus className="h-4 w-4 text-teal-600" />
            إنشاء مجموعة جديدة
          </h2>
          <input
            type="text"
            required
            placeholder="اسم المجموعة (مثال: 3 ثانوي — مجموعة السبت)"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name_ar}
                </option>
              ))}
            </select>
            <select
              value={gradeId}
              onChange={(e) => setGradeId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name_ar}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            placeholder="مواعيد المجموعة (اختياري)"
            value={scheduleSummary}
            onChange={(e) => setScheduleSummary(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700"
          >
            إنشاء المجموعة وتوليد كود الدعوة
          </button>
        </form>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Users className="h-4 w-4 text-indigo-600" />
            مجموعاتك الدراسية والطلاب الموافقون ({classes.length})
          </h2>
          {classes.length === 0 ? (
            <p className="text-xs text-slate-500">أنشئ أول مجموعة لإصدار كود الانضمام لطلابك.</p>
          ) : (
            <div className="space-y-3">
              {classes.map((c) => {
                const clsMembers = members.filter((m) => m.class_id === c.id);
                return (
                  <div
                    key={c.id}
                    className="rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold">{c.name}</p>
                        <p className="text-slate-500">
                          {c.subject_name || ''} {c.grade_name ? `• ${c.grade_name}` : ''}
                        </p>
                      </div>
                      <span className="font-mono-code rounded-lg bg-teal-50 px-2.5 py-1 font-bold text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                        {c.invite_code} ({c.member_count} طالب)
                      </span>
                    </div>
                    {clsMembers.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                        {clsMembers.map((m) => (
                          <span
                            key={m.student_id}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] dark:bg-slate-800"
                          >
                            {m.full_name} (<span className="font-mono-code">{m.student_code}</span>)
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Assignment, Announcement & Isolated CSV Grade Import */}
      {classes.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handlePublishAssignment}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Send className="h-4 w-4 text-teal-600" />
              إرسال واجب للمجموعة
            </h3>
            <select
              value={targetClassId}
              onChange={(e) => setTargetClassId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="عنوان الواجب"
              value={assignTitle}
              onChange={(e) => setAssignTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              rows={2}
              placeholder="تفاصيل الواجب"
              value={assignDesc}
              onChange={(e) => setAssignDesc(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-slate-900 py-2 text-xs font-bold text-white dark:bg-teal-600"
            >
              نشر الواجب لطلاب المجموعة
            </button>
            {assignments.length > 0 && (
              <p className="text-[11px] text-slate-400">آخر واجب: {assignments[0].title}</p>
            )}
          </form>

          <form
            onSubmit={handlePublishAnnouncement}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Megaphone className="h-4 w-4 text-amber-600" />
              إعلان للمجموعة
            </h3>
            <input
              type="text"
              required
              placeholder="عنوان الإعلان"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              rows={3}
              required
              placeholder="نص الإعلان (تغيير موعد / مراجعة ليلة الامتحان...)"
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-amber-600 py-2 text-xs font-bold text-white hover:bg-amber-700"
            >
              إرسال الإعلان
            </button>
          </form>

          <form
            onSubmit={handleImportGrades}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
              رفع درجات CSV (معزول بالمجموعة)
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                required
                placeholder="اسم الامتحان"
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="number"
                min={1}
                value={maxScore}
                onChange={(e) => setMaxScore(Number(e.target.value))}
                className="w-20 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <textarea
              rows={3}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="font-mono-code w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-bold text-white hover:bg-indigo-700"
            >
              مطابقة وحفظ درجات طلاب المجموعة
            </button>
          </form>
        </div>
      )}

      {gradeImports.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 text-sm font-bold">سجل مطابقة الدرجات المستوردة</h3>
          <div className="space-y-1.5 text-xs">
            {gradeImports.slice(0, 10).map((g) => (
              <div
                key={g.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800"
              >
                <span className="font-mono-code">
                  {g.raw_student_identifier} {g.student_name ? `— ${g.student_name}` : ''}
                </span>
                <span>
                  {g.score !== null ? `${g.score}/${g.max_score}` : '—'} •{' '}
                  <strong
                    className={
                      g.status === 'committed' ? 'text-emerald-600' : 'text-amber-600'
                    }
                  >
                    {g.status === 'committed' ? 'محفوظ في ملف الطالب' : g.error_message || g.status}
                  </strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
