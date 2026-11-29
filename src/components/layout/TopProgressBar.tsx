'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export function TopProgressBar() {
  const pathname = usePathname();
  const [progress, setProgress] = useState<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const doneRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (doneRef.current) {
      clearTimeout(doneRef.current);
      doneRef.current = null;
    }
  };

  useEffect(() => {
    clearTimers();
    setProgress((p) => (p > 0 ? 100 : 0));
    doneRef.current = setTimeout(() => {
      setProgress(0);
    }, 220);
    return clearTimers;
  }, [pathname]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('http') || href.startsWith('mailto:') || anchor.getAttribute('target') === '_blank') {
        return;
      }
      if (href === pathname) return;

      clearTimers();
      setProgress(24);
      timerRef.current = setInterval(() => {
        setProgress((prev) => (prev < 86 ? prev + Math.max(2, (86 - prev) * 0.18) : prev));
      }, 140);
    };

    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      clearTimers();
    };
  }, [pathname]);

  if (progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden bg-transparent"
    >
      <div
        className="h-full bg-gradient-to-l from-emerald-400 via-teal-500 to-indigo-500 shadow-[0_0_12px_rgba(20,184,166,0.75)] transition-all duration-200 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
