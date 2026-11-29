import { NextResponse } from 'next/server';
import { z } from 'zod';
import { invalidateCacheByPrefix } from '@/lib/cache';
import { dbQuery } from '@/lib/db';
import { getRequestMeta, requireSuperAdminApi } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import { listAdminSubscriptionsOverview } from '@/modules/admin/service';
import { adminActivateSubscription } from '@/modules/subscriptions/service';

export async function GET() {
  const guard = await requireSuperAdminApi();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
  const data = await listAdminSubscriptionsOverview();
  return NextResponse.json(data);
}

const patchSubSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('update_plan'),
    planId: z.string().uuid(),
    nameAr: z.string().trim().min(2).optional(),
    priceEgp: z.number().min(0).optional(),
    durationDays: z.number().int().min(1).max(730).optional(),
    isActive: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal('activate_request'),
    requestId: z.string().uuid(),
    studentId: z.string().uuid(),
    planId: z.string().uuid(),
    startsAt: z.string(),
    endsAt: z.string(),
    amountEgp: z.number().min(0),
    paymentMethod: z.string().default('whatsapp_manual'),
    adminNotes: z.string().optional(),
    confirmDuplicateOverride: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal('reject_request'),
    requestId: z.string().uuid(),
    adminNotes: z.string().trim().min(2),
  }),
]);

export async function PATCH(req: Request) {
  try {
    const guard = await requireSuperAdminApi();
    if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

    const body = await req.json();
    const parsed = patchSubSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });
    }

    const meta = await getRequestMeta();
    const data = parsed.data;

    if (data.kind === 'update_plan') {
      await dbQuery(
        `UPDATE public.subscription_plans
         SET name_ar = COALESCE($2, name_ar),
             price_egp = COALESCE($3, price_egp),
             duration_days = COALESCE($4, duration_days),
             is_active = COALESCE($5, is_active)
         WHERE id = $1`,
        [
          data.planId,
          data.nameAr ?? null,
          data.priceEgp ?? null,
          data.durationDays ?? null,
          data.isActive ?? null,
        ],
      );
      invalidateCacheByPrefix('plans:');
      await writeAuditLog({
        actorUserId: guard.session.user.id,
        actorRole: 'super_admin',
        action: 'admin.plan.update',
        targetEntity: 'subscription_plans',
        targetId: data.planId,
        afterState: data,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return NextResponse.json({ ok: true });
    }

    if (data.kind === 'activate_request') {
      const res = await adminActivateSubscription({
        adminUserId: guard.session.user.id,
        studentId: data.studentId,
        requestId: data.requestId,
        planId: data.planId,
        startsAt: data.startsAt,
        endsAt: data.endsAt,
        amountEgp: data.amountEgp,
        paymentMethod: data.paymentMethod,
        adminNotes: data.adminNotes,
        confirmDuplicateOverride: data.confirmDuplicateOverride,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return NextResponse.json({ ok: true, ...res });
    }

    if (data.kind === 'reject_request') {
      await dbQuery(
        `UPDATE public.subscription_requests
         SET status = 'rejected', reviewed_by_admin_id = $2, reviewed_at = now(), admin_notes = $3
         WHERE id = $1 AND status = 'pending_review'`,
        [data.requestId, guard.session.user.id, data.adminNotes],
      );
      await writeAuditLog({
        actorUserId: guard.session.user.id,
        actorRole: 'super_admin',
        action: 'admin.subscription_request.reject',
        targetEntity: 'subscription_requests',
        targetId: data.requestId,
        afterState: { adminNotes: data.adminNotes },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
