const TONES: Record<string, string> = {
  teal: 'bg-teal',
  amber: 'bg-amber',
  blueprint: 'bg-blueprint dark:bg-blueprint-400',
  rose: 'bg-amber-dark dark:bg-amber-300',
};

export function ProgressBar({
  value,
  tone = 'teal',
  className = '',
}: {
  /** 0–100 (значения > 100 обрезаются) */
  value: number;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  const width = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-graphite-200 dark:bg-graphite-700 ${className}`}>
      <div className={`h-full rounded-full transition-all ${TONES[tone] ?? TONES.teal}`} style={{ width: `${width}%` }} />
    </div>
  );
}
