import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery } from '@/lib/db';
import { getCurrentSession, getRequestMeta } from '@/lib/auth/session';
import {
  createWhatsAppSubscriptionRequest,
  getStudentEffectiveEntitlement,
  getSubscriptionPlans,
} from '@/modules/subscriptions/service';

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.studentProfile) {
    return NextResponse.json({ error: 'يجب تسجيل الدخول كطالب' }, { status: 401 });
  }

  const [plans, entitlement, requestsRes] = await Promise.all([
    getSubscriptionPlans(false),
    getStudentEffectiveEntitlement(session.studentProfile.id),
    dbQuery<{
      id: string;
      request_code: string;
      plan_name: string;
      requested_duration_label: string;
      status: string;
      created_at: string;
      admin_notes: string | null;
    }>(
      `SELECT sr.id, sr.request_code, pl.name_ar AS plan_name,
              sr.requested_duration_label, sr.status, sr.created_at::text, sr.admin_notes
       FROM public.subscription_requests sr
       JOIN public.subscription_plans pl ON pl.id = sr.plan_id
       WHERE sr.student_id = $1
       ORDER BY sr.created_at DESC
       LIMIT 10`,
      [session.studentProfile.id],
    ),
  ]);

  return NextResponse.json({
    plans,
    entitlement,
    requests: requestsRes.rows,
  });
}

const requestSchema = z.object({
  studentCode: z.string().trim().min(4),
  planId: z.string().uuid(),
  requestedDurationLabel: z.string().trim().min(2).max(80),
  preferredContactMethod: z.enum(['whatsapp', 'phone', 'email']).default('whatsapp'),
  studentNotes: z.string().max(500).optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session || !session.studentProfile) {
      return NextResponse.json({ error: 'يجب تسجيل الدخول بحساب طالب' }, { status: 401 });
    }
    const meta = await getRequestMeta();
    const body = await req.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'بيانات طلب الاشتراك غير مكتملة' },
        { status: 400 },
      );
    }

    const res = await createWhatsAppSubscriptionRequest({
      userId: session.user.id,
      studentId: session.studentProfile.id,
      studentCodeInput: parsed.data.studentCode,
      planId: parsed.data.planId,
      requestedDurationLabel: parsed.data.requestedDurationLabel,
      preferredContactMethod: parsed.data.preferredContactMethod,
      studentNotes: parsed.data.studentNotes,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return NextResponse.json({ ok: true, ...res }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
