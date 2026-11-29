import Link from 'next/link';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Compass,
  FileSpreadsheet,
  Lock,
  ShieldCheck,
  Sparkles,
  Timer,
  TrendingUp,
  Users,
} from 'lucide-react';
import { getCurrentSession, getHomePathForSession } from '@/lib/auth/session';
import { getPlatformConfig } from '@/modules/platform/settings';
import { getSubscriptionPlans } from '@/modules/subscriptions/service';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { PublicFooter } from '@/components/layout/PublicFooter';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [session, cfg, plans] = await Promise.all([
    getCurrentSession().catch(() => null),
    getPlatformConfig(),
    getSubscriptionPlans(false).catch(() => []),
  ]);

  const dashboardHref = session ? getHomePathForSession(session) : '/student';
  const waHref = `https://wa.me/${cfg.support.whatsapp_number}`;

  const coreModules = [
    {
      icon: CalendarClock,
      title: 'الجدول والمهام الموحد',
      desc: 'اجمع مواعيد السناتر، المنصات الأونلاين، والواجبات في جدول أسبوعي مرن مع حساب تلقائي للمتأخرات.',
      tone: 'bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300',
    },
    {
      icon: Compass,
      title: 'ملاحقة الدروس الفائتة (Backlog)',
      desc: 'فاتتك حصة أو درس؟ تادريك بيقسّمه لوحدات صغيرة ويوزعه على أيامك بدون ضغط نفسي.',
      tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
    },
    {
      icon: TrendingUp,
      title: 'رادار الأداء والمستوى الحقيقي',
      desc: 'رسوم بيانية تفصل بوضوح تام بين درجات امتحاناتك الحقيقية وأي تقدير مساعد من الذكاء الاصطناعي.',
      tone: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
    },
    {
      icon: Timer,
      title: 'وضع التركيز (Focus Mode)',
      desc: 'مؤقت مذاكرة ذكي (بومودورو أو جلسات عميقة) يربط كل دقيقة مذاكرة بالمادة والدرس الفعلي.',
      tone: 'bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
    },
    {
      icon: Sparkles,
      title: 'محرك الذكاء الدراسي المرن',
      desc: 'يقترح خطة يومك حسب وقت فراغك وأولوياتك — وتقدر تعدّل أو ترفض أي توصية بضغطة واحدة.',
      tone: 'bg-purple-50 text-purple-700 dark:bg-purple-950/70 dark:text-purple-300',
    },
    {
      icon: FileSpreadsheet,
      title: 'مزامنة المدرسين والتقارير',
      desc: 'تقدر تربط حسابك بمجموعات مدرسك أو تستورد درجاتك من ملفات CSV/Excel أو PDF بأمان كامل.',
      tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader
        brandAr={cfg.brand.name_ar}
        brandEn={cfg.brand.name_en}
        isAuthenticated={Boolean(session)}
        dashboardHref={dashboardHref}
      />

      <main className="min-w-0 flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden pt-8 pb-16 sm:pt-14 sm:pb-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-teal-200/80 bg-white/80 px-4 py-1.5 text-xs font-semibold text-teal-800 shadow-xs backdrop-blur-md dark:border-teal-500/25 dark:bg-slate-900/80 dark:text-teal-300">
                  <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                  مخصص لطلاب 1 و 2 و 3 ثانوي في مصر (عام، لغات، أزهر، STEM، دولي)
                </div>

                <h1 className="text-3xl font-bold leading-[1.22] tracking-tight text-slate-900 sm:text-5xl dark:text-slate-50">
                  نظام التشغيل الدراسي الذكي
                  <span className="mt-2 block bg-gradient-to-l from-teal-600 via-emerald-600 to-teal-500 bg-clip-text text-transparent dark:from-teal-400 dark:via-emerald-300 dark:to-teal-300">
                    لإدارة سنتك الدراسية بدون فوضى
                  </span>
                </h1>

                <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
                  {cfg.brand.name_ar} لا يبيع مناهج ولا يحل محل مدرسك — بل يجمع مواعيد كل مدرسيك، الدروس الفائتة، المهام، والدرجات في منصة واحدة تبني لك خطة يومية واقعية وتكشف نقاط ضعفك بدقة.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href={session ? dashboardHref : '/auth/register'}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-l from-teal-600 to-emerald-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-600/25 transition-all hover:scale-[1.02] hover:shadow-xl hover:shadow-teal-600/30 active:scale-95"
                  >
                    {session ? 'افتح مساحتك الدراسية' : `ابدأ رحلتك مجاناً لمدة ${cfg.trial.duration_days} أيام`}
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/how-it-works"
                    className="inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/85 px-6 py-3.5 text-sm font-semibold text-slate-700 shadow-xs backdrop-blur-md transition-all hover:border-teal-300 hover:bg-white dark:border-white/10 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    شاهد كيف يعمل
                  </Link>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 pt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    تجربة مجانية {cfg.trial.duration_days} أيام بدون بطاقة بنكية
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                    خصوصية محمية طبقاً لقانون 151 لسنة 2020
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    حذف أو سحب الموافقة في أي وقت
                  </span>
                </div>
              </div>

              {/* Clean Luxury Workspace Preview Card */}
              <div className="lg:col-span-5">
                <div className="tadrik-card relative overflow-hidden p-5 sm:p-6">
                  <div className="mb-4 flex items-center justify-between border-b border-slate-200/80 pb-3.5 dark:border-white/10">
                    <div>
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        معاينة خطة اليوم — 3 ثانوي علمي علوم
                      </p>
                      <p className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
                        خطة المذاكرة الذكية (4 ساعات)
                      </p>
                    </div>
                    <span className="font-mono-code rounded-full border border-teal-200/80 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700 dark:border-teal-500/30 dark:bg-teal-950/60 dark:text-teal-300">
                      ST-26-8K4M9
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 shadow-xs dark:border-white/10 dark:bg-slate-950/70">
                      <div className="flex items-center gap-3">
                        <span className="h-9 w-1.5 rounded-full bg-teal-500" />
                        <div>
                          <p className="text-xs font-bold text-teal-600 dark:text-teal-400">فيزياء • الفصل الثاني</p>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            مراجعة المجال المغناطيسي + حل 25 سؤال
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                        أولوية عالية
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 shadow-xs dark:border-white/10 dark:bg-slate-950/70">
                      <div className="flex items-center gap-3">
                        <span className="h-9 w-1.5 rounded-full bg-amber-500" />
                        <div>
                          <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400">كيمياء • تعويض درس فائت</p>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            الاتزان الكيميائي (الجزء الثاني - 45 دقيقة)
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
                        متراكم
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 shadow-xs dark:border-white/10 dark:bg-slate-950/70">
                      <div className="flex items-center gap-3">
                        <span className="h-9 w-1.5 rounded-full bg-slate-400" />
                        <div>
                          <p className="text-xs font-bold text-slate-500">لغة عربية • نحو</p>
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            تطبيق شامل على الوحدة الرابعة
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        35 دقيقة
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 text-center dark:border-white/10 dark:bg-slate-950/60">
                    <div>
                      <p className="text-[11px] text-slate-500">الالتزام الأسبوعي</p>
                      <p className="tabular-nums mt-0.5 text-base font-bold text-slate-900 dark:text-slate-100">86%</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">متوسط درجاتك</p>
                      <p className="tabular-nums mt-0.5 text-base font-bold text-teal-600 dark:text-teal-400">91.4%</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">دروس متأخرة</p>
                      <p className="tabular-nums mt-0.5 text-base font-bold text-amber-600 dark:text-amber-400">2 فقط</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Modules Grid */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              ماذا يقدّم لك تادريك؟
            </p>
            <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-50">
              كل أدوات تنظيم سنتك الدراسية في نظام واحد مترابط
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              تدرس مع مدرس في السنتر، على منصة، أو أونلاين؟ تادريك يرتبهم كلهم في مكان واحد دون تدخل في طريقة شرح مدرسك.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {coreModules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div key={mod.title} className="tadrik-card tadrik-card-hover p-6">
                  <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl ${mod.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mb-2 text-base font-bold text-slate-900 dark:text-slate-100">{mod.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{mod.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Pricing Section */}
        <section className="py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-12 max-w-2xl space-y-2 text-center">
              <p className="text-xs font-bold text-teal-600 dark:text-teal-400">باقات واضحة وشفافة</p>
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-50">
                ابدأ مجاناً {cfg.trial.duration_days} أيام — واختر خطتك وقتما تحب
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                الاشتراك يتم بسهولة عبر طلب مخصص من داخل حسابك وتأكيده عبر واتساب الإدارة ({cfg.support.whatsapp_display}) قبل التفعيل.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {plans.map((plan, idx) => {
                const isFeatured = idx === 0 || plan.code === 'monthly';
                return (
                  <div
                    key={plan.id}
                    className={`tadrik-card tadrik-card-hover flex flex-col justify-between p-6 ${
                      isFeatured ? 'ring-2 ring-teal-500/70 dark:ring-teal-400/50' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{plan.name_ar}</h3>
                        {plan.code === 'monthly' && (
                          <span className="rounded-full bg-gradient-to-l from-teal-600 to-emerald-600 px-3 py-1 text-[11px] font-bold text-white">
                            الأكثر مرونة
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {plan.description_ar}
                      </p>
                      <div className="mt-5 flex items-baseline gap-1.5">
                        <span className="tabular-nums text-3xl font-bold text-slate-900 dark:text-slate-50">
                          {plan.price_egp}
                        </span>
                        <span className="text-sm font-medium text-slate-500">ج.م / {plan.duration_days} يوم</span>
                      </div>
                      <ul className="mt-5 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                          إدارة كافة المواد والدروس الفائتة بدون حد
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                          خطة مذاكرة يومية ذكية + وضع التركيز
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                          تواصل ودعم وتفعيل يدوي مباشر عبر واتساب
                        </li>
                      </ul>
                    </div>

                    <Link
                      href="/auth/register"
                      className={`mt-6 inline-flex w-full items-center justify-center rounded-full px-4 py-3 text-sm font-bold transition-all ${
                        isFeatured
                          ? 'bg-gradient-to-l from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-600/20 hover:opacity-95'
                          : 'border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-white/10 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      ابدأ التجربة المجانية 7 أيام
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Roles Section */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="tadrik-card tadrik-card-hover p-6">
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-950/70 dark:text-teal-400">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">للطالب</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                معرّف طالب فريد، جدول واحد لكل دروسك عند كل المدرسين، ومتابعة ذكية للامتحانات والمتأخرات.
              </p>
              <Link href="/auth/register" className="mt-4 inline-block text-sm font-bold text-teal-600 hover:underline dark:text-teal-400">
                إنشاء حساب طالب ←
              </Link>
            </div>
            <div className="tadrik-card tadrik-card-hover p-6">
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">للمدرس والسنتر</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                أدِر مجموعاتك، انشر الواجبات والامتحانات، وارفع درجاتك عبر Excel/CSV للطلاب المنضمين بموافقتهم فقط.
              </p>
              <Link href="/for-teachers" className="mt-4 inline-block text-sm font-bold text-indigo-600 hover:underline dark:text-indigo-400">
                اكتشف بوابة المدرسين ←
              </Link>
            </div>
            <div className="tadrik-card tadrik-card-hover p-6">
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">لولي الأمر</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                متابعة مطمئنة للالتزام ومؤشرات الإنجاز بدون تجسس أو ضغط مبالغ فيه — وبموافقة موثقة من الطرفين.
              </p>
              <Link href="/for-parents" className="mt-4 inline-block text-sm font-bold text-emerald-600 hover:underline dark:text-emerald-400">
                اكتشف بوابة ولي الأمر ←
              </Link>
            </div>
          </div>

          <div className="tadrik-card mt-12 flex flex-col items-center justify-between gap-4 border-teal-200/80 bg-gradient-to-l from-teal-50/90 via-white to-emerald-50/70 p-6 sm:flex-row dark:border-teal-500/20 dark:from-teal-950/40 dark:via-slate-900 dark:to-emerald-950/30">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50">جاهز تبدأ أسبوعك الدراسي المنظم؟</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                التسجيل يأخذ أقل من دقيقة واحدة — أو تواصل معنا مباشرة على واتساب {cfg.support.whatsapp_display}.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/auth/register"
                className="rounded-full bg-gradient-to-l from-teal-600 to-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-teal-600/20 transition hover:opacity-95"
              >
                ابدأ رحلتك مجاناً لمدة 7 أيام
              </Link>
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-800 transition hover:bg-slate-50 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
              >
                واتساب الدعم
              </a>
            </div>
          </div>
        </section>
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
