import { NextResponse } from 'next/server';
import { z } from 'zod';
import { invalidateCacheByPrefix } from '@/lib/cache';
import { dbQuery } from '@/lib/db';
import { requireSuperAdminApi } from '@/lib/auth/session';
import { writeAuditLog } from '@/lib/security/audit';
import { adminCreateSubject, adminCreateTopic, getAcademicTaxonomy } from '@/modules/academic/service';

export async function GET() {
  const guard = await requireSuperAdminApi();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
  const taxonomy = await getAcademicTaxonomy(true);
  const topicsRes = await dbQuery<{
    id: string;
    subject_id: string;
    title_ar: string;
    title_en: string | null;
    unit_order: number;
  }>('SELECT id, subject_id, title_ar, title_en, unit_order FROM public.topics ORDER BY unit_order LIMIT 500');
  return NextResponse.json({ taxonomy, topics: topicsRes.rows });
}

const createSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('subject'),
    academicSystemId: z.string().uuid(),
    gradeId: z.string().uuid(),
    trackId: z.string().uuid().nullable().optional(),
    code: z.string().trim().min(2).max(50),
    nameAr: z.string().trim().min(2).max(140),
    nameEn: z.string().trim().min(2).max(140),
    colorHex: z.string().trim().default('#0D9488'),
    isCore: z.boolean().default(true),
  }),
  z.object({
    kind: z.literal('topic'),
    subjectId: z.string().uuid(),
    titleAr: z.string().trim().min(2).max(200),
    titleEn: z.string().trim().optional(),
    unitOrder: z.number().int().min(1).default(1),
  }),
  z.object({
    kind: z.literal('toggle_system'),
    systemId: z.string().uuid(),
    isActive: z.boolean(),
  }),
]);

export async function POST(req: Request) {
  try {
    const guard = await requireSuperAdminApi();
    if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

    const body = await req.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });

    if (parsed.data.kind === 'subject') {
      const id = await adminCreateSubject({
        ...parsed.data,
        trackId: parsed.data.trackId ?? null,
        adminUserId: guard.session.user.id,
      });
      return NextResponse.json({ ok: true, id }, { status: 201 });
    }
    if (parsed.data.kind === 'topic') {
      const id = await adminCreateTopic({
        ...parsed.data,
        adminUserId: guard.session.user.id,
      });
      return NextResponse.json({ ok: true, id }, { status: 201 });
    }
    if (parsed.data.kind === 'toggle_system') {
      await dbQuery('UPDATE public.academic_systems SET is_active = $2 WHERE id = $1', [
        parsed.data.systemId,
        parsed.data.isActive,
      ]);
      invalidateCacheByPrefix('taxonomy:');
      await writeAuditLog({
        actorUserId: guard.session.user.id,
        actorRole: 'super_admin',
        action: 'admin.academic.system.toggle',
        targetEntity: 'academic_systems',
        targetId: parsed.data.systemId,
        afterState: { is_active: parsed.data.isActive },
      });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
