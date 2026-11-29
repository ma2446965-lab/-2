'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/components/theme/ThemeProvider';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'تبديل إلى الوضع النهاري' : 'تبديل إلى الوضع الليلي'}
      title={isDark ? 'الوضع النهاري' : 'الوضع الليلي'}
      className={`group relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/80 bg-slate-100/80 text-slate-700 shadow-xs transition-all duration-200 hover:scale-[1.04] hover:border-teal-300 hover:bg-white active:scale-95 dark:border-white/10 dark:bg-white/5 dark:text-amber-300 dark:hover:border-teal-500/40 dark:hover:bg-white/10 ${className}`}
    >
      {isDark ? (
        <Sun className="h-[18px] w-[18px] transition-transform duration-300 group-hover:rotate-45" />
      ) : (
        <Moon className="h-[18px] w-[18px] text-slate-700 transition-transform duration-300 group-hover:-rotate-12" />
      )}
    </button>
  );
}
