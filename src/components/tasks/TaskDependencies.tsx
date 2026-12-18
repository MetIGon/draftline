import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Link2, Lock, Plus, ShieldAlert, X } from 'lucide-react';
import type { Task } from '../../types';
import { useAppStore, useCurrentUser } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { canEditTask, openPredecessors, visibleTasks } from '../../lib/access';
import { StatusBadge } from '../Badge';

export function TaskDependencies({ task }: { task: Task }) {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const allTasks = useAppStore((s) => s.tasks);
  const addDependency = useAppStore((s) => s.addDependency);
  const removeDependency = useAppStore((s) => s.removeDependency);

  const state = useMemo(() => ({ users, projects, tasks: allTasks }), [users, projects, allTasks]);
  const visibleIds = useMemo(() => new Set(visibleTasks(state, me).map((t) => t.id)), [state, me]);
  const byId = useMemo(() => {
    const map: Record<string, Task> = {};
    allTasks.forEach((t) => (map[t.id] = t));
    return map;
  }, [allTasks]);

  const canEdit = canEditTask(state, me, task);
  const [depId, setDepId] = useState('');

  const candidates = useMemo(
    () =>
      visibleTasks(state, me)
        .filter((t) => t.id !== task.id && !task.dependsOn.includes(t.id))
        .sort((a, b) => a.code.localeCompare(b.code)),
    [state, me, task.id, task.dependsOn],
  );

  // В списке «что зависит» — только видимые пользователю задачи (BUG-3)
  const dependents = useMemo(
    () => allTasks.filter((t) => visibleIds.has(t.id) && t.dependsOn.includes(task.id)),
    [allTasks, visibleIds, task.id],
  );
  const openPreds = task.status === 'done' ? [] : openPredecessors(task, byId);
  const shownOpenPreds = openPreds.filter((p) => visibleIds.has(p.id));
  const hiddenOpenCount = openPreds.length - shownOpenPreds.length;
  const blockedSummary = [
    shownOpenPreds.map((p) => p.code).join(', '),
    hiddenOpenCount > 0 ? `недоступно для просмотра: ${hiddenOpenCount}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!depId) return toast.error('Выберите задачу-предшественника');
    const res = addDependency(task.id, depId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success('Зависимость добавлена');
    setDepId('');
  };

  const remove = (predId: string) => {
    const res = removeDependency(task.id, predId);
    if (!res.ok) toast.error(res.error);
    else toast.success('Зависимость снята');
  };

  return (
    <section className="card p-4 sm:p-6">
      <h2 className="section-title mb-3 flex items-center gap-2">
        <Link2 className="h-5 w-5 text-blueprint dark:text-blueprint-300" />
        Зависимости · финиш-старт
      </h2>

      {task.status !== 'done' && openPreds.length > 0 && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-amber/40 bg-amber-light/70 px-3 py-2.5 text-sm text-amber-dark dark:bg-amber/10 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Задача не будет переведена в «Готово», пока не закрыты предшественники:{' '}
            <span className="font-semibold">{blockedSummary}</span>.
          </span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* От чего зависит */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-graphite-500 dark:text-graphite-400">
            От чего зависит (предшественники)
          </h3>
          {task.dependsOn.length === 0 ? (
            <p className="rounded-lg bg-white px-3 py-3 text-sm text-graphite-500 dark:bg-night/50 dark:text-graphite-400">
              Предшественников нет — задача может быть завершена независимо.
            </p>
          ) : (
            <ul className="space-y-2">
              {task.dependsOn.map((pid) => {
                const pred = byId[pid];
                const visible = !!pred && visibleIds.has(pred.id);
                const done = visible && pred!.status === 'done';
                return (
                  <li
                    key={pid}
                    className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 ${
                      !visible
                        ? 'border-line bg-white dark:border-graphite-700 dark:bg-night/50'
                        : done
                          ? 'border-teal/30 bg-teal-light/40 dark:border-teal/30 dark:bg-teal/10'
                          : 'border-amber/40 bg-amber-light/50 dark:border-amber/30 dark:bg-amber/10'
                    }`}
                  >
                    {!visible ? (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-graphite-400" />
                    ) : done ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal" />
                    ) : (
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-dark dark:text-amber-300" />
                    )}
                    <div className="min-w-0 flex-1">
                      {visible && pred ? (
                        <Link to={`/tasks/${pred.id}`} className="text-sm font-semibold leading-snug hover:underline">
                          <span className="mr-1.5 font-mono text-xs text-graphite-500 dark:text-graphite-400">{pred.code}</span>
                          {pred.title}
                        </Link>
                      ) : (
                        <span className="text-sm font-semibold text-graphite-500 dark:text-graphite-400">
                          Задача недоступна
                        </span>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        {visible && pred && <StatusBadge status={pred.status} />}
                        <span className="text-xs text-graphite-500 dark:text-graphite-400">
                          {!visible
                            ? 'Предшественник скрыт — подробности у постановщика'
                            : done
                              ? 'Предшественник закрыт'
                              : 'Ещё не закрыт — блокирует завершение'}
                        </span>
                      </div>
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => remove(pid)}
                        className="shrink-0 rounded-md p-1 text-graphite-400 transition hover:bg-amber-light hover:text-amber-dark dark:hover:bg-amber/15 dark:hover:text-amber-300"
                        title="Снять зависимость"
                        aria-label={visible && pred ? `Снять зависимость от ${pred.code}` : 'Снять зависимость'}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {canEdit && (
            <form onSubmit={add} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <select
                className="input flex-1"
                value={depId}
                onChange={(e) => setDepId(e.target.value)}
                aria-label="Выберите предшественника"
              >
                <option value="">— добавить предшественника —</option>
                {candidates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} · {t.title}
                    {t.status === 'done' ? ' ✓' : ''}
                  </option>
                ))}
              </select>
              <button type="submit" className="btn-secondary shrink-0">
                <Plus className="h-4 w-4" />
                Добавить
              </button>
            </form>
          )}
        </div>

        {/* Что зависит */}
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-graphite-500 dark:text-graphite-400">
            Что зависит от этой задачи (последующие)
          </h3>
          {dependents.length === 0 ? (
            <p className="rounded-lg bg-white px-3 py-3 text-sm text-graphite-500 dark:bg-night/50 dark:text-graphite-400">
              От этой задачи ничего не зависит.
            </p>
          ) : (
            <ul className="space-y-2">
              {dependents.map((t) => (
                <li
                  key={t.id}
                  className="flex items-start gap-2.5 rounded-lg border border-line/80 bg-white px-3 py-2.5 dark:border-graphite-700 dark:bg-night/40"
                >
                  <Link
                    to={`/tasks/${t.id}`}
                    className="min-w-0 flex-1 text-sm font-semibold leading-snug hover:underline"
                  >
                    <span className="mr-1.5 font-mono text-xs text-graphite-500 dark:text-graphite-400">{t.code}</span>
                    {t.title}
                    <span className="mt-1 block">
                      <StatusBadge status={t.status} />
                    </span>
                  </Link>
                  {t.status !== 'done' && task.status !== 'done' && (
                    <span className="badge shrink-0 border border-amber/50 bg-amber-light text-amber-dark dark:bg-amber/15 dark:text-amber-300">
                      <Lock className="h-3 w-3" />
                      ждёт эту задачу
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
