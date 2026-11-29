import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRequestMeta, requireSuperAdminApi } from '@/lib/auth/session';
import { getPlatformConfig, updatePlatformSetting } from '@/modules/platform/settings';

export async function GET() {
  const guard = await requireSuperAdminApi();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });
  const config = await getPlatformConfig();
  return NextResponse.json({ config });
}

const patchSettingsSchema = z.object({
  key: z.enum(['brand', 'trial', 'support', 'notifications']),
  value: z.record(z.unknown()),
});

export async function PATCH(req: Request) {
  const guard = await requireSuperAdminApi();
  if (!guard.ok) return NextResponse.json({ error: guard.error }, { status: guard.status });

  const body = await req.json();
  const parsed = patchSettingsSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'إعدادات غير صالحة' }, { status: 400 });

  const meta = await getRequestMeta();
  const updated = await updatePlatformSetting({
    key: parsed.data.key,
    value: parsed.data.value,
    adminUserId: guard.session.user.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
  });

  return NextResponse.json({ ok: true, updated });
}
