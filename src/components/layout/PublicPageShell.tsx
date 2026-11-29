import { getCurrentSession, getHomePathForSession } from '@/lib/auth/session';
import { getPlatformConfig } from '@/modules/platform/settings';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';

export async function PublicPageShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const [session, cfg] = await Promise.all([
    getCurrentSession().catch(() => null),
    getPlatformConfig(),
  ]);
  const dashboardHref = session ? getHomePathForSession(session) : '/student';
  const waHref = `https://wa.me/${cfg.support.whatsapp_number}`;

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        isAuthenticated={Boolean(session)}
        dashboardHref={dashboardHref}
      />
      <main className="flex-1">
        <section className="border-b border-slate-200 bg-white py-12 dark:border-slate-800 dark:bg-slate-950">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-2">
            <h1 className="text-2xl font-bold text-slate-900 sm:text-4xl dark:text-slate-50">{title}</h1>
            {subtitle && (
              <p className="max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
        </section>
        <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">{children}</section>
      </main>
      <PublicFooter
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        supportPhone={cfg.support.whatsapp_display}
        whatsappLink={waHref}
      />
    </div>
  );
}
