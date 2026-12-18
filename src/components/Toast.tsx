import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../store/useToast';

export function ToastContainer() {
  const toasts = useToast((s) => s.toasts);
  const dismiss = useToast((s) => s.dismiss);
  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-[100] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[380px]">
      {toasts.map((t) => {
        const styles =
          t.kind === 'error'
            ? 'border-amber bg-amber-light text-amber-950 dark:border-amber/60 dark:bg-amber-950 dark:text-amber-100'
            : t.kind === 'success'
              ? 'border-teal/50 bg-paper text-graphite dark:border-teal/50 dark:bg-surface dark:text-graphite-100'
              : 'border-line bg-paper text-graphite dark:border-graphite-600 dark:bg-surface dark:text-graphite-100';
        const Icon = t.kind === 'error' ? AlertTriangle : t.kind === 'success' ? CheckCircle2 : Info;
        const iconColor =
          t.kind === 'error'
            ? 'text-amber-dark dark:text-amber-300'
            : t.kind === 'success'
              ? 'text-teal-dark dark:text-teal-300'
              : 'text-blueprint dark:text-blueprint-300';
        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border p-3.5 shadow-lg ${styles}`}
          >
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
            <p className="flex-1 text-sm font-medium leading-snug">{t.message}</p>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="-mr-1 -mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md opacity-60 hover:opacity-100"
              aria-label="Скрыть уведомление"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
