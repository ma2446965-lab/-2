import type { Metadata } from 'next';
import '@fontsource/ibm-plex-sans-arabic/400.css';
import '@fontsource/ibm-plex-sans-arabic/500.css';
import '@fontsource/ibm-plex-sans-arabic/600.css';
import '@fontsource/ibm-plex-sans-arabic/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './globals.css';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { TopProgressBar } from '@/components/layout/TopProgressBar';
import { getPlatformConfig } from '@/modules/platform/settings';

export async function generateMetadata(): Promise<Metadata> {
  try {
    const cfg = await getPlatformConfig();
    return {
      title: `${cfg.brand.name_ar} (${cfg.brand.name_en}) — نظام التشغيل الدراسي الذكي للثانوية المصرية`,
      description: cfg.brand.tagline_ar,
    };
  } catch {
    return {
      title: 'تادريك (Tadrik) — نظام التشغيل الدراسي الذكي للثانوية المصرية',
      description: 'نظّم وقتك، راقب مستواك، وتابع كل موادك في مكان واحد',
    };
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('tadrik_theme');var d=t==='dark'||(!t&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen antialiased selection:bg-teal-500/20 selection:text-teal-900 dark:selection:text-teal-200">
        <ThemeProvider>
          <TopProgressBar />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
