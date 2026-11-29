import { getOrSetCached } from '@/lib/cache';
import { dbQuery, withTransaction } from '@/lib/db';
import { writeAuditLog } from '@/lib/security/audit';
import { generateOpaqueToken, generatePublicCode, sha256Hex, toWhatsAppDigits } from '@/lib/security/crypto';
import { getPlatformConfig } from '@/modules/platform/settings';

export interface EffectiveEntitlement {
  accountStatus: string;
  trialStatus: string;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  trialDaysRemaining: number;
  subscriptionStatus: string;
  activePlanName: string | null;
  subscriptionStartsAt: string | null;
  subscriptionEndsAt: string | null;
  subscriptionDaysRemaining: number;
  latestRequestStatus: string;
  latestRequestCode: string | null;
  paymentStatus: string;
  effectiveAccessLabel: string;
  hasWorkspaceAccess: boolean;
}

export async function getSubscriptionPlans(includeInactive = false) {
  return getOrSetCached(`plans:${includeInactive ? 'all' : 'active'}`, 120_000, async () => {
    const res = await dbQuery<{
      id: string;
      code: string;
      name_ar: string;
      name_en: string;
      billing_cycle: string;
      duration_days: number;
      price_egp: number;
      description_ar: string | null;
      features_json: string[];
      quotas_json: Record<string, number>;
      is_active: boolean;
      is_featured: boolean;
      sort_order: number;
    }>(
      `SELECT id, code, name_ar, name_en, billing_cycle, duration_days,
              price_egp::float8, description_ar, features_json, quotas_json,
              is_active, is_featured, sort_order
       FROM public.subscription_plans
       ${includeInactive ? '' : 'WHERE is_active = true'}
       ORDER BY sort_order, price_egp`,
    );
    return res.rows;
  });
}

