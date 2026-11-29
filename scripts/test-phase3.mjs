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
      const port = typeof addr === 'object' && addr ? addr.port : 3198;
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
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-json response
  }
  return { status: res.status, json, text };
}

async function waitForHealth(baseUrl, timeoutMs = 45000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const r = await fetch(`${baseUrl}/api/v1/health`);
      if (r.ok) return await r.json();
    } catch {
      // wait
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('Server health check timed out');
}

async function main() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tadrik-phase3-'));
  const port = await getFreePort();
  const baseUrl = `http://127.0.0.1:${port}`;
  const setupToken = crypto.randomBytes(16).toString('hex');

  console.log(`1) Starting isolated production server on port ${port}...`);
  const nextBin = path.resolve(process.cwd(), 'node_modules/next/dist/bin/next');
  const server = spawn(process.execPath, [nextBin, 'start', '-H', '127.0.0.1', '-p', String(port)], {
    cwd: process.cwd(),
    detached: true,
    env: {
      ...process.env,
      DB_DRIVER: 'pglite',
      PGLITE_DATA_DIR: tempDir,
      ADMIN_SETUP_TOKEN: setupToken,
      AUTH_SECRET: crypto.randomBytes(32).toString('hex'),
      MFA_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let serverLogs = '';
  server.stdout.on('data', (d) => (serverLogs += d.toString()));
  server.stderr.on('data', (d) => (serverLogs += d.toString()));

  try {
    const health = await waitForHealth(baseUrl);
    assert.equal(health.ok, true);
    console.log('✓ 1. Server healthy & PGlite migrations auto-applied');

    const tax = await api(baseUrl, null, '/api/v1/taxonomy');
    assert.equal(tax.status, 200);
    const moeAr = tax.json.taxonomy.systems.find((s) => s.code === 'moe_ar');
    const sec3 = tax.json.taxonomy.grades.find((g) => g.academic_system_id === moeAr.id && g.code === 'sec_3');
    const sciBio = tax.json.taxonomy.tracks.find((t) => t.code === 'sci_bio');
    const sec3Subjects = tax.json.taxonomy.subjects
      .filter((s) => s.academic_system_id === moeAr.id && s.grade_id === sec3.id)
      .slice(0, 3);

    // 2. Register Student 1 & Student 2 (outsider)
    const studentJar = new CookieJar();
    const s1Reg = await api(baseUrl, studentJar, '/api/v1/auth/register', {
      method: 'POST',
      body: {
        role: 'student',
        fullName: 'أحمد سامي علي',
        email: 'ahmed.sami.p3@example.com',
        phone: '01033334444',
        password: 'StudentPass!2026',
        confirmPassword: 'StudentPass!2026',
        academicSystemId: moeAr.id,
        gradeId: sec3.id,
        trackId: sciBio.id,
        isMinor: true,
        guardianPhone: '01099998888',
        acceptTerms: true,
        acceptMinorConsent: true,
      },
    });
    assert.equal(s1Reg.status, 201, `s1Reg failed: ${s1Reg.text}`);
    const student1Code = s1Reg.json.studentCode;

    const student2Jar = new CookieJar();
    const s2Reg = await api(baseUrl, student2Jar, '/api/v1/auth/register', {
      method: 'POST',
      body: {
        role: 'student',
        fullName: 'محمود خارج المجموعة',
        email: 'outsider.p3@example.com',
        phone: '01033335555',
        password: 'StudentPass!2026',
        confirmPassword: 'StudentPass!2026',
        academicSystemId: moeAr.id,
        gradeId: sec3.id,
        trackId: sciBio.id,
        isMinor: true,
        guardianPhone: '01099997777',
        acceptTerms: true,
        acceptMinorConsent: true,
      },
    });
    assert.equal(s2Reg.status, 201);
    const outsiderCode = s2Reg.json.studentCode;
    console.log(`✓ 2. Registered Student 1 (${student1Code}) and Outsider (${outsiderCode})`);

    // 3. Onboarding + Missed Lesson Backlog Recovery + Rebalancing
    const obRes = await api(baseUrl, studentJar, '/api/v1/student/onboarding', {
      method: 'POST',
      body: {
        trackId: sciBio.id,
        dailyStudyCapacityMins: 240,
        preferredStudyWindow: 'evening',
        subjects: sec3Subjects.map((s) => ({
          subjectId: s.id,
          teacherDisplayName: 'أ. كريم',
          studyPlatformName: 'منصة تادريك',
          priorityWeight: 2,
        })),
      },
    });
    assert.equal(obRes.status, 200);

    const obGet = await api(baseUrl, studentJar, '/api/v1/student/onboarding');
    assert.equal(obGet.status, 200);
    const stuSubId = obGet.json.enrolledSubjects[0].id;
    const subjectId = obGet.json.enrolledSubjects[0].subject_id;

    const createL = await api(baseUrl, studentJar, '/api/v1/student/planner', {
      method: 'POST',
      body: {
        kind: 'create_lesson',
        studentSubjectId: stuSubId,
        title: 'حصة الديناميكا الفائتة',
        startsAt: new Date().toISOString(),
        durationMins: 90,
      },
    });
    assert.equal(createL.status, 201);

    const missL = await api(baseUrl, studentJar, '/api/v1/student/planner', {
      method: 'POST',
      body: {
        kind: 'lesson_attendance',
        lessonId: createL.json.lessonId,
        attendanceStatus: 'missed',
      },
    });
    assert.equal(missL.status, 200);
    assert.equal(missL.json.recoveryTasksCreated, 2);

    const planner1 = await api(baseUrl, studentJar, '/api/v1/student/planner');
    const backlogItems = planner1.json.tasks.filter((t) => t.is_backlog);
    assert.equal(backlogItems.length, 2, 'Expected 2 recovery chunks for missed lesson');
    assert.ok(planner1.json.todaySchedule.blocks_json.length >= 1, 'Expected today schedule block');
    console.log('✓ 3. Onboarding + Missed Lesson Auto-Recovery (2 chunks) + Capacity Rebalance verified');

    // 4. Focus Mode Timer & Task Completion
    const focusStart = await api(baseUrl, studentJar, '/api/v1/student/focus', {
      method: 'POST',
      body: {
        kind: 'start',
        taskId: backlogItems[0].id,
        plannedMins: 25,
        breakMins: 5,
      },
    });
    assert.equal(focusStart.status, 201);

    const focusEnd = await api(baseUrl, studentJar, '/api/v1/student/focus', {
      method: 'POST',
      body: {
        kind: 'finish',
        sessionId: focusStart.json.sessionId,
        actualMins: 25,
        status: 'completed',
        markTaskCompleted: true,
      },
    });
    assert.equal(focusEnd.status, 200);

    const focusStats = await api(baseUrl, studentJar, '/api/v1/student/focus');
    assert.equal(focusStats.json.summary.completed_count, 1);
    console.log('✓ 4. Focus Mode session lifecycle & automatic task completion verified');

    // 5. Exam Radar + Honest Topic Mastery Separation (< 2 exams => insufficient_data!)
    const exams0 = await api(baseUrl, studentJar, '/api/v1/student/exams');
    const topicForSub = exams0.json.availableTopics.find((t) => t.subject_id === subjectId);
    assert.ok(topicForSub, 'Expected topic from taxonomy');

    const ex1 = await api(baseUrl, studentJar, '/api/v1/student/exams', {
      method: 'POST',
      body: {
        kind: 'create_exam',
        studentSubjectId: stuSubId,
        title: 'اختبار الوحدة 1',
        examDate: new Date().toISOString(),
        maxScore: 50,
        coveredTopicIds: [topicForSub.id],
      },
    });
    assert.equal(ex1.status, 201);

    const res1 = await api(baseUrl, studentJar, '/api/v1/student/exams', {
      method: 'POST',
      body: {
        kind: 'record_result',
        examId: ex1.json.examId,
        scoreObtained: 45,
        maxScore: 50,
      },
    });
    assert.equal(res1.status, 201);
    assert.equal(res1.json.percentage, 90);

    const exams1 = await api(baseUrl, studentJar, '/api/v1/student/exams');
    assert.equal(exams1.json.results[0].is_estimated, false);
    assert.equal(
      exams1.json.topicMastery[0].mastery_level,
      'insufficient_data',
      'Must NOT make assertive mastery claim after only 1 exam!',
    );

    const ex2 = await api(baseUrl, studentJar, '/api/v1/student/exams', {
      method: 'POST',
      body: {
        kind: 'create_exam',
        studentSubjectId: stuSubId,
        title: 'اختبار الوحدة 2',
        examDate: new Date().toISOString(),
        maxScore: 50,
        coveredTopicIds: [topicForSub.id],
      },
    });
    await api(baseUrl, studentJar, '/api/v1/student/exams', {
      method: 'POST',
      body: {
        kind: 'record_result',
        examId: ex2.json.examId,
        scoreObtained: 44,
        maxScore: 50,
      },
    });
    const exams2 = await api(baseUrl, studentJar, '/api/v1/student/exams');
    assert.equal(exams2.json.topicMastery[0].mastery_level, 'strong');
    console.log('✓ 5. Exam Radar, verified grades (is_estimated=false) & honest Topic Mastery verified');

    // 6. Decoupled AI Engine + Feedback + PDPL Consent Gate + Quota Enforcement
    const aiIns = await api(baseUrl, studentJar, '/api/v1/student/ai', {
      method: 'POST',
      body: { kind: 'generate_insight', insightType: 'daily_priority' },
    });
    assert.equal(aiIns.status, 201);
    assert.ok(aiIns.json.payload.dataCompletenessScore > 0);

    const aiFb = await api(baseUrl, studentJar, '/api/v1/student/ai', {
      method: 'POST',
      body: { kind: 'feedback', insightId: aiIns.json.insightId, decision: 'accepted' },
    });
    assert.equal(aiFb.status, 200);

    const aiChat = await api(baseUrl, studentJar, '/api/v1/student/ai', {
      method: 'POST',
      body: { kind: 'chat', prompt: 'إزاي أتعامل مع الحصص المتراكمة؟' },
    });
    assert.equal(aiChat.status, 201);
    assert.ok(aiChat.json.reply.length > 20);

    // Exhaust trial daily AI quota (default 5/day, used 2 -> 3 more pass, 6th rejected!)
    for (let k = 0; k < 3; k++) {
      const extra = await api(baseUrl, studentJar, '/api/v1/student/ai', {
        method: 'POST',
        body: { kind: 'chat', prompt: `سؤال رصيد ${k}` },
      });
      assert.equal(extra.status, 201);
    }
    const overQuota = await api(baseUrl, studentJar, '/api/v1/student/ai', {
      method: 'POST',
      body: { kind: 'chat', prompt: 'فوق الحد اليومي' },
    });
    assert.equal(overQuota.status, 400, 'Trial daily AI quota limit must block 6th call');

    // Withdraw AI consent -> must also block cleanly!
    await api(baseUrl, studentJar, '/api/v1/student/privacy', {
      method: 'POST',
      body: { consentType: 'ai_analysis', status: 'withdrawn' },
    });
    const aiBlocked = await api(baseUrl, studentJar, '/api/v1/student/ai', {
      method: 'POST',
      body: { kind: 'chat', prompt: 'سؤال بعد سحب الموافقة' },
    });
    assert.equal(aiBlocked.status, 400);
    console.log('✓ 6. Decoupled AI Engine, feedback, daily quota enforcement & PDPL consent gate verified');

    // 7. Pre-Approval Import Engine (Stage -> Preview -> Commit)
    const staged = await api(baseUrl, studentJar, '/api/v1/student/imports', {
      method: 'POST',
      body: {
        kind: 'stage',
        sourceType: 'csv',
        importKind: 'grade',
        rawContent: 'Subject,Title,Score,Max\nالفيزياء,اختبار مستورد,39,40',
      },
    });
    assert.equal(staged.status, 201);
    assert.equal(staged.json.validRows, 1);

    const beforeCommitExams = await api(baseUrl, studentJar, '/api/v1/student/exams');
    assert.equal(
      beforeCommitExams.json.results.some((r) => r.exam_title === 'اختبار مستورد'),
      false,
    );

    const committed = await api(baseUrl, studentJar, '/api/v1/student/imports', {
      method: 'POST',
      body: { kind: 'commit', jobId: staged.json.jobId },
    });
    assert.equal(committed.status, 200);
    assert.equal(committed.json.committedCount, 1);

    const afterCommitExams = await api(baseUrl, studentJar, '/api/v1/student/exams');
    assert.equal(
      afterCommitExams.json.results.some((r) => r.exam_title === 'اختبار مستورد' && r.source === 'csv_import'),
      true,
    );
    console.log('✓ 7. Pre-Approval CSV Import Staging -> Preview -> Commit verified');

    // 8. Role-Isolated Teacher Portal + Bulk CSV Isolation + Super Admin approval
    const teacherJar = new CookieJar();
    const tReg = await api(baseUrl, teacherJar, '/api/v1/auth/register', {
      method: 'POST',
      body: {
        role: 'teacher',
        fullName: 'أ. محمود مدرس الفيزياء',
        email: 'teacher.p3@example.com',
        phone: '01077776666',
        password: 'TeacherPass!2026',
        confirmPassword: 'TeacherPass!2026',
        specialization: 'الفيزياء',
        acceptTerms: true,
      },
    });
    assert.equal(tReg.status, 201, `tReg failed: ${tReg.text}`);

    const unapprovedCreate = await api(baseUrl, teacherJar, '/api/v1/teacher/dashboard', {
      method: 'POST',
      body: { kind: 'create_class', name: 'مجموعة قبل الاعتماد' },
    });
    assert.equal(unapprovedCreate.status, 400);

    // Bootstrap admin -> login -> change pw -> TOTP MFA -> approve teacher
    const initAdminPw = `InitAdm_${crypto.randomBytes(8).toString('hex')}`;
    const strongAdminPw = `StrongAdm_${crypto.randomBytes(8).toString('hex')}`;
    const bootRes = await api(baseUrl, null, '/api/v1/admin/bootstrap', {
      method: 'POST',
      body: { setupToken, initialPassword: initAdminPw, confirmPassword: initAdminPw },
    });
    assert.equal(bootRes.status, 200);

    const adminJar = new CookieJar();
    const admLogin = await api(baseUrl, adminJar, '/api/v1/auth/login', {
      method: 'POST',
      body: { identifier: 'ma2446965@gmail.com', password: initAdminPw },
    });
    assert.equal(admLogin.status, 200);

    await api(baseUrl, adminJar, '/api/v1/auth/change-password', {
      method: 'POST',
      body: {
        currentPassword: initAdminPw,
        newPassword: strongAdminPw,
        confirmNewPassword: strongAdminPw,
      },
    });
    const mfaInit = await api(baseUrl, adminJar, '/api/v1/auth/mfa/setup');
    const totp = generateTotp(mfaInit.json.secretBase32);
    const mfaSetupRes = await api(baseUrl, adminJar, '/api/v1/auth/mfa/setup', {
      method: 'POST',
      body: { code: totp },
    });
    assert.equal(mfaSetupRes.status, 200);

    const teachersList = await api(baseUrl, adminJar, '/api/v1/admin/teachers');
    const pendingTeacher = teachersList.json.teachers.find((t) => t.email === 'teacher.p3@example.com');
    assert.ok(pendingTeacher);

    const approveRes = await api(baseUrl, adminJar, '/api/v1/admin/teachers', {
      method: 'PATCH',
      body: { teacherId: pendingTeacher.id, approvalStatus: 'approved' },
    });
    assert.equal(approveRes.status, 200);

    const clsCreate = await api(baseUrl, teacherJar, '/api/v1/teacher/dashboard', {
      method: 'POST',
      body: {
        kind: 'create_class',
        name: 'مجموعة المراجعة النهائية',
        subjectId,
        gradeId: sec3.id,
      },
    });
    assert.equal(clsCreate.status, 201);
    const inviteCode = clsCreate.json.inviteCode;

    const joinRes = await api(baseUrl, studentJar, '/api/v1/student/classes', {
      method: 'POST',
      body: { inviteCode },
    });
    assert.equal(joinRes.status, 201);

    const pubAssign = await api(baseUrl, teacherJar, '/api/v1/teacher/dashboard', {
      method: 'POST',
      body: {
        kind: 'publish_assignment',
        classId: clsCreate.json.classId,
        title: 'شيت الفصل الأول',
      },
    });
    assert.equal(pubAssign.status, 201);
    assert.equal(pubAssign.json.syncedStudents, 1);

    const bulkRes = await api(baseUrl, teacherJar, '/api/v1/teacher/dashboard', {
      method: 'POST',
      body: {
        kind: 'import_grades',
        classId: clsCreate.json.classId,
        examTitle: 'اختبار المجموعة التنافسي',
        maxScore: 60,
        csvText: `Code,Score\n${student1Code},56\n${outsiderCode},59`,
        commitNow: true,
      },
    });
    assert.equal(bulkRes.status, 201);
    assert.equal(bulkRes.json.matchedCount, 1, 'Only enrolled consented student should match!');
    assert.equal(bulkRes.json.unclaimedCount, 1, 'Non-member student must remain isolated/unclaimed!');
    console.log('✓ 8. Role-Isolated Teacher Portal, Invite Join, Assignment Sync & Bulk CSV Isolation verified');

    // 9. Consented Parent Portal
    const parentJar = new CookieJar();
    const pReg = await api(baseUrl, parentJar, '/api/v1/auth/register', {
      method: 'POST',
      body: {
        role: 'parent',
        fullName: 'سامي علي والد أحمد',
        email: 'parent.p3@example.com',
        phone: '01088887777',
        password: 'ParentPass!2026',
        confirmPassword: 'ParentPass!2026',
        relationType: 'father',
        acceptTerms: true,
      },
    });
    assert.equal(pReg.status, 201, `pReg failed: ${pReg.text}`);

    const linkFail = await api(baseUrl, parentJar, '/api/v1/parent/portal', {
      method: 'POST',
      body: { studentCode: student1Code },
    });
    assert.equal(linkFail.status, 400);

    await api(baseUrl, studentJar, '/api/v1/student/privacy', {
      method: 'POST',
      body: { consentType: 'parent_portal_link', status: 'granted' },
    });
    const linkOk = await api(baseUrl, parentJar, '/api/v1/parent/portal', {
      method: 'POST',
      body: { studentCode: student1Code, guardianPhoneLast4: '8888' },
    });
    assert.equal(linkOk.status, 201);

    const parentView = await api(baseUrl, parentJar, '/api/v1/parent/portal');
    assert.equal(parentView.status, 200);
    assert.equal(parentView.json.children.length, 1);
    assert.ok(parentView.json.children[0].subjectAverages.length >= 1);

    await api(baseUrl, studentJar, '/api/v1/student/privacy', {
      method: 'POST',
      body: { consentType: 'parent_portal_link', status: 'withdrawn' },
    });
    const parentAfterRevoke = await api(baseUrl, parentJar, '/api/v1/parent/portal');
    assert.equal(parentAfterRevoke.json.children.length, 0);
    console.log('✓ 9. Consented Parent Portal link, scoped metrics & immediate PDPL revocation verified');

    // 10. All Phase 3 authenticated pages return HTTP 200
    for (const p of [
      '/student',
      '/student/planner',
      '/student/focus',
      '/student/exams',
      '/student/ai',
      '/student/imports',
      '/student/subscription',
    ]) {
      const pageRes = await api(baseUrl, studentJar, p);
      assert.equal(pageRes.status, 200, `Student page ${p} failed with ${pageRes.status}`);
    }
    assert.equal((await api(baseUrl, teacherJar, '/teacher')).status, 200);
    assert.equal((await api(baseUrl, parentJar, '/parent')).status, 200);
    console.log('✓ 10. All Phase 3 Student, Teacher, and Parent pages verified HTTP 200');

    console.log('\nALL PHASE 3 E2E VERIFICATION ASSERTIONS PASSED SUCCESSFULLY!');
  } catch (err) {
    console.error('\nPHASE 3 VERIFICATION FAILED:', err);
    console.error('\n--- Server Logs ---\n', serverLogs.slice(-4000));
    process.exitCode = 1;
  } finally {
    if (server?.pid) {
      try {
        process.kill(-server.pid, 'SIGTERM');
      } catch {
        server.kill('SIGKILL');
      }
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

main();
