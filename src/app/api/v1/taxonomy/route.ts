import { NextResponse } from 'next/server';
import { getAcademicTaxonomy } from '@/modules/academic/service';
import { getPlatformConfig } from '@/modules/platform/settings';
import { getSubscriptionPlans } from '@/modules/subscriptions/service';

export async function GET() {
  try {
    const [taxonomy, plans, config] = await Promise.all([
      getAcademicTaxonomy(false),
      getSubscriptionPlans(false),
      getPlatformConfig(),
    ]);
    return NextResponse.json({ taxonomy, plans, config });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
