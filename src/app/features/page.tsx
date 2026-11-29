import Link from 'next/link';
import { CalendarClock, Compass, Focus, Layers, Shield, Sparkles } from 'lucide-react';
import { PublicPageShell } from '@/components/layout/PublicPageShell';

export const dynamic = 'force-dynamic';

export default async function FeaturesPage() {
  const items = [
    {
      icon: CalendarClock,
      title: 'خطة مذاكرة يومية ذكية',
      desc: 'تبني جدول يومك حسب عدد ساعاتك المتاحة، مواعيد سناترك ومنصاتك، وأهمية كل مادة قبل الامتحان.',
    },
    {
      icon: Compass,
      title: 'وحدة تعويض الدروس الفائتة',
      desc: 'كل حصة فاتتك لا تضيع ولا تتراكم بلا نهاية — تقسيم ذكي لوحدات قصيرة تدخل داخل جدولك الأسبوعي.',
    },
    {
      icon: Sparkles,
      title: 'رادار الذكاء الدراسي المسؤول',
      desc: 'يفصل دائماً بين الدرجة الفعلية والتقدير الاسترشادي، ويسمح لك بقبول أو تعديل أو رفض أي اقتراح.',
    },
    {
      icon: Focus,
      title: 'وضع التركيز وتوثيق الوقت الحقيقي',
      desc: 'مؤقت جلسات عميقة مرتبط بالمادة والدرس حتى تعرف أين يذهب وقتك الفعلي أسبوعياً.',
    },
    {
      icon: Layers,
      title: 'تكامل مرن بدون حكر',
      desc: 'إدخال يدوي، استيراد درجات CSV / Excel، استخراج من ملفات PDF للملخصات أو الجداول، وبوابة المدرس.',
    },
    {
      icon: Shield,
      title: 'خصوصية وأمان من الدرجة الأولى',
      desc: 'عزل تام لبياناتك (Row Level Security) وتوافق كامل مع قانون حماية البيانات المصري 151 لسنة 2020.',
    },
  ];

  return (
    <PublicPageShell
      title="مميزات منصة تادريك"
      subtitle="أدوات مصممة خصيصاً لإيقاع حياة طالب الثانوية المصرية — سواء كنت في ثانوي عام، لغات، أزهر، STEM أو دولي."
    >
      <div className="grid gap-6 md:grid-cols-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
            >
              <Icon className="mb-3 h-6 w-6 text-teal-600" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{item.desc}</p>
            </div>
          );
        })}
      </div>
      <div className="mt-10 text-center">
        <Link
          href="/auth/register"
          className="inline-flex rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-700"
        >
          ابدأ رحلتك مجاناً لمدة 7 أيام
        </Link>
      </div>
    </PublicPageShell>
  );
}
