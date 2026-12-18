import type { Task } from '../types';
import { diffDays, daysWord, plural, todayISO } from './dates';

const nf = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

export function formatNumber(n: number): string {
  return nf.format(Math.round(n));
}

export function formatMoney(n: number): string {
  return `${nf.format(Math.round(n))} ₽`;
}

export function formatMoneyCompact(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) {
    return `${(n / 1_000_000).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} млн ₽`;
  }
  if (abs >= 1_000) {
    return `${Math.round(n / 1_000).toLocaleString('ru-RU')} тыс. ₽`;
  }
  return `${nf.format(Math.round(n))} ₽`;
}

export function formatSignedMoney(n: number): string {
  const sign = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${sign}${nf.format(Math.abs(Math.round(n)))} ₽`;
}

export function formatPercent(n: number): string {
  const sign = n > 0 ? '+' : n < 0 ? '−' : '';
  return `${sign}${Math.abs(n).toLocaleString('ru-RU', { maximumFractionDigits: 1 })}%`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export interface TaskTiming {
  overdue: boolean;
  overdueDays: number;
  remainingDays: number | null;
  /** Для завершённых: насколько факт позже (+) или раньше (−) плана */
  deviationDays: number | null;
}

export function taskTiming(task: Pick<Task, 'status' | 'duePlan' | 'dueFact'>, today: string = todayISO()): TaskTiming {
  if (task.status === 'done') {
    const dev = task.dueFact ? diffDays(task.duePlan, task.dueFact) : null;
    return { overdue: false, overdueDays: 0, remainingDays: null, deviationDays: dev };
  }
  if (task.duePlan < today) {
    const od = diffDays(task.duePlan, today);
    return { overdue: true, overdueDays: od, remainingDays: null, deviationDays: null };
  }
  return { overdue: false, overdueDays: 0, remainingDays: diffDays(today, task.duePlan), deviationDays: null };
}

export function deviationText(task: Pick<Task, 'status' | 'duePlan' | 'dueFact'>, today: string = todayISO()): string {
  const t = taskTiming(task, today);
  if (task.status === 'done') {
    if (t.deviationDays === null) return 'Факт не отмечен';
    if (t.deviationDays === 0) return 'В срок';
    if (t.deviationDays > 0) return `Позже плана на ${t.deviationDays} ${daysWord(t.deviationDays)}`;
    return `Раньше плана на ${Math.abs(t.deviationDays)} ${daysWord(t.deviationDays)}`;
  }
  if (t.overdue) return `Просрочено на ${t.overdueDays} ${daysWord(t.overdueDays)}`;
  if (t.remainingDays === 0) return 'Срок сегодня';
  return `Осталось ${t.remainingDays} ${daysWord(t.remainingDays ?? 0)}`;
}

/** Короткая метка отклонения по срокам для графика: +2 дн. / −1 дн. / «просрочено» */
export function deviationShort(task: Pick<Task, 'status' | 'duePlan' | 'dueFact'>, today: string = todayISO()): { text: string; tone: 'good' | 'bad' | 'neutral' | 'late' } {
  const t = taskTiming(task, today);
  if (task.status === 'done') {
    if (t.deviationDays === null) return { text: '—', tone: 'neutral' };
    if (t.deviationDays === 0) return { text: 'в срок', tone: 'good' };
    if (t.deviationDays > 0) return { text: `+${t.deviationDays} ${daysWord(t.deviationDays)}`, tone: 'bad' };
    return { text: `−${Math.abs(t.deviationDays)} ${daysWord(Math.abs(t.deviationDays))}`, tone: 'good' };
  }
  if (t.overdue) return { text: `просрочено на ${t.overdueDays} ${daysWord(t.overdueDays)}`, tone: 'late' };
  if (t.remainingDays === 0) return { text: 'сегодня срок', tone: 'neutral' };
  return { text: `${t.remainingDays} ${daysWord(t.remainingDays ?? 0)}`, tone: 'good' };
}

export function budgetTotals(items: { plan: number; fact: number }[]): { plan: number; fact: number; deviation: number; deviationPct: number; percent: number } {
  const plan = items.reduce((s, i) => s + i.plan, 0);
  const fact = items.reduce((s, i) => s + i.fact, 0);
  const deviation = fact - plan;
  const deviationPct = plan > 0 ? (deviation / plan) * 100 : fact > 0 ? 100 : 0;
  const percent = plan > 0 ? (fact / plan) * 100 : 0;
  return { plan, fact, deviation, deviationPct, percent };
}

export function initiatorWord(n: number): string {
  return plural(n, 'день', 'дня', 'дней');
}
