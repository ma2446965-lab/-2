import { dbQuery } from '@/lib/db';

export interface AdminOverviewData {
  kpis: {
    totalStudents: number;
    activeStudents: number;
    trialStudents: number;
    activeSubscriptions: number;
    expiredSubscriptions: number;
    suspendedSubscriptions: number;
    newSubscriptionRequests: number;
    totalTeachers: number;
    totalClasses: number;
    totalRevenueEgp: number;
    monthlyRevenueEgp: number;
    newSubscriptionsThisMonth: number;
    expiringSoonCount: number;
  };
  charts: {
    studentGrowth: Array<{ label: string; students: number }>;
    subscriptionsOverTime: Array<{ label: string; subscriptions: number }>;
    revenueOverTime: Array<{ label: string; revenue: number }>;
    gradeDistribution: Array<{ label: string; count: number }>;
    subscriptionStatusDistribution: Array<{ label: string; count: number; color: string }>;
    activityRates: Array<{ label: string; activeUsers: number }>;
  };
}

export async function getAdminOverviewData(): Promise<AdminOverviewData> {
  const [
    countsRes,
    revRes,
    growthRes,
    subTrendRes,
    revTrendRes,
    gradeDistRes,
    activityRes,
  ] = await Promise.all([
    dbQuery<{
      total_students: number;
      active_students: number;
      trial_students: number;
      active_subscriptions: number;
      expired_subscriptions: number;
      suspended_accounts: number;
      new_requests: number;
      total_teachers: number;
      total_classes: number;
      new_subs_month: number;
      expiring_soon: number;
    }>(`
      SELECT
        (SELECT count(*)::int FROM public.student_profiles sp JOIN public.users u ON u.id = sp.user_id WHERE u.deleted_at IS NULL) AS total_students,
        (SELECT count(*)::int FROM public.student_profiles sp JOIN public.users u ON u.id = sp.user_id WHERE u.account_status = 'active' AND (u.last_login_at >= now() - interval '14 days' OR sp.created_at >= now() - interval '14 days')) AS active_students,
        (SELECT count(*)::int FROM public.student_profiles WHERE trial_status = 'active' AND trial_ends_at > now()) AS trial_students,
        (SELECT count(*)::int FROM public.subscriptions WHERE status = 'active' AND ends_at > now()) AS active_subscriptions,
        (SELECT count(*)::int FROM public.student_profiles sp WHERE (sp.trial_status = 'expired' OR (sp.trial_status = 'active' AND sp.trial_ends_at <= now())) AND NOT EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.student_id = sp.id AND s.status = 'active' AND s.ends_at > now())) AS expired_subscriptions,
        (SELECT count(*)::int FROM public.student_profiles sp JOIN public.users u ON u.id = sp.user_id WHERE u.account_status = 'suspended') AS suspended_accounts,
        (SELECT count(*)::int FROM public.subscription_requests WHERE status = 'pending_review') AS new_requests,
        (SELECT count(*)::int FROM public.teacher_profiles) AS total_teachers,
        (SELECT count(*)::int FROM public.teacher_classes WHERE is_active = true) AS total_classes,
        (SELECT count(*)::int FROM public.subscriptions WHERE date_trunc('month', activated_at) = date_trunc('month', now())) AS new_subs_month,
        (SELECT count(*)::int FROM public.subscriptions WHERE status = 'active' AND ends_at > now() AND ends_at <= now() + interval '7 days') AS expiring_soon
    `),
    dbQuery<{ total_revenue: number; monthly_revenue: number }>(`
      SELECT
        COALESCE(SUM(CASE WHEN status = 'verified_paid' THEN amount_egp ELSE 0 END), 0)::float8 AS total_revenue,
        COALESCE(SUM(CASE WHEN status = 'verified_paid' AND date_trunc('month', paid_at) = date_trunc('month', now()) THEN amount_egp ELSE 0 END), 0)::float8 AS monthly_revenue
      FROM public.payments
    `),
    dbQuery<{ label: string; students: number }>(`
      SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS label, count(*)::int AS students
      FROM public.student_profiles
      GROUP BY 1
      ORDER BY 1 ASC
      LIMIT 8
    `),
    dbQuery<{ label: string; subscriptions: number }>(`
      SELECT to_char(date_trunc('month', activated_at), 'YYYY-MM') AS label, count(*)::int AS subscriptions
      FROM public.subscriptions
      GROUP BY 1
      ORDER BY 1 ASC
      LIMIT 8
    `),
    dbQuery<{ label: string; revenue: number }>(`
      SELECT to_char(date_trunc('month', paid_at), 'YYYY-MM') AS label,
             COALESCE(SUM(amount_egp), 0)::float8 AS revenue
      FROM public.payments
      WHERE status = 'verified_paid'
      GROUP BY 1
      ORDER BY 1 ASC
      LIMIT 8
    `),
    dbQuery<{ label: string; count: number }>(`
      SELECT COALESCE(g.name_ar, 'غير محدد') AS label, count(*)::int AS count
      FROM public.student_profiles sp
      LEFT JOIN public.grades g ON g.id = sp.grade_id
      GROUP BY g.name_ar
      ORDER BY count DESC
    `),
    dbQuery<{ label: string; active_users: number }>(`
      SELECT to_char(d::date, 'MM-DD') AS label,
             (
               SELECT count(DISTINCT s.user_id)::int
               FROM public.sessions s
               WHERE s.created_at::date <= d::date AND s.expires_at::date >= d::date
             ) AS active_users
      FROM generate_series(now() - interval '6 days', now(), interval '1 day') AS d
      ORDER BY d ASC
    `),
  ]);

  const c = countsRes.rows[0] || {
    total_students: 0,
    active_students: 0,
    trial_students: 0,
    active_subscriptions: 0,
    expired_subscriptions: 0,
    suspended_accounts: 0,
    new_requests: 0,
    total_teachers: 0,
    total_classes: 0,
    new_subs_month: 0,
    expiring_soon: 0,
  };
  const rev = revRes.rows[0] || { total_revenue: 0, monthly_revenue: 0 };

  return {
    kpis: {
      totalStudents: c.total_students,
      activeStudents: c.active_students,
      trialStudents: c.trial_students,
      activeSubscriptions: c.active_subscriptions,
      expiredSubscriptions: c.expired_subscriptions,
      suspendedSubscriptions: c.suspended_accounts,
      newSubscriptionRequests: c.new_requests,
      totalTeachers: c.total_teachers,
      totalClasses: c.total_classes,
      totalRevenueEgp: rev.total_revenue,
      monthlyRevenueEgp: rev.monthly_revenue,
      newSubscriptionsThisMonth: c.new_subs_month,
      expiringSoonCount: c.expiring_soon,
    },
    charts: {
      studentGrowth: growthRes.rows.length
        ? growthRes.rows
        : [{ label: new Date().toISOString().slice(0, 7), students: c.total_students }],
      subscriptionsOverTime: subTrendRes.rows.length
        ? subTrendRes.rows
        : [{ label: new Date().toISOString().slice(0, 7), subscriptions: c.active_subscriptions }],
      revenueOverTime: revTrendRes.rows.length
        ? revTrendRes.rows
        : [{ label: new Date().toISOString().slice(0, 7), revenue: rev.total_revenue }],
      gradeDistribution: gradeDistRes.rows,
      subscriptionStatusDistribution: [
        { label: 'اشتراك فعّال', count: c.active_subscriptions, color: '#0D9488' },
        { label: 'تجربة مجانية', count: c.trial_students, color: '#2563EB' },
        { label: 'طلب معلق', count: c.new_requests, color: '#D97706' },
        { label: 'منتهي', count: c.expired_subscriptions, color: '#64748B' },
        { label: 'موقوف', count: c.suspended_accounts, color: '#DC2626' },
      ],
      activityRates: activityRes.rows.map((r) => ({ label: r.label, activeUsers: r.active_users })),
    },
  };
}

