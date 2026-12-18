import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck2, CheckCircle2, Lock, TriangleAlert } from 'lucide-react';
import type { Task } from '../../types';
import { useAppStore, useCurrentUser } from '../../store/useAppStore';
import { visibleTasks } from '../../lib/access';
import { diffDays, formatDate, todayISO } from '../../lib/dates';
import { deviationShort, taskTiming } from '../../lib/format';
import { Avatar } from '../Avatar';
import { StageBadge, StatusBadge } from '../Badge';
import { EmptyState } from '../EmptyState';

function TaskBar({ task, min, max, today }: { task: Task; min: string; max: string; today: string }) {
  const range = Math.max(1, diffDays(min, max));
  const pos = (d: string) => Math.min(100, Math.max(0, (diffDays(min, d) / range) * 100));
  const refDate = task.status === 'done' && task.dueFact ? task.dueFact : today;
  const p1 = pos(task.duePlan);
  const p2 = pos(refDate);
  const left = Math.min(p1, p2);
  const width = Math.max(Math.abs(p2 - p1), 2.5);
  let tone = 'bg-teal/70';
  let label = 'В работе, срок впереди';
  if (task.status === 'done') {
    const late = task.dueFact ? diffDays(task.duePlan, task.dueFact) > 0 : false;
    tone = late ? 'bg-amber' : 'bg-teal';
    label = late ? 'Факт позже плана' : 'Факт в срок или раньше';
  } else if (task.duePlan < today) {
    tone = 'bg-amber';
    label = 'Просрочено';
  }
  return (
    <div
      className="relative h-2 w-full min-w-[96px] rounded-full bg-graphite-200 dark:bg-graphite-700"
      title={`${label}: план ${formatDate(task.duePlan)}${task.dueFact ? `, факт ${formatDate(task.dueFact)}` : ''}`}
    >
      <div className={`absolute top-0 h-2 rounded-full ${tone}`} style={{ left: `${left}%`, width: `${width}%` }} />
      <span
        className="absolute -top-1 h-4 w-0.5 rounded bg-graphite/70 dark:bg-graphite-300"
        style={{ left: `${p1}%` }}
        aria-hidden="true"
      />
    </div>
  );
}

function DepChips({
  task,
  byIdAll,
  visibleIds,
}: {
  task: Task;
  byIdAll: Record<string, Task>;
  visibleIds: Set<string>;
}) {
  if (task.dependsOn.length === 0) return <span className="text-xs text-graphite-400">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {task.dependsOn.map((depId) => {
        const dep = byIdAll[depId];
        if (!dep || !visibleIds.has(depId)) {
          // Скрытый/недоступный предшественник: нейтральный бейдж без кода и ссылки (BUG-4)
          return (
            <span
              key={depId}
              className="badge border border-line bg-blueprint-100/60 text-graphite-500 dark:border-graphite-700 dark:bg-graphite-700/40 dark:text-graphite-400"
              title="Предшественник недоступен для просмотра"
            >
              <Lock className="h-3 w-3" />
              недоступно
            </span>
          );
        }
        const done = dep.status === 'done';
        return (
          <Link
            key={depId}
            to={`/tasks/${depId}`}
            className={`badge border ${
              done
                ? 'border-teal/40 bg-teal-light text-teal-dark dark:bg-teal/15 dark:text-teal-300'
                : 'border-amber/50 bg-amber-light text-amber-dark dark:bg-amber/15 dark:text-amber-300'
            }`}
            title={
              done
                ? `Предшественник ${dep.code} закрыт`
                : `Ждёт закрытия предшественника ${dep.code}`
            }
          >
            {done ? <CheckCircle2 className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            {dep.code}
          </Link>
        );
      })}
    </div>
  );
}

