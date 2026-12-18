import type { User } from '../types';

const SIZES: Record<string, string> = {
  xs: 'h-6 w-6 text-xs',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
  xl: 'h-20 w-20 text-2xl',
};

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return parts
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

export function Avatar({
  user,
  size = 'md',
  className = '',
}: {
  user?: User | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const sizeCls = SIZES[size] ?? SIZES.md;
  if (!user) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full bg-graphite-400 font-semibold text-white ${sizeCls} ${className}`}
      >
        ?
      </span>
    );
  }
  if (user.avatar) {
    return (
      <img
        src={user.avatar}
        alt={user.name}
        title={user.name}
        className={`shrink-0 rounded-full object-cover ${sizeCls} ${className}`}
      />
    );
  }
  return (
    <span
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white ${sizeCls} ${className}`}
      style={{ backgroundColor: user.color }}
      title={user.name}
      aria-label={user.name}
    >
      {initials(user.name)}
    </span>
  );
}
