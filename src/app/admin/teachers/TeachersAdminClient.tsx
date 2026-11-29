'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { AdminTeacherRow } from '@/modules/admin/service';
import { StatusBadge } from '@/components/ui/StatusBadge';

export function TeachersAdminClient({ teachers }: { teachers: AdminTeacherRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  const updateStatus = async (teacherId: string, approvalStatus: 'approved' | 'suspended' | 'rejected') => {
    setBusyId(teacherId);
    try {
      await fetch('/api/v1/admin/teachers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacherId, approvalStatus }),
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="w-full text-right text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950">
              <th className="px-4 py-3">الكود</th>
              <th className="px-4 py-3">المدرس</th>
              <th className="px-4 py-3">التخصص</th>
              <th className="px-4 py-3">المجموعات / الطلاب</th>
              <th className="px-4 py-3">الحالة</th>
              <th className="px-4 py-3">إجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {teachers.map((t) => (
              <tr key={t.id}>
                <td className="px-4 py-3 font-mono-code font-bold text-indigo-600 dark:text-indigo-400">
                  {t.teacher_code}
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold">{t.full_name}</p>
                  <p className="font-mono-code text-[11px] text-slate-400" dir="ltr">{t.phone_e164}</p>
                </td>
                <td className="px-4 py-3">{t.specialization || '—'}</td>
                <td className="px-4 py-3 tabular-nums">
                  {t.classes_count} مجموعة • {t.students_count} طالب
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={t.approval_status} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {t.approval_status !== 'approved' && (
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => updateStatus(t.id, 'approved')}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        اعتماد
                      </button>
                    )}
                    {t.approval_status !== 'suspended' && (
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => updateStatus(t.id, 'suspended')}
                        className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-300"
                      >
                        إيقاف
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
