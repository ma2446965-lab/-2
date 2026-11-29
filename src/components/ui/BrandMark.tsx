import Link from 'next/link';

export function BrandMark({
  nameAr = 'تادريك',
  nameEn = 'Tadrik',
  href = '/',
  compact = false,
}: {
  nameAr?: string;
  nameEn?: string;
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 group">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs transition-transform group-hover:scale-[1.03] dark:bg-teal-500">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="stroke-current"
        >
          <path
            d="M4 7.5L12 4L20 7.5L12 11L4 7.5Z"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M6.5 11.5V16C6.5 17.6569 8.96243 19 12 19C15.0376 19 17.5 17.6569 17.5 16V11.5"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="19" cy="14" r="1.5" fill="currentColor" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-tight">
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {nameAr}
          </span>
          <span className="text-[11px] font-medium tracking-wide text-slate-500 dark:text-slate-400">
            {nameEn}
          </span>
        </span>
      )}
    </Link>
  );
}