export async function getStudentEffectiveEntitlement(studentId: string): Promise<EffectiveEntitlement> {
  const res = await dbQuery<{
    account_status: string;
    trial_status: string;
    trial_starts_at: string | null;
    trial_ends_at: string | null;
    sub_status: string | null;
    sub_starts_at: string | null;
    sub_ends_at: string | null;
    plan_name: string | null;
    req_status: string | null;
    req_code: string | null;
    pay_status: string | null;
  }>(
    `SELECT
      u.account_status,
      sp.trial_status,
      sp.trial_starts_at::text,
      sp.trial_ends_at::text,
      sub.status AS sub_status,
      sub.starts_at::text AS sub_starts_at,
      sub.ends_at::text AS sub_ends_at,
      pl.name_ar AS plan_name,
      sr.status AS req_status,
      sr.request_code AS req_code,
      pay.status AS pay_status
     FROM public.student_profiles sp
     JOIN public.users u ON u.id = sp.user_id
     LEFT JOIN LATERAL (
       SELECT s.status, s.starts_at, s.ends_at, s.plan_id
       FROM public.subscriptions s
       WHERE s.student_id = sp.id
       ORDER BY (s.status = 'active') DESC, s.ends_at DESC
       LIMIT 1
     ) sub ON true
     LEFT JOIN public.subscription_plans pl ON pl.id = sub.plan_id
     LEFT JOIN LATERAL (
       SELECT r.status, r.request_code
       FROM public.subscription_requests r
       WHERE r.student_id = sp.id
       ORDER BY r.created_at DESC
       LIMIT 1
     ) sr ON true
     LEFT JOIN LATERAL (
       SELECT p.status
       FROM public.payments p
       WHERE p.student_id = sp.id
       ORDER BY p.paid_at DESC
       LIMIT 1
     ) pay ON true
     WHERE sp.id = $1
     LIMIT 1`,
    [studentId],
  );

  const row = res.rows[0];
  if (!row) {
    throw new Error('Student profile not found');
  }

  const now = Date.now();
  const trialEndMs = row.trial_ends_at ? new Date(row.trial_ends_at).getTime() : 0;
  const trialDaysRemaining =
    row.trial_status === 'active' && trialEndMs > now
      ? Math.max(1, Math.ceil((trialEndMs - now) / 86400000))
      : 0;

  let effectiveTrialStatus = row.trial_status;
  if (effectiveTrialStatus === 'active' && trialEndMs <= now) {
    effectiveTrialStatus = 'expired';
  }

  const subEndMs = row.sub_ends_at ? new Date(row.sub_ends_at).getTime() : 0;
  const subscriptionDaysRemaining =
    row.sub_status === 'active' && subEndMs > now
      ? Math.max(1, Math.ceil((subEndMs - now) / 86400000))
      : 0;

  let effectiveSubStatus = row.sub_status || 'none';
  if (effectiveSubStatus === 'active' && subEndMs <= now) {
    effectiveSubStatus = 'expired';
  }

  const isSuspended = row.account_status === 'suspended';
  const hasPaidActive = effectiveSubStatus === 'active' && subscriptionDaysRemaining > 0;
  const hasTrialActive = effectiveTrialStatus === 'active' && trialDaysRemaining > 0;
  const hasWorkspaceAccess = !isSuspended && (hasPaidActive || hasTrialActive);

  let effectiveAccessLabel = 'يلزم تفعيل الاشتراك';
  if (isSuspended) effectiveAccessLabel = 'الحساب موقوف إدارياً';
  else if (hasPaidActive) effectiveAccessLabel = `اشتراك نشط (${row.plan_name || 'باقة مدفوعة'})`;
  else if (hasTrialActive && row.req_status === 'pending_review')
    effectiveAccessLabel = `تجربة مجانية (${trialDaysRemaining} يوم) • طلب اشتراك قيد المراجعة`;
  else if (hasTrialActive) effectiveAccessLabel = `تجربة مجانية (متبقي ${trialDaysRemaining} يوم)`;
  else if (row.req_status === 'pending_review') effectiveAccessLabel = 'في انتظار مراجعة وتفعيل الاشتراك';
  else if (effectiveSubStatus === 'cancelled') effectiveAccessLabel = 'اشتراك ملغي';
  else if (effectiveSubStatus === 'expired' || effectiveTrialStatus === 'expired')
    effectiveAccessLabel = 'منتهي — يتطلب تجديد';

  return {
    accountStatus: row.account_status,
    trialStatus: effectiveTrialStatus,
    trialStartsAt: row.trial_starts_at,
    trialEndsAt: row.trial_ends_at,
    trialDaysRemaining,
    subscriptionStatus: effectiveSubStatus,
    activePlanName: row.plan_name,
    subscriptionStartsAt: row.sub_starts_at,
    subscriptionEndsAt: row.sub_ends_at,
    subscriptionDaysRemaining,
    latestRequestStatus: row.req_status || 'none',
    latestRequestCode: row.req_code,
    paymentStatus: row.pay_status || 'none',
    effectiveAccessLabel,
    hasWorkspaceAccess,
  };
}

