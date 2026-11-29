import { dbQuery, type DbExecutor } from '@/lib/db';

export interface AuditEntryInput {
  actorUserId?: string | null;
  actorRole?: string | null;
  action: string;
  targetEntity: string;
  targetId?: string | null;
  beforeState?: Record<string, unknown> | null;
  afterState?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function writeAuditLog(
  entry: AuditEntryInput,
  executor?: DbExecutor,
): Promise<void> {
  const sql = `
    INSERT INTO public.audit_logs (
      actor_user_id, actor_role, action, target_entity, target_id,
      before_state, after_state, ip_address, user_agent
    )
    VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8, $9)
  `;
  const params = [
    entry.actorUserId ?? null,
    entry.actorRole ?? null,
    entry.action,
    entry.targetEntity,
    entry.targetId ?? null,
    entry.beforeState ? JSON.stringify(entry.beforeState) : null,
    entry.afterState ? JSON.stringify(entry.afterState) : null,
    entry.ipAddress ?? null,
    entry.userAgent ?? null,
  ];
  if (executor) {
    await executor.query(sql, params);
  } else {
    await dbQuery(sql, params);
  }
}
