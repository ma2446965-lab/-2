import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentSession } from '@/lib/auth/session';
import { getParentPortalSummary, linkParentToStudent } from '@/modules/parent/service';

export async function GET() {
  const session = await getCurrentSession();
  if (!session || !session.roles.includes('parent')) {
    return NextResponse.json({ error: 'حساب ولي الأمر مطلوب' }, { status: 403 });
  }
  const children = await getParentPortalSummary(session.user.id);
  return NextResponse.json({ children });
}

const linkSchema = z.object({
  studentCode: z.string().trim().min(4).max(32),
  guardianPhoneLast4: z.string().max(4).optional(),
});

export async function POST(req: Request) {
  try {
    const session = await getCurrentSession();
    if (!session || !session.roles.includes('parent')) {
      return NextResponse.json({ error: 'حساب ولي الأمر مطلوب' }, { status: 403 });
    }
    const body = await req.json();
    const parsed = linkSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: 'بيانات غير صالحة' }, { status: 400 });

    const res = await linkParentToStudent({
      parentUserId: session.user.id,
      studentCode: parsed.data.studentCode,
      guardianPhoneLast4: parsed.data.guardianPhoneLast4,
    });
    return NextResponse.json({ ok: true, ...res }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
