import fs from 'node:fs';
import path from 'node:path';
import type { PGlite } from '@electric-sql/pglite';
import type { Pool, PoolClient } from 'pg';

export interface QueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

export interface DbExecutor {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
}

interface GlobalDbState {
  driver?: 'pg' | 'pglite';
  pgPool?: Pool;
  pglite?: PGlite;
  initPromise?: Promise<void>;
}

const g = globalThis as unknown as { __tadrikDbState?: GlobalDbState };
if (!g.__tadrikDbState) {
  g.__tadrikDbState = {};
}
const state = g.__tadrikDbState;

async function ensurePgliteMigrations(db: PGlite) {
  const migrationsDir = path.resolve(process.cwd(), 'supabase/migrations');
  if (!fs.existsSync(migrationsDir)) return;

  await db.exec(`
    CREATE TABLE IF NOT EXISTS public._app_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const existing = await db.query(
      'SELECT 1 FROM public._app_migrations WHERE filename = $1',
      [file],
    );
    if (existing.rows.length > 0) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    await db.exec('BEGIN');
    try {
      await db.exec(sql);
      await db.query('INSERT INTO public._app_migrations(filename) VALUES($1)', [file]);
      await db.exec('COMMIT');
    } catch (err) {
      await db.exec('ROLLBACK');
      throw err;
    }
  }
}

async function createPgPoolWithFallback(dbUrl: string): Promise<Pool> {
  const { Pool: PgPool } = await import('pg');
  const parsed = new URL(dbUrl);
  const basePort = parsed.port ? Number(parsed.port) : 5432;
  const targets: Array<{ host: string; port: number }> = [{ host: parsed.hostname, port: basePort }];
  const poolerMatch = parsed.hostname.match(/^aws-0-([a-z0-9-]+)\.pooler\.supabase\.com$/i);
  if (poolerMatch) {
    targets.push({ host: `aws-1-${poolerMatch[1]}.pooler.supabase.com`, port: basePort });
    targets.push({ host: `aws-2-${poolerMatch[1]}.pooler.supabase.com`, port: basePort });
    if (basePort !== 5432) {
      targets.push({ host: parsed.hostname, port: 5432 });
      targets.push({ host: `aws-1-${poolerMatch[1]}.pooler.supabase.com`, port: 5432 });
    }
  }

  const errors: string[] = [];
  for (const target of targets) {
    const isLocal = target.host === 'localhost' || target.host === '127.0.0.1';
    const pool = new PgPool({
      host: target.host,
      port: target.port,
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: decodeURIComponent(parsed.pathname.replace(/^\//, '')) || 'postgres',
      max: process.env.VERCEL ? 10 : 15,
      idleTimeoutMillis: 25_000,
      connectionTimeoutMillis: 3_500,
      keepAlive: true,
      statement_timeout: 10_000,
      ssl: isLocal ? false : { rejectUnauthorized: false },
    });
    try {
      await pool.query('SELECT 1');
      return pool;
    } catch (err) {
      const e = err as Error & { code?: string };
      errors.push(`${target.host}:${target.port} => ${e.code ? `[${e.code}] ` : ''}${e.message}`);
      await pool.end().catch(() => {});
    }
  }
  throw new Error(errors.join(' | ') || 'PostgreSQL connection failed');
}

async function initDatabase(): Promise<void> {
  if (state.driver) return;

  const preferredDriver = process.env.DB_DRIVER || 'auto';
  const dbUrl = process.env.DATABASE_URL?.trim();

  if (preferredDriver === 'pg' || (preferredDriver === 'auto' && dbUrl)) {
    try {
      state.pgPool = await createPgPoolWithFallback(dbUrl!);
      state.driver = 'pg';
      return;
    } catch (err) {
      if (preferredDriver === 'pg') {
        throw new Error(`PostgreSQL connection failed: ${(err as Error).message}`);
      }
      console.warn('[db] PostgreSQL unreachable, falling back to local PGlite:', (err as Error).message);
    }
  }

  const { PGlite: PGliteCtor } = await import('@electric-sql/pglite');
  const dataDir =
    process.env.PGLITE_DATA_DIR ||
    (process.env.VERCEL ? '/tmp/.pglite-data' : path.resolve(process.cwd(), '.pglite-data'));
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new PGliteCtor(dataDir);
  await db.waitReady;
  await ensurePgliteMigrations(db);
  state.pglite = db;
  state.driver = 'pglite';
}

async function getReadyState(): Promise<GlobalDbState> {
  if (!state.initPromise) {
    state.initPromise = initDatabase().catch((err) => {
      state.initPromise = undefined;
      throw err;
    });
  }
  await state.initPromise;
  return state;
}

export async function dbQuery<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): Promise<QueryResult<T>> {
  const s = await getReadyState();
  if (s.driver === 'pg' && s.pgPool) {
    const res = await s.pgPool.query(sql, params);
    return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
  }
  if (s.pglite) {
    const res = await s.pglite.query<T>(sql, params);
    return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
  }
  throw new Error('Database driver is not initialized');
}

export async function withTransaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
  const s = await getReadyState();
  if (s.driver === 'pg' && s.pgPool) {
    const client: PoolClient = await s.pgPool.connect();
    try {
      await client.query('BEGIN');
      const tx: DbExecutor = {
        async query<R = Record<string, unknown>>(sql: string, params: unknown[] = []) {
          const res = await client.query(sql, params);
          return { rows: res.rows as R[], rowCount: res.rowCount ?? res.rows.length };
        },
      };
      const result = await fn(tx);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  if (s.pglite) {
    return s.pglite.transaction(async (pgTx) => {
      const tx: DbExecutor = {
        async query<R = Record<string, unknown>>(sql: string, params: unknown[] = []) {
          const res = await pgTx.query<R>(sql, params);
          return { rows: res.rows, rowCount: res.affectedRows ?? res.rows.length };
        },
      };
      return fn(tx);
    });
  }

  throw new Error('Database driver is not initialized');
}

/**
 * Executes a callback within a PostgreSQL transaction with RLS user context applied.
 */
export async function withUserContext<T>(
  userId: string,
  fn: (tx: DbExecutor) => Promise<T>,
): Promise<T> {
  return withTransaction(async (tx) => {
    await tx.query(`SELECT set_config('app.current_user_id', $1, true)`, [userId]);
    return fn(tx);
  });
}

export async function getDbDriverName(): Promise<'pg' | 'pglite'> {
  const s = await getReadyState();
  return s.driver || 'pglite';
}
