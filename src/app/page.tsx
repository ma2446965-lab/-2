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
    },
    {
      icon: Compass,
      title: 'ملاحقة الدروس الفائتة (Backlog)',
      desc: 'فاتتك حصة أو درس؟ تادريك بيقسّمه لوحدات صغيرة ويوزعه على أيامك بدون ضغط نفسي.',
    },
    {
      icon: TrendingUp,
      title: 'رادار الأداء والمستوى الحقيقي',
      desc: 'رسوم بيانية تفصل بوضوح تام بين درجات امتحاناتك الحقيقية وأي تقدير مساعد من الذكاء الاصطناعي.',
    },
    {
      icon: Timer,
      title: 'وضع التركيز (Focus Mode)',
      desc: 'مؤقت مذاكرة ذكي (بومودورو أو جلسات عميقة) يربط كل دقيقة مذاكرة بالمادة والدرس الفعلي.',
    },
    {
      icon: Sparkles,
      title: 'محرك الذكاء الدراسي المرن',
      desc: 'يقترح خطة يومك حسب وقت فراغك وأولوياتك — وتقدر تعدّل أو ترفض أي توصية بضغطة واحدة.',
    },
    {
      icon: FileSpreadsheet,
      title: 'مزامنة المدرسين والتقارير',
      desc: 'تقدر تربط حسابك بمجموعات مدرسك أو تستورد درجاتك من ملفات CSV/Excel أو PDF بأمان كامل.',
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

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3.5 py-1.5 text-xs font-semibold text-teal-800 dark:border-teal-900 dark:bg-teal-950/60 dark:text-teal-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  مخصص لطلاب 1 و 2 و 3 ثانوي في مصر (عام، لغات، أزهر، STEM، دولي)
                </div>

                <h1 className="text-3xl font-bold leading-[1.25] tracking-tight text-slate-900 sm:text-5xl dark:text-slate-50">
                  نظام التشغيل الدراسي الذكي
                  <span className="mt-2 block text-teal-600 dark:text-teal-400">
                    لإدارة سنتك الدراسية بدون فوضى
                  </span>
                </h1>

                <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
                  {cfg.brand.name_ar} لا يبيع مناهج ولا يحل محل مدرسك — بل يجمع مواعيد كل مدرسيك، الدروس الفائتة، المهام، والدرجات في منصة واحدة تبني لك خطة يومية واقعية وتكشف نقاط ضعفك بدقة.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href="/auth/register"
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-600"
                  >
                    ابدأ رحلتك مجاناً لمدة {cfg.trial.duration_days} أيام
                    <ArrowLeft className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/how-it-works"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    شاهد كيف يعمل
                  </Link>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    تجربة مجانية {cfg.trial.duration_days} أيام بدون بطاقة بنكية
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-teal-600" />
                    خصوصية محمية طبقاً لقانون 151 لسنة 2020
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="h-4 w-4 text-indigo-600" />
                    حذف أو سحب الموافقة في أي وقت
                  </span>
                </div>
              </div>

              {/* Clean Minimal Workspace Preview Card */}
              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">معاينة خطة اليوم — 3 ثانوي علمي علوم</p>
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">خطة المذاكرة الذكية (4 ساعات)</p>
                    </div>
                    <span className="font-mono-code rounded-md bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                      ST-26-8K4M9
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
                      <div>
                        <p className="text-xs font-semibold text-teal-600 dark:text-teal-400">فيزياء • الفصل الثاني</p>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">مراجعة المجال المغناطيسي + حل 25 سؤال</p>
                      </div>
                      <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        أولوية عالية
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
                      <div>
                        <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">كيمياء • تعويض درس فائت</p>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">الاتزان الكيميائي (الجزء الثاني - 45 دقيقة)</p>
                      </div>
                      <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                        متراكم
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950">
                      <div>
                        <p className="text-xs font-semibold text-slate-500">لغة عربية • نحو</p>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">تطبيق شامل على الوحدة الرابعة</p>
                      </div>
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        35 دقيقة
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-xl border border-slate-200 bg-white p-3 text-center dark:border-slate-800 dark:bg-slate-950">
                    <div>
                      <p className="text-[11px] text-slate-500">الالتزام الأسبوعي</p>
                      <p className="tabular-nums text-base font-bold text-slate-900 dark:text-slate-100">86%</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">متوسط درجاتك</p>
                      <p className="tabular-nums text-base font-bold text-teal-600 dark:text-teal-400">91.4%</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">دروس متأخرة</p>
                      <p className="tabular-nums text-base font-bold text-amber-600 dark:text-amber-400">2 فقط</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Modules Grid */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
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
                <div
                  key={mod.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 transition-colors hover:border-teal-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-teal-700"
                >
                  <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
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
        <section className="border-y border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-slate-950">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto mb-12 max-w-2xl text-center space-y-2">
              <p className="text-xs font-semibold text-teal-600 dark:text-teal-400">باقات واضحة وشفافة</p>
              <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-slate-50">
                ابدأ مجاناً {cfg.trial.duration_days} أيام — واختر خطتك وقتما تحب
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                الاشتراك يتم بسهولة عبر طلب مخصص من داخل حسابك وتأكيده عبر واتساب الإدارة ({cfg.support.whatsapp_display}) قبل التفعيل.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              {plans.map((plan, idx) => {
                const isFeatured = idx === 1 || plan.code === 'monthly';
                return (
                  <div
                    key={plan.id}
                    className={`flex flex-col justify-between rounded-2xl border p-6 ${
                      isFeatured
                        ? 'border-teal-500 bg-teal-50/30 shadow-sm dark:border-teal-600 dark:bg-teal-950/20'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{plan.name_ar}</h3>
                        {plan.code === 'monthly' && (
                          <span className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            الأكثر مرونة
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{plan.description_ar}</p>
                      <div className="mt-5 flex items-baseline gap-1.5">
                        <span className="tabular-nums text-3xl font-bold text-slate-900 dark:text-slate-50">
                          {plan.price_egp}
                        </span>
                        <span className="text-sm font-medium text-slate-500">ج.م / {plan.duration_days} يوم</span>
                      </div>
                      <ul className="mt-5 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
                          إدارة كافة المواد والدروس الفائتة بدون حد
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
                          خطة مذاكرة يومية ذكية + وضع التركيز
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
                          تواصل ودعم وتفعيل يدوي مباشر عبر واتساب
                        </li>
                      </ul>
                    </div>

                    <Link
                      href="/auth/register"
                      className={`mt-6 inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                        isFeatured
                          ? 'bg-teal-600 text-white hover:bg-teal-700'
                          : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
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
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <Users className="mb-3 h-6 w-6 text-teal-600" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">للطالب</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                معرّف طالب فريد، جدول واحد لكل دروسك عند كل المدرسين، ومتابعة ذكية للامتحانات والمتأخرات.
              </p>
              <Link href="/auth/register" className="mt-4 inline-block text-sm font-semibold text-teal-600 hover:underline">
                إنشاء حساب طالب ←
              </Link>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <FileSpreadsheet className="mb-3 h-6 w-6 text-indigo-600" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">للمدرس والسنتر</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                أدِر مجموعاتك، انشر الواجبات والامتحانات، وارفع درجاتك عبر Excel/CSV للطلاب المنضمين بموافقتهم فقط.
              </p>
              <Link href="/for-teachers" className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:underline">
                اكتشف بوابة المدرسين ←
              </Link>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <ShieldCheck className="mb-3 h-6 w-6 text-emerald-600" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">لولي الأمر</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                متابعة مطمئنة للالتزام ومؤشرات الإنجاز بدون تجسس أو ضغط مبالغ فيه — وبموافقة موثقة من الطرفين.
              </p>
              <Link href="/for-parents" className="mt-4 inline-block text-sm font-semibold text-emerald-600 hover:underline">
                اكتشف بوابة ولي الأمر ←
              </Link>
            </div>
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 rounded-2xl border border-teal-200 bg-teal-50/60 p-6 sm:flex-row dark:border-teal-900 dark:bg-teal-950/30">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-50">جاهز تبدأ أسبوعك الدراسي المنظم؟</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                التسجيل يأخذ أقل من دقيقة واحدة — أو تواصل معنا مباشرة على واتساب {cfg.support.whatsapp_display}.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/auth/register"
                className="rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-700"
              >
                ابدأ رحلتك مجاناً لمدة 7 أيام
              </Link>
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
