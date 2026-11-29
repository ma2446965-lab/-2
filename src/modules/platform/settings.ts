import { cache } from 'react';
import { getOrSetCached, invalidateCacheByPrefix } from '@/lib/cache';
import { dbQuery } from '@/lib/db';
import { writeAuditLog } from '@/lib/security/audit';

export interface PlatformConfig {
  brand: {
    name_ar: string;
    name_en: string;
    tagline_ar: string;
    logo_monogram: string;
    primary_color: string;
    default_theme: 'light' | 'dark' | 'system';
  };
  trial: {
    duration_days: number;
    enabled: boolean;
    ai_daily_limit: number;
    pdf_monthly_limit: number;
  };
  support: {
    whatsapp_number: string;
    whatsapp_display: string;
    support_email: string;
  };
  notifications: {
    lesson_reminder_mins: number;
    trial_warning_days: number[];
    quiet_hours_default: boolean;
  };
}

const DEFAULT_CONFIG: PlatformConfig = {
  brand: {
    name_ar: 'تادريك',
    name_en: 'Tadrik',
    tagline_ar: 'تدارك اللي فاتك… وخطّط للي جاي',
    logo_monogram: 'ت',
    primary_color: '#0D9488',
    default_theme: 'system',
  },
  trial: {
    duration_days: 7,
    enabled: true,
    ai_daily_limit: 5,
    pdf_monthly_limit: 1,
  },
  support: {
    whatsapp_number: '201148469161',
    whatsapp_display: '01148469161',
    support_email: 'support@tadrik.app',
  },
  notifications: {
    lesson_reminder_mins: 30,
    trial_warning_days: [2, 1],
    quiet_hours_default: true,
  },
};

export const getPlatformConfig = cache(async function getPlatformConfig(): Promise<PlatformConfig> {
  try {
    return await getOrSetCached('platform:config', 120_000, async () => {
      const res = await dbQuery<{ key: string; value_json: Record<string, unknown> }>(
        'SELECT key, value_json FROM public.platform_settings',
      );
      const merged: PlatformConfig = structuredClone(DEFAULT_CONFIG);
      for (const row of res.rows) {
        if (row.key === 'brand') merged.brand = { ...merged.brand, ...(row.value_json as PlatformConfig['brand']) };
        if (row.key === 'trial') merged.trial = { ...merged.trial, ...(row.value_json as PlatformConfig['trial']) };
        if (row.key === 'support') merged.support = { ...merged.support, ...(row.value_json as PlatformConfig['support']) };
        if (row.key === 'notifications') merged.notifications = { ...merged.notifications, ...(row.value_json as PlatformConfig['notifications']) };
      }
      return merged;
    });
  } catch {
    return DEFAULT_CONFIG;
  }
});

export async function updatePlatformSetting(params: {
  key: keyof PlatformConfig;
  value: Record<string, unknown>;
  adminUserId: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const prevRes = await dbQuery<{ value_json: Record<string, unknown> }>(
    'SELECT value_json FROM public.platform_settings WHERE key = $1',
    [params.key],
  );
  const before = prevRes.rows[0]?.value_json ?? null;
  const nextVal = { ...(before ?? {}), ...params.value };

  await dbQuery(
    `INSERT INTO public.platform_settings (key, value_json, updated_by, updated_at)
     VALUES ($1, $2::jsonb, $3, now())
     ON CONFLICT (key) DO UPDATE
       SET value_json = EXCLUDED.value_json,
           updated_by = EXCLUDED.updated_by,
           updated_at = now()`,
    [params.key, JSON.stringify(nextVal), params.adminUserId],
  );

  await writeAuditLog({
    actorUserId: params.adminUserId,
    actorRole: 'super_admin',
    action: `admin.settings.update.${params.key}`,
    targetEntity: 'platform_settings',
    targetId: params.key,
    beforeState: before,
    afterState: nextVal,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  invalidateCacheByPrefix('platform:');
  return nextVal;
}
