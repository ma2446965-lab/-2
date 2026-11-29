'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import type { AcademicSystemItem, GradeItem, TrackItem } from '@/modules/academic/service';

export function RegisterClient({
  systems,
  grades,
  tracks,
  defaultRole = 'student',
  trialDays = 7,
}: {
  systems: AcademicSystemItem[];
  grades: GradeItem[];
  tracks: TrackItem[];
  defaultRole?: 'student' | 'teacher' | 'parent';
  trialDays?: number;
}) {
  const router = useRouter();
  const [role, setRole] = useState<'student' | 'teacher' | 'parent'>(defaultRole);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const defaultSys = systems.find((s) => s.code === 'moe_ar')?.id || systems[0]?.id || '';
  const [academicSystemId, setAcademicSystemId] = useState(defaultSys);

  const filteredGrades = useMemo(
    () => grades.filter((g) => g.academic_system_id === academicSystemId),
    [grades, academicSystemId],
  );
  const [gradeId, setGradeId] = useState<string>(
    grades.find((g) => g.academic_system_id === defaultSys && g.code === 'sec_3')?.id ||
      grades.find((g) => g.academic_system_id === defaultSys)?.id ||
      '',
  );

  const selectedGrade = filteredGrades.find((g) => g.id === gradeId);
  const availableTracks = useMemo(() => {
    if (!selectedGrade) return tracks;
    if (selectedGrade.code === 'sec_1' || !selectedGrade.requires_track) {
      return tracks.filter((t) => t.code === 'general');
    }
    if (selectedGrade.code === 'sec_2') {
      return tracks.filter((t) => t.code === 'scientific_general' || t.code === 'literary' || t.code === 'general');
    }
    return tracks.filter((t) => t.code !== 'general');
  }, [tracks, selectedGrade]);

  const [trackId, setTrackId] = useState<string>(
    tracks.find((t) => t.code === 'sci_bio')?.id || tracks[0]?.id || '',
  );

  const [isMinor, setIsMinor] = useState(true);
  const [guardianPhone, setGuardianPhone] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [relationType, setRelationType] = useState<'father' | 'mother' | 'legal_guardian'>('father');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptMinorConsent, setAcceptMinorConsent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSystemChange = (nextSysId: string) => {
    setAcademicSystemId(nextSysId);
    const nextGrades = grades.filter((g) => g.academic_system_id === nextSysId);
    const preferred = nextGrades.find((g) => g.code === 'sec_3') || nextGrades[0];
    setGradeId(preferred?.id || '');
  };

  const handleGradeChange = (nextGradeId: string) => {
    setGradeId(nextGradeId);
    const gr = grades.find((g) => g.id === nextGradeId);
    if (gr?.code === 'sec_1' || !gr?.requires_track) {
      const gen = tracks.find((t) => t.code === 'general');
      if (gen) setTrackId(gen.id);
    } else if (gr?.code === 'sec_3') {
      const bio = tracks.find((t) => t.code === 'sci_bio');
      if (bio) setTrackId(bio.id);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const fingerprint =
        typeof window !== 'undefined'
          ? `${navigator.userAgent}|${screen.width}x${screen.height}|${Intl.DateTimeFormat().resolvedOptions().timeZone}`
          : 'unknown';

      const res = await fetch('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          fullName,
          phone,
          email,
          password,
          confirmPassword,
          academicSystemId: role === 'student' ? academicSystemId : null,
          gradeId: role === 'student' ? gradeId : null,
          trackId: role === 'student' ? trackId : null,
          isMinor,
          guardianPhone,
          specialization,
          relationType,
          acceptTerms,
          acceptMinorConsent: role === 'student' && isMinor ? acceptMinorConsent : true,
          deviceFingerprint: fingerprint,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'حدث خطأ أثناء التسجيل');
        setLoading(false);
        return;
      }

      router.push(data.redirectTo || '/student/onboarding');
      router.refresh();
    } catch {
      setError('تعذر الاتصال بالخادم، حاول مرة أخرى');
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Role Tabs */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'student', label: 'طالب' },
          { id: 'teacher', label: 'مدرس' },
          { id: 'parent', label: 'ولي أمر' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setRole(tab.id as 'student' | 'teacher' | 'parent')}
            className={`rounded-lg py-2 text-sm font-semibold transition-colors ${
              role === tab.id
                ? 'bg-white text-teal-700 shadow-xs dark:bg-slate-800 dark:text-teal-300'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {role === 'student' && (
        <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/70 px-3.5 py-2.5 text-xs font-medium text-teal-800 dark:border-teal-900 dark:bg-teal-950/50 dark:text-teal-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          تحصل فوراً بعد التسجيل على معرّف طالب فريد + تجربة مجانية لمدة {trialDays} أيام بدون بطاقة.
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            الاسم بالكامل
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="مثال: يوسف أحمد محمد"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            رقم الموبايل (واتساب)
          </label>
          <input
            type="tel"
            required
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="01012345678"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-left font-mono-code text-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            البريد الإلكتروني
          </label>
          <input
            type="email"
            required
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-left text-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            كلمة المرور (8 أحرف فأكثر)
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            تأكيد كلمة المرور
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {role === 'student' && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-200">البيانات الدراسية</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">النظام التعليمي</label>
              <select
                value={academicSystemId}
                onChange={(e) => handleSystemChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {systems.map((s) => (
                  <option key={s.id} value={s.id}>{s.name_ar}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">الصف الدراسي</label>
              <select
                value={gradeId}
                onChange={(e) => handleGradeChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {filteredGrades.map((g) => (
                  <option key={g.id} value={g.id}>{g.name_ar}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-600 dark:text-slate-400">الشعبة / المسار</label>
              <select
                value={trackId}
                onChange={(e) => setTrackId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                {availableTracks.map((t) => (
                  <option key={t.id} value={t.id}>{t.name_ar}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 items-center pt-1">
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isMinor}
                onChange={(e) => setIsMinor(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-600"
              />
              عمري أقل من 18 سنة (خاضع لموافقة ولي الأمر)
            </label>
            {isMinor && (
              <input
                type="tel"
                dir="ltr"
                value={guardianPhone}
                onChange={(e) => setGuardianPhone(e.target.value)}
                placeholder="موبايل ولي الأمر (اختياري الآن: 010...)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-left font-mono-code text-xs dark:border-slate-700 dark:bg-slate-900"
              />
            )}
          </div>
        </div>
      )}

      {role === 'teacher' && (
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            التخصص الدراسي (المادة)
          </label>
          <input
            type="text"
            required
            value={specialization}
            onChange={(e) => setSpecialization(e.target.value)}
            placeholder="مثال: الفيزياء / الكيمياء / اللغة العربية"
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
      )}

      {role === 'parent' && (
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">صلة القرابة</label>
          <select
            value={relationType}
            onChange={(e) => setRelationType(e.target.value as 'father' | 'mother' | 'legal_guardian')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="father">الأب</option>
            <option value="mother">الأم</option>
            <option value="legal_guardian">ولي أمر قانوني</option>
          </select>
        </div>
      )}

      {/* PDPL Consents */}
      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            required
            checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600"
          />
          <span>
            أوافق على{' '}
            <Link href="/terms" className="font-semibold text-teal-600 hover:underline">شروط الاستخدام</Link> و{' '}
            <Link href="/privacy" className="font-semibold text-teal-600 hover:underline">سياسة الخصوصية</Link> (لا نبيع بيانات الطلاب ولا نعرض إعلانات موجهة).
          </span>
        </label>

        {role === 'student' && isMinor && (
          <label className="flex items-start gap-2.5">
            <input
              type="checkbox"
              required
              checked={acceptMinorConsent}
              onChange={(e) => setAcceptMinorConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600"
            />
            <span>
              <ShieldCheck className="ml-1 inline h-3.5 w-3.5 text-teal-600" />
              أقرّ بحصولي على موافقة ولي أمري على إنشاء الحساب وتنظيم بياناتي الدراسية طبقاً لقانون حماية البيانات المصري رقم 151 لسنة 2020 (مع حق السحب في أي وقت).
            </span>
          </label>
        )}
      </div>

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            جاري إنشاء الحساب...
          </>
        ) : (
          <>
            {role === 'student' ? `ابدأ رحلتك مجاناً لمدة ${trialDays} أيام` : 'إنشاء الحساب الآن'}
            <ArrowLeft className="h-4 w-4" />
          </>
        )}
      </button>

      <p className="text-center text-xs text-slate-600 dark:text-slate-400">
        لديك حساب بالفعل؟{' '}
        <Link href="/auth/login" className="font-semibold text-teal-600 hover:underline">
          تسجيل الدخول
        </Link>
      </p>
    </form>
  );
}
