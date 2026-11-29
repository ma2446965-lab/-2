'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { BrandMark } from '@/components/ui/BrandMark';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export default function MfaSetupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [secretBase32, setSecretBase32] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [redirectTo, setRedirectTo] = useState('/admin');

  useEffect(() => {
    fetch('/api/v1/auth/mfa/setup')
      .then(async (r) => {
        if (r.status === 401) {
          router.replace('/auth/login');
          return;
        }
        if (r.status === 403) {
          router.replace('/auth/force-password-change');
          return;
        }
        const d = await r.json();
        if (d.alreadyEnabled) {
          router.replace('/auth/mfa-verify');
          return;
        }
        setQrDataUrl(d.qrDataUrl || null);
        setSecretBase32(d.secretBase32 || null);
      })
      .finally(() => setLoading(false));
  }, [router]);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/auth/mfa/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'الرمز غير صحيح');
        setSubmitting(false);
        return;
      }
      setRecoveryCodes(data.recoveryCodes || []);
      setRedirectTo(data.redirectTo || '/admin');
    } catch {
      setError('خطأ في الاتصال');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="mx-auto mb-6 flex max-w-lg items-center justify-between">
        <BrandMark />
        <ThemeToggle />
      </div>

      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="flex items-center justify-center py-10 text-sm text-slate-500">
            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            جاري تجهيز مفتاح المصادقة الثنائية...
          </div>
        ) : recoveryCodes ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">تم تفعيل المصادقة متعددة العوامل (MFA)</h1>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              احتفظ بأكواد الاسترداد التالية في مكان آمن الآن — لن تُعرض مرة أخرى، وتُستخدم للطوارئ إذا فقدت تطبيق المصادقة:
            </p>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono-code text-xs dark:border-slate-800 dark:bg-slate-950">
              {recoveryCodes.map((c) => (
                <div key={c} className="rounded bg-white px-2.5 py-1.5 text-center font-semibold dark:bg-slate-900">
                  {c}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                router.push(redirectTo);
                router.refresh();
              }}
              className="w-full rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white hover:bg-teal-700"
            >
              الدخول إلى لوحة الإدارة
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-5 w-5 text-teal-600" />
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">إعداد المصادقة الثنائية (TOTP MFA)</h1>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              امسح رمز الاستجابة السريعة باستخدام Google Authenticator أو Authy أو 1Password، ثم أدخل الرمز المكون من 6 أرقام لتفعيل حماية لوحة التحكم.
            </p>

            {qrDataUrl && (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
                <img src={qrDataUrl} alt="TOTP QR Code" className="h-44 w-44 rounded-lg bg-white p-2" />
                {secretBase32 && (
                  <div className="text-center">
                    <p className="text-[11px] text-slate-500">أو أدخل المفتاح يدوياً:</p>
                    <p className="font-mono-code mt-0.5 select-all text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {secretBase32}
                    </p>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleConfirm} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">رمز التحقق (6 أرقام)</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  inputMode="numeric"
                  maxLength={8}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123456"
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-center font-mono-code text-lg tracking-widest dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-teal-600 py-3 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {submitting ? 'جاري التفعيل...' : 'تأكيد وتفعيل المصادقة'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
