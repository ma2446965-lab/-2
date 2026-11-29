'use client';

import { useState } from 'react';
import { CheckCircle2, FileUp, Megaphone, Users } from 'lucide-react';
import type { ParsedImportRow } from '@/modules/integrations/importer';

interface ImportJob {
  id: string;
  source_type: string;
  file_storage_key: string | null;
  status: string;
  total_rows: number;
  valid_rows: number;
  error_rows: number;
  preview_payload_json: ParsedImportRow[];
  created_at: string;
}

interface JoinedClass {
  id: string;
  name: string;
  invite_code: string;
  teacher_name: string;
  subject_name: string | null;
}

interface AnnouncementItem {
  id: string;
  class_name: string;
  title: string;
  body: string;
  published_at: string;
}

export function ImportsClient({
  initialJobs,
  initialClasses,
  initialAnnouncements,
}: {
  initialJobs: ImportJob[];
  initialClasses: JoinedClass[];
  initialAnnouncements: AnnouncementItem[];
}) {
  const [jobs, setJobs] = useState(initialJobs);
  const [classes, setClasses] = useState(initialClasses);
  const [announcements, setAnnouncements] = useState(initialAnnouncements);

  const [importKind, setImportKind] = useState<'grade' | 'task'>('grade');
  const [sourceType, setSourceType] = useState<'csv' | 'excel' | 'manual'>('csv');
  const [rawContent, setRawContent] = useState(
    'Subject,Title,Score,Max,Date\nالفيزياء,امتحان الفصل الأول,46,50,2026-11-20\nالكيمياء,اختبار العناصر الانتقالية,38,40,2026-11-22',
  );
  const [inviteCode, setInviteCode] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const reloadImports = async () => {
    const [jRes, cRes] = await Promise.all([
      fetch('/api/v1/student/imports'),
      fetch('/api/v1/student/classes'),
    ]);
    if (jRes.ok) {
      const jd = await jRes.json();
      setJobs(jd.jobs || []);
    }
    if (cRes.ok) {
      const cd = await cRes.json();
      setClasses(cd.classes || []);
      setAnnouncements(cd.announcements || []);
    }
  };

  const handleStageText = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('stage');
    setMsg(null);
    try {
      const res = await fetch('/api/v1/student/imports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'stage', sourceType, importKind, rawContent }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'تعذر تجهيز المعاينة');
      await reloadImports();
      setMsg({
        type: 'ok',
        text: `تم استخراج ${d.totalRows} صف (${d.validRows} صالح). راجع الجدول أدناه ثم اضغط «اعتماد وحفظ».`,
      });
    } catch (e) {
      setMsg({ type: 'err', text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy('file');
    setMsg(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('importKind', importKind);
      const res = await fetch('/api/v1/student/imports', { method: 'POST', body: form });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'تعذر قراءة الملف');
      await reloadImports();
      setMsg({
        type: 'ok',
        text: `تم تحليل الملف (${file.name}) بنجاح: ${d.validRows} صف جاهز للمراجعة قبل الاعتماد.`,
      });
    } catch (e) {
      setMsg({ type: 'err', text: (e as Error).message });
    } finally {
      setBusy(null);
      e.target.value = '';
    }
  };

  const handleCommit = async (jobId: string) => {
    setBusy(`commit-${jobId}`);
    setMsg(null);
    try {
      const res = await fetch('/api/v1/student/imports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'commit', jobId }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'تعذر الاعتماد');
      await reloadImports();
      setMsg({ type: 'ok', text: `تم اعتماد وحفظ ${d.committedCount} سجل فعلي في حسابك!` });
    } catch (e) {
      setMsg({ type: 'err', text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const handleJoinClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setBusy('join');
    setMsg(null);
    try {
      const res = await fetch('/api/v1/student/classes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'تعذر الانضمام');
      setInviteCode('');
      await reloadImports();
      setMsg({ type: 'ok', text: `تم انضمامك بنجاح لمجموعة: ${d.className} (أ. ${d.teacherName})` });
    } catch (e) {
      setMsg({ type: 'err', text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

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

      {/* Import Staging + Teacher Class Join */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <FileUp className="h-5 w-5 text-teal-600" />
              استيراد الدرجات أو المهام (بمعاينة إلزامية قبل الحفظ)
            </h2>
          </div>

          <div className="flex flex-wrap gap-3">
            <select
              value={importKind}
              onChange={(e) => setImportKind(e.target.value as 'grade' | 'task')}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="grade">استيراد درجات فعلية (CSV / Excel / PDF)</option>
              <option value="task">استيراد مهام مذاكرة</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-300">
              <FileUp className="h-3.5 w-3.5" />
              رفع ملف (.csv / .pdf / .txt)
              <input
                type="file"
                accept=".csv,.txt,.pdf"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
          </div>

          <form onSubmit={handleStageText} className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>أو الصق جدول CSV / Excel مباشرة للمعاينة:</span>
              <select
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value as 'csv' | 'excel' | 'manual')}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="csv">CSV</option>
                <option value="excel">Excel</option>
                <option value="manual">نص منسوخ</option>
              </select>
            </div>
            <textarea
              rows={4}
              value={rawContent}
              onChange={(e) => setRawContent(e.target.value)}
              className="font-mono-code w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={busy === 'stage'}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-teal-600"
            >
              {busy === 'stage' ? 'جارٍ الفحص...' : 'فحص ومعاينة قبل الحفظ'}
            </button>
          </form>
        </div>

        {/* Join Teacher Group */}
        <div className="space-y-4 lg:col-span-5">
          <form
            onSubmit={handleJoinClass}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <Users className="h-5 w-5 text-indigo-600" />
              الانضمام لمجموعة مدرس (كود الدعوة)
            </h2>
            <p className="text-xs leading-relaxed text-slate-500">
              عند إدخال كود مجموعة المدرس (مثل <span className="font-mono-code">CLS-8F2K1</span>)،
              توافق على مشاركة تقدمك في هذه المادة فقط مع مدرس المجموعة.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="CLS-XXXXX"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                className="font-mono-code flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs uppercase dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                disabled={busy === 'join' || !inviteCode.trim()}
                className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                انضمام
              </button>
            </div>

            <div className="space-y-2 pt-2">
              {classes.length === 0 ? (
                <p className="text-xs text-slate-400">لم تنضم لمجموعات مدرسين بعد.</p>
              ) : (
                classes.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-slate-100">{c.name}</p>
                      <p className="text-slate-500">
                        أ. {c.teacher_name} {c.subject_name ? `• ${c.subject_name}` : ''}
                      </p>
                    </div>
                    <span className="font-mono-code text-[11px] font-bold text-teal-600">
                      {c.invite_code}
                    </span>
                  </div>
                ))
              )}
            </div>
          </form>

          {announcements.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100">
                <Megaphone className="h-4 w-4 text-amber-600" />
                إعلانات مدرسيك
              </h3>
              {announcements.map((a) => (
                <div key={a.id} className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-950">
                  <p className="font-bold">{a.title} ({a.class_name})</p>
                  <p className="mt-1 text-slate-600 dark:text-slate-400">{a.body}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Staging Review Jobs */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          دفعات الاستيراد ومعاينتها ({jobs.length})
        </h3>
        {jobs.length === 0 ? (
          <p className="text-xs text-slate-500">لا توجد عمليات استيراد سابقة.</p>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs">
                    <span className="font-bold">
                      {job.source_type.toUpperCase()} {job.file_storage_key ? `• ${job.file_storage_key}` : ''}
                    </span>
                    <span className="mr-2 text-slate-500">
                      إجمالي {job.total_rows} • صالح {job.valid_rows} • أخطاء {job.error_rows}
                    </span>
                  </div>
                  {job.status === 'awaiting_review' ? (
                    <button
                      type="button"
                      disabled={busy === `commit-${job.id}` || job.valid_rows === 0}
                      onClick={() => handleCommit(job.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      اعتماد وحفظ في سجلك
                    </button>
                  ) : (
                    <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      تم الاعتماد والحفظ
                    </span>
                  )}
                </div>

                {Array.isArray(job.preview_payload_json) && job.preview_payload_json.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                        <tr>
                          <th className="py-1.5 px-2">#</th>
                          <th className="py-1.5 px-2">المادة</th>
                          <th className="py-1.5 px-2">العنوان</th>
                          <th className="py-1.5 px-2">التفاصيل</th>
                          <th className="py-1.5 px-2">الحالة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {job.preview_payload_json.slice(0, 10).map((row) => (
                          <tr key={row.rowIndex}>
                            <td className="py-1.5 px-2">{row.rowIndex}</td>
                            <td className="py-1.5 px-2">{row.subjectName}</td>
                            <td className="py-1.5 px-2 font-semibold">{row.title}</td>
                            <td className="py-1.5 px-2">
                              {row.kind === 'grade'
                                ? `${row.scoreObtained ?? '—'} / ${row.maxScore ?? '—'}`
                                : `${row.estimatedMins ?? 45} دقيقة`}
                            </td>
                            <td className="py-1.5 px-2">
                              {row.valid ? (
                                <span className="text-emerald-600 font-semibold">صالح</span>
                              ) : (
                                <span className="text-rose-600">{row.error}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
