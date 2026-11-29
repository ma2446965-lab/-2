'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import type { PlatformConfig } from '@/modules/platform/settings';

export function SettingsAdminClient({ config }: { config: PlatformConfig }) {
  const router = useRouter();
  const [brand, setBrand] = useState(config.brand);
  const [trial, setTrial] = useState(config.trial);
  const [support, setSupport] = useState(config.support);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const saveKey = async (key: 'brand' | 'trial' | 'support', value: Record<string, unknown>) => {
    setSavedMsg(null);
    const res = await fetch('/api/v1/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, value }),
    });
    if (res.ok) {
      setSavedMsg(`تم حفظ إعدادات (${key}) بنجاح وتطبيقها فوراً على المنصة.`);
      router.refresh();
    }
  };

  return (
    <div className="space-y-6">
      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          {savedMsg}
        </div>
      )}

      {/* Brand Config */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">الهوية والاسم التجاري (Brand Settings)</h2>
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div>
            <label className="mb-1 block font-semibold">اسم المنصة بالإنجليزية</label>
            <input
              type="text"
              value={brand.name_en}
              onChange={(e) => setBrand({ ...brand, name_en: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">اسم المنصة بالعربية</label>
            <input
              type="text"
              value={brand.name_ar}
              onChange={(e) => setBrand({ ...brand, name_ar: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold">الشعار النصي (Tagline AR)</label>
            <input
              type="text"
              value={brand.tagline_ar}
              onChange={(e) => setBrand({ ...brand, tagline_ar: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => saveKey('brand', brand as unknown as Record<string, unknown>)}
          className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          حفظ إعدادات الهوية
        </button>
      </div>

      {/* Trial Config */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">التجربة المجانية وحدود الاستخدام</h2>
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold">مدة التجربة (أيام)</label>
            <input
              type="number"
              min={1}
              max={60}
              value={trial.duration_days}
              onChange={(e) => setTrial({ ...trial, duration_days: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">حد استعلامات AI يومياً بالتجربة</label>
            <input
              type="number"
              value={trial.ai_daily_limit}
              onChange={(e) => setTrial({ ...trial, ai_daily_limit: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">حد ملفات PDF شهرياً بالتجربة</label>
            <input
              type="number"
              value={trial.pdf_monthly_limit}
              onChange={(e) => setTrial({ ...trial, pdf_monthly_limit: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => saveKey('trial', trial as unknown as Record<string, unknown>)}
          className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          حفظ إعدادات التجربة
        </button>
      </div>

      {/* Support & WhatsApp */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold">رقم الدعم والاشتراكات (WhatsApp)</h2>
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold">الرقم للعرض</label>
            <input
              type="text"
              dir="ltr"
              value={support.whatsapp_display}
              onChange={(e) => setSupport({ ...support, whatsapp_display: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-code dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">الرقم الدولي لرابط wa.me</label>
            <input
              type="text"
              dir="ltr"
              value={support.whatsapp_number}
              onChange={(e) => setSupport({ ...support, whatsapp_number: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono-code dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">بريد الدعم</label>
            <input
              type="email"
              dir="ltr"
              value={support.support_email}
              onChange={(e) => setSupport({ ...support, support_email: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => saveKey('support', support as unknown as Record<string, unknown>)}
          className="rounded-xl bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          حفظ إعدادات التواصل
        </button>
      </div>
    </div>
  );
}
