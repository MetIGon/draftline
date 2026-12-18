import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

const SIZES: Record<string, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-xl',
  lg: 'sm:max-w-3xl',
  xl: 'sm:max-w-5xl',
};

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof SIZES;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-graphite-950/60 backdrop-blur-sm sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`flex h-[100dvh] w-full flex-col bg-paper shadow-2xl dark:bg-surface sm:h-auto sm:max-h-[92vh] sm:rounded-2xl ${SIZES[size] ?? SIZES.md}`}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3 dark:border-graphite-700 sm:px-5 sm:py-4">
          <h2 className="heading-3 pr-3 leading-tight">{title}</h2>
          <button type="button" onClick={onClose} className="icon-btn -mr-1.5" aria-label="Закрыть">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="thin-scroll flex-1 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-line px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-graphite-700 sm:px-5 sm:py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
