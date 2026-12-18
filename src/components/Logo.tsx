import { Link } from 'react-router-dom';

/** Знак DraftLine: чертёжная линия, переходящая в узел (точку сдачи) */
export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
      <path
        d="M6 29 H15 L21 11 H31"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="11" r="4.2" fill="#E8920C" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function Logo({
  variant = 'light',
  to = '/',
  className = '',
}: {
  variant?: 'light' | 'dark';
  to?: string;
  className?: string;
}) {
  const color = variant === 'light' ? 'text-white' : 'text-blueprint dark:text-white';
  return (
    <Link to={to} className={`inline-flex items-center gap-2.5 ${className}`} aria-label="DraftLine — на главную">
      <LogoMark className={`h-8 w-8 shrink-0 ${color}`} />
      <span className={`font-display text-xl font-semibold tracking-tight ${color}`}>DraftLine</span>
    </Link>
  );
}