export async function createWhatsAppSubscriptionRequest(params: {
  userId: string;
  studentId: string;
  studentCodeInput: string;
  planId: string;
  requestedDurationLabel: string;
  preferredContactMethod: string;
  studentNotes?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const cfg = await getPlatformConfig();

  return withTransaction(async (tx) => {
    const stuRes = await tx.query<{
      id: string;
      student_code: string;
      full_name: string;
      phone_e164: string;
      email: string;
      grade_name: string | null;
      system_name: string | null;
    }>(
      `SELECT sp.id, sp.student_code, sp.full_name, u.phone_e164, u.email,
              gr.name_ar AS grade_name, asys.name_ar AS system_name
       FROM public.student_profiles sp
       JOIN public.users u ON u.id = sp.user_id
       LEFT JOIN public.grades gr ON gr.id = sp.grade_id
       LEFT JOIN public.academic_systems asys ON asys.id = sp.academic_system_id
       WHERE sp.id = $1 AND sp.user_id = $2
       LIMIT 1`,
      [params.studentId, params.userId],
    );

    const stu = stuRes.rows[0];
    if (!stu) throw new Error('حساب الطالب غير موجود');
    if (stu.student_code.toUpperCase() !== params.studentCodeInput.trim().toUpperCase()) {
      throw new Error('معرّف الطالب (Student ID) لا يطابق الحساب المسجل حالياً');
    }

    const planRes = await tx.query<{ id: string; name_ar: string; duration_days: number; price_egp: number }>(
      'SELECT id, name_ar, duration_days, price_egp::float8 FROM public.subscription_plans WHERE id = $1 AND is_active = true',
      [params.planId],
    );
    const plan = planRes.rows[0];
    if (!plan) throw new Error('الباقة المختارة غير متاحة حالياً');

    // Guard against spamming duplicate pending requests
    const openPending = await tx.query<{ id: string; request_code: string }>(
      `SELECT id, request_code FROM public.subscription_requests
       WHERE student_id = $1 AND status = 'pending_review'
       ORDER BY created_at DESC LIMIT 1`,
      [stu.id],
    );

    let requestId: string;
    let requestCode: string;

    if (openPending.rows[0]) {
      requestId = openPending.rows[0].id;
      requestCode = openPending.rows[0].request_code;
      await tx.query(
        `UPDATE public.subscription_requests
         SET plan_id = $2,
             requested_duration_label = $3,
             preferred_contact_method = $4,
             student_notes = $5,
             whatsapp_opened_at = now()
         WHERE id = $1`,
        [
          requestId,
          plan.id,
          params.requestedDurationLabel || `${plan.duration_days} يوم`,
          params.preferredContactMethod || 'whatsapp',
          params.studentNotes?.trim() || null,
        ],
      );
    } else {
      requestCode = generatePublicCode('REQ', 5);
      const inserted = await tx.query<{ id: string }>(
        `INSERT INTO public.subscription_requests (
          request_code, student_id, plan_id, requested_duration_label,
          full_name_snapshot, student_code_snapshot, phone_snapshot, email_snapshot,
          grade_snapshot, system_snapshot, preferred_contact_method, student_notes,
          status, whatsapp_opened_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'pending_review', now())
        RETURNING id`,
        [
          requestCode,
          stu.id,
          plan.id,
          params.requestedDurationLabel || `${plan.duration_days} يوم`,
          stu.full_name,
          stu.student_code,
          stu.phone_e164,
          stu.email,
          stu.grade_name || 'غير محدد',
          stu.system_name || 'غير محدد',
          params.preferredContactMethod || 'whatsapp',
          params.studentNotes?.trim() || null,
        ],
      );
      requestId = inserted.rows[0].id;
    }

    const platformName = `${cfg.brand.name_ar} (${cfg.brand.name_en})`;
    const durationLabel = params.requestedDurationLabel || `${plan.duration_days} يوم`;
    const messageText = [
      `مرحباً، أريد تفعيل اشتراكي في منصة ${platformName}.`,
      '',
      'بيانات الطالب:',
      `الاسم: ${stu.full_name}`,
      `Student ID: ${stu.student_code}`,
      `رقم الهاتف: ${stu.phone_e164}`,
      `البريد الإلكتروني: ${stu.email}`,
      `الصف الدراسي: ${stu.grade_name || 'غير محدد'}`,
      `النظام التعليمي: ${stu.system_name || 'غير محدد'}`,
      `نوع الاشتراك: ${plan.name_ar} (${plan.price_egp} ج.م)`,
      `المدة المطلوبة: ${durationLabel}`,
      `Subscription Request ID: ${requestCode}`,
      'حالة الطلب: في انتظار المراجعة والتفعيل.',
      '',
      'برجاء مراجعة بياناتي وتفعيل الاشتراك.',
    ].join('\n');

    const waDigits = toWhatsAppDigits(cfg.support.whatsapp_number || '201148469161');
    const whatsappUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(messageText)}`;

    await tx.query(
      `INSERT INTO public.notifications (user_id, type, channel, title, body, action_url, dedupe_key)
       VALUES ($1, 'sub_request_received', 'in_app', $2, $3, '/student/subscription', $4)
       ON CONFLICT DO NOTHING`,
      [
        params.userId,
        'تم تسجيل طلب الاشتراك بنجاح',
        `تم حفظ طلبك رقم ${requestCode}. اضغط على إرسال داخل واتساب لإتمام المراجعة والتفعيل من الإدارة.`,
        `sub_req_${requestCode}`,
      ],
    );

    await writeAuditLog(
      {
        actorUserId: params.userId,
        actorRole: 'student',
        action: 'student.subscription_request.submitted',
        targetEntity: 'subscription_requests',
        targetId: requestId,
        afterState: { requestCode, planId: plan.id, studentCode: stu.student_code },
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      tx,
    );

    return { requestId, requestCode, whatsappUrl, messageText, whatsappMessage: messageText };
  });
}

export async function adminActivateSubscription(params: {
  adminUserId: string;
  studentId: string;
  requestId?: string | null;
  planId: string;
  startsAt: string;
  endsAt: string;
  amountEgp: number;
  paymentMethod: string;
  externalReference?: string;
  adminNotes?: string;
  confirmDuplicateOverride?: boolean;
  ipAddress?: string;
  userAgent?: string;
}) {
  return withTransaction(async (tx) => {
    // 1. If tied to a request, lock row and verify not already approved
    if (params.requestId) {
      const reqRes = await tx.query<{ id: string; status: string; request_code: string }>(
        'SELECT id, status, request_code FROM public.subscription_requests WHERE id = $1 FOR UPDATE',
        [params.requestId],
      );
      const reqRow = reqRes.rows[0];
      if (!reqRow) throw new Error('طلب الاشتراك غير موجود');
      if (reqRow.status === 'approved') {
        throw new Error(`تم تفعيل هذا الطلب (${reqRow.request_code}) مسبقاً ولا يمكن تفعيله مرتين`);
      }
    }

    // 2. Check existing active subscription to guard against accidental double activation
    const activeRes = await tx.query<{ id: string; ends_at: string }>(
      `SELECT id, ends_at::text FROM public.subscriptions
       WHERE student_id = $1 AND status = 'active' AND ends_at > now()
       FOR UPDATE`,
      [params.studentId],
    );

    if (activeRes.rows.length > 0 && !params.confirmDuplicateOverride) {
      throw new Error('ACTIVE_SUBSCRIPTION_EXISTS: لدى الطالب اشتراك نشط بالفعل — أكد الاستبدال أو استخدم التمديد');
    }

    // Close out prior active subscriptions if overriding
    if (activeRes.rows.length > 0) {
      await tx.query(
        `UPDATE public.subscriptions
         SET status = 'expired', notes = COALESCE(notes || E'\\n', '') || 'تم استبداله باشتراك جديد إدارياً'
         WHERE student_id = $1 AND status = 'active'`,
        [params.studentId],
      );
    }

    const stuUserRes = await tx.query<{ user_id: string; full_name: string }>(
      'SELECT user_id, full_name FROM public.student_profiles WHERE id = $1 LIMIT 1',
      [params.studentId],
    );
    const stuUser = stuUserRes.rows[0];
    if (!stuUser) throw new Error('ملف الطالب غير موجود');

    const subInsert = await tx.query<{ id: string }>(
      `INSERT INTO public.subscriptions (
        student_id, plan_id, source_request_id, status, starts_at, ends_at,
        activated_by_admin_id, activated_at, notes
      )
      VALUES ($1, $2, $3, 'active', $4::timestamptz, $5::timestamptz, $6, now(), $7)
      RETURNING id`,
      [
        params.studentId,
        params.planId,
        params.requestId || null,
        params.startsAt,
        params.endsAt,
        params.adminUserId,
        params.adminNotes?.trim() || null,
      ],
    );
    const subscriptionId = subInsert.rows[0].id;

    await tx.query(
      `INSERT INTO public.payments (
        student_id, subscription_id, request_id, amount_egp, currency,
        payment_method, external_reference, status, recorded_by_admin_id, notes, paid_at
      )
      VALUES ($1, $2, $3, $4, 'EGP', $5, $6, 'verified_paid', $7, $8, now())`,
      [
        params.studentId,
        subscriptionId,
        params.requestId || null,
        params.amountEgp,
        params.paymentMethod || 'whatsapp_manual',
        params.externalReference?.trim() || null,
        params.adminUserId,
        params.adminNotes?.trim() || null,
      ],
    );

    if (params.requestId) {
      await tx.query(
        `UPDATE public.subscription_requests
         SET status = 'approved',
             reviewed_by_admin_id = $2,
             reviewed_at = now(),
             admin_notes = COALESCE($3, admin_notes)
         WHERE id = $1`,
        [params.requestId, params.adminUserId, params.adminNotes?.trim() || null],
      );
    }

    await tx.query(
      `UPDATE public.student_profiles
       SET trial_status = CASE WHEN trial_status IN ('active', 'expired', 'not_started') THEN 'converted' ELSE trial_status END
       WHERE id = $1`,
      [params.studentId],
    );

    await tx.query(
      `INSERT INTO public.notifications (user_id, type, channel, title, body, action_url)
       VALUES ($1, 'sub_activated', 'in_app', $2, $3, '/student/subscription')`,
      [
        stuUser.user_id,
        'تم تفعيل اشتراكك بنجاح 🎉',
        `أهلاً يا ${stuUser.full_name}، تم تفعيل اشتراكك بنجاح وهو سارٍ حتى ${new Date(params.endsAt).toLocaleDateString('ar-EG')}.`,
      ],
    );

    await writeAuditLog(
      {
        actorUserId: params.adminUserId,
        actorRole: 'super_admin',
        action: 'admin.subscription.activate',
        targetEntity: 'subscriptions',
        targetId: subscriptionId,
        afterState: {
          studentId: params.studentId,
          requestId: params.requestId || null,
          planId: params.planId,
          startsAt: params.startsAt,
          endsAt: params.endsAt,
          amountEgp: params.amountEgp,
          paymentMethod: params.paymentMethod,
        },
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      tx,
    );

    return { subscriptionId };
  });
}

export async function adminExtendSubscription(params: {
  adminUserId: string;
  studentId: string;
  extraDays: number;
  amountEgp?: number;
  paymentMethod?: string;
  notes?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  return withTransaction(async (tx) => {
    const subRes = await tx.query<{ id: string; ends_at: string; status: string; plan_id: string }>(
      `SELECT id, ends_at::text, status, plan_id FROM public.subscriptions
       WHERE student_id = $1
       ORDER BY (status = 'active') DESC, ends_at DESC
       LIMIT 1 FOR UPDATE`,
      [params.studentId],
    );
    const sub = subRes.rows[0];
    if (!sub) throw new Error('لا يوجد اشتراك سابق لهذا الطالب — استخدم Activate Subscription أولاً');

    const baseTime = Math.max(Date.now(), new Date(sub.ends_at).getTime());
    const newEndsAt = new Date(baseTime + params.extraDays * 86400000).toISOString();

    await tx.query(
      `UPDATE public.subscriptions
       SET status = 'active', ends_at = $2::timestamptz,
           notes = COALESCE(notes || E'\\n', '') || $3
       WHERE id = $1`,
      [sub.id, newEndsAt, `تمديد ${params.extraDays} يوم${params.notes ? `: ${params.notes}` : ''}`],
    );

    if (params.amountEgp && params.amountEgp > 0) {
      await tx.query(
        `INSERT INTO public.payments (
          student_id, subscription_id, amount_egp, currency, payment_method, status, recorded_by_admin_id, notes
        )
        VALUES ($1, $2, $3, 'EGP', $4, 'verified_paid', $5, $6)`,
        [
          params.studentId,
          sub.id,
          params.amountEgp,
          params.paymentMethod || 'whatsapp_manual',
          params.adminUserId,
          `تجديد/تمديد ${params.extraDays} يوم`,
        ],
      );
    }

    await writeAuditLog(
      {
        actorUserId: params.adminUserId,
        actorRole: 'super_admin',
        action: 'admin.subscription.extend',
        targetEntity: 'subscriptions',
        targetId: sub.id,
        beforeState: { endsAt: sub.ends_at, status: sub.status },
        afterState: { endsAt: newEndsAt, status: 'active', extraDays: params.extraDays },
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      tx,
    );

    return { subscriptionId: sub.id, endsAt: newEndsAt };
  });
}

export async function adminChangeStudentPlan(params: {
  adminUserId: string;
  studentId: string;
  newPlanId: string;
  notes?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  return withTransaction(async (tx) => {
    const subRes = await tx.query<{ id: string; plan_id: string }>(
      `SELECT id, plan_id FROM public.subscriptions
       WHERE student_id = $1 AND status = 'active'
       ORDER BY ends_at DESC LIMIT 1 FOR UPDATE`,
      [params.studentId],
    );
    const sub = subRes.rows[0];
    if (!sub) throw new Error('لا يوجد اشتراك نشط لتغيير باقته');

    await tx.query(
      'UPDATE public.subscriptions SET plan_id = $2, notes = COALESCE(notes || E\'\\n\', \'\') || $3 WHERE id = $1',
      [sub.id, params.newPlanId, params.notes || 'تغيير الباقة من لوحة الإدارة'],
    );

    await writeAuditLog(
      {
        actorUserId: params.adminUserId,
        actorRole: 'super_admin',
        action: 'admin.subscription.change_plan',
        targetEntity: 'subscriptions',
        targetId: sub.id,
        beforeState: { planId: sub.plan_id },
        afterState: { planId: params.newPlanId },
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      tx,
    );
  });
}

export async function adminCancelSubscription(params: {
  adminUserId: string;
  studentId: string;
  reason: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  return withTransaction(async (tx) => {
    const subRes = await tx.query<{ id: string; status: string }>(
      `SELECT id, status FROM public.subscriptions
       WHERE student_id = $1 AND status = 'active'
       ORDER BY ends_at DESC LIMIT 1 FOR UPDATE`,
      [params.studentId],
    );
    const sub = subRes.rows[0];
    if (!sub) throw new Error('لا يوجد اشتراك نشط لإلغائه');

    await tx.query(
      `UPDATE public.subscriptions
       SET status = 'cancelled', cancelled_at = now(), cancellation_reason = $2
       WHERE id = $1`,
      [sub.id, params.reason.trim()],
    );

    await writeAuditLog(
      {
        actorUserId: params.adminUserId,
        actorRole: 'super_admin',
        action: 'admin.subscription.cancel',
        targetEntity: 'subscriptions',
        targetId: sub.id,
        beforeState: { status: sub.status },
        afterState: { status: 'cancelled', reason: params.reason },
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      tx,
    );
  });
}

export async function adminSetAccountStatus(params: {
  adminUserId: string;
  targetUserId: string;
  targetStudentId?: string;
  status: 'active' | 'suspended';
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  return withTransaction(async (tx) => {
    const prev = await tx.query<{ account_status: string }>(
      'SELECT account_status FROM public.users WHERE id = $1 FOR UPDATE',
      [params.targetUserId],
    );
    const before = prev.rows[0]?.account_status;
    if (!before) throw new Error('الحساب غير موجود');

    await tx.query('UPDATE public.users SET account_status = $2 WHERE id = $1', [
      params.targetUserId,
      params.status,
    ]);

    if (params.status === 'suspended') {
      await tx.query('UPDATE public.sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [
        params.targetUserId,
      ]);
    }

    await writeAuditLog(
      {
        actorUserId: params.adminUserId,
        actorRole: 'super_admin',
        action: params.status === 'suspended' ? 'admin.account.suspend' : 'admin.account.reactivate',
        targetEntity: 'users',
        targetId: params.targetStudentId || params.targetUserId,
        beforeState: { account_status: before },
        afterState: { account_status: params.status, reason: params.reason || null },
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      tx,
    );
  });
}

export async function adminInitiatePasswordReset(params: {
  adminUserId: string;
  targetUserId: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const rawToken = generateOpaqueToken(24);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

  return withTransaction(async (tx) => {
    const uRes = await tx.query<{ email: string }>('SELECT email FROM public.users WHERE id = $1', [
      params.targetUserId,
    ]);
    if (!uRes.rows[0]) throw new Error('المستخدم غير موجود');

    await tx.query(
      'UPDATE public.users SET must_change_password = true WHERE id = $1',
      [params.targetUserId],
    );
    await tx.query(
      'UPDATE public.sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL',
      [params.targetUserId],
    );
    await tx.query(
      `INSERT INTO public.verification_tokens (user_id, channel, target_value, token_hash, expires_at)
       VALUES ($1, 'password_reset', $2, $3, $4::timestamptz)`,
      [params.targetUserId, uRes.rows[0].email, tokenHash, expiresAt],
    );

    await writeAuditLog(
      {
        actorUserId: params.adminUserId,
        actorRole: 'super_admin',
        action: 'admin.account.password_reset_initiated',
        targetEntity: 'users',
        targetId: params.targetUserId,
        afterState: { expiresAt },
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      tx,
    );

    return {
      resetPath: `/auth/reset-password?token=${rawToken}`,
      resetUrl: `/auth/reset-password?token=${rawToken}`,
      expiresAt,
    };
  });
}
