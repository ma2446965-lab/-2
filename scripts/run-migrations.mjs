import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'supabase/migrations');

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

export async function runMigrations({ targetDir } = {}) {
  loadEnvFile();
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const driver = process.env.DB_DRIVER || 'auto';
  const dbUrl = process.env.DATABASE_URL;

  if ((driver === 'pg' || (driver === 'auto' && dbUrl)) && !targetDir) {
    try {
      const client = new pg.Client({ connectionString: dbUrl, ssl: { rejectUnauthorized: false } });
      await client.connect();
      await client.query(`
        CREATE TABLE IF NOT EXISTS public._app_migrations (
          filename TEXT PRIMARY KEY,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);
      for (const file of files) {
        const res = await client.query('SELECT 1 FROM public._app_migrations WHERE filename = $1', [file]);
        if (res.rowCount > 0) continue;
        const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
        await client.query('BEGIN');
        try {
          await client.query(sql);
          await client.query('INSERT INTO public._app_migrations(filename) VALUES($1)', [file]);
          await client.query('COMMIT');
          console.log(`[pg] Applied migration: ${file}`);
        } catch (err) {
          await client.query('ROLLBACK');
          throw err;
        }
      }
      await client.end();
      return { driver: 'pg', count: files.length };
    } catch (err) {
      if (driver === 'pg') throw err;
      console.warn('[db:migrate] Postgres unreachable, falling back to local PGlite:', err.message);
    }
  }

  const dataDir = targetDir || path.resolve(process.cwd(), '.pglite-data');
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new PGlite(dataDir);
  await db.exec(`
    CREATE TABLE IF NOT EXISTS public._app_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
  for (const file of files) {
    const res = await db.query('SELECT 1 FROM public._app_migrations WHERE filename = $1', [file]);
    if (res.rows.length > 0) continue;
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    await db.exec('BEGIN');
    try {
      await db.exec(sql);
      await db.query('INSERT INTO public._app_migrations(filename) VALUES($1)', [file]);
      await db.exec('COMMIT');
      console.log(`[pglite] Applied migration: ${file}`);
    } catch (err) {
      await db.exec('ROLLBACK');
      console.error(`Failed on ${file}:`, err);
      throw err;
    }
  }
  await db.close();
  return { driver: 'pglite', count: files.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runMigrations()
    .then((r) => {
      console.log('Migrations complete:', r);
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
