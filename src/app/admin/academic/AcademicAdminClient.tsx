'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AcademicTaxonomyBundle } from '@/modules/academic/service';
import { StatusBadge } from '@/components/ui/StatusBadge';

export function AcademicAdminClient({ taxonomy }: { taxonomy: AcademicTaxonomyBundle }) {
  const router = useRouter();
  const [sysId, setSysId] = useState(taxonomy.systems[0]?.id || '');
  const filteredGrades = taxonomy.grades.filter((g) => g.academic_system_id === sysId);
  const [gradeId, setGradeId] = useState(filteredGrades[0]?.id || taxonomy.grades[0]?.id || '');
  const [trackId, setTrackId] = useState('');
  const [code, setCode] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleSystem = async (systemId: string, currentActive: boolean) => {
    await fetch('/api/v1/admin/academic', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'toggle_system', systemId, isActive: !currentActive }),
    });
    router.refresh();
  };

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await fetch('/api/v1/admin/academic', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'subject',
        academicSystemId: sysId,
        gradeId,
        trackId: trackId || null,
        code,
        nameAr,
        nameEn,
      }),
    });
    setCode('');
    setNameAr('');
    setNameEn('');
    setSaving(false);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-base font-bold">الأنظمة التعليمية ({taxonomy.systems.length})</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {taxonomy.systems.map((sys) => (
            <div key={sys.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 text-xs dark:border-slate-800">
              <div>
                <p className="font-bold">{sys.name_ar}</p>
                <p className="text-slate-400">{sys.name_en}</p>
              </div>
              <button
                type="button"
                onClick={() => toggleSystem(sys.id, sys.is_active)}
                className="cursor-pointer"
              >
                <StatusBadge status={sys.is_active ? 'active' : 'suspended'} labelOverride={sys.is_active ? 'مفعّل' : 'معطّل'} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <form
        onSubmit={addSubject}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="text-base font-bold">إضافة مادة دراسية جديدة</h2>
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <select
            value={sysId}
            onChange={(e) => {
              setSysId(e.target.value);
              const firstG = taxonomy.grades.find((g) => g.academic_system_id === e.target.value);
              if (firstG) setGradeId(firstG.id);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
          >
            {taxonomy.systems.map((s) => (
              <option key={s.id} value={s.id}>{s.name_ar}</option>
            ))}
          </select>

          <select
            value={gradeId}
            onChange={(e) => setGradeId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
          >
            {filteredGrades.map((g) => (
              <option key={g.id} value={g.id}>{g.name_ar}</option>
            ))}
          </select>

          <select
            value={trackId}
            onChange={(e) => setTrackId(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="">لكل الشعب (عام)</option>
            {taxonomy.tracks.map((t) => (
              <option key={t.id} value={t.id}>{t.name_ar}</option>
            ))}
          </select>

          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Code (e.g. robotics)"
            className="rounded-lg border border-slate-300 px-3 py-2 font-mono-code dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            required
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            placeholder="اسم المادة بالعربية"
            className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="text"
            required
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="Subject Name (EN)"
            className="rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          {saving ? 'جاري الإضافة...' : 'إضافة المادة'}
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 text-base font-bold">المواد المرجعية الحالية ({taxonomy.subjects.length})</h2>
        <div className="max-h-96 overflow-y-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2">الكود</th>
                <th className="py-2">الاسم العربي</th>
                <th className="py-2">English</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {taxonomy.subjects.slice(0, 60).map((s) => (
                <tr key={s.id}>
                  <td className="py-2 font-mono-code text-slate-500">{s.code}</td>
                  <td className="py-2 font-semibold">{s.name_ar}</td>
                  <td className="py-2 text-slate-500">{s.name_en}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
