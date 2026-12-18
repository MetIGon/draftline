import type { HistoryEntry, Project, Task } from '../types';
import { addDays, diffDays, daysWord, todayISO } from './dates';

export interface UserLoad {
  active: number;
  overdue: number;
  /** Задачи на неделю: активные со сроком до today + 7 дней (включая просроченные) */
  weekCount: number;
  weekHours: number;
  weekTasks: Task[];
}

export function userLoad(tasks: Task[], userId: string, today: string = todayISO()): UserLoad {
  const mine = tasks.filter((t) => t.assigneeId === userId);
  const active = mine.filter((t) => t.status !== 'done');
  const weekEnd = addDays(today, 7);
  const weekTasks = active
    .filter((t) => t.duePlan <= weekEnd)
    .sort((a, b) => a.duePlan.localeCompare(b.duePlan));
  return {
    active: active.length,
    overdue: active.filter((t) => t.duePlan < today).length,
    weekCount: weekTasks.length,
    weekHours: weekTasks.reduce((s, t) => s + t.hours, 0),
    weekTasks,
  };
}

/** Нормативная неделя для шкалы загрузки, ч */
export const WEEK_CAPACITY_HOURS = 40;

export interface ProjectSchedule {
  total: number;
  done: number;
  open: number;
  overdue: number;
  progress: number;
  /** Фактическая (или итоговая) дата сдачи */
  factDate: string | null;
  /** Отклонение факта от плана, дней (+ позже) */
  deviationDays: number | null;
  /** Просрочка плановой сдачи для незавершённого объекта, дней */
  overdueDays: number;
  /** Текстовое пояснение план/факт */
  text: string;
  tone: 'good' | 'bad' | 'neutral';
}

export function projectSchedule(project: Project, tasks: Task[], today: string = todayISO()): ProjectSchedule {
  const pt = tasks.filter((t) => t.projectId === project.id);
  const total = pt.length;
  const done = pt.filter((t) => t.status === 'done').length;
  const open = total - done;
  const overdue = pt.filter((t) => t.status !== 'done' && t.duePlan < today).length;
  const progress = total > 0 ? Math.round((done / total) * 100) : project.status === 'delivered' ? 100 : 0;

  let factDate: string | null = project.factEndDate;
  if (!factDate && total > 0 && done === total) {
    const facts = pt.map((t) => t.dueFact).filter((x): x is string => !!x).sort();
    factDate = facts.length > 0 ? facts[facts.length - 1] : null;
  }

  if (factDate) {
    const dev = diffDays(project.planEndDate, factDate);
    if (dev === 0) return { total, done, open, overdue, progress, factDate, deviationDays: 0, overdueDays: 0, text: 'Сдано в срок', tone: 'good' };
    if (dev > 0) {
      return { total, done, open, overdue, progress, factDate, deviationDays: dev, overdueDays: 0, text: `Позже плана на ${dev} ${daysWord(dev)}`, tone: 'bad' };
    }
    return { total, done, open, overdue, progress, factDate, deviationDays: dev, overdueDays: 0, text: `Раньше плана на ${Math.abs(dev)} ${daysWord(Math.abs(dev))}`, tone: 'good' };
  }

  if (project.status === 'archived' || project.status === 'paused') {
    return { total, done, open, overdue, progress, factDate: null, deviationDays: null, overdueDays: 0, text: 'Срок сдачи не зафиксирован', tone: 'neutral' };
  }
  if (today > project.planEndDate) {
    const od = diffDays(project.planEndDate, today);
    return { total, done, open, overdue, progress, factDate: null, deviationDays: null, overdueDays: od, text: `План сдачи просрочен на ${od} ${daysWord(od)}`, tone: 'bad' };
  }
  const left = diffDays(today, project.planEndDate);
  return {
    total,
    done,
    open,
    overdue,
    progress,
    factDate: null,
    deviationDays: null,
    overdueDays: 0,
    text: left === 0 ? 'Плановая сдача сегодня' : `До плановой сдачи ${left} ${daysWord(left)}`,
    tone: 'neutral',
  };
}

/** Видимые «последние обновления»: история по доступным объектам/задачам */
export function latestHistoryFor(
  history: HistoryEntry[],
  visibleProjectIds: Set<string>,
  visibleTaskIds: Set<string>,
  limit = 8,
) {
  return [...history]
    .filter((h) => (h.entity === 'task' ? (h.taskId ? visibleTaskIds.has(h.taskId) : false) : visibleProjectIds.has(h.projectId)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}
