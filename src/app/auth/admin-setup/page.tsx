'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Lock, Loader2, ShieldAlert } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export default function AdminSetupPage() {
  const [statusLoading, setStatusLoading] = useState(true);
  const [bootstrapped, setBootstrapped] = useState(false);
  const [adminEmail, setAdminEmail] = useState('ma2446965@gmail.com');

  const [setupToken, setSetupToken] = useState('');
  const [initialPassword, setInitialPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch('/api/v1/admin/bootstrap')
      .then((r) => r.json())
      .then((d) => {
        setBootstrapped(Boolean(d.bootstrapped));
        if (d.adminEmail) setAdminEmail(d.adminEmail);
      })
      .finally(() => setStatusLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/admin/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ setupToken, initialPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'فشل إتمام التهيئة');
        setSubmitting(false);
        return;
      }
      setDone(true);
    } catch {
      setError('خطأ في الاتصال');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="mx-auto mb-6 flex max-w-md items-center justify-between">
        <BrandMark />
        <ThemeToggle />
      </div>

      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        {statusLoading ? (
          <div className="flex items-center justify-center py-10 text-sm text-slate-500">
            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            جاري التحقق من حالة التهيئة...
          </div>
        ) : done ? (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">تم تهيئة حساب الإدارة العام بنجاح</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              عند تسجيل الدخول لأول مرة بحساب <span className="font-mono-code font-semibold">{adminEmail}</span>، سيُطلب منك تغيير كلمة المرور وتفعيل المصادقة متعددة العوامل (MFA).
            </p>
            <Link
              href="/auth/login"
              className="inline-flex w-full items-center justify-center rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white hover:bg-teal-700"
            >
              الانتقال لتسجيل الدخول
            </Link>
          </div>
        ) : bootstrapped ? (
          <div className="space-y-4 text-center">
            <Lock className="mx-auto h-10 w-10 text-slate-400" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">مسار التهيئة الأولية مغلق</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              حساب Super Admin (<span className="font-mono-code">{adminEmail}</span>) مهيأ بالفعل. لأسباب أمنية يُقفل مسار التهيئة تلقائياً بعد الإنشاء.
            </p>
            <Link
              href="/auth/login"
              className="inline-flex w-full items-center justify-center rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white dark:bg-slate-800"
            >
              الذهاب لتسجيل الدخول
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-amber-700 dark:text-amber-300">
              <ShieldAlert className="h-5 w-5 shrink-0" />
              <h1 className="text-lg font-bold">التهيئة الأمنية الأولية لـ Super Admin</h1>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              هذه الصفحة لمرة واحدة فقط لإنشاء حساب <span className="font-mono-code font-semibold">{adminEmail}</span> باستخدام <span className="font-mono-code">ADMIN_SETUP_TOKEN</span> من بيئة الخادم. لا تُحفظ أي كلمة مرور افتراضية في الكود.
            </p>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  رمز التهيئة الأمني (ADMIN_SETUP_TOKEN)
                </label>
                <input
                  type="password"
                  required
                  value={setupToken}
                  onChange={(e) => setSetupToken(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono-code text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  كلمة المرور الأولية (10 أحرف فأكثر)
                </label>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={initialPassword}
                  onChange={(e) => setInitialPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  تأكيد كلمة المرور
                </label>
                <input
                  type="password"
                  required
                  minLength={10}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {submitting ? 'جاري التهيئة...' : 'تفعيل حساب Super Admin'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
