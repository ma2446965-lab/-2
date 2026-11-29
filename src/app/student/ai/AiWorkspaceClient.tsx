'use client';

import { useState } from 'react';
import { Brain, Check, Edit3, Send, Sparkles, X } from 'lucide-react';
import type { AiDiagnosticPayload } from '@/modules/ai/engine';

interface InsightItem {
  id: string;
  insight_type: string;
  data_completeness_score: number;
  payload_json: AiDiagnosticPayload;
  explanation_ar: string;
  user_feedback: string;
  created_at: string;
}

interface ChatMsg {
  id: string;
  role: string;
  content: string;
  created_at: string;
}

export function AiWorkspaceClient({
  initialInsights,
  initialMessages,
  initialQuota,
}: {
  initialInsights: InsightItem[];
  initialMessages: ChatMsg[];
  initialQuota: { usedToday: number; dailyLimit: number; allowed: boolean; reason?: string };
}) {
  const [insights, setInsights] = useState(initialInsights);
  const [messages, setMessages] = useState(initialMessages);
  const [quota, setQuota] = useState(initialQuota);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const reload = async () => {
    const r = await fetch('/api/v1/student/ai');
    if (r.ok) {
      const d = await r.json();
      setInsights(d.insights || []);
      setMessages(d.messages || []);
      if (d.quota) setQuota(d.quota);
    }
  };

  const generateInsight = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch('/api/v1/student/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'generate_insight', insightType: 'daily_priority' }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'تعذر توليد التحليل');
      await reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const sendFeedback = async (insightId: string, decision: 'accepted' | 'modified' | 'rejected') => {
    const r = await fetch('/api/v1/student/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'feedback', insightId, decision }),
    });
    if (r.ok) await reload();
  };

  const sendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || busy) return;
    const text = prompt.trim();
    const optimisticId = `temp-${Date.now()}`;
    setPrompt('');
    setMessages((prev) => [
      ...prev,
      { id: optimisticId, role: 'user', content: text, created_at: new Date().toISOString() },
    ]);
    setBusy(true);
    setErr(null);
    try {
      const r = await fetch('/api/v1/student/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'chat', prompt: text }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'تعذر إرسال الرسالة');
      await reload();
    } catch (e) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setPrompt(text);
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Quota & Transparency Banner */}
      <div className="flex flex-col justify-between gap-4 tadrik-card min-w-0 p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Brain className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              المستشار التنظيمي الذكي (تحليل شفاف + موافقة مسبقة)
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            رصيدك اليومي: <strong className="tabular-nums">{quota.usedToday}</strong> من{' '}
            <strong className="tabular-nums">{quota.dailyLimit}</strong> تحليلات. يمكنك دائماً قبول، تعديل، أو رفض أي توصية.
          </p>
        </div>

        <button
          type="button"
          disabled={busy || !quota.allowed}
          onClick={generateInsight}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" />
          {busy ? 'جارٍ التحليل...' : 'توليد تشخيص وتوصية يومية'}
        </button>
      </div>

      {err && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
          {err}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Insights List */}
        <div className="space-y-4 lg:col-span-7">
          {insights.length === 0 ? (
            <div className="tadrik-card min-w-0 border-dashed p-6 text-center text-xs text-slate-500">
              اضغط على «توليد تشخيص وتوصية يومية» لتحليل وضعك الدراسي الحالي بأمانة ووضوح.
            </div>
          ) : (
            insights.map((ins) => (
              <div
                key={ins.id}
                className="space-y-3 tadrik-card min-w-0 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                    اكتمال البيانات: {Math.round(ins.data_completeness_score * 100)}%
                  </span>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    الحالة: {ins.user_feedback === 'pending' ? 'بانتظار قرارك' : ins.user_feedback}
                  </span>
                </div>

                <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                  {ins.explanation_ar}
                </p>

                {ins.payload_json?.actualMetrics && (
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-[11px] dark:bg-slate-950">
                    <div>
                      <span className="text-slate-400">بيانات فعلية:</span>{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {ins.payload_json.actualMetrics.verifiedExamsCount} اختبارات (متوسط{' '}
                        {ins.payload_json.actualMetrics.actualAveragePct ?? 'غير كافٍ'})
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400">تقدير استرشادي:</span>{' '}
                      <strong className="text-indigo-700 dark:text-indigo-300">
                        {ins.payload_json.aiAdvisoryEstimate.recommendedDailyFocusMins} د/يوم
                      </strong>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => sendFeedback(ins.id, 'accepted')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" />
                    قبول وتطبيق
                  </button>
                  <button
                    type="button"
                    onClick={() => sendFeedback(ins.id, 'modified')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    تعديل
                  </button>
                  <button
                    type="button"
                    onClick={() => sendFeedback(ins.id, 'rejected')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                  >
                    <X className="h-3.5 w-3.5" />
                    رفض
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* AI Study Coach Chat */}
        <div className="flex flex-col tadrik-card min-w-0 p-5 lg:col-span-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">
            اسأل مستشار تادريك الدراسي
          </h3>
          <div className="mb-3 max-h-80 min-w-0 flex-1 space-y-2.5 overflow-y-auto rounded-xl bg-slate-50 p-3 dark:bg-slate-950">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-500">
                اسألني مثلاً: «إزاي ألم الحصص المتراكمة من غير ما أضغط يومي؟» أو «أركز على إيه للأسبوع الجاي؟»
              </p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-3 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'mr-6 bg-teal-600 text-white'
                      : 'ml-6 border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {m.content}
                </div>
              ))
            )}
          </div>
          <form onSubmit={sendChat} className="flex gap-2">
            <input
              type="text"
              placeholder="اكتب سؤالك هنا..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={busy || !prompt.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
