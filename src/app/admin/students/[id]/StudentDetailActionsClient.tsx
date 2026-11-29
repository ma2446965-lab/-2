'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  KeyRound,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

interface PlanOption {
  id: string;
  name_ar: string;
  price_egp: number;
  duration_days: number;
}

interface PendingReqOption {
  id: string;
  request_code: string;
  plan_id: string;
  plan_name: string;
}

export function StudentDetailActionsClient({
  studentId,
  studentCode,
  accountStatus,
  hasActiveSub,
  activeSubEndsAt,
  plans,
  pendingRequests,
}: {
  studentId: string;
  studentCode: string;
  accountStatus: string;
  hasActiveSub: boolean;
  activeSubEndsAt: string | null;
  plans: PlanOption[];
  pendingRequests: PendingReqOption[];
}) {
  const router = useRouter();
  const [modal, setModal] = useState<
    null | 'activate' | 'extend' | 'change_plan' | 'cancel' | 'suspend' | 'reset_pw'
  >(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string; resetLink?: string } | null>(null);

  const defaultPlan = plans[0];
  const todayStr = new Date().toISOString().slice(0, 10);
  const addDaysStr = (days: number) =>
    new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

  const [planId, setPlanId] = useState(defaultPlan?.id || '');
  const [requestId, setRequestId] = useState(pendingRequests[0]?.id || '');
  const [startsAt, setStartsAt] = useState(todayStr);
  const [endsAt, setEndsAt] = useState(addDaysStr(defaultPlan?.duration_days || 30));
  const [amountEgp, setAmountEgp] = useState(defaultPlan?.price_egp || 200);
  const [paymentMethod, setPaymentMethod] = useState('whatsapp_manual');
  const [adminNotes, setAdminNotes] = useState('');
  const [confirmOverride, setConfirmOverride] = useState(false);

  const [extraDays, setExtraDays] = useState(30);
  const [reason, setReason] = useState('');

  const handlePlanSelect = (id: string) => {
    setPlanId(id);
    const p = plans.find((x) => x.id === id);
    if (p) {
      setAmountEgp(p.price_egp);
      setEndsAt(addDaysStr(p.duration_days));
    }
  };

  const runAction = async (payload: Record<string, unknown>) => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/v1/admin/students/${studentId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', msg: data.error || 'تعذر تنفيذ الإجراء' });
        setLoading(false);
        return;
      }

      if (payload.action === 'reset_password' && data.resetUrl) {
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        setFeedback({
          type: 'ok',
          msg: `تم توليد رابط إعادة التعيين الآمن (صالح لمدة 60 دقيقة):`,
          resetLink: `${origin}${data.resetUrl}`,
        });
      } else {
        setFeedback({ type: 'ok', msg: 'تم تنفيذ الإجراء وتحديث السجل بنجاح.' });
        setModal(null);
      }
      router.refresh();
    } catch {
      setFeedback({ type: 'err', msg: 'تعذر الاتصال بالخادم' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Action Buttons Bar */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            setConfirmOverride(false);
            setModal('activate');
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          تفعيل اشتراك جديد
        </button>

        {hasActiveSub && (
          <>
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setModal('extend');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              تمديد الاشتراك الحالي
            </button>
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setModal('change_plan');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
            >
              تغيير الباقة
            </button>
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setModal('cancel');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
            >
              <XCircle className="h-3.5 w-3.5" />
              إلغاء الاشتراك
            </button>
          </>
        )}

        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            setModal('suspend');
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
        >
          {accountStatus === 'suspended' ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5" />
              إعادة تفعيل الحساب
            </>
          ) : (
            <>
              <Ban className="h-3.5 w-3.5" />
              إيقاف الحساب مؤقتاً
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setFeedback(null);
            setModal('reset_pw');
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
        >
          <KeyRound className="h-3.5 w-3.5" />
          رابط إعادة تعيين كلمة المرور
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            feedback.type === 'ok'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
              : 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {feedback.type === 'ok' && <CheckCircle2 className="h-4 w-4" />}
            <span>{feedback.msg}</span>
          </div>
          {feedback.resetLink && (
            <p className="font-mono-code mt-2 select-all break-all rounded-lg bg-white p-2 text-[11px] text-slate-900 dark:bg-slate-900 dark:text-slate-100">
              {feedback.resetLink}
            </p>
          )}
        </div>
      )}

      {/* Modal Overlay */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            {modal === 'activate' && (
              <div className="space-y-4">
                <h3 className="text-lg font-bold">تفعيل اشتراك يدوي — {studentCode}</h3>

                {hasActiveSub && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                    <div className="flex items-center gap-2 font-bold">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      تنبيه منع التفعيل المزدوج (Double-Activation Guard)
                    </div>
                    <p className="mt-1">
                      الطالب لديه اشتراك نشط بالفعل ينتهي في{' '}
                      <span className="font-mono-code font-bold">{activeSubEndsAt?.slice(0, 10)}</span>. يُفضل استخدام «تمديد الاشتراك الحالي» بدلاً من التفعيل المزدوج.
                    </p>
                    <label className="mt-2 flex items-center gap-2 font-semibold">
                      <input
                        type="checkbox"
                        checked={confirmOverride}
                        onChange={(e) => setConfirmOverride(e.target.checked)}
                      />
                      أؤكد أنني أريد استبدال الاشتراك النشط باشتراك جديد
                    </label>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div>
                    <label className="mb-1 block font-semibold">الباقة</label>
                    <select
                      value={planId}
                      onChange={(e) => handlePlanSelect(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name_ar} ({p.price_egp} ج.م)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold">ربط بطلب معلق (اختياري)</label>
                    <select
                      value={requestId}
                      onChange={(e) => setRequestId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="">بدون ربط بطلب</option>
                      {pendingRequests.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.request_code} — {r.plan_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold">تاريخ البداية</label>
                    <input
                      type="date"
                      value={startsAt}
                      onChange={(e) => setStartsAt(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold">تاريخ الانتهاء</label>
                    <input
                      type="date"
                      value={endsAt}
                      onChange={(e) => setEndsAt(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold">المبلغ المدفوع (ج.م)</label>
                    <input
                      type="number"
                      min={0}
                      value={amountEgp}
                      onChange={(e) => setAmountEgp(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold">طريقة الدفع</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    >
                      <option value="whatsapp_manual">واتساب / تأكيد يدوي</option>
                      <option value="vodafone_cash">فودافون كاش</option>
                      <option value="instapay">InstaPay</option>
                      <option value="bank_transfer">تحويل بنكي</option>
                      <option value="cash">نقداً</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">ملاحظات الإدارة</label>
                  <input
                    type="text"
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="رقم مرجع التحويل أو ملاحظة..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModal(null)}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold"
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    disabled={loading || (hasActiveSub && !confirmOverride)}
                    onClick={() =>
                      runAction({
                        action: 'activate_subscription',
                        requestId: requestId || null,
                        planId,
                        startsAt: new Date(startsAt).toISOString(),
                        endsAt: new Date(endsAt).toISOString(),
                        amountEgp,
                        paymentMethod,
                        adminNotes,
                        confirmDuplicateOverride: confirmOverride,
                      })
                    }
                    className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    {loading ? 'جاري التفعيل...' : 'تأكيد وتفعيل الاشتراك'}
                  </button>
                </div>
              </div>
            )}

            {modal === 'extend' && (
              <div className="space-y-4">
                <h3 className="text-lg font-bold">تمديد الاشتراك الحالي — {studentCode}</h3>
                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div>
                    <label className="mb-1 block font-semibold">عدد الأيام الإضافية</label>
                    <input
                      type="number"
                      min={1}
                      max={730}
                      value={extraDays}
                      onChange={(e) => setExtraDays(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-semibold">المبلغ الإضافي (اختياري ج.م)</label>
                    <input
                      type="number"
                      min={0}
                      value={amountEgp}
                      onChange={(e) => setAmountEgp(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  placeholder="سبب أو ملاحظة التمديد..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setModal(null)} className="rounded-xl border px-4 py-2 text-xs">إلغاء</button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      runAction({
                        action: 'extend_subscription',
                        extraDays,
                        amountEgp,
                        paymentMethod,
                        notes: adminNotes,
                      })
                    }
                    className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    تأكيد التمديد
                  </button>
                </div>
              </div>
            )}

            {modal === 'change_plan' && (
              <div className="space-y-4">
                <h3 className="text-lg font-bold">تغيير الباقة الحالية</h3>
                <select
                  value={planId}
                  onChange={(e) => setPlanId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name_ar} ({p.price_egp} ج.م)
                    </option>
                  ))}
                </select>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setModal(null)} className="rounded-xl border px-4 py-2 text-xs">إلغاء</button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => runAction({ action: 'change_plan', newPlanId: planId, notes: adminNotes })}
                    className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    تغيير الباقة
                  </button>
                </div>
              </div>
            )}

            {modal === 'cancel' && (
              <div className="space-y-4">
                <h3 className="text-lg font-bold text-rose-600">تأكيد إلغاء الاشتراك النشط</h3>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="اكتب سبب الإلغاء (إجباري للتدقيق)..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setModal(null)} className="rounded-xl border px-4 py-2 text-xs">تراجع</button>
                  <button
                    type="button"
                    disabled={loading || reason.trim().length < 3}
                    onClick={() => runAction({ action: 'cancel_subscription', reason })}
                    className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    إلغاء الاشتراك
                  </button>
                </div>
              </div>
            )}

            {modal === 'suspend' && (
              <div className="space-y-4">
                <h3 className="text-lg font-bold">
                  {accountStatus === 'suspended' ? 'إعادة تفعيل الحساب' : 'إيقاف الحساب مؤقتاً'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {accountStatus === 'suspended'
                    ? 'سيستعيد الطالب قدرته على تسجيل الدخول فوراً.'
                    : 'سيتم إغلاق كل الجلسات النشطة ومنع الطالب من تسجيل الدخول مؤقتاً.'}
                </p>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="السبب (يُسجَّل في Audit Log)..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setModal(null)} className="rounded-xl border px-4 py-2 text-xs">إلغاء</button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      runAction({
                        action: accountStatus === 'suspended' ? 'reactivate_account' : 'suspend_account',
                        reason,
                      })
                    }
                    className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    تأكيد
                  </button>
                </div>
              </div>
            )}

            {modal === 'reset_pw' && (
              <div className="space-y-4">
                <h3 className="text-lg font-bold">توليد رابط آمن لإعادة تعيين كلمة المرور</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  لأمان الطالب، لا يطّلع المشرف على كلمة المرور الحالية ولا يضع كلمة مرور مكشوفة — يُنشأ رابط مؤقت صالح لساعة واحدة لتسليمه للطالب.
                </p>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setModal(null)} className="rounded-xl border px-4 py-2 text-xs">إغلاق</button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => runAction({ action: 'reset_password' })}
                    className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    توليد الرابط الآمن الآن
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
