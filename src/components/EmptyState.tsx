import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Inbox } from 'lucide-react';

export function EmptyState({
  icon: Icon = Inbox,
  title,
  text,
  action,
  className = '',
}: {
  icon?: LucideIcon;
  title: string;
  text?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center justify-center px-6 py-10 text-center ${className}`}>
      <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blueprint-light text-blueprint dark:bg-blueprint/50 dark:text-blueprint-200">
        <Icon className="h-6 w-6" />
      </span>
      <h3 className="font-display text-xl font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-md text-sm text-graphite-500 dark:text-graphite-400">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
