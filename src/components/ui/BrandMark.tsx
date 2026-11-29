import Link from 'next/link';

export function BrandMark({
  nameAr = 'تادريك',
  nameEn = 'Tadrik',
  href = '/',
  compact = false,
  centered = false,
}: {
  nameAr?: string;
  nameEn?: string;
  href?: string;
  compact?: boolean;
  centered?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`group inline-flex items-center gap-2.5 select-none ${centered ? 'justify-center' : ''}`}
    >
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 via-teal-600 to-emerald-600 text-white shadow-sm shadow-teal-600/25 ring-1 ring-white/20 transition-all duration-200 group-hover:scale-[1.05] group-hover:shadow-md group-hover:shadow-teal-500/30">
        <svg
          width="19"
          height="19"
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
        <span className="flex flex-col leading-tight text-right">
          <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {nameAr}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-teal-700/80 dark:text-teal-400/85">
            {nameEn}
          </span>
        </span>
      )}
    </Link>
  );
}