export type AdminStudentRow = Awaited<ReturnType<typeof listAdminStudents>>['items'][number];
export type AdminTeacherRow = Awaited<ReturnType<typeof listAdminTeachers>>[number];

export interface StudentListFilters {
  search?: string;
  gradeCode?: string;
  statusFilter?: string;
  dateFrom?: string;
  dateTo?: string;
  sort?: 'newest' | 'oldest' | 'name' | 'ends_soon';
  page?: number;
  pageSize?: number;
}

export async function listAdminStudents(filters: StudentListFilters) {
  const page = Math.max(1, filters.page || 1);
  const pageSize = Math.min(100, Math.max(10, filters.pageSize || 20));
  const offset = (page - 1) * pageSize;

  const whereParts: string[] = ['u.deleted_at IS NULL'];
  const params: unknown[] = [];

  if (filters.search?.trim()) {
    params.push(`%${filters.search.trim()}%`);
    const idx = params.length;
    whereParts.push(`(
      sp.full_name ILIKE $${idx}
      OR sp.student_code ILIKE $${idx}
      OR u.email ILIKE $${idx}
      OR u.phone_e164 ILIKE $${idx}
    )`);
  }

  if (filters.gradeCode) {
    params.push(filters.gradeCode);
    whereParts.push(`gr.code = $${params.length}`);
  }

  if (filters.dateFrom) {
    params.push(filters.dateFrom);
    whereParts.push(`sp.created_at::date >= $${params.length}::date`);
  }

  if (filters.dateTo) {
    params.push(filters.dateTo);
    whereParts.push(`sp.created_at::date <= $${params.length}::date`);
  }

  if (filters.statusFilter) {
    switch (filters.statusFilter) {
      case 'active':
        whereParts.push(`sub.status = 'active' AND sub.ends_at > now()`);
        break;
      case 'trial':
        whereParts.push(`sp.trial_status = 'active' AND sp.trial_ends_at > now()`);
        break;
      case 'pending':
      case 'pending_req':
        whereParts.push(`sr.status = 'pending_review'`);
        break;
      case 'expiring_soon':
        whereParts.push(`sub.status = 'active' AND sub.ends_at > now() AND sub.ends_at <= now() + interval '7 days'`);
        break;
      case 'expired':
        whereParts.push(`(sp.trial_status = 'expired' OR sp.trial_ends_at <= now()) AND (sub.status IS NULL OR sub.status = 'expired' OR sub.ends_at <= now())`);
        break;
      case 'suspended':
        whereParts.push(`u.account_status = 'suspended'`);
        break;
    }
  }

  const orderSql =
    filters.sort === 'oldest'
      ? 'sp.created_at ASC'
      : filters.sort === 'name'
      ? 'sp.full_name ASC'
      : filters.sort === 'ends_soon'
      ? 'COALESCE(sub.ends_at, sp.trial_ends_at) ASC NULLS LAST'
      : 'sp.created_at DESC';

  const baseFrom = `
    FROM public.student_profiles sp
    JOIN public.users u ON u.id = sp.user_id
    LEFT JOIN public.grades gr ON gr.id = sp.grade_id
    LEFT JOIN public.academic_systems asys ON asys.id = sp.academic_system_id
    LEFT JOIN public.academic_tracks trk ON trk.id = sp.track_id
    LEFT JOIN LATERAL (
      SELECT s.id, s.status, s.starts_at, s.ends_at, pl.name_ar AS plan_name
      FROM public.subscriptions s
      JOIN public.subscription_plans pl ON pl.id = s.plan_id
      WHERE s.student_id = sp.id
      ORDER BY (s.status = 'active') DESC, s.ends_at DESC
      LIMIT 1
    ) sub ON true
    LEFT JOIN LATERAL (
      SELECT r.status, r.request_code
      FROM public.subscription_requests r
      WHERE r.student_id = sp.id
      ORDER BY r.created_at DESC
      LIMIT 1
    ) sr ON true
    WHERE ${whereParts.join(' AND ')}
  `;

  const countRes = await dbQuery<{ total: number }>(`SELECT count(*)::int AS total ${baseFrom}`, params);
  const total = countRes.rows[0]?.total ?? 0;

  const limitIdx = params.length + 1;
  const offsetIdx = params.length + 2;

  const listRes = await dbQuery<{
    id: string;
    user_id: string;
    student_code: string;
    full_name: string;
    email: string;
    phone_e164: string;
    grade_name: string | null;
    system_name: string | null;
    track_name: string | null;
    registered_at: string;
    account_status: string;
    plan_name: string | null;
    sub_status: string | null;
    sub_starts_at: string | null;
    sub_ends_at: string | null;
    trial_status: string;
    trial_ends_at: string | null;
    latest_request_status: string | null;
    latest_request_code: string | null;
    teachers_names: string | null;
  }>(
    `SELECT
      sp.id,
      sp.user_id,
      sp.student_code,
      sp.full_name,
      u.email,
      u.phone_e164,
      gr.name_ar AS grade_name,
      asys.name_ar AS system_name,
      trk.name_ar AS track_name,
      sp.created_at::text AS registered_at,
      u.account_status,
      sub.plan_name,
      sub.status AS sub_status,
      sub.starts_at::text AS sub_starts_at,
      sub.ends_at::text AS sub_ends_at,
      sp.trial_status,
      sp.trial_ends_at::text,
      sr.status AS latest_request_status,
      sr.request_code AS latest_request_code,
      (
        SELECT string_agg(DISTINCT tp.full_name, '، ')
        FROM public.class_members cm
        JOIN public.teacher_classes tc ON tc.id = cm.class_id
        JOIN public.teacher_profiles tp ON tp.id = tc.teacher_id
        WHERE cm.student_id = sp.id AND cm.membership_status = 'active'
      ) AS teachers_names
    ${baseFrom}
    ORDER BY ${orderSql}
    LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    [...params, pageSize, offset],
  );

  return {
    items: listRes.rows,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getAdminStudentDetail16(studentId: string) {
  const profileRes = await dbQuery<{
    id: string;
    user_id: string;
    student_code: string;
    full_name: string;
    email: string;
    phone_e164: string;
    date_of_birth: string | null;
    is_minor: boolean;
    guardian_contact_phone: string | null;
    guardian_consent_status: string;
    account_status: string;
    email_verified_at: string | null;
    phone_verified_at: string | null;
    must_change_password: boolean;
    last_login_at: string | null;
    created_at: string;
    trial_status: string;
    trial_starts_at: string | null;
    trial_ends_at: string | null;
    daily_study_capacity_mins: number;
    preferred_study_window: string;
    onboarding_completed_at: string | null;
    grade_name: string | null;
    system_name: string | null;
    track_name: string | null;
    year_label: string | null;
  }>(
    `SELECT
      sp.id, sp.user_id, sp.student_code, sp.full_name,
      u.email, u.phone_e164, sp.date_of_birth::text, sp.is_minor,
      sp.guardian_contact_phone, sp.guardian_consent_status,
      u.account_status, u.email_verified_at::text, u.phone_verified_at::text,
      u.must_change_password, u.last_login_at::text, sp.created_at::text,
      sp.trial_status, sp.trial_starts_at::text, sp.trial_ends_at::text,
      sp.daily_study_capacity_mins, sp.preferred_study_window, sp.onboarding_completed_at::text,
      gr.name_ar AS grade_name, asys.name_ar AS system_name,
      trk.name_ar AS track_name, ay.label_ar AS year_label
     FROM public.student_profiles sp
     JOIN public.users u ON u.id = sp.user_id
     LEFT JOIN public.grades gr ON gr.id = sp.grade_id
     LEFT JOIN public.academic_systems asys ON asys.id = sp.academic_system_id
     LEFT JOIN public.academic_tracks trk ON trk.id = sp.track_id
     LEFT JOIN public.academic_years ay ON ay.id = sp.academic_year_id
     WHERE sp.id = $1 LIMIT 1`,
    [studentId],
  );

  const student = profileRes.rows[0];
  if (!student) return null;

  const [
    subjectsRes,
    lessonsRes,
    teachersRes,
    tasksRes,
    examsRes,
    resultsRes,
    masteryRes,
    subscriptionsRes,
    requestsRes,
    paymentsRes,
    consentsRes,
    auditRes,
  ] = await Promise.all([
    dbQuery<{ id: string; name_ar: string; color_hex: string; teacher_display_name: string | null; study_platform_name: string | null; priority_weight: number }>(
      `SELECT ss.id, s.name_ar, s.color_hex, ss.teacher_display_name, ss.study_platform_name, ss.priority_weight
       FROM public.student_subjects ss JOIN public.subjects s ON s.id = ss.subject_id
       WHERE ss.student_id = $1 AND ss.is_archived = false`,
      [studentId],
    ),
    dbQuery<{ id: string; title: string; instructor_name: string | null; starts_at: string; duration_mins: number; attendance_status: string }>(
      `SELECT id, title, instructor_name, starts_at::text, duration_mins, attendance_status
       FROM public.lessons WHERE student_id = $1 ORDER BY starts_at DESC LIMIT 20`,
      [studentId],
    ),
    dbQuery<{ class_id: string; class_name: string; teacher_name: string; specialization: string; membership_status: string; joined_at: string | null }>(
      `SELECT tc.id AS class_id, tc.name AS class_name, tp.full_name AS teacher_name,
              tp.specialization, cm.membership_status, cm.joined_at::text
       FROM public.class_members cm
       JOIN public.teacher_classes tc ON tc.id = cm.class_id
       JOIN public.teacher_profiles tp ON tp.id = tc.teacher_id
       WHERE cm.student_id = $1`,
      [studentId],
    ),
    dbQuery<{ id: string; title: string; priority: string; status: string; due_at: string | null; is_backlog: boolean }>(
      `SELECT id, title, priority, status, due_at::text, is_backlog
       FROM public.tasks WHERE student_id = $1 ORDER BY created_at DESC LIMIT 25`,
      [studentId],
    ),
    dbQuery<{ id: string; title: string; exam_date: string; max_score: number; status: string }>(
      `SELECT id, title, exam_date::text, max_score::float8, status
       FROM public.exams WHERE student_id = $1 ORDER BY exam_date DESC LIMIT 20`,
      [studentId],
    ),
    dbQuery<{ id: string; exam_title: string; score_obtained: number; max_score: number; percentage: number; source: string; is_estimated: boolean; recorded_at: string }>(
      `SELECT er.id, ex.title AS exam_title, er.score_obtained::float8, er.max_score::float8,
              er.percentage::float8, er.source, er.is_estimated, er.recorded_at::text
       FROM public.exam_results er JOIN public.exams ex ON ex.id = er.exam_id
       WHERE er.student_id = $1 ORDER BY er.recorded_at DESC LIMIT 20`,
      [studentId],
    ),
    dbQuery<{ topic_title: string; mastery_level: string; actual_score_avg: number | null; error_frequency: number }>(
      `SELECT t.title_ar AS topic_title, tm.mastery_level, tm.actual_score_avg::float8, tm.error_frequency
       FROM public.topic_mastery tm JOIN public.topics t ON t.id = tm.topic_id
       WHERE tm.student_id = $1`,
      [studentId],
    ),
    dbQuery<{ id: string; plan_id: string; plan_name: string; status: string; starts_at: string; ends_at: string; activated_at: string; notes: string | null }>(
      `SELECT s.id, s.plan_id, pl.name_ar AS plan_name, s.status, s.starts_at::text, s.ends_at::text, s.activated_at::text, s.notes
       FROM public.subscriptions s JOIN public.subscription_plans pl ON pl.id = s.plan_id
       WHERE s.student_id = $1 ORDER BY s.activated_at DESC`,
      [studentId],
    ),
    dbQuery<{ id: string; request_code: string; plan_id: string; plan_name: string; requested_duration_label: string; status: string; created_at: string; admin_notes: string | null }>(
      `SELECT sr.id, sr.request_code, sr.plan_id, pl.name_ar AS plan_name,
              sr.requested_duration_label, sr.status, sr.created_at::text, sr.admin_notes
       FROM public.subscription_requests sr JOIN public.subscription_plans pl ON pl.id = sr.plan_id
       WHERE sr.student_id = $1 ORDER BY sr.created_at DESC`,
      [studentId],
    ),
    dbQuery<{ id: string; amount_egp: number; currency: string; payment_method: string; status: string; paid_at: string; notes: string | null }>(
      `SELECT id, amount_egp::float8, currency, payment_method, status, paid_at::text, notes
       FROM public.payments WHERE student_id = $1 ORDER BY paid_at DESC`,
      [studentId],
    ),
    dbQuery<{ id: string; consent_type: string; status: string; policy_version: string; granted_at: string | null; expires_at: string | null; withdrawn_at: string | null }>(
      `SELECT id, consent_type, status, policy_version, granted_at::text, expires_at::text, withdrawn_at::text
       FROM public.consent_records WHERE subject_user_id = $1 ORDER BY created_at DESC`,
      [student.user_id],
    ),
    dbQuery<{ id: string; action: string; actor_role: string | null; actor_email: string | null; target_entity: string; after_state: unknown; created_at: string }>(
      `SELECT al.id, al.action, al.actor_role, u.email AS actor_email, al.target_entity, al.after_state, al.created_at::text
       FROM public.audit_logs al LEFT JOIN public.users u ON u.id = al.actor_user_id
       WHERE al.target_id IN ($1::text, $2::text) OR al.actor_user_id = $2::uuid
       ORDER BY al.created_at DESC LIMIT 40`,
      [studentId, student.user_id],
    ),
  ]);

  return {
    profile: student,
    subjects: subjectsRes.rows,
    lessons: lessonsRes.rows,
    teachers: teachersRes.rows,
    tasks: tasksRes.rows,
    exams: examsRes.rows,
    results: resultsRes.rows,
    mastery: masteryRes.rows,
    subscriptions: subscriptionsRes.rows,
    requests: requestsRes.rows,
    payments: paymentsRes.rows,
    consents: consentsRes.rows,
    auditLogs: auditRes.rows,
  };
}

export async function listAdminTeachers() {
  const res = await dbQuery<{
    id: string;
    user_id: string;
    teacher_code: string;
    full_name: string;
    email: string;
    phone_e164: string;
    specialization: string;
    approval_status: string;
    account_status: string;
    created_at: string;
    classes_count: number;
    students_count: number;
    partnership_notes: string | null;
  }>(`
    SELECT
      tp.id, tp.user_id, tp.teacher_code, tp.full_name, u.email, u.phone_e164,
      tp.specialization, tp.approval_status, u.account_status, tp.created_at::text,
      tp.partnership_notes,
      (SELECT count(*)::int FROM public.teacher_classes tc WHERE tc.teacher_id = tp.id) AS classes_count,
      (SELECT count(DISTINCT cm.student_id)::int
       FROM public.teacher_classes tc
       JOIN public.class_members cm ON cm.class_id = tc.id
       WHERE tc.teacher_id = tp.id AND cm.membership_status = 'active') AS students_count
    FROM public.teacher_profiles tp
    JOIN public.users u ON u.id = tp.user_id
    ORDER BY tp.created_at DESC
  `);
  return res.rows;
}

export async function listAdminSubscriptionsOverview() {
  const [plans, requests, subscriptions, payments] = await Promise.all([
    dbQuery<{
      id: string;
      code: string;
      name_ar: string;
      name_en: string;
      billing_cycle: string;
      duration_days: number;
      price_egp: number;
      is_active: boolean;
      is_featured: boolean;
      sort_order: number;
    }>('SELECT id, code, name_ar, name_en, billing_cycle, duration_days, price_egp::float8, is_active, is_featured, sort_order FROM public.subscription_plans ORDER BY sort_order'),
    dbQuery<{
      id: string;
      request_code: string;
      student_id: string;
      full_name_snapshot: string;
      student_code_snapshot: string;
      phone_snapshot: string;
      grade_snapshot: string;
      plan_id: string;
      plan_name: string;
      plan_price: number;
      plan_days: number;
      requested_duration_label: string;
      status: string;
      student_notes: string | null;
      admin_notes: string | null;
      created_at: string;
    }>(`
      SELECT sr.id, sr.request_code, sr.student_id, sr.full_name_snapshot,
             sr.student_code_snapshot, sr.phone_snapshot, sr.grade_snapshot,
             sr.plan_id, pl.name_ar AS plan_name, pl.price_egp::float8 AS plan_price,
             pl.duration_days AS plan_days, sr.requested_duration_label, sr.status,
             sr.student_notes, sr.admin_notes, sr.created_at::text
      FROM public.subscription_requests sr
      JOIN public.subscription_plans pl ON pl.id = sr.plan_id
      ORDER BY (sr.status = 'pending_review') DESC, sr.created_at DESC
      LIMIT 100
    `),
    dbQuery<{
      id: string;
      student_id: string;
      student_code: string;
      full_name: string;
      plan_name: string;
      status: string;
      starts_at: string;
      ends_at: string;
      activated_at: string;
    }>(`
      SELECT s.id, s.student_id, sp.student_code, sp.full_name, pl.name_ar AS plan_name,
             s.status, s.starts_at::text, s.ends_at::text, s.activated_at::text
      FROM public.subscriptions s
      JOIN public.student_profiles sp ON sp.id = s.student_id
      JOIN public.subscription_plans pl ON pl.id = s.plan_id
      ORDER BY s.activated_at DESC
      LIMIT 100
    `),
    dbQuery<{
      id: string;
      student_code: string;
      full_name: string;
      amount_egp: number;
      currency: string;
      payment_method: string;
      status: string;
      paid_at: string;
      notes: string | null;
    }>(`
      SELECT p.id, sp.student_code, sp.full_name, p.amount_egp::float8,
             p.currency, p.payment_method, p.status, p.paid_at::text, p.notes
      FROM public.payments p
      JOIN public.student_profiles sp ON sp.id = p.student_id
      ORDER BY p.paid_at DESC
      LIMIT 100
    `),
  ]);

  return {
    plans: plans.rows,
    requests: requests.rows,
    subscriptions: subscriptions.rows,
    payments: payments.rows,
  };
}

export async function listAdminAuditLogs(limit = 100) {
  const res = await dbQuery<{
    id: string;
    actor_email: string | null;
    actor_role: string | null;
    action: string;
    target_entity: string;
    target_id: string | null;
    before_state: unknown;
    after_state: unknown;
    ip_address: string | null;
    created_at: string;
  }>(
    `SELECT al.id, u.email AS actor_email, al.actor_role, al.action,
            al.target_entity, al.target_id, al.before_state, al.after_state,
            al.ip_address, al.created_at::text
     FROM public.audit_logs al
     LEFT JOIN public.users u ON u.id = al.actor_user_id
     ORDER BY al.created_at DESC
     LIMIT $1`,
    [limit],
  );
  return res.rows;
}
