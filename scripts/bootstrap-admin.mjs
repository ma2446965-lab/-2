import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import { runMigrations } from './run-migrations.mjs';

const DEFAULT_ADMIN_EMAIL = 'ma2446965@gmail.com';

function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

async function hashPasswordScrypt(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, buf) =>
      err ? reject(err) : resolve(buf),
    );
  });
  return `scrypt$16384$8$1$${salt}$${derived.toString('hex')}`;
}

function promptHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl._writeToOutput = function _writeToOutput(str) {
      if (str.includes(question)) rl.output.write(question);
    };
    rl.question(question, (answer) => {
      rl.output.write('\n');
      rl.close();
      resolve(answer);
    });
  });
}

async function main() {
  loadEnvFile();
  const migrationResult = await runMigrations();

  const email = (process.env.ADMIN_BOOTSTRAP_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
  const phone = process.env.ADMIN_BOOTSTRAP_PHONE || '+201148469161';

  let initialPassword = process.env.ADMIN_INITIAL_PASSWORD;
  if (!initialPassword) {
    if (!process.stdin.isTTY) {
      console.error('Error: Provide initial password interactively in TTY or via ADMIN_INITIAL_PASSWORD env var.');
      process.exit(1);
    }
    initialPassword = await promptHidden(`Enter initial Super Admin password for ${email} (min 12 chars): `);
    const confirm = await promptHidden('Confirm initial Super Admin password: ');
    if (initialPassword !== confirm) {
      console.error('Passwords do not match.');
      process.exit(1);
    }
  }

  if (!initialPassword || initialPassword.length < 10) {
    console.error('Error: Initial Super Admin password must be at least 10 characters.');
    process.exit(1);
  }

  const passwordHash = await hashPasswordScrypt(initialPassword);

  const upsertAdmin = async (queryFn) => {
    const roleRes = await queryFn("SELECT id FROM public.roles WHERE code = 'super_admin' LIMIT 1");
    if (!roleRes.rows[0]) throw new Error('super_admin role not found — migrations must run first');
    const roleId = roleRes.rows[0].id;

    const existing = await queryFn('SELECT id FROM public.users WHERE lower(email) = $1 LIMIT 1', [email]);
    let userId;
    if (existing.rows[0]) {
      userId = existing.rows[0].id;
      await queryFn(
        `UPDATE public.users
         SET password_hash = $2,
             account_status = 'active',
             email_verified_at = COALESCE(email_verified_at, now()),
             phone_verified_at = COALESCE(phone_verified_at, now()),
             must_change_password = true
         WHERE id = $1`,
        [userId, passwordHash],
      );
    } else {
      const ins = await queryFn(
        `INSERT INTO public.users (
          email, normalized_email, phone_e164, password_hash, full_name,
          account_status, email_verified_at, phone_verified_at, must_change_password, mfa_enabled
        )
        VALUES ($1, $1, $2, $3, 'Platform Super Admin', 'active', now(), now(), true, false)
        RETURNING id`,
        [email, phone, passwordHash],
      );
      userId = ins.rows[0].id;
    }

    await queryFn(
      'INSERT INTO public.user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [userId, roleId],
    );
    await queryFn(
      "INSERT INTO public.user_settings (user_id, theme_mode, locale) VALUES ($1, 'system', 'ar-EG') ON CONFLICT DO NOTHING",
      [userId],
    );
    await queryFn(
      `INSERT INTO public.audit_logs (actor_user_id, actor_role, action, target_entity, target_id, after_state)
       VALUES ($1, 'super_admin', 'security.admin.bootstrap', 'users', $2, $3::jsonb)`,
      [userId, String(userId), JSON.stringify({ email, mustChangePassword: true })],
    );
    return userId;
  };

  if (migrationResult.driver === 'pg' && process.env.DATABASE_URL) {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
    await client.connect();
    try {
      await client.query('BEGIN');
      const userId = await upsertAdmin((s, p = []) => client.query(s, p));
      await client.query('COMMIT');
      console.log(`Super Admin bootstrapped on PostgreSQL (${email}, id=${userId}). Forced password change & MFA required on first login.`);
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      await client.end();
    }
  } else {
    const dataDir = process.env.PGLITE_DATA_DIR
      ? path.resolve(process.env.PGLITE_DATA_DIR)
      : path.resolve(process.cwd(), '.pglite-data');
    const db = new PGlite(dataDir);
    await db.transaction(async (tx) => {
      const userId = await upsertAdmin((s, p = []) => tx.query(s, p));
      console.log(`Super Admin bootstrapped on local PGlite (${email}, id=${userId}). Forced password change & MFA required on first login.`);
    });
    await db.close();
  }
}

main().catch((err) => {
  console.error('Bootstrap failed:', err);
  process.exit(1);
});
