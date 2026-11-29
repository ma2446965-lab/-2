'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface PlanRow {
  id: string;
  code: string;
  name_ar: string;
  price_egp: number;
  duration_days: number;
  is_active: boolean;
}

interface RequestRow {
  id: string;
  request_code: string;
  student_id: string;
  plan_id: string;
  full_name_snapshot: string;
  student_code_snapshot: string;
  phone_snapshot: string;
  plan_name: string;
  plan_price: number;
  requested_duration_label: string;
  status: string;
  created_at: string;
}

interface PaymentRow {
  id: string;
  student_code: string;
  full_name: string;
  amount_egp: number;
  payment_method: string;
  status: string;
  paid_at: string;
  notes: string | null;
}

export function SubscriptionsAdminClient({
  plans,
  requests,
  payments,
}: {
  plans: PlanRow[];
  requests: RequestRow[];
  payments: PaymentRow[];
}) {
  const router = useRouter();
  const [editingPlans, setEditingPlans] = useState<Record<string, { price: number; days: number }>>(
    () => Object.fromEntries(plans.map((p) => [p.id, { price: p.price_egp, days: p.duration_days }])),
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const savePlan = async (planId: string) => {
    setBusyId(planId);
    setMsg(null);
    const val = editingPlans[planId];
    const res = await fetch('/api/v1/admin/subscriptions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'update_plan',
        planId,
        priceEgp: val.price,
        durationDays: val.days,
      }),
    });
    setBusyId(null);
    if (res.ok) {
      setMsg('تم تحديث تسعير الباقة بنجاح.');
      router.refresh();
    }
  };

  const rejectRequest = async (requestId: string) => {
    const note = window.prompt('سبب رفض طلب الاشتراك:');
    if (!note) return;
    setBusyId(requestId);
    await fetch('/api/v1/admin/subscriptions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'reject_request', requestId, adminNotes: note }),
    });
    setBusyId(null);
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          {msg}
        </div>
      )}

      {/* Plans Editor */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-base font-bold">تعديل الباقات والأسعار (EGP)</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((p) => {
            const ed = editingPlans[p.id] || { price: p.price_egp, days: p.duration_days };
            return (
              <div key={p.id} className="rounded-xl border border-slate-200 p-4 space-y-3 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">{p.name_ar}</span>
                  <span className="font-mono-code text-[11px] text-slate-400">{p.code}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="mb-1 block text-slate-500">السعر (ج.م)</label>
                    <input
                      type="number"
                      value={ed.price}
                      onChange={(e) =>
                        setEditingPlans((prev) => ({
                          ...prev,
                          [p.id]: { ...ed, price: Number(e.target.value) },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-500">المدة (يوم)</label>
                    <input
                      type="number"
                      value={ed.days}
                      onChange={(e) =>
                        setEditingPlans((prev) => ({
                          ...prev,
                          [p.id]: { ...ed, days: Number(e.target.value) },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === p.id}
                  onClick={() => savePlan(p.id)}
                  className="w-full rounded-lg bg-slate-900 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600"
                >
                  حفظ التعديل
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* WhatsApp Requests */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-base font-bold">طلبات الاشتراك عبر واتساب ({requests.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2">رقم الطلب</th>
                <th className="py-2">الطالب</th>
                <th className="py-2">الهاتف</th>
                <th className="py-2">الباقة</th>
                <th className="py-2">الحالة</th>
                <th className="py-2">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 font-mono-code font-bold">{r.request_code}</td>
                  <td className="py-2.5">
                    <p className="font-semibold">{r.full_name_snapshot}</p>
                    <p className="font-mono-code text-[11px] text-teal-600">{r.student_code_snapshot}</p>
                  </td>
                  <td className="py-2.5 font-mono-code" dir="ltr">{r.phone_snapshot}</td>
                  <td className="py-2.5">{r.plan_name} ({r.plan_price} ج.م)</td>
                  <td className="py-2.5"><StatusBadge status={r.status} /></td>
                  <td className="py-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      <Link
                        href={`/admin/students/${r.student_id}`}
                        className="rounded-lg bg-teal-600 px-2.5 py-1 font-semibold text-white hover:bg-teal-700"
                      >
                        مراجعة وتفعيل
                      </Link>
                      {r.status === 'pending_review' && (
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => rejectRequest(r.id)}
                          className="rounded-lg border border-rose-300 px-2.5 py-1 text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300"
                        >
                          رفض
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

      {/* Verified Payments Ledger */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-base font-bold">سجل المدفوعات الموثقة ({payments.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2">Student ID</th>
                <th className="py-2">الطالب</th>
                <th className="py-2">المبلغ</th>
                <th className="py-2">طريقة التحصيل</th>
                <th className="py-2">التاريخ</th>
                <th className="py-2">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.map((pay) => (
                <tr key={pay.id}>
                  <td className="py-2.5 font-mono-code font-semibold text-teal-600">{pay.student_code}</td>
                  <td className="py-2.5 font-medium">{pay.full_name}</td>
                  <td className="py-2.5 tabular-nums font-bold">{pay.amount_egp} ج.م</td>
                  <td className="py-2.5">{pay.payment_method}</td>
                  <td className="py-2.5 tabular-nums text-slate-500">{pay.paid_at.slice(0, 10)}</td>
                  <td className="py-2.5"><StatusBadge status={pay.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
