'use client';

import { useState } from 'react';
import { Check, Copy, ShieldCheck } from 'lucide-react';

export function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="font-mono-code inline-flex items-center gap-1.5 rounded-full border border-teal-200/90 bg-teal-50/70 px-3 py-1 text-xs font-bold text-teal-700 transition hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-950/60 dark:text-teal-300"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
      {code}
    </button>
  );
}

export function ConsentManagerClient({
  initialMap,
}: {
  initialMap: Record<string, string>;
}) {
  const [state, setState] = useState(initialMap);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const items: { key: 'ai_analysis' | 'teacher_data_sharing' | 'parent_portal_link' | 'marketing_comms'; label: string; desc: string }[] = [
    { key: 'ai_analysis', label: 'تحليلات الذكاء الدراسي التوجيهية', desc: 'تقدير الأولويات واقتراح خطط المذاكرة (يمكنك تعديل أو رفض أي اقتراح).' },
    { key: 'teacher_data_sharing', label: 'مشاركة الدرجات مع مجموعات مدرسي المنضَم إليهم', desc: 'يسمح للمدرس برؤية تقدمك في مادته فقط بعد انضمامك لمجموعته.' },
    { key: 'parent_portal_link', label: 'ملخص ولي الأمر', desc: 'مشاركة مؤشرات الانتظام الأسبوعي مع ولي الأمر الموثق.' },
    { key: 'marketing_comms', label: 'رسائل التحديثات والمميزات الجديدة', desc: 'إشعارات المميزات الجديدة من المنصة فقط — لا نرسل إعلانات طرف ثالث.' },
  ];

  const toggle = async (key: 'ai_analysis' | 'teacher_data_sharing' | 'parent_portal_link' | 'marketing_comms') => {
    const nextStatus = state[key] === 'granted' ? 'withdrawn' : 'granted';
    setSavingKey(key);
    try {
      const res = await fetch('/api/v1/student/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consentAction: { consentType: key, status: nextStatus } }),
      });
      if (res.ok) {
        setState((prev) => ({ ...prev, [key]: nextStatus }));
      }
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-teal-600" />
        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
          تفضيلات الخصوصية والموافقات (قانون 151 لسنة 2020)
        </h3>
      </div>
      <div className="space-y-3">
        {items.map((item) => {
          const active = state[item.key] === 'granted';
          return (
            <div
              key={item.key}
              className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
            >
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{item.label}</p>
                <p className="text-[11px] text-slate-500">{item.desc}</p>
              </div>
              <button
                type="button"
                disabled={savingKey === item.key}
                onClick={() => toggle(item.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                }`}
              >
                {savingKey === item.key ? '...' : active ? 'مفعّل (اضغط للسحب)' : 'غير مفعّل'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