export function ScheduleTable({
  tasks,
  showProject = false,
  emptyText = 'В графике пока нет этапов',
}: {
  tasks: Task[];
  showProject?: boolean;
  emptyText?: string;
}) {
  const today = todayISO();
  const me = useCurrentUser();
  const allTasks = useAppStore((s) => s.tasks);
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const state = useMemo(() => ({ users, projects, tasks: allTasks }), [users, projects, allTasks]);
  const visibleIds = useMemo(() => new Set(visibleTasks(state, me).map((t) => t.id)), [state, me]);

  if (tasks.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={CalendarCheck2} title="График пуст" text={emptyText} />
      </div>
    );
  }

  const byIdAll: Record<string, Task> = {};
  allTasks.forEach((t) => (byIdAll[t.id] = t));

  const sorted = [...tasks].sort((a, b) => a.duePlan.localeCompare(b.duePlan) || a.code.localeCompare(b.code));

  const dates: string[] = [today];
  sorted.forEach((t) => {
    dates.push(t.duePlan);
    if (t.dueFact) dates.push(t.dueFact);
  });
  dates.sort();
  const min = dates[0];
  const max = dates[dates.length - 1];

  const overdueCount = sorted.filter((t) => taskTiming(t, today).overdue).length;
  const doneCount = sorted.filter((t) => t.status === 'done').length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-graphite-500 dark:text-graphite-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-teal" /> в срок / раньше плана
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-4 rounded-full bg-amber" /> просрочка / позже плана
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-0.5 rounded bg-graphite/70 dark:bg-graphite-300" /> плановый срок
        </span>
        <span className="ml-auto">
          Этапов: <span className="font-semibold text-graphite dark:text-graphite-200">{sorted.length}</span> · закрыто{' '}
          <span className="font-semibold text-teal-dark dark:text-teal-300">{doneCount}</span> · просрочено{' '}
          <span className={`font-semibold ${overdueCount > 0 ? 'text-amber-dark dark:text-amber-300' : ''}`}>
            {overdueCount}
          </span>
        </span>
      </div>

      {/* ПК: таблица */}
      <div className="card hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="border-b border-line bg-blueprint-100/60 dark:border-graphite-700 dark:bg-night/40">
              <tr>
                <th className="table-th">Этап</th>
                <th className="table-th">Исполнитель</th>
                <th className="table-th">Стадия</th>
                <th className="table-th">План / факт и отклонение</th>
                <th className="table-th">Статус</th>
                <th className="table-th">Зависит от</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((t) => {
                const assignee = users.find((u) => u.id === t.assigneeId);
                const project = projects.find((p) => p.id === t.projectId);
                const timing = taskTiming(t, today);
                const dev = deviationShort(t, today);
                const devTone =
                  dev.tone === 'late' || dev.tone === 'bad'
                    ? 'text-amber-dark dark:text-amber-300'
                    : dev.tone === 'good'
                      ? 'text-teal-dark dark:text-teal-300'
                      : 'text-graphite-500 dark:text-graphite-400';
                return (
                  <tr
                    key={t.id}
                    className={`border-b border-line/70 last:border-0 dark:border-graphite-700/60 ${
                      timing.overdue ? 'bg-amber-light/40 dark:bg-amber/5' : 'hover:bg-white dark:hover:bg-graphite-700/20'
                    }`}
                  >
                    <td className="table-td max-w-[280px]">
                      <Link to={`/tasks/${t.id}`} className="group block">
                        <span className="font-mono text-xs font-semibold text-graphite-500 dark:text-graphite-400">
                          {t.code}
                        </span>
                        <span className="block font-semibold leading-snug group-hover:text-blueprint dark:group-hover:text-blueprint-300">
                          {t.title}
                        </span>
                        {showProject && project && (
                          <span className="mt-0.5 block truncate text-xs text-graphite-500 dark:text-graphite-400">
                            {project.name}
                          </span>
                        )}
                      </Link>
                    </td>
                    <td className="table-td whitespace-nowrap">
                      <span className="flex items-center gap-2">
                        <Avatar user={assignee} size="xs" />
                        <span className="text-sm">{assignee?.name ?? '—'}</span>
                      </span>
                    </td>
                    <td className="table-td">
                      <StageBadge stage={t.stage} />
                    </td>
                    <td className="table-td min-w-[230px]">
                      <div className="flex items-baseline justify-between gap-3 text-xs">
                        <span>
                          <span className="text-graphite-500 dark:text-graphite-400">план </span>
                          <span className="font-semibold">{formatDate(t.duePlan)}</span>
                        </span>
                        <span>
                          <span className="text-graphite-500 dark:text-graphite-400">факт </span>
                          <span className="font-semibold">{t.dueFact ? formatDate(t.dueFact) : '—'}</span>
                        </span>
                      </div>
                      <div className="mt-1.5">
                        <TaskBar task={t} min={min} max={max} today={today} />
                      </div>
                      <div className={`mt-1.5 flex items-center gap-1 text-xs font-medium ${devTone}`}>
                        {(dev.tone === 'late' || dev.tone === 'bad') && <TriangleAlert className="h-3 w-3" />}
                        {dev.text}
                      </div>
                    </td>
                    <td className="table-td">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="table-td">
                      <DepChips task={t} byIdAll={byIdAll} visibleIds={visibleIds} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Смартфон: карточки */}
      <div className="space-y-3 md:hidden">
        {sorted.map((t) => {
          const assignee = users.find((u) => u.id === t.assigneeId);
          const project = projects.find((p) => p.id === t.projectId);
          const timing = taskTiming(t, today);
          const dev = deviationShort(t, today);
          const devTone =
            dev.tone === 'late' || dev.tone === 'bad'
              ? 'text-amber-dark dark:text-amber-300'
              : dev.tone === 'good'
                ? 'text-teal-dark dark:text-teal-300'
                : 'text-graphite-500 dark:text-graphite-400';
          return (
            <div key={t.id} className={`card p-3.5 ${timing.overdue ? 'border-l-4 border-l-amber' : ''}`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-semibold text-graphite-500 dark:text-graphite-400">{t.code}</span>
                <StageBadge stage={t.stage} />
                <StatusBadge status={t.status} />
              </div>
              <Link to={`/tasks/${t.id}`} className="mt-1 block text-sm font-semibold leading-snug">
                {t.title}
              </Link>
              {showProject && project && (
                <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">{project.name}</p>
              )}
              <div className="mt-2.5 text-xs">
                <div className="flex justify-between">
                  <span>
                    <span className="text-graphite-500 dark:text-graphite-400">план </span>
                    <span className="font-semibold">{formatDate(t.duePlan)}</span>
                  </span>
                  <span>
                    <span className="text-graphite-500 dark:text-graphite-400">факт </span>
                    <span className="font-semibold">{t.dueFact ? formatDate(t.dueFact) : '—'}</span>
                  </span>
                </div>
                <div className="mt-1.5">
                  <TaskBar task={t} min={min} max={max} today={today} />
                </div>
                <p className={`mt-1.5 font-medium ${devTone}`}>{dev.text}</p>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-graphite-500 dark:text-graphite-400">
                <span className="flex min-w-0 items-center gap-1.5">
                  <Avatar user={assignee} size="xs" />
                  <span className="truncate">{assignee?.name ?? '—'}</span>
                </span>
              </div>
              {t.dependsOn.length > 0 && (
                <div className="mt-2.5">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                    Зависит от
                  </p>
                  <DepChips task={t} byIdAll={byIdAll} visibleIds={visibleIds} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
