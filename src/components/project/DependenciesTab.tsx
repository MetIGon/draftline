import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Link2, Lock, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import type { Task } from '../../types';
import { useAppStore, useCurrentUser } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { canEditTask, openPredecessors, visibleTasks } from '../../lib/access';
import { EmptyState } from '../EmptyState';
import { StatusBadge } from '../Badge';

interface Edge {
  succ: Task;
  predId: string;
  pred: Task | undefined;
  hidden: boolean;
}

export function DependenciesTab({ tasks }: { tasks: Task[] }) {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const allTasks = useAppStore((s) => s.tasks);
  const addDependency = useAppStore((s) => s.addDependency);
  const removeDependency = useAppStore((s) => s.removeDependency);

  const state = useMemo(() => ({ users, projects, tasks: allTasks }), [users, projects, allTasks]);
  const byId = useMemo(() => {
    const map: Record<string, Task> = {};
    allTasks.forEach((t) => (map[t.id] = t));
    return map;
  }, [allTasks]);

  const visible = useMemo(() => visibleTasks(state, me), [state, me]);
  const visibleIds = useMemo(() => new Set(visible.map((t) => t.id)), [visible]);
  const editableTasks = useMemo(
    () => tasks.filter((t) => canEditTask(state, me, t)).sort((a, b) => a.code.localeCompare(b.code)),
    [tasks, state, me],
  );

  const [succId, setSuccId] = useState('');
  const [predId, setPredId] = useState('');

  const effectiveSucc = succId || editableTasks[0]?.id || '';
  const predCandidates = useMemo(
    () =>
      visible
        .filter((t) => t.id !== effectiveSucc)
        .sort((a, b) => a.code.localeCompare(b.code)),
    [visible, effectiveSucc],
  );

  const edges: Edge[] = useMemo(() => {
    const list: Edge[] = [];
    tasks.forEach((t) => {
      t.dependsOn.forEach((depId) => {
        const hidden = !visibleIds.has(depId);
        list.push({ succ: t, predId: depId, pred: hidden ? undefined : byId[depId], hidden });
      });
    });
    return list.sort((a, b) => a.succ.code.localeCompare(b.succ.code));
  }, [tasks, byId, visibleIds]);

  const blocked = useMemo(
    () => tasks.filter((t) => t.status !== 'done' && openPredecessors(t, byId).length > 0),
    [tasks, byId],
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!effectiveSucc) return toast.error('Выберите зависимую задачу');
    if (!predId) return toast.error('Выберите задачу-предшественника');
    const res = addDependency(effectiveSucc, predId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success('Связь «финиш-старт» добавлена');
    setPredId('');
  };

  const remove = (succIdToUse: string, predIdToUse: string) => {
    const res = removeDependency(succIdToUse, predIdToUse);
    if (!res.ok) toast.error(res.error);
    else toast.success('Связь снята');
  };

  return (
    <div className="space-y-4">
      {editableTasks.length > 0 && (
        <form onSubmit={submit} className="card p-4">
          <h3 className="section-title mb-1">Добавить связь «финиш-старт»</h3>
          <p className="mb-3 text-sm text-graphite-500 dark:text-graphite-400">
            Зависимая задача не перейдёт в «Готово», пока предшественник не будет закрыт. Циклы и зависимости от самой
            себя запрещены.
          </p>
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
            <div>
              <label className="label" htmlFor="dep-succ">
                Зависимая задача (идёт после)
              </label>
              <select
                id="dep-succ"
                className="input"
                value={effectiveSucc}
                onChange={(e) => {
                  setSuccId(e.target.value);
                  if (predId === e.target.value) setPredId('');
                }}
              >
                {editableTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} · {t.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="dep-pred">
                Предшественник (должен быть закрыт раньше)
              </label>
              <select id="dep-pred" className="input" value={predId} onChange={(e) => setPredId(e.target.value)}>
                <option value="">— выберите задачу —</option>
                {predCandidates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} · {t.title}
                    {t.status === 'done' ? ' ✓' : ''}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="btn-primary md:mb-0">
              <Plus className="h-4 w-4" />
              Добавить связь
            </button>
          </div>
        </form>
      )}

      {blocked.length > 0 && (
        <div className="rounded-xl border border-amber/40 bg-amber-light/70 p-4 dark:bg-amber/10">
          <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-amber-dark dark:text-amber-300">
            <ShieldAlert className="h-4 w-4" />
            Заблокированы до закрытия предшественников: {blocked.length}
          </p>
          <ul className="space-y-1.5">
            {blocked.map((t) => {
              const open = openPredecessors(t, byId);
              const openVisible = open.filter((p) => visibleIds.has(p.id));
              const openHidden = open.length - openVisible.length;
              return (
                <li key={t.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <Link to={`/tasks/${t.id}`} className="font-semibold hover:underline">
                    {t.code} · {t.title}
                  </Link>
                  <span className="inline-flex items-center gap-1 text-xs text-amber-dark dark:text-amber-300">
                    <Lock className="h-3 w-3" />
                    ждёт{' '}
                    {[
                      ...openVisible.map((p) => p.code),
                      ...(openHidden > 0 ? [`недоступно для просмотра: ${openHidden}`] : []),
                    ].join(' · ')}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {edges.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Link2}
            title="Связей между этапами пока нет"
            text="Добавьте зависимость «финиш-старт»: результат одного этапа станет условием завершения следующего."
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-line px-4 py-3 dark:border-graphite-700">
            <Link2 className="h-4 w-4 text-blueprint dark:text-blueprint-300" />
            <h3 className="font-display text-sm font-semibold">Связи «финиш-старт» · {edges.length}</h3>
          </div>
          <div className="divide-y divide-line/70 dark:divide-graphite-700/60">
            {edges.map(({ succ, predId: pid, pred, hidden }) => {
              const predOpen = !!pred && pred.status !== 'done';
              const succDone = succ.status === 'done';
              const canRemove = canEditTask(state, me, succ);
              return (
                <div key={`${succ.id}-${pid}`} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="mb-0.5 text-xs font-semibold uppercase tracking-wider text-graphite-400">
                      Предшественник
                    </p>
                    {pred ? (
                      <Link
                        to={`/tasks/${pred.id}`}
                        className="text-sm font-semibold leading-snug hover:text-blueprint dark:hover:text-blueprint-300"
                      >
                        <span className="mr-1.5 font-mono text-xs text-graphite-500 dark:text-graphite-400">{pred.code}</span>
                        {pred.title}
                      </Link>
                    ) : (
                      <span className="text-sm font-semibold text-graphite-500 dark:text-graphite-400">
                        {hidden ? 'Задача недоступна' : 'Задача не найдена'}
                      </span>
                    )}
                    {pred && (
                      <div className="mt-1">
                        <StatusBadge status={pred.status} />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-graphite-400 sm:w-24 sm:flex-col sm:gap-0.5">
                    <ArrowRight className="h-5 w-5 rotate-90 sm:rotate-0" />
                    <span className="text-xs font-semibold uppercase tracking-wide">финиш-старт</span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="mb-0.5 text-xs font-semibold uppercase tracking-wider text-graphite-400">
                      Зависимая задача
                    </p>
                    <Link
                      to={`/tasks/${succ.id}`}
                      className="text-sm font-semibold leading-snug hover:text-blueprint dark:hover:text-blueprint-300"
                    >
                      <span className="mr-1.5 font-mono text-xs text-graphite-500 dark:text-graphite-400">{succ.code}</span>
                      {succ.title}
                    </Link>
                    <div className="mt-1">
                      <StatusBadge status={succ.status} />
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-2 sm:w-52 sm:flex-col sm:items-end">
                    {hidden ? (
                      <span className="badge bg-graphite-100 text-graphite-600 dark:bg-graphite-700/60 dark:text-graphite-300">
                        <Lock className="h-3 w-3" />
                        Предшественник недоступен
                      </span>
                    ) : !pred ? (
                      <span className="badge bg-graphite-100 text-graphite-600 dark:bg-graphite-700 dark:text-graphite-300">
                        Предшественник не найден
                      </span>
                    ) : predOpen && !succDone ? (
                      <span className="badge border border-amber/50 bg-amber-light text-amber-dark dark:bg-amber/15 dark:text-amber-300">
                        <Lock className="h-3 w-3" />
                        Блокирует: ждёт {pred.code}
                      </span>
                    ) : succDone ? (
                      <span className="badge bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-200">
                        <CheckCircle2 className="h-3 w-3" />
                        Связь закрыта
                      </span>
                    ) : (
                      <span className="badge bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Предшественник закрыт
                      </span>
                    )}
                    {canRemove && (
                      <button
                        type="button"
                        onClick={() => remove(succ.id, pid)}
                        className="btn-ghost min-h-0 px-2 py-1 text-xs text-amber-dark hover:bg-amber-light dark:text-amber-300 dark:hover:bg-amber/15"
                        title="Снять зависимость"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Снять
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
