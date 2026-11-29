import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery, withTransaction } from '@/lib/db';
import { createSession, getRequestMeta } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import {
  checkRateLimit,
  generatePublicCode,
  hashPassword,
  normalizeEgyptianPhone,
  normalizeEmailForUniqueness,
  sha256Hex,
} from '@/lib/security/crypto';
import { getPlatformConfig } from '@/modules/platform/settings';

const registerSchema = z.object({
  role: z.enum(['student', 'teacher', 'parent', 'super_admin']).optional().default('student'),
  fullName: z.string().trim().min(3, 'الاسم بالكامل لازم يكون 3 حروف على الأقل').max(150),
  phone: z.string().trim().min(10, 'رقم الموبايل غير صحيح'),
  email: z.string().trim().email('البريد الإلكتروني غير صحيح').max(255),
  password: z.string().min(8, 'كلمة المرور لازم تكون 8 أحرف على الأقل').max(128),
  confirmPassword: z.string(),
  academicSystemId: z.string().uuid().optional().nullable(),
  gradeId: z.string().uuid().optional().nullable(),
  trackId: z.string().uuid().optional().nullable(),
  isMinor: z.boolean().optional().default(true),
  guardianPhone: z.string().trim().optional().nullable(),
  specialization: z.string().trim().optional().nullable(),
  relationType: z.enum(['father', 'mother', 'legal_guardian']).optional().default('legal_guardian'),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: 'يجب الموافقة على الشروط وسياسة الخصوصية' }) }),
  acceptMinorConsent: z.boolean().optional().default(false),
  deviceFingerprint: z.string().trim().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const meta = await getRequestMeta();
    const rate = checkRateLimit(`register:${meta.ipAddress}`, 12, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `محاولات تسجيل كثيرة، جرّب بعد ${rate.resetInSec} ثانية.` },
        { status: 429 },
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'بيانات التسجيل غير مكتملة' },
        { status: 400 },
      );
    }

    const data = parsed.data;

    // HARD SECURITY GUARD: Never allow creating super_admin from public registration
    if (data.role === 'super_admin') {
      await writeAuditLog({
        actorRole: 'anonymous',
        action: 'security.privilege_escalation_attempt',
        targetEntity: 'users',
        afterState: { attemptedEmail: data.email, attemptedRole: 'super_admin' },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return NextResponse.json(
        { error: 'غير مسموح بإنشاء حسابات الإدارة من صفحة التسجيل العامة.' },
        { status: 403 },
      );
    }

    if (data.password !== data.confirmPassword) {
      return NextResponse.json({ error: 'تأكيد كلمة المرور غير متطابق.' }, { status: 400 });
    }

    const phoneE164 = normalizeEgyptianPhone(data.phone);
    if (!phoneE164) {
      return NextResponse.json(
        { error: 'من فضلك أدخل رقم موبايل مصري صحيح (يبدأ بـ 010 أو 011 أو 012 أو 015).' },
        { status: 400 },
      );
    }

    let guardianPhoneE164: string | null = null;
    if (data.role === 'student' && data.isMinor) {
      if (!data.acceptMinorConsent) {
        return NextResponse.json(
          { error: 'طبقاً لقانون حماية البيانات الشخصية رقم 151 لسنة 2020، يلزم إقرار موافقة ولي الأمر للقاصر.' },
          { status: 400 },
        );
      }
      if (data.guardianPhone?.trim()) {
        guardianPhoneE164 = normalizeEgyptianPhone(data.guardianPhone);
        if (!guardianPhoneE164) {
          return NextResponse.json({ error: 'رقم موبايل ولي الأمر غير صحيح.' }, { status: 400 });
        }
      }
    }

    if (data.role === 'student' && (!data.academicSystemId || !data.gradeId)) {
      return NextResponse.json(
        { error: 'اختيار الصف الدراسي والنظام التعليمي مطلوب لإنشاء حساب الطالب.' },
        { status: 400 },
      );
    }

    const normalizedEmail = normalizeEmailForUniqueness(data.email);
    const emailLower = data.email.trim().toLowerCase();

    const dupCheck = await dbQuery<{ email: string; phone_e164: string }>(
      `SELECT email, phone_e164 FROM public.users
       WHERE normalized_email = $1 OR lower(email) = $2 OR phone_e164 = $3 LIMIT 1`,
      [normalizedEmail, emailLower, phoneE164],
    );
    if (dupCheck.rows[0]) {
      return NextResponse.json(
        { error: 'البريد الإلكتروني أو رقم الهاتف مسجل مسبقاً في المنصة.' },
        { status: 409 },
      );
    }

    const cfg = await getPlatformConfig();
    const passwordHash = await hashPassword(data.password);

    // Anti-trial-abuse fingerprint check
    const fpHash = data.deviceFingerprint
      ? sha256Hex(data.deviceFingerprint)
      : sha256Hex(`${meta.ipAddress}:${meta.userAgent}`);

    const fpCountRes = await dbQuery<{ c: number }>(
      `SELECT count(*)::int AS c FROM public.device_fingerprints
       WHERE fingerprint_hash = $1 AND created_at > now() - interval '30 days'`,
      [fpHash],
    );
    const isTrialEligible = (fpCountRes.rows[0]?.c ?? 0) < 3 && cfg.trial.enabled;

    const result = await withTransaction(async (tx) => {
      const roleRes = await tx.query<{ id: string }>(
        'SELECT id FROM public.roles WHERE code = $1 LIMIT 1',
        [data.role],
      );
      const roleId = roleRes.rows[0]?.id;
      if (!roleId) throw new Error('دور المستخدم غير مهيأ في النظام');

      const userIns = await tx.query<{ id: string }>(
        `INSERT INTO public.users (
          email, normalized_email, phone_e164, password_hash, full_name,
          account_status, last_login_at
        )
        VALUES ($1, $2, $3, $4, $5, 'active', now())
        RETURNING id`,
        [emailLower, normalizedEmail, phoneE164, passwordHash, data.fullName],
      );
      const userId = userIns.rows[0].id;

      await tx.query('INSERT INTO public.user_roles (user_id, role_id) VALUES ($1, $2)', [
        userId,
        roleId,
      ]);
      await tx.query('INSERT INTO public.user_settings (user_id) VALUES ($1)', [userId]);
      await tx.query('INSERT INTO public.notification_preferences (user_id) VALUES ($1)', [userId]);
      await tx.query(
        `INSERT INTO public.device_fingerprints (user_id, fingerprint_hash, ip_prefix, risk_score)
         VALUES ($1, $2, $3, $4)`,
        [userId, fpHash, meta.ipAddress.slice(0, 24), isTrialEligible ? 0 : 75],
      );

      // PDPL Consent records
      await tx.query(
        `INSERT INTO public.consent_records (
          subject_user_id, consent_type, status, granted_at, expires_at, ip_address
        )
        VALUES ($1, 'platform_terms', 'granted', now(), now() + interval '365 days', $2)`,
        [userId, meta.ipAddress],
      );

      let redirectTo = '/student/onboarding';
      let studentCode: string | null = null;

      if (data.role === 'student') {
        const yearRes = await tx.query<{ id: string }>(
          'SELECT id FROM public.academic_years WHERE is_current = true LIMIT 1',
        );
        const yearId = yearRes.rows[0]?.id ?? null;

        studentCode = generatePublicCode('ST', 5);
        const trialDays = cfg.trial.duration_days || 7;
        const trialStatus = isTrialEligible ? 'active' : 'ineligible';
        const trialStartsAt = isTrialEligible ? new Date().toISOString() : null;
        const trialEndsAt = isTrialEligible
          ? new Date(Date.now() + trialDays * 86400000).toISOString()
          : null;

        await tx.query(
          `INSERT INTO public.student_profiles (
            user_id, student_code, full_name, is_minor, guardian_contact_phone,
            guardian_consent_status, academic_system_id, academic_year_id,
            grade_id, track_id, trial_status, trial_starts_at, trial_ends_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::timestamptz, $13::timestamptz)`,
          [
            userId,
            studentCode,
            data.fullName,
            data.isMinor,
            guardianPhoneE164,
            data.isMinor ? (guardianPhoneE164 ? 'pending' : 'verified') : 'not_required',
            data.academicSystemId || null,
            yearId,
            data.gradeId || null,
            data.trackId || null,
            trialStatus,
            trialStartsAt,
            trialEndsAt,
          ],
        );

        if (data.isMinor) {
          await tx.query(
            `INSERT INTO public.consent_records (
              subject_user_id, guardian_contact, consent_type, status, granted_at, expires_at, ip_address
            )
            VALUES ($1, $2, 'minor_data_processing', 'granted', now(), now() + interval '365 days', $3)`,
            [userId, guardianPhoneE164 || 'إقرار مباشر أثناء التسجيل', meta.ipAddress],
          );
        }

        await tx.query(
          `INSERT INTO public.notifications (user_id, type, channel, title, body, action_url)
           VALUES ($1, 'trial_started', 'in_app', $2, $3, '/student/onboarding')`,
          [
            userId,
            `أهلاً بك في ${cfg.brand.name_ar} 🎓`,
            isTrialEligible
              ? `تم تفعيل تجربتك المجانية لمدة ${trialDays} أيام! معرّف الطالب الخاص بك هو ${studentCode}.`
              : `تم إنشاء حسابك بنجاح (${studentCode}). يمكنك تفعيل الاشتراك للاستمتاع بكل المميزات.`,
          ],
        );
      } else if (data.role === 'teacher') {
        const teacherCode = generatePublicCode('TCH', 5);
        await tx.query(
          `INSERT INTO public.teacher_profiles (user_id, teacher_code, full_name, specialization, approval_status)
           VALUES ($1, $2, $3, $4, 'pending')`,
          [userId, teacherCode, data.fullName, data.specialization?.trim() || 'مادة عامة'],
        );
        redirectTo = '/teacher';
      } else if (data.role === 'parent') {
        await tx.query(
          `INSERT INTO public.parent_profiles (user_id, full_name, relation_type)
           VALUES ($1, $2, $3)`,
          [userId, data.fullName, data.relationType],
        );
        redirectTo = '/parent';
      }

      await writeAuditLog(
        {
          actorUserId: userId,
          actorRole: data.role,
          action: `auth.register.${data.role}`,
          targetEntity: 'users',
          targetId: userId,
          afterState: { studentCode, trialEligible: isTrialEligible },
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        },
        tx,
      );

      return { userId, studentCode, redirectTo };
    });

    await createSession({
      userId: result.userId,
      mfaVerified: true,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      isHttps: meta.isHttps,
    });

    return NextResponse.json(
      {
        ok: true,
        studentCode: result.studentCode,
        redirectTo: result.redirectTo,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
