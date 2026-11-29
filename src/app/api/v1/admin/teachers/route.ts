import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery } from '@/lib/db';
import { getRequestMeta, requireSuperAdminApi } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import { listAdminTeachers } from '@/modules/admin/service';

export async function GET() {
  const guard = await requireSuperAdminApi();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
  const teachers = await listAdminTeachers();
  return NextResponse.json({ teachers });
}

const patchTeacherSchema = z.object({
  teacherId: z.string().uuid(),
  approvalStatus: z.enum(['pending', 'approved', 'suspended', 'rejected']),
  partnershipNotes: z.string().max(1000).optional(),
});

export async function PATCH(req: Request) {
  const guard = await requireSuperAdminApi();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

  const body = await req.json();
  const parsed = patchTeacherSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });

  const prev = await dbQuery<{ approval_status: string; user_id: string }>(
    'SELECT approval_status, user_id FROM public.teacher_profiles WHERE id = $1 LIMIT 1',
    [parsed.data.teacherId],
  );
  if (!prev.rows[0]) return NextResponse.json({ error: 'المدرس غير موجود' }, { status: 404 });

  const isApproved = parsed.data.approvalStatus === 'approved';
  await dbQuery(
    `UPDATE public.teacher_profiles
     SET approval_status = $2,
         approved_by = COALESCE($3::uuid, approved_by),
         approved_at = COALESCE($4::timestamptz, approved_at),
         partnership_notes = COALESCE($5, partnership_notes)
     WHERE id = $1`,
    [
      parsed.data.teacherId,
      parsed.data.approvalStatus,
      isApproved ? guard.session.user.id : null,
      isApproved ? new Date().toISOString() : null,
      parsed.data.partnershipNotes ?? null,
    ],
  );

  if (parsed.data.approvalStatus === 'suspended') {
    await dbQuery("UPDATE public.users SET account_status = 'suspended' WHERE id = $1", [
      prev.rows[0].user_id,
    ]);
  } else if (parsed.data.approvalStatus === 'approved') {
    await dbQuery("UPDATE public.users SET account_status = 'active' WHERE id = $1", [
      prev.rows[0].user_id,
    ]);
  }

  const meta = await getRequestMeta();
  await writeAuditLog({
    actorUserId: guard.session.user.id,
    actorRole: 'super_admin',
    action: `admin.teacher.${parsed.data.approvalStatus}`,
    targetEntity: 'teacher_profiles',
    targetId: parsed.data.teacherId,
    beforeState: { approval_status: prev.rows[0].approval_status },
    afterState: { approval_status: parsed.data.approvalStatus },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return NextResponse.json({ ok: true });
}
