import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { runMigrations } from './run-migrations.mjs';
import { seedPhase3PreviewData } from './seed-phase3-demo.mjs';

/**
 * Local Preview Demo Seed ONLY (never creates Admin passwords or touches ma2446965@gmail.com).
 * Populates realistic synthetic Egyptian high school students, teachers, subscriptions, and payments
 * so Admin KPIs, 6 charts, and student detail views are immediately observable in preview.
 */
async function hashDemoPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt}$${derived.toString('hex')}`;
}

async function main() {
  const res = await runMigrations();
  if (res.driver === 'pg') {
    console.log('Skipping demo seed on production PostgreSQL driver.');
    return;
  }

  const dataDir = path.resolve(process.cwd(), '.pglite-data');
  const db = new PGlite(dataDir);

  const countCheck = await db.query('SELECT count(*)::int AS c FROM public.student_profiles');
  if (countCheck.rows[0].c > 0) {
    console.log('Demo preview data already populated.');
    await db.close();
    await seedPhase3PreviewData();
    return;
  }

  const demoPass = await hashDemoPassword(crypto.randomBytes(16).toString('hex'));

  await db.transaction(async (tx) => {
    const rolesRes = await tx.query('SELECT id, code FROM public.roles');
    const roleMap = Object.fromEntries(rolesRes.rows.map((r) => [r.code, r.id]));

    const sysRes = await tx.query('SELECT id, code FROM public.academic_systems');
    const sysMap = Object.fromEntries(sysRes.rows.map((s) => [s.code, s.id]));

    const yearRes = await tx.query('SELECT id FROM public.academic_years WHERE is_current = true LIMIT 1');
    const yearId = yearRes.rows[0].id;

    const trkRes = await tx.query('SELECT id, code FROM public.academic_tracks');
    const trkMap = Object.fromEntries(trkRes.rows.map((t) => [t.code, t.id]));

    const grdRes = await tx.query('SELECT id, academic_system_id, code FROM public.grades');
    const findGrade = (sysCode, grdCode) =>
      grdRes.rows.find((g) => g.academic_system_id === sysMap[sysCode] && g.code === grdCode)?.id;

    const plansRes = await tx.query('SELECT id, code, price_egp::float8, duration_days FROM public.subscription_plans');
    const planMap = Object.fromEntries(plansRes.rows.map((p) => [p.code, p]));

    // 1. Seed 4 synthetic teachers
    const teachers = [
      { code: 'TCH-26-PH91K', name: 'أ. كريم محمود نصار', email: 'karim.physics.demo@tadrik.local', phone: '+201001112201', spec: 'الفيزياء', status: 'approved' },
      { code: 'TCH-26-CH42M', name: 'د. ندى طارق الجمل', email: 'nada.chem.demo@tadrik.local', phone: '+201001112202', spec: 'الكيمياء', status: 'approved' },
      { code: 'TCH-26-AR73S', name: 'أ. حسام الدين فؤاد', email: 'hossam.arabic.demo@tadrik.local', phone: '+201001112203', spec: 'اللغة العربية', status: 'approved' },
      { code: 'TCH-26-MT18R', name: 'أ. مريم عادل سليمان', email: 'mariam.math.demo@tadrik.local', phone: '+201001112204', spec: 'الرياضيات', status: 'pending' },
    ];

    const teacherIds = [];
    for (const t of teachers) {
      const u = await tx.query(
        `INSERT INTO public.users (email, normalized_email, phone_e164, password_hash, full_name, account_status, email_verified_at, phone_verified_at)
         VALUES ($1, $1, $2, $3, $4, 'active', now(), now()) RETURNING id`,
        [t.email, t.phone, demoPass, t.name],
      );
      const userId = u.rows[0].id;
      await tx.query('INSERT INTO public.user_roles (user_id, role_id) VALUES ($1, $2)', [userId, roleMap.teacher]);
      const tp = await tx.query(
        `INSERT INTO public.teacher_profiles (user_id, teacher_code, full_name, specialization, approval_status, partnership_notes)
         VALUES ($1, $2, $3, $4, $5, 'حساب معاينة تجريبي') RETURNING id`,
        [userId, t.code, t.name, t.spec, t.status],
      );
      teacherIds.push({ id: tp.rows[0].id, spec: t.spec, status: t.status });
    }

    // Create 3 active teacher classes
    const subSample = await tx.query(
      "SELECT id, code FROM public.subjects WHERE academic_system_id = $1 AND grade_id = $2",
      [sysMap.moe_ar, findGrade('moe_ar', 'sec_3')],
    );
    const subByCode = Object.fromEntries(subSample.rows.map((s) => [s.code, s.id]));

    const cls1 = await tx.query(
      `INSERT INTO public.teacher_classes (teacher_id, subject_id, grade_id, academic_year_id, name, invite_code, schedule_summary)
       VALUES ($1, $2, $3, $4, 'مجموعة الفيزياء المتقدمة - 3 ثانوي', 'CLS-PHY3A', 'السبت والثلاثاء 5 مساءً') RETURNING id`,
      [teacherIds[0].id, subByCode.physics || null, findGrade('moe_ar', 'sec_3'), yearId],
    );
    const cls2 = await tx.query(
      `INSERT INTO public.teacher_classes (teacher_id, subject_id, grade_id, academic_year_id, name, invite_code, schedule_summary)
       VALUES ($1, $2, $3, $4, 'كيمياء ثانوية عامة - المجموعة الذهبية', 'CLS-CHM3B', 'الأحد والأربعاء 7 مساءً') RETURNING id`,
      [teacherIds[1].id, subByCode.chemistry || null, findGrade('moe_ar', 'sec_3'), yearId],
    );

    // 2. Seed 14 synthetic Egyptian high school students across grades & subscription states
    const students = [
      { code: 'ST-26-8K4M9', name: 'يوسف أحمد الشناوي', email: 'youssef.demo@tadrik.local', phone: '+201012340001', sys: 'moe_ar', grd: 'sec_3', trk: 'sci_bio', state: 'active', plan: 'monthly', daysAgo: 48 },
      { code: 'ST-26-3N7P2', name: 'سارة محمد عبدالعزيز', email: 'sara.demo@tadrik.local', phone: '+201012340002', sys: 'moe_lang', grd: 'sec_3', trk: 'sci_math', state: 'active', plan: 'academic_term', daysAgo: 42 },
      { code: 'ST-26-9W2Q5', name: 'عمر خالد المنشاوي', email: 'omar.demo@tadrik.local', phone: '+201012340003', sys: 'moe_ar', grd: 'sec_2', trk: 'literary', state: 'trial', plan: null, daysAgo: 3 },
      { code: 'ST-26-4H8L6', name: 'مريم هاني إبراهيم', email: 'mariam.demo@tadrik.local', phone: '+201012340004', sys: 'moe_ar', grd: 'sec_1', trk: 'general', state: 'pending_req', plan: 'monthly', daysAgo: 5 },
      { code: 'ST-26-6R5T8', name: 'زياد وليد مصطفى', email: 'ziad.demo@tadrik.local', phone: '+201012340005', sys: 'stem', grd: 'sec_3', trk: 'sci_math', state: 'active', plan: 'academic_year', daysAgo: 70 },
      { code: 'ST-26-2C9V4', name: 'نور الهدى سامح', email: 'nour.demo@tadrik.local', phone: '+201012340006', sys: 'moe_lang', grd: 'sec_2', trk: 'sci_bio', state: 'expiring_soon', plan: 'monthly', daysAgo: 26 },
      { code: 'ST-26-7J3X1', name: 'أحمد تامر العزب', email: 'ahmed.demo@tadrik.local', phone: '+201012340007', sys: 'azhar', grd: 'sec_3', trk: 'sci_bio', state: 'expired', plan: 'monthly', daysAgo: 40 },
      { code: 'ST-26-5B6Y7', name: 'ملك أشرف الدسوقي', email: 'malak.demo@tadrik.local', phone: '+201012340008', sys: 'moe_ar', grd: 'sec_1', trk: 'general', state: 'trial', plan: null, daysAgo: 2 },
      { code: 'ST-26-1M8K3', name: 'كريم شريف سلامة', email: 'kareem.demo@tadrik.local', phone: '+201012340009', sys: 'moe_ar', grd: 'sec_3', trk: 'literary', state: 'pending_req', plan: 'academic_term', daysAgo: 6 },
      { code: 'ST-26-8F4D9', name: 'جنى حسام الدين', email: 'jana.demo@tadrik.local', phone: '+201012340010', sys: 'moe_lang', grd: 'sec_1', trk: 'general', state: 'active', plan: 'monthly', daysAgo: 18 },
      { code: 'ST-26-3P2N6', name: 'مصطفى علاء حسن', email: 'mostafa.demo@tadrik.local', phone: '+201012340011', sys: 'moe_ar', grd: 'sec_2', trk: 'sci_bio', state: 'suspended', plan: null, daysAgo: 15 },
      { code: 'ST-26-9L7Z2', name: 'حبيبة عماد رشوان', email: 'habiba.demo@tadrik.local', phone: '+201012340012', sys: 'moe_ar', grd: 'sec_3', trk: 'sci_bio', state: 'active', plan: 'monthly', daysAgo: 10 },
      { code: 'ST-26-4Q1W8', name: 'أدهم ياسر قنديل', email: 'adham.demo@tadrik.local', phone: '+201012340013', sys: 'international', grd: 'sec_2', trk: 'sci_math', state: 'trial', plan: null, daysAgo: 1 },
      { code: 'ST-26-6V5C3', name: 'رنا أيمن بركات', email: 'rana.demo@tadrik.local', phone: '+201012340014', sys: 'moe_ar', grd: 'sec_3', trk: 'sci_math', state: 'active', plan: 'academic_term', daysAgo: 35 },
    ];

    for (let i = 0; i < students.length; i++) {
      const s = students[i];
      const createdAt = new Date(Date.now() - s.daysAgo * 86400000).toISOString();
      const trialEnds = new Date(Date.now() + (7 - Math.min(7, s.daysAgo)) * 86400000).toISOString();
      const accountStatus = s.state === 'suspended' ? 'suspended' : 'active';

      const u = await tx.query(
        `INSERT INTO public.users (
          email, normalized_email, phone_e164, password_hash, full_name,
          account_status, email_verified_at, phone_verified_at, last_login_at, created_at
        )
        VALUES ($1, $1, $2, $3, $4, $5, $6, $6, now() - interval '1 day', $6) RETURNING id`,
        [s.email, s.phone, demoPass, s.name, accountStatus, createdAt],
      );
      const userId = u.rows[0].id;
      await tx.query('INSERT INTO public.user_roles (user_id, role_id) VALUES ($1, $2)', [userId, roleMap.student]);
      await tx.query('INSERT INTO public.user_settings (user_id) VALUES ($1)', [userId]);

      const trialStatus =
        s.state === 'active' || s.state === 'expiring_soon'
          ? 'converted'
          : s.state === 'expired'
          ? 'expired'
          : 'active';

      const sp = await tx.query(
        `INSERT INTO public.student_profiles (
          user_id, student_code, full_name, is_minor, guardian_contact_phone, guardian_consent_status,
          academic_system_id, academic_year_id, grade_id, track_id,
          trial_status, trial_starts_at, trial_ends_at, onboarding_completed_at, created_at
        )
        VALUES ($1, $2, $3, true, '+201099887766', 'verified', $4, $5, $6, $7, $8, $9, $10, $9, $9)
        RETURNING id`,
        [
          userId,
          s.code,
          s.name,
          sysMap[s.sys],
          yearId,
          findGrade(s.sys, s.grd),
          trkMap[s.trk],
          trialStatus,
          createdAt,
          s.state === 'trial' || s.state === 'pending_req'
            ? new Date(Date.now() + (7 - (i % 5)) * 86400000).toISOString()
            : trialEnds,
        ],
      );
      const studentId = sp.rows[0].id;

      await tx.query(
        `INSERT INTO public.consent_records (subject_user_id, guardian_contact, consent_type, status, granted_at, expires_at)
         VALUES ($1, '+201099887766', 'minor_data_processing', 'granted', $2, now() + interval '365 days')`,
        [userId, createdAt],
      );

      if (s.grd === 'sec_3' && i < 6) {
        await tx.query(
          `INSERT INTO public.class_members (class_id, student_id, membership_status, joined_at)
           VALUES ($1, $2, 'active', now()) ON CONFLICT DO NOTHING`,
          [i % 2 === 0 ? cls1.rows[0].id : cls2.rows[0].id, studentId],
        );
      }

      if (s.state === 'active' || s.state === 'expiring_soon' || s.state === 'expired') {
        const pl = planMap[s.plan];
        const subStart = new Date(Date.now() - Math.max(2, s.daysAgo - 5) * 86400000);
        let subEnd;
        let subStatus = 'active';
        if (s.state === 'expiring_soon') {
          subEnd = new Date(Date.now() + 4 * 86400000);
        } else if (s.state === 'expired') {
          subEnd = new Date(Date.now() - 3 * 86400000);
          subStatus = 'expired';
        } else {
          subEnd = new Date(subStart.getTime() + pl.duration_days * 86400000);
        }

        const subIns = await tx.query(
          `INSERT INTO public.subscriptions (student_id, plan_id, status, starts_at, ends_at, activated_at)
           VALUES ($1, $2, $3, $4, $5, $4) RETURNING id`,
          [studentId, pl.id, subStatus, subStart.toISOString(), subEnd.toISOString()],
        );

        await tx.query(
          `INSERT INTO public.payments (student_id, subscription_id, amount_egp, currency, payment_method, status, paid_at, notes)
           VALUES ($1, $2, $3, 'EGP', $4, 'verified_paid', $5, 'تحصيل تجريبي للمعاينة')`,
          [studentId, subIns.rows[0].id, pl.price_egp, i % 2 === 0 ? 'vodafone_cash' : 'instapay', subStart.toISOString()],
        );
      }

      if (s.state === 'pending_req') {
        const pl = planMap[s.plan];
        const reqCode = `REQ-26-DM${i}9A`;
        await tx.query(
          `INSERT INTO public.subscription_requests (
            request_code, student_id, plan_id, requested_duration_label,
            full_name_snapshot, student_code_snapshot, phone_snapshot, email_snapshot,
            grade_snapshot, system_snapshot, preferred_contact_method, student_notes, status
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'whatsapp', 'تم التحويل عبر فودافون كاش وفي انتظار التفعيل', 'pending_review')`,
          [
            reqCode,
            studentId,
            pl.id,
            `${pl.duration_days} يوم`,
            s.name,
            s.code,
            s.phone,
            s.email,
            s.grd === 'sec_1' ? 'الصف الأول الثانوي' : s.grd === 'sec_2' ? 'الصف الثاني الثانوي' : 'الصف الثالث الثانوي',
            s.sys === 'moe_ar' ? 'ثانوية عامة — عربي' : 'ثانوية عامة — لغات',
          ],
        );
      }
    }
  });

  await db.close();
  console.log('Local preview demo dataset seeded successfully.');
  await seedPhase3PreviewData();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
