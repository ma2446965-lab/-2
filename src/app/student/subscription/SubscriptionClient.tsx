'use client';

import { useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, MessageCircle } from 'lucide-react';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface PlanRow {
  id: string;
  code: string;
  name_ar: string;
  price_egp: number;
  duration_days: number;
  description_ar: string | null;
}

interface RequestRow {
  id: string;
  request_code: string;
  plan_name: string;
  requested_duration_label: string;
  status: string;
  created_at: string;
  admin_notes: string | null;
}

export function SubscriptionClient({
  studentCode,
  fullName,
  phone,
  email,
  gradeName,
  systemName,
  plans,
  initialRequests,
  supportPhoneDisplay,
}: {
  studentCode: string;
  fullName: string;
  phone: string;
  email: string;
  gradeName: string;
  systemName: string;
  plans: PlanRow[];
  initialRequests: RequestRow[];
  supportPhoneDisplay: string;
}) {
  const defaultPlan = plans.find((p) => p.code === 'monthly') || plans[0];
  const [selectedPlanId, setSelectedPlanId] = useState(defaultPlan?.id || '');
  const [durationLabel, setDurationLabel] = useState(
    defaultPlan ? `${defaultPlan.duration_days} يوم (${defaultPlan.price_egp} ج.م)` : '30 يوم',
  );
  const [contactMethod, setContactMethod] = useState<'whatsapp' | 'phone' | 'email'>('whatsapp');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    requestCode: string;
    whatsappUrl: string;
    whatsappMessage: string;
  } | null>(null);
  const [requests, setRequests] = useState<RequestRow[]>(initialRequests);

  const handlePlanChange = (id: string) => {
    setSelectedPlanId(id);
    const p = plans.find((x) => x.id === id);
    if (p) setDurationLabel(`${p.duration_days} يوم (${p.price_egp} ج.م)`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/v1/student/subscription-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentCode,
          planId: selectedPlanId,
          requestedDurationLabel: durationLabel,
          preferredContactMethod: contactMethod,
          studentNotes: notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'تعذر تسجيل الطلب');
        setLoading(false);
        return;
      }

      setCreatedResult({
        requestCode: data.requestCode,
        whatsappUrl: data.whatsappUrl,
        whatsappMessage: data.whatsappMessage,
      });

      const planObj = plans.find((p) => p.id === selectedPlanId);
      setRequests((prev) => [
        {
          id: data.requestId,
          request_code: data.requestCode,
          plan_name: planObj?.name_ar || 'باقة',
          requested_duration_label: durationLabel,
          status: 'pending_review',
          created_at: new Date().toISOString(),
          admin_notes: null,
        },
        ...prev,
      ]);
    } catch {
      setError('تعذر الاتصال بالخادم');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {createdResult && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-6 space-y-4 dark:border-emerald-800 dark:bg-emerald-950/30">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
                تم تسجيل طلب الاشتراك بنجاح ({createdResult.requestCode})
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                حفظنا طلبك بالفعل في حسابك بحالة <strong>قيد المراجعة</strong>. اضغط الآن على الزر التالي لفتح واتساب وإرسال رسالة الطلب الجاهزة للإدارة ({supportPhoneDisplay}):
              </p>
            </div>
          </div>

          <pre className="whitespace-pre-wrap rounded-xl border border-emerald-200 bg-white p-4 text-xs leading-relaxed text-slate-700 dark:border-emerald-900 dark:bg-slate-900 dark:text-slate-200">
            {createdResult.whatsappMessage}
          </pre>

          <a
            href={createdResult.whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" />
            إرسال رسالة الطلب على واتساب الآن ({supportPhoneDisplay})
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">طلب تفعيل اشتراك جديد</h2>
          <p className="text-xs text-slate-500">
            المرحلة الأولى تعتمد على تأكيد الطلب عبر واتساب ({supportPhoneDisplay}) وتفعيله من الإدارة فوراً.
          </p>
        </div>

        {/* Auto-filled Student Snapshot */}
        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950">
          <div>
            <span className="text-slate-500">الاسم:</span>{' '}
            <strong className="text-slate-900 dark:text-slate-100">{fullName}</strong>
          </div>
          <div>
            <span className="text-slate-500">Student ID:</span>{' '}
            <strong className="font-mono-code text-teal-700 dark:text-teal-300">{studentCode}</strong>
          </div>
          <div>
            <span className="text-slate-500">الصف / النظام:</span>{' '}
            <strong className="text-slate-900 dark:text-slate-100">{gradeName} — {systemName}</strong>
          </div>
          <div>
            <span className="text-slate-500">الموبايل:</span>{' '}
            <strong className="font-mono-code text-slate-900 dark:text-slate-100" dir="ltr">{phone}</strong>
          </div>
          <div className="sm:col-span-2">
            <span className="text-slate-500">البريد:</span>{' '}
            <strong className="text-slate-900 dark:text-slate-100" dir="ltr">{email}</strong>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">اختر الباقة</label>
          <div className="grid gap-3 sm:grid-cols-3">
            {plans.map((p) => {
              const active = p.id === selectedPlanId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePlanChange(p.id)}
                  className={`rounded-xl border p-4 text-right transition-all ${
                    active
                      ? 'border-teal-500 bg-teal-50/50 ring-2 ring-teal-500/20 dark:border-teal-500 dark:bg-teal-950/30'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
                  }`}
                >
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{p.name_ar}</p>
                  <p className="tabular-nums mt-1 text-xl font-bold text-teal-600 dark:text-teal-400">
                    {p.price_egp} ج.م
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">{p.duration_days} يوم</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold">المدة المطلوبة</label>
            <input
              type="text"
              required
              value={durationLabel}
              onChange={(e) => setDurationLabel(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">طريقة التواصل المفضلة</label>
            <select
              value={contactMethod}
              onChange={(e) => setContactMethod(e.target.value as 'whatsapp' | 'phone' | 'email')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="whatsapp">واتساب (الأسرع)</option>
              <option value="phone">مكالمة هاتفية</option>
              <option value="email">البريد الإلكتروني</option>
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold">ملاحظات اختيارية (مثل: طريقة التحويل فودافون كاش / انستاباي)</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="مثال: تم التحويل عبر InstaPay أو مستعد للدفع عند الرد..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 py-3.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
          تسجيل الطلب وتجهيز رسالة واتساب
        </button>
      </form>

      {/* Previous Requests */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 text-base font-bold text-slate-900 dark:text-slate-100">سجل طلبات الاشتراك</h3>
        {requests.length === 0 ? (
          <p className="text-xs text-slate-500">لم ترسل أي طلبات اشتراك بعد.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="py-2 font-semibold">رقم الطلب</th>
                  <th className="py-2 font-semibold">الباقة</th>
                  <th className="py-2 font-semibold">المدة</th>
                  <th className="py-2 font-semibold">التاريخ</th>
                  <th className="py-2 font-semibold">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 font-mono-code font-semibold">{r.request_code}</td>
                    <td className="py-2.5">{r.plan_name}</td>
                    <td className="py-2.5">{r.requested_duration_label}</td>
                    <td className="py-2.5 tabular-nums text-slate-500">{r.created_at.slice(0, 10)}</td>
                    <td className="py-2.5"><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
