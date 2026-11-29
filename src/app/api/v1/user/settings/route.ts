import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbQuery } from '@/lib/db';
import { getCurrentSession } from '@/lib/auth/session';

const settingsSchema = z.object({
  themeMode: z.enum(['light', 'dark', 'system']).optional(),
  locale: z.enum(['ar-EG', 'en']).optional(),
});

export async function PATCH(req: Request) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });

  const body = await req.json();
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'إعدادات غير صالحة' }, { status: 400 });

  await dbQuery(
    `INSERT INTO public.user_settings (user_id, theme_mode, locale)
     VALUES ($1, COALESCE($2, 'system'), COALESCE($3, 'ar-EG'))
     ON CONFLICT (user_id) DO UPDATE
       SET theme_mode = COALESCE($2, user_settings.theme_mode),
           locale = COALESCE($3, user_settings.locale)`,
    [session.user.id, parsed.data.themeMode ?? null, parsed.data.locale ?? null],
  );

  return NextResponse.json({ ok: true });
}
