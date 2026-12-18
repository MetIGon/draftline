import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, LayoutList, ListTodo, RotateCcw, Search, SquareKanban } from 'lucide-react';
import type { Task, TaskStage, TaskStatus } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { toast } from '../store/useToast';
import { formatDate, todayISO } from '../lib/dates';
import { deviationShort, taskTiming } from '../lib/format';
import { PRIORITY_WEIGHT, TASK_STAGES, TASK_STAGE_LABELS, TASK_STATUS_LABELS, TASK_STATUS_ORDER } from '../lib/labels';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { TaskBoard } from '../components/tasks/TaskBoard';
import { Avatar } from '../components/Avatar';
import { OverdueBadge, PriorityBadge, StageBadge } from '../components/Badge';

export function MyTasksPage() {
  const me = useCurrentUser();
  const allTasks = useAppStore((s) => s.tasks);
  const projects = useAppStore((s) => s.projects);
  const users = useAppStore((s) => s.users);
  const changeTaskStatus = useAppStore((s) => s.changeTaskStatus);
  const [params, setParams] = useSearchParams();
  const today = todayISO();

  const status = params.get('status') ?? '';
  const projectId = params.get('project') ?? '';
  const stage = params.get('stage') ?? '';
  const overdueOnly = params.get('overdue') === '1';
  const q = params.get('q') ?? '';
  const view: 'list' | 'board' = params.get('view') === 'board' ? 'board' : 'list';

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const reset = () => {
    const next = new URLSearchParams();
    if (view === 'board') next.set('view', 'board');
    setParams(next, { replace: true });
  };

  const myTasks = useMemo(
    () => (me ? allTasks.filter((t) => t.assigneeId === me.id) : []),
    [allTasks, me],
  );

  const myProjects = useMemo(() => {
    const ids = new Set(myTasks.map((t) => t.projectId));
    return projects.filter((p) => ids.has(p.id));
  }, [myTasks, projects]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const byId: Record<string, Task> = {};
    allTasks.forEach((t) => (byId[t.id] = t));
    return myTasks
      .filter((t) => {
        if (status && t.status !== status) return false;
        if (projectId && t.projectId !== projectId) return false;
        if (stage && t.stage !== stage) return false;
        if (overdueOnly && !taskTiming(t, today).overdue) return false;
        if (query) {
          const proj = projects.find((p) => p.id === t.projectId);
          const hay = [t.code, t.title, t.description, ...t.tags, proj?.name ?? ''].join(' ').toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ao = taskTiming(a, today).overdue ? 0 : 1;
        const bo = taskTiming(b, today).overdue ? 0 : 1;
        if (ao !== bo) return ao - bo;
        const d = a.duePlan.localeCompare(b.duePlan);
        if (d !== 0) return d;
        return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
      });
  }, [myTasks, allTasks, status, projectId, stage, overdueOnly, q, projects, today]);

  if (!me) return null;

  const filtersActive = !!(status || projectId || stage || overdueOnly || q);

  const moveStatus = (task: Task, next: TaskStatus) => {
    if (next === task.status) return;
    const res = changeTaskStatus(task.id, next);
    if (!res.ok) toast.error(res.error);
    else toast.success(`${task.code}: статус «${TASK_STATUS_LABELS[next]}»`);
  };

  const subtitleByRole: Record<string, string> = {
    admin: 'Задачи, где вы — исполнитель.',
    gip: 'Задачи, где вы — исполнитель (включая задачи ваших объектов).',
    staff: 'Все задачи по всем объектам, где вы — исполнитель.',
    remote: 'Только назначенные вам задачи.',
    subcontractor: 'Только назначенные вам задачи вашего объекта.',
  };

  return (
    <div>
      <PageHeader
        title="Мои задачи"
        subtitle={
          <>
            {subtitleByRole[me.role]} Всего назначено: <span className="font-semibold">{myTasks.length}</span>
          </>
        }
      />

      {/* Фильтры */}
      <div className="card mb-4 p-3 sm:p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_auto_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-graphite-400" />
            <input
              className="input pl-9"
              placeholder="Поиск по названию, коду, тегам…"
              value={q}
              onChange={(e) => update('q', e.target.value)}
              aria-label="Поиск по моим задачам"
            />
          </div>
          <select
            className="input"
            value={status}
            onChange={(e) => update('status', e.target.value)}
            aria-label="Фильтр по статусу"
          >
            <option value="">Все статусы</option>
            {TASK_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {TASK_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={projectId}
            onChange={(e) => update('project', e.target.value)}
            aria-label="Фильтр по объекту"
          >
            <option value="">Все объекты</option>
            {myProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            className="input xl:w-32"
            value={stage}
            onChange={(e) => update('stage', e.target.value)}
            aria-label="Фильтр по стадии"
          >
            <option value="">Стадия: все</option>
            {TASK_STAGES.map((s) => (
              <option key={s} value={s}>
                {TASK_STAGE_LABELS[s]}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => update('overdue', overdueOnly ? '' : '1')}
              aria-pressed={overdueOnly}
              className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition md:min-h-0 ${
                overdueOnly
                  ? 'border-amber bg-amber-light text-amber-dark dark:border-amber/60 dark:bg-amber/20 dark:text-amber-300'
                  : 'border-line bg-white text-graphite hover:bg-blueprint-50 dark:border-graphite-600 dark:bg-surface dark:text-graphite-100 dark:hover:bg-graphite-700/50'
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
              Просроченные
            </button>
            {filtersActive && (
              <button type="button" onClick={reset} className="btn-secondary px-3" title="Сбросить фильтры">
                <RotateCcw className="h-4 w-4" />
                <span className="xl:hidden">Сброс</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-graphite-500 dark:text-graphite-400">
            Показано <span className="font-semibold text-graphite dark:text-graphite-200">{filtered.length}</span> из{' '}
            {myTasks.length} задач
            {overdueOnly ? ' · только просроченные' : ''}
          </p>
          <div className="inline-flex rounded-lg border border-line bg-blueprint-100/70 p-0.5 dark:border-graphite-600 dark:bg-night/60">
            <button
              type="button"
              onClick={() => update('view', '')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition ${
                view === 'list'
                  ? 'bg-white text-blueprint shadow-sm dark:bg-graphite-700 dark:text-white'
                  : 'text-graphite-500 hover:text-graphite dark:text-graphite-400 dark:hover:text-white'
              }`}
              aria-pressed={view === 'list'}
            >
              <LayoutList className="h-4 w-4" />
              Список
            </button>
            <button
              type="button"
              onClick={() => update('view', 'board')}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition ${
                view === 'board'
                  ? 'bg-white text-blueprint shadow-sm dark:bg-graphite-700 dark:text-white'
                  : 'text-graphite-500 hover:text-graphite dark:text-graphite-400 dark:hover:text-white'
              }`}
              aria-pressed={view === 'board'}
            >
              <SquareKanban className="h-4 w-4" />
              Доска
            </button>
          </div>
        </div>
      </div>

      {myTasks.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ListTodo}
            title="Назначенных задач пока нет"
            text="Когда ГИП или администратор назначит вам этап, он появится здесь."
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Search}
            title="По выбранным фильтрам задач нет"
            text="Попробуйте изменить условия поиска или сбросить фильтры."
            action={
              <button type="button" className="btn-secondary" onClick={reset}>
                <RotateCcw className="h-4 w-4" />
                Сбросить фильтры
              </button>
            }
          />
        </div>
      ) : view === 'board' ? (
        <TaskBoard tasks={filtered} showProject />
      ) : (
        <>
          {/* ПК: таблица */}
          <div className="card hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px]">
                <thead className="border-b border-line bg-blueprint-100/60 dark:border-graphite-700 dark:bg-night/40">
                  <tr>
                    <th className="table-th">Задача</th>
                    <th className="table-th">Объект</th>
                    <th className="table-th">Стадия</th>
                    <th className="table-th">Статус</th>
                    <th className="table-th">Приоритет</th>
                    <th className="table-th">Срок план / факт</th>
                    <th className="table-th">Постановщик</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((t) => {
                    const project = projects.find((p) => p.id === t.projectId);
                    const author = users.find((u) => u.id === t.authorId);
                    const timing = taskTiming(t, today);
                    const dev = deviationShort(t, today);
                    return (
                      <tr
                        key={t.id}
                        className={`border-b border-line/70 last:border-0 dark:border-graphite-700/60 ${
                          timing.overdue
                            ? 'bg-amber-light/40 dark:bg-amber/5'
                            : 'hover:bg-white dark:hover:bg-graphite-700/20'
                        }`}
                      >
                        <td className="table-td max-w-[320px]">
                          <Link to={`/tasks/${t.id}`} className="group block">
                            <span className="font-mono text-xs font-semibold text-graphite-500 dark:text-graphite-400">
                              {t.code}
                            </span>
                            <span className="block font-semibold leading-snug group-hover:text-blueprint dark:group-hover:text-blueprint-300">
                              {t.title}
                            </span>
                          </Link>
                          {timing.overdue && (
                            <OverdueBadge days={timing.overdueDays} className="mt-1.5" />
                          )}
                        </td>
                        <td className="table-td max-w-[200px]">
                          <Link to={`/projects/${t.projectId}`} className="hover:underline">
                            {project?.name ?? '—'}
                          </Link>
                        </td>
                        <td className="table-td">
                          <StageBadge stage={t.stage} />
                        </td>
                        <td className="table-td min-w-[150px]">
                          <select
                            className="input !min-h-0 !py-1 text-xs"
                            value={t.status}
                            onChange={(e) => moveStatus(t, e.target.value as TaskStatus)}
                            aria-label={`Статус задачи ${t.code}`}
                          >
                            {TASK_STATUS_ORDER.map((s) => (
                              <option key={s} value={s}>
                                {TASK_STATUS_LABELS[s]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="table-td">
                          <PriorityBadge priority={t.priority} />
                        </td>
                        <td className="table-td whitespace-nowrap">
                          <span className="block font-medium">{formatDate(t.duePlan)}</span>
                          <span className="block text-xs text-graphite-500 dark:text-graphite-400">
                            факт: {t.dueFact ? formatDate(t.dueFact) : '—'}
                          </span>
                          <span
                            className={`block text-xs ${
                              dev.tone === 'late' || dev.tone === 'bad'
                                ? 'font-medium text-amber-dark dark:text-amber-300'
                                : dev.tone === 'good'
                                  ? 'text-teal-dark dark:text-teal-300'
                                  : 'text-graphite-500 dark:text-graphite-400'
                            }`}
                          >
                            {dev.text}
                          </span>
                        </td>
                        <td className="table-td whitespace-nowrap">
                          <span className="flex items-center gap-2">
                            <Avatar user={author} size="xs" />
                            <span className="text-sm">{author?.name ?? '—'}</span>
                          </span>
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
            {filtered.map((t) => {
              const project = projects.find((p) => p.id === t.projectId);
              const author = users.find((u) => u.id === t.authorId);
              const timing = taskTiming(t, today);
              const dev = deviationShort(t, today);
              return (
                <div key={t.id} className={`card p-3.5 ${timing.overdue ? 'border-l-4 border-l-amber' : ''}`}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-graphite-500 dark:text-graphite-400">
                      {t.code}
                    </span>
                    <StageBadge stage={t.stage} />
                    <PriorityBadge priority={t.priority} />
                  </div>
                  <Link to={`/tasks/${t.id}`} className="mt-1 block text-sm font-semibold leading-snug">
                    {t.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">{project?.name}</p>
                  {timing.overdue && <OverdueBadge days={timing.overdueDays} className="mt-2" />}

                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="block text-xs text-graphite-500 dark:text-graphite-400">Срок план</span>
                      <span className="font-semibold">{formatDate(t.duePlan)}</span>
                    </div>
                    <div>
                      <span className="block text-xs text-graphite-500 dark:text-graphite-400">Срок факт</span>
                      <span className="font-semibold">{t.dueFact ? formatDate(t.dueFact) : '—'}</span>
                    </div>
                  </div>
                  <p
                    className={`mt-1 text-xs font-medium ${
                      dev.tone === 'late' || dev.tone === 'bad'
                        ? 'text-amber-dark dark:text-amber-300'
                        : dev.tone === 'good'
                          ? 'text-teal-dark dark:text-teal-300'
                          : 'text-graphite-500 dark:text-graphite-400'
                    }`}
                  >
                    {dev.text}
                  </p>

                  <div className="mt-3">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                        Статус
                      </span>
                      <select
                        className="input"
                        value={t.status}
                        onChange={(e) => moveStatus(t, e.target.value as TaskStatus)}
                        aria-label={`Статус задачи ${t.code}`}
                      >
                        {TASK_STATUS_ORDER.map((s) => (
                          <option key={s} value={s}>
                            {TASK_STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="mt-3 flex items-center gap-2 border-t border-line/70 pt-2.5 text-xs text-graphite-500 dark:border-graphite-700/60 dark:text-graphite-400">
                    <Avatar user={author} size="xs" />
                    <span>Постановщик: {author?.name ?? '—'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
