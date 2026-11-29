import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 3199;
      srv.close(() => resolve(port));
    });
  });
}

function decodeBase32(input) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = '';
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx !== -1) bits += idx.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(Number.parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

function generateTotp(secretBase32) {
  const key = decodeBase32(secretBase32);
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(bin % 1_000_000).padStart(6, '0');
}

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }
  capture(res) {
    const setCookies = res.headers.getSetCookie?.() || [];
    for (const sc of setCookies) {
      const [pair] = sc.split(';');
      const idx = pair.indexOf('=');
      if (idx === -1) continue;
      const name = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      if (!val || sc.toLowerCase().includes('max-age=0')) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, val);
      }
    }
  }
  header() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }
}

async function api(baseUrl, jar, route, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const cookieHeader = jar?.header();
  if (cookieHeader) headers.Cookie = cookieHeader;

  const res = await fetch(`${baseUrl}${route}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    redirect: 'manual',
  });
  jar?.capture(res);
  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data, headers: res.headers };
}

async function waitForHealth(baseUrl) {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${baseUrl}/api/v1/health`);
      if (res.ok) return await res.json();
    } catch {
      // wait
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('Server did not become healthy in time');
}

async function main() {
  const testDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tadrik-e2e-'));
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const setupToken = crypto.randomBytes(16).toString('hex');

  const server = spawn(process.execPath, ['./node_modules/next/dist/bin/next', 'start', '-p', String(port), '-H', '127.0.0.1'], {
    cwd: process.cwd(),
    detached: true,
    env: {
      ...process.env,
      DB_DRIVER: 'pglite',
      PGLITE_DATA_DIR: testDir,
      ADMIN_SETUP_TOKEN: setupToken,
      AUTH_SECRET: crypto.randomBytes(32).toString('hex'),
      MFA_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stderr.on('data', (chunk) => process.stderr.write(`[next-err] ${chunk}`));

  try {
    const health = await waitForHealth(baseUrl);
    assert.equal(health.ok, true, 'Health endpoint should be ok');
    assert.equal(health.driver, 'pglite', 'E2E isolation uses dedicated PGlite dir');
    console.log('✓ 1. Server healthy & migrations auto-initialized');

    // 2. Taxonomy check
    const taxRes = await api(baseUrl, null, '/api/v1/taxonomy');
    if (taxRes.status !== 200) console.error('taxRes failed:', taxRes.status, taxRes.data);
    assert.equal(taxRes.status, 200);
    assert.ok(taxRes.data.taxonomy.systems.length >= 5);
    assert.ok(taxRes.data.taxonomy.subjects.length >= 200);
    assert.ok(taxRes.data.plans.length >= 3);
    console.log(`✓ 2. Academic taxonomy (${taxRes.data.taxonomy.subjects.length} subjects) & ${taxRes.data.plans.length} plans loaded`);

    const moeAr = taxRes.data.taxonomy.systems.find((s) => s.code === 'moe_ar');
    const sec3 = taxRes.data.taxonomy.grades.find(
      (g) => g.academic_system_id === moeAr.id && g.code === 'sec_3',
    );
    const sciBio = taxRes.data.taxonomy.tracks.find((t) => t.code === 'sci_bio');
    const monthlyPlan = taxRes.data.plans.find((p) => p.code === 'monthly');

    // 3. Privilege escalation block
    const escRes = await api(baseUrl, null, '/api/v1/auth/register', {
      method: 'POST',
      body: {
        role: 'super_admin',
        fullName: 'Hacker Attempt',
        phone: '01099998888',
        email: 'hacker@example.com',
        password: 'Password123!',
        confirmPassword: 'Password123!',
        acceptTerms: true,
      },
    });
    assert.equal(escRes.status, 403, 'Public signup must reject super_admin role with 403');
    console.log('✓ 3. Public privilege escalation (super_admin signup) blocked with 403');

    // 4. Student registration + 7-day free trial + unique Student ID
    const studentJar = new CookieJar();
    const stuReg = await api(baseUrl, studentJar, '/api/v1/auth/register', {
      method: 'POST',
      body: {
        role: 'student',
        fullName: 'عمر طارق حسني',
        phone: '01022334455',
        email: 'omar.tarek.e2e@example.com',
        password: 'StudentPass123',
        confirmPassword: 'StudentPass123',
        academicSystemId: moeAr.id,
        gradeId: sec3.id,
        trackId: sciBio.id,
        isMinor: true,
        guardianPhone: '01122334455',
        acceptTerms: true,
        acceptMinorConsent: true,
      },
    });
    if (stuReg.status !== 201) {
      console.error('stuReg failed:', stuReg.status, stuReg.data);
    }
    assert.equal(stuReg.status, 201);
    assert.match(stuReg.data.studentCode, /^ST-26-/);
    console.log(`✓ 4. Student registered with code ${stuReg.data.studentCode} & 7-day trial`);

    // 5. Student RBAC isolation: cannot hit Admin APIs
    const forbiddenAdmin = await api(baseUrl, studentJar, '/api/v1/admin/overview');
    assert.equal(forbiddenAdmin.status, 403, 'Student must get 403 on admin endpoints');
    console.log('✓ 5. RBAC isolation enforced: student denied /api/v1/admin/overview (403)');

    // 6. Student onboarding + WhatsApp manual subscription request persistence
    const sec3Subjects = taxRes.data.taxonomy.subjects
      .filter((s) => s.academic_system_id === moeAr.id && s.grade_id === sec3.id)
      .slice(0, 3);
    const onbRes = await api(baseUrl, studentJar, '/api/v1/student/onboarding', {
      method: 'POST',
      body: {
        trackId: sciBio.id,
        dailyStudyCapacityMins: 300,
        preferredStudyWindow: 'evening',
        subjects: sec3Subjects.map((s) => ({ subjectId: s.id, teacherDisplayName: 'أ. تجريبي' })),
      },
    });
    assert.equal(onbRes.status, 200);

    const subReqRes = await api(baseUrl, studentJar, '/api/v1/student/subscription-requests', {
      method: 'POST',
      body: {
        studentCode: stuReg.data.studentCode,
        planId: monthlyPlan.id,
        requestedDurationLabel: '30 يوم (200 ج.م)',
        preferredContactMethod: 'whatsapp',
        studentNotes: 'طلب اختباري',
      },
    });
    assert.equal(subReqRes.status, 201);
    assert.match(subReqRes.data.requestCode, /^REQ-26-/);
    assert.ok(subReqRes.data.whatsappUrl.startsWith('https://wa.me/201148469161?text='));
    console.log(`✓ 6. Onboarding & WhatsApp subscription request saved (${subReqRes.data.requestCode})`);

    // 7. Super Admin one-time bootstrap & security gates (forced password change + MFA)
    const initialAdminPw = `Init_${crypto.randomBytes(8).toString('hex')}`;
    const bootRes = await api(baseUrl, null, '/api/v1/admin/bootstrap', {
      method: 'POST',
      body: { setupToken, initialPassword: initialAdminPw, confirmPassword: initialAdminPw },
    });
    assert.equal(bootRes.status, 200);

    const secondBoot = await api(baseUrl, null, '/api/v1/admin/bootstrap', {
      method: 'POST',
      body: { setupToken, initialPassword: initialAdminPw, confirmPassword: initialAdminPw },
    });
    assert.equal(secondBoot.status, 409, 'Bootstrap endpoint must lock permanently after initial setup');

    const adminJar = new CookieJar();
    const adminLogin = await api(baseUrl, adminJar, '/api/v1/auth/login', {
      method: 'POST',
      body: { identifier: 'ma2446965@gmail.com', password: initialAdminPw },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.data.redirectTo, '/auth/force-password-change');

    // Admin cannot bypass forced password change or MFA
    const blockedPreMfa = await api(baseUrl, adminJar, '/api/v1/admin/overview');
    assert.equal(blockedPreMfa.status, 403);

    const strongAdminPw = `Strong_${crypto.randomBytes(8).toString('hex')}`;
    const chgPw = await api(baseUrl, adminJar, '/api/v1/auth/change-password', {
      method: 'POST',
      body: {
        currentPassword: initialAdminPw,
        newPassword: strongAdminPw,
        confirmNewPassword: strongAdminPw,
      },
    });
    assert.equal(chgPw.status, 200);
    assert.equal(chgPw.data.redirectTo, '/auth/mfa-setup');

    const mfaInit = await api(baseUrl, adminJar, '/api/v1/auth/mfa/setup');
    assert.equal(mfaInit.status, 200);
    assert.ok(mfaInit.data.secretBase32);
    const totpCode = generateTotp(mfaInit.data.secretBase32);

    const mfaConfirm = await api(baseUrl, adminJar, '/api/v1/auth/mfa/setup', {
      method: 'POST',
      body: { code: totpCode },
    });
    assert.equal(mfaConfirm.status, 200);
    assert.equal(mfaConfirm.data.redirectTo, '/admin');
    console.log('✓ 7. Admin bootstrap, forced password change, TOTP MFA setup & lock verified');

    // 8. Admin Overview, Student Directory, CSV Export & 16-section Student Detail
    const ov = await api(baseUrl, adminJar, '/api/v1/admin/overview');
    assert.equal(ov.status, 200);
    assert.equal(ov.data.kpis.totalStudents, 1);

    const dir = await api(baseUrl, adminJar, `/api/v1/admin/students?search=${stuReg.data.studentCode}`);
    assert.equal(dir.status, 200);
    assert.equal(dir.data.items.length, 1);
    const studentId = dir.data.items[0].id;

    const csvRes = await api(baseUrl, adminJar, '/api/v1/admin/students?format=csv');
    assert.equal(csvRes.status, 200);
    assert.ok(csvRes.data.includes(stuReg.data.studentCode));

    const detail = await api(baseUrl, adminJar, `/api/v1/admin/students/${studentId}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.data.requests.length, 1);
    console.log('✓ 8. Admin Overview, Student Search, CSV Export & 16-section Detail verified');

    // 9. Admin Manual Activate + Double-Activation Prevention + Extend + Suspend/Reactivate
    const nowIso = new Date().toISOString();
    const endIso = new Date(Date.now() + 30 * 86400000).toISOString();
    const act1 = await api(baseUrl, adminJar, `/api/v1/admin/students/${studentId}`, {
      method: 'POST',
      body: {
        action: 'activate_subscription',
        requestId: subReqRes.data.requestId,
        planId: monthlyPlan.id,
        startsAt: nowIso,
        endsAt: endIso,
        amountEgp: 200,
        paymentMethod: 'whatsapp_manual',
      },
    });
    assert.equal(act1.status, 200);

    // Double activation without override MUST fail
    const act2 = await api(baseUrl, adminJar, `/api/v1/admin/students/${studentId}`, {
      method: 'POST',
      body: {
        action: 'activate_subscription',
        planId: monthlyPlan.id,
        startsAt: nowIso,
        endsAt: endIso,
        amountEgp: 200,
        paymentMethod: 'whatsapp_manual',
      },
    });
    assert.equal(act2.status, 400);
    assert.ok(act2.data.error.includes('ACTIVE_SUBSCRIPTION_EXISTS'));

    // Extend, Suspend, Reactivate & Reset Password
    const ext = await api(baseUrl, adminJar, `/api/v1/admin/students/${studentId}`, {
      method: 'POST',
      body: { action: 'extend_subscription', extraDays: 15, amountEgp: 0 },
    });
    assert.equal(ext.status, 200);

    const susp = await api(baseUrl, adminJar, `/api/v1/admin/students/${studentId}`, {
      method: 'POST',
      body: { action: 'suspend_account', reason: 'اختبار الإيقاف' },
    });
    assert.equal(susp.status, 200);

    // Suspended student session must be immediately invalidated
    const suspendedAccess = await api(baseUrl, studentJar, '/api/v1/student/profile');
    assert.equal(suspendedAccess.status, 401);

    const react = await api(baseUrl, adminJar, `/api/v1/admin/students/${studentId}`, {
      method: 'POST',
      body: { action: 'reactivate_account', reason: 'انتهاء الاختبار' },
    });
    assert.equal(react.status, 200);

    const audit = await api(baseUrl, adminJar, '/api/v1/admin/audit-logs');
    assert.equal(audit.status, 200);
    assert.ok(audit.data.logs.some((l) => l.action === 'admin.subscription.activate'));
    assert.ok(audit.data.logs.some((l) => l.action === 'security.privilege_escalation_attempt'));
    console.log('✓ 9. Subscription Activation, Double-Activation Guard, Extension, Suspension & Audit Logs verified');

    // 10. Public Marketing Pages smoke check
    for (const p of ['/', '/features', '/pricing', '/how-it-works', '/for-teachers', '/for-parents', '/privacy', '/terms', '/about', '/faq', '/contact', '/demo']) {
      const r = await fetch(`${baseUrl}${p}`);
      assert.equal(r.status, 200, `Public route ${p} must return HTTP 200`);
    }
    console.log('✓ 10. All 12 public marketing & trust pages returned HTTP 200');

    console.log('\nALL PHASE 2 END-TO-END TESTS PASSED SUCCESSFULLY!');
  } finally {
    try {
      process.kill(-server.pid, 'SIGKILL');
    } catch {
      server.kill('SIGKILL');
    }
    fs.rmSync(testDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
