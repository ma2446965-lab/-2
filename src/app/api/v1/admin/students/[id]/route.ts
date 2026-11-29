import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestMeta, requireSuperAdminApi } from '@/lib/auth/session';
import { getAdminStudentDetail16 } from '@/modules/admin/service';
import {
  adminActivateSubscription,
  adminCancelSubscription,
  adminChangeStudentPlan,
  adminExtendSubscription,
  adminInitiatePasswordReset,
  adminSetAccountStatus,
} from '@/modules/subscriptions/service';

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await requireSuperAdminApi();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

  const { id } = await context.params;
  const detail = await getAdminStudentDetail16(id);
  if (!detail) return NextResponse.json({ error: 'الطالب غير موجود' }, { status: 404 });
  return NextResponse.json(detail);
}

const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('activate_subscription'),
    requestId: z.string().uuid().nullable().optional(),
    planId: z.string().uuid(),
    startsAt: z.string(),
    endsAt: z.string(),
    amountEgp: z.number().min(0),
    paymentMethod: z.string().default('whatsapp_manual'),
    externalReference: z.string().optional(),
    adminNotes: z.string().optional(),
    confirmDuplicateOverride: z.boolean().optional(),
  }),
  z.object({
    action: z.literal('extend_subscription'),
    extraDays: z.number().int().min(1).max(730),
    amountEgp: z.number().min(0).optional(),
    paymentMethod: z.string().optional(),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal('change_plan'),
    newPlanId: z.string().uuid(),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal('cancel_subscription'),
    reason: z.string().trim().min(3, 'اكتب سبب الإلغاء'),
  }),
  z.object({
    action: z.literal('suspend_account'),
    reason: z.string().optional(),
  }),
  z.object({
    action: z.literal('reactivate_account'),
    reason: z.string().optional(),
  }),
  z.object({
    action: z.literal('reset_password'),
  }),
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const guard = await requireSuperAdminApi();
    if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

    const { id: studentId } = await context.params;
    const detail = await getAdminStudentDetail16(studentId);
    if (!detail) return NextResponse.json({ error: 'الطالب غير موجود' }, { status: 404 });

    const body = await req.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'بيانات الإجراء غير صالحة' },
        { status: 400 },
      );
    }

    const meta = await getRequestMeta();
    const data = parsed.data;

    switch (data.action) {
      case 'activate_subscription': {
        const res = await adminActivateSubscription({
          adminUserId: guard.session.user.id,
          studentId,
          requestId: data.requestId,
          planId: data.planId,
          startsAt: data.startsAt,
          endsAt: data.endsAt,
          amountEgp: data.amountEgp,
          paymentMethod: data.paymentMethod,
          externalReference: data.externalReference,
          adminNotes: data.adminNotes,
          confirmDuplicateOverride: data.confirmDuplicateOverride,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        return NextResponse.json({ ok: true, ...res });
      }
      case 'extend_subscription': {
        const res = await adminExtendSubscription({
          adminUserId: guard.session.user.id,
          studentId,
          extraDays: data.extraDays,
          amountEgp: data.amountEgp,
          paymentMethod: data.paymentMethod,
          notes: data.notes,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        return NextResponse.json({ ok: true, ...res });
      }
      case 'change_plan': {
        await adminChangeStudentPlan({
          adminUserId: guard.session.user.id,
          studentId,
          newPlanId: data.newPlanId,
          notes: data.notes,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        return NextResponse.json({ ok: true });
      }
      case 'cancel_subscription': {
        await adminCancelSubscription({
          adminUserId: guard.session.user.id,
          studentId,
          reason: data.reason,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        return NextResponse.json({ ok: true });
      }
      case 'suspend_account': {
        await adminSetAccountStatus({
          adminUserId: guard.session.user.id,
          targetUserId: detail.profile.user_id,
          targetStudentId: studentId,
          status: 'suspended',
          reason: data.reason,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        return NextResponse.json({ ok: true });
      }
      case 'reactivate_account': {
        await adminSetAccountStatus({
          adminUserId: guard.session.user.id,
          targetUserId: detail.profile.user_id,
          targetStudentId: studentId,
          status: 'active',
          reason: data.reason,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        return NextResponse.json({ ok: true });
      }
      case 'reset_password': {
        const res = await adminInitiatePasswordReset({
          adminUserId: guard.session.user.id,
          targetUserId: detail.profile.user_id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
        });
        return NextResponse.json({ ok: true, ...res });
      }
    }
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
