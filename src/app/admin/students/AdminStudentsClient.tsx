'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Download, Search } from 'lucide-react';
import type { AdminStudentRow } from '@/modules/admin/service';
import { StatusBadge } from '@/components/ui/StatusBadge';

export function AdminStudentsClient({
  initialItems,
  initialTotal,
}: {
  initialItems: AdminStudentRow[];
  initialTotal: number;
}) {
  const [items, setItems] = useState<AdminStudentRow[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [search, setSearch] = useState('');
  const [grade, setGrade] = useState('all');
  const [status, setStatus] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const fetchStudents = async (overrides?: Partial<{ search: string; grade: string; status: string; sort: string; page: number }>) => {
    setLoading(true);
    const s = overrides?.search ?? search;
    const g = overrides?.grade ?? grade;
    const st = overrides?.status ?? status;
    const sr = overrides?.sort ?? sort;
    const pg = overrides?.page ?? page;

    const params = new URLSearchParams();
    if (s) params.set('search', s);
    if (g !== 'all') params.set('grade', g);
    if (st !== 'all') params.set('status', st);
    params.set('sort', sr);
    params.set('page', String(pg));

    try {
      const res = await fetch(`/api/v1/admin/students?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setTotal(data.total || 0);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchStudents({ page: 1 });
  };

  const exportUrl = (() => {
    const params = new URLSearchParams({ format: 'csv', sort });
    if (search) params.set('search', search);
    if (grade !== 'all') params.set('grade', grade);
    if (status !== 'all') params.set('status', status);
    return `/api/v1/admin/students?${params.toString()}`;
  })();

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-4">
      {/* Filters Bar */}
      <form
        onSubmit={handleFilterSubmit}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="relative md:col-span-4">
          <Search className="pointer-events-none absolute right-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم، Student ID، البريد أو الهاتف..."
            className="w-full rounded-xl border border-slate-300 bg-white pr-9 pl-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <select
          value={grade}
          onChange={(e) => {
            setGrade(e.target.value);
            setPage(1);
            fetchStudents({ grade: e.target.value, page: 1 });
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="all">كل الصفوف</option>
          <option value="sec_1">الأول الثانوي</option>
          <option value="sec_2">الثاني الثانوي</option>
          <option value="sec_3">الثالث الثانوي</option>
        </select>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
            fetchStudents({ status: e.target.value, page: 1 });
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="all">كل الحالات</option>
          <option value="trial">تجربة مجانية</option>
          <option value="active">اشتراك نشط</option>
          <option value="expiring_soon">ينتهي قريباً</option>
          <option value="expired">منتهي</option>
          <option value="pending_req">طلب معلق</option>
          <option value="suspended">موقوف</option>
        </select>

        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            fetchStudents({ sort: e.target.value });
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs md:col-span-2 dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="newest">الأحدث تسجيلاً</option>
          <option value="oldest">الأقدم تسجيلاً</option>
          <option value="name">الاسم أبجدياً</option>
          <option value="ends_soon">الأقرب للانتهاء</option>
        </select>

        <div className="flex gap-2 md:col-span-2">
          <button
            type="submit"
            className="flex-1 rounded-xl bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            بحث
          </button>
          <a
            href={exportUrl}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            title="تصدير CSV"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </a>
        </div>
      </form>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 text-xs text-slate-500 dark:border-slate-800">
          <span>إجمالي النتائج: <strong className="tabular-nums text-slate-900 dark:text-slate-100">{total}</strong> طالب</span>
          {loading && <span>جاري التحديث...</span>}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                <th className="px-4 py-3 font-semibold">Student ID</th>
                <th className="px-4 py-3 font-semibold">الطالب والتواصل</th>
                <th className="px-4 py-3 font-semibold">الصف والنظام</th>
                <th className="px-4 py-3 font-semibold">الحساب والتجربة</th>
                <th className="px-4 py-3 font-semibold">الاشتراك والمدة</th>
                <th className="px-4 py-3 font-semibold">المدرسون</th>
                <th className="px-4 py-3 font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    لا توجد نتائج مطابقة لمعايير البحث.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 align-top">
                      <span className="font-mono-code font-bold text-teal-700 dark:text-teal-300">
                        {row.student_code}
                      </span>
                      <p className="mt-1 tabular-nums text-[11px] text-slate-400">
                        {row.registered_at.slice(0, 10)}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{row.full_name}</p>
                      <p className="font-mono-code text-[11px] text-slate-500" dir="ltr">{row.phone_e164}</p>
                      <p className="text-[11px] text-slate-400" dir="ltr">{row.email}</p>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <p className="font-medium">{row.grade_name || '—'}</p>
                      <p className="text-[11px] text-slate-500">{row.system_name || '—'}</p>
                    </td>
                    <td className="px-4 py-3 align-top space-y-1">
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge status={row.account_status} />
                        <StatusBadge status={row.trial_status} />
                      </div>
                      {row.latest_request_status === 'pending_review' && (
                        <div>
                          <StatusBadge status="pending_review" labelOverride={`طلب ${row.latest_request_code || 'معلق'}`} />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top space-y-1">
                      {row.sub_status ? (
                        <>
                          <div className="flex items-center gap-1.5">
                            <StatusBadge status={row.sub_status} />
                            <span className="font-medium">{row.plan_name}</span>
                          </div>
                          <p className="tabular-nums text-[11px] text-slate-500">
                            {row.sub_starts_at?.slice(0, 10)} ← {row.sub_ends_at?.slice(0, 10)}
                          </p>
                        </>
                      ) : (
                        <span className="text-slate-400">بدون اشتراك مدفوع</span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-[11px] text-slate-600 dark:text-slate-400">
                      {row.teachers_names || '—'}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <Link
                        href={`/admin/students/${row.id}`}
                        className="inline-flex rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500"
                      >
                        التفاصيل (16)
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs dark:border-slate-800">
          <span className="text-slate-500">صفحة {page} من {totalPages}</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                const next = page - 1;
                setPage(next);
                fetchStudents({ page: next });
              }}
              className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40 dark:border-slate-700"
            >
              السابق
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => {
                const next = page + 1;
                setPage(next);
                fetchStudents({ page: next });
              }}
              className="rounded-lg border border-slate-200 px-3 py-1 disabled:opacity-40 dark:border-slate-700"
            >
              التالي
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
