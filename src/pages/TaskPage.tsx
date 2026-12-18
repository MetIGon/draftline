import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Lock,
  Paperclip,
  Pencil,
  Plus,
  Save,
  Wallet,
  X,
} from 'lucide-react';
import type { Priority, Task, TaskFile, TaskStage, TaskStatus } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { toast } from '../store/useToast';
import {
  canChangeTaskStatus,
  canEditTask,
  canSeeBudget,
  canViewProject,
  canViewTask,
  eligibleAssignees,
  managedProjects,
  openPredecessors,
  visibleTasks,
} from '../lib/access';
import { formatDate, formatDateTime, timeAgo, todayISO } from '../lib/dates';
import { deviationShort, formatFileSize, formatMoney, formatSignedMoney, taskTiming } from '../lib/format';
import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  TASK_STAGES,
  TASK_STAGE_FULL,
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
} from '../lib/labels';
import { PageHeader } from '../components/PageHeader';
import { Avatar } from '../components/Avatar';
import {
  OverdueBadge,
  PriorityBadge,
  StageBadge,
  StatusBadge,
} from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { TaskDependencies } from '../components/tasks/TaskDependencies';
import { CommentsBlock } from '../components/tasks/CommentsBlock';

interface Draft {
  title: string;
  description: string;
  projectId: string;
  stage: TaskStage;
  status: TaskStatus;
  assigneeId: string;
  priority: Priority;
  duePlan: string;
  dueFact: string;
  budgetPlan: string;
  budgetFact: string;
  hours: string;
  tags: string;
  files: TaskFile[];
}

function makeDraft(t: Task): Draft {
  return {
    title: t.title,
    description: t.description,
    projectId: t.projectId,
    stage: t.stage,
    status: t.status,
    assigneeId: t.assigneeId,
    priority: t.priority,
    duePlan: t.duePlan,
    dueFact: t.dueFact ?? '',
    budgetPlan: String(t.budgetPlan),
    budgetFact: String(t.budgetFact),
    hours: String(t.hours),
    tags: t.tags.join(', '),
    files: t.files,
  };
}

function PropRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line/60 py-2.5 last:border-0 dark:border-graphite-700/60">
      <dt className="shrink-0 pt-0.5 text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
        {label}
      </dt>
      <dd className="min-w-0 text-right text-sm">{children}</dd>
    </div>
  );
}

export function TaskPage() {
  const { id } = useParams<{ id: string }>();
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const history = useAppStore((s) => s.history);
  const updateTask = useAppStore((s) => s.updateTask);
  const changeTaskStatus = useAppStore((s) => s.changeTaskStatus);

  const task = tasks.find((t) => t.id === id) ?? null;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  useEffect(() => {
    setEditing(false);
    setDraft(null);
  }, [id]);

  const state = useMemo(() => ({ users, projects, tasks }), [users, projects, tasks]);
  const visibleIds = useMemo(() => new Set(visibleTasks(state, me).map((t) => t.id)), [state, me]);

  const assignees = useMemo(() => {
    if (!draft) return [];
    const list = eligibleAssignees(users, draft.projectId);
    if (!list.some((u) => u.id === draft.assigneeId)) {
      const cur = users.find((u) => u.id === draft.assigneeId);
      if (cur) return [...list, cur];
    }
    return list;
  }, [users, draft]);

  const projectOptions = useMemo(() => {
    if (!task) return [];
    const list = managedProjects(state, me);
    if (!list.some((p) => p.id === task.projectId)) {
      const cur = projects.find((p) => p.id === task.projectId);
      if (cur) return [cur, ...list];
    }
    return list;
  }, [state, me, task, projects]);

  if (!me) return null;

  if (!task) {
    return (
      <div>
        <PageHeader title="Задача не найдена" back={{ to: '/tasks', label: 'Мои задачи' }} />
        <div className="card">
          <EmptyState
            icon={FileText}
            title="Такой задачи нет"
            text="Возможно, она была удалена или ссылка устарела."
            action={
              <Link to="/tasks" className="btn-primary">
                Перейти к моим задачам
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (!canViewTask(state, me, task)) {
    return (
      <div>
        <PageHeader title="Нет доступа к задаче" back={{ to: '/tasks', label: 'Мои задачи' }} />
        <div className="card">
          <EmptyState
            icon={Lock}
            title="Задача вам не назначена"
            text="Доступ к задаче имеют её исполнитель, постановщик, ГИП объекта и администратор. Субподрядчик и удалённый исполнитель видят только назначенные им задачи."
            action={
              <Link to="/tasks" className="btn-primary">
                К моим задачам
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const project = projects.find((p) => p.id === task.projectId);
  const assignee = users.find((u) => u.id === task.assigneeId);
  const author = users.find((u) => u.id === task.authorId);
  const today = todayISO();
  const timing = taskTiming(task, today);
  const dev = deviationShort(task, today);

  const byId: Record<string, Task> = {};
  tasks.forEach((t) => (byId[t.id] = t));
  const openPreds = task.status === 'done' ? [] : openPredecessors(task, byId);
  const shownOpenPreds = openPreds.filter((p) => visibleIds.has(p.id));
  const hiddenOpenCount = openPreds.length - shownOpenPreds.length;
  const blockedSummary = [
    shownOpenPreds.map((p) => p.code).join(', '),
    hiddenOpenCount > 0 ? `недоступно для просмотра: ${hiddenOpenCount}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const fullEdit = canEditTask(state, me, task);
  const canChange = canChangeTaskStatus(state, me, task);
  const showBudget = canSeeBudget(me);
  const canChangeProject = me.role === 'admin' || (me.role === 'gip' && project?.gipId === me.id);
  const hasLinks =
    task.dependsOn.length > 0 || tasks.some((t) => t.id !== task.id && t.dependsOn.includes(task.id));

  const taskHistory = history
    .filter((h) => h.taskId === task.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const startEdit = () => {
    setDraft(makeDraft(task));
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setDraft(null);
  };

  const saveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.title.trim()) {
      toast.error('Укажите название задачи');
      return;
    }
    const patch: Record<string, unknown> = {};
    if (draft.title.trim() !== task.title) patch.title = draft.title.trim();
    if (draft.description.trim() !== task.description) patch.description = draft.description.trim();
    if (draft.projectId !== task.projectId) patch.projectId = draft.projectId;
    if (draft.stage !== task.stage) patch.stage = draft.stage;
    if (draft.status !== task.status) patch.status = draft.status;
    if (draft.assigneeId !== task.assigneeId) patch.assigneeId = draft.assigneeId;
    if (draft.priority !== task.priority) patch.priority = draft.priority;
    if (draft.duePlan !== task.duePlan) patch.duePlan = draft.duePlan;
    const fact = draft.status === 'done' ? draft.dueFact || null : null;
    if ((fact ?? null) !== (task.dueFact ?? null)) patch.dueFact = fact;
    const hours = Number(draft.hours);
    if ((Number.isFinite(hours) ? hours : NaN) !== task.hours) patch.hours = Number.isFinite(hours) ? hours : 0;
    const bp = Number(draft.budgetPlan);
    if ((Number.isFinite(bp) ? bp : NaN) !== task.budgetPlan) patch.budgetPlan = Number.isFinite(bp) ? bp : 0;
    const bf = Number(draft.budgetFact);
    if ((Number.isFinite(bf) ? bf : NaN) !== task.budgetFact) patch.budgetFact = Number.isFinite(bf) ? bf : 0;
    const tags = draft.tags.split(',').map((t) => t.trim()).filter(Boolean);
    if (JSON.stringify(tags) !== JSON.stringify(task.tags)) patch.tags = tags;
    if (JSON.stringify(draft.files) !== JSON.stringify(task.files)) patch.files = draft.files;

    if (Object.keys(patch).length === 0) {
      toast.info('Изменений нет');
      cancelEdit();
      return;
    }
    const res = updateTask(task.id, patch as Parameters<typeof updateTask>[1]);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success('Изменения сохранены');
    cancelEdit();
  };

  const quickStatus = (next: TaskStatus) => {
    if (next === task.status) return;
    const res = changeTaskStatus(task.id, next);
    if (!res.ok) toast.error(res.error);
    else toast.success(`Статус: «${TASK_STATUS_LABELS[next]}»`);
  };

  const quickFact = (value: string) => {
    const res = updateTask(task.id, { dueFact: value || null });
    if (!res.ok) toast.error(res.error);
    else toast.success('Факт срока обновлён');
  };

  const addFiles = (list: FileList | null) => {
    if (!list || !draft) return;
    const added: TaskFile[] = Array.from(list).map((f, i) => ({
      id: `f_${Date.now().toString(36)}_${i}`,
      name: f.name,
      size: f.size,
    }));
    setDraft({ ...draft, files: [...draft.files, ...added] });
  };

  return (
    <div>
      <PageHeader
        back={{
          to: canViewProject(state, me, project) ? `/projects/${task.projectId}` : '/tasks',
          label: project?.name ?? 'Мои задачи',
        }}
        title={editing ? 'Редактирование задачи' : task.title}
        subtitle={
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-xs font-semibold text-graphite-500 dark:text-graphite-400">{task.code}</span>
            <StatusBadge status={task.status} />
            <PriorityBadge priority={task.priority} />
            <StageBadge stage={task.stage} />
            {timing.overdue && <OverdueBadge days={timing.overdueDays} />}
            {openPreds.length > 0 && (
              <span className="badge bg-graphite-200 text-graphite-700 dark:bg-graphite-700 dark:text-graphite-200">
                <Lock className="h-3 w-3" />
                Заблокировано: {blockedSummary}
              </span>
            )}
          </div>
        }
        actions={
          fullEdit && !editing ? (
            <button type="button" className="btn-primary" onClick={startEdit}>
              <Pencil className="h-4 w-4" />
              Редактировать
            </button>
          ) : undefined
        }
      />

      {/* Баннеры состояния */}
      <div className="space-y-2">
        {timing.overdue && (
          <div className="flex items-start gap-2 rounded-xl border border-amber/50 bg-amber-light px-4 py-3 text-sm text-amber-dark dark:bg-amber/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <span className="font-semibold">Просрочено на {timing.overdueDays} дн.</span> Плановый срок —{' '}
              {formatDate(task.duePlan)}.
              {canChange ? ' Переведите задачу в работу или завершите её, когда результат готов.' : ''}
            </span>
          </div>
        )}

        {task.status !== 'done' && openPreds.length > 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-line bg-white px-4 py-3 text-sm dark:border-graphite-700 dark:bg-surface">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-graphite-500" />
            <span>
              <span className="font-semibold">Задача заблокирована предшественниками.</span> Статус «Готово» станет
              доступен после закрытия:{' '}
              {shownOpenPreds.map((p, i) => (
                <span key={p.id}>
                  {i > 0 ? ', ' : ''}
                  <Link to={`/tasks/${p.id}`} className="link font-mono">
                    {p.code}
                  </Link>
                </span>
              ))}
              {hiddenOpenCount > 0 && (
                <span>
                  {shownOpenPreds.length > 0 ? ', ' : ''}
                  недоступно для просмотра предшественников: {hiddenOpenCount}
                </span>
              )}
              .
            </span>
          </div>
        )}

        {task.status === 'done' && (
          <div
            className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
              dev.tone === 'bad'
                ? 'border-amber/40 bg-amber-light/70 text-amber-dark dark:bg-amber/10 dark:text-amber-200'
                : 'border-teal/40 bg-teal-light/60 text-teal-dark dark:bg-teal/10 dark:text-teal-200'
            }`}
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <span className="font-semibold">Задача завершена {formatDate(task.dueFact)}.</span> {dev.text} (план —{' '}
              {formatDate(task.duePlan)}).
            </span>
          </div>
        )}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Боковая панель: свойства / редактирование */}
        <aside className="min-w-0 lg:order-2">
          {editing && draft ? (
            <form onSubmit={saveEdit} className="card space-y-3.5 p-4 sm:p-5" noValidate>
              <h2 className="section-title">Параметры задачи</h2>

              <div>
                <label className="label" htmlFor="ed-project">
                  Объект
                </label>
                <select
                  id="ed-project"
                  className="input"
                  value={draft.projectId}
                  disabled={!canChangeProject || hasLinks}
                  onChange={(e) => {
                    const pid = e.target.value;
                    const nextAssignees = eligibleAssignees(users, pid);
                    setDraft({
                      ...draft,
                      projectId: pid,
                      assigneeId: nextAssignees.some((u) => u.id === draft.assigneeId) ? draft.assigneeId : (nextAssignees[0]?.id ?? ''),
                    });
                  }}
                >
                  {projectOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                {hasLinks && (
                  <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
                    Перенос в другой объект недоступен, пока у задачи есть зависимости.
                  </p>
                )}
                {!canChangeProject && !hasLinks && (
                  <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
                    Перенести задачу в другой объект может ГИП или администратор.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="ed-status">
                    Статус
                  </label>
                  <select
                    id="ed-status"
                    className="input"
                    value={draft.status}
                    onChange={(e) => {
                      const st = e.target.value as TaskStatus;
                      setDraft({
                        ...draft,
                        status: st,
                        dueFact: st === 'done' ? draft.dueFact || today : draft.dueFact,
                      });
                    }}
                  >
                    {TASK_STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {TASK_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="ed-stage">
                    Стадия
                  </label>
                  <select
                    id="ed-stage"
                    className="input"
                    value={draft.stage}
                    onChange={(e) => setDraft({ ...draft, stage: e.target.value as TaskStage })}
                  >
                    {TASK_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {TASK_STAGE_FULL[s]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="label" htmlFor="ed-assignee">
                  Исполнитель
                </label>
                <select
                  id="ed-assignee"
                  className="input"
                  value={draft.assigneeId}
                  onChange={(e) => setDraft({ ...draft, assigneeId: e.target.value })}
                >
                  {assignees.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} · {u.position || u.position === '' ? u.position : ''}
                      {!u.isActive ? ' (неактивен)' : ''}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
                  Субподрядчики доступны только по своему объекту.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="ed-priority">
                    Приоритет
                  </label>
                  <select
                    id="ed-priority"
                    className="input"
                    value={draft.priority}
                    onChange={(e) => setDraft({ ...draft, priority: e.target.value as Priority })}
                  >
                    {PRIORITY_ORDER.map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="ed-hours">
                    Часы
                  </label>
                  <input
                    id="ed-hours"
                    type="number"
                    min={0}
                    className="input"
                    value={draft.hours}
                    onChange={(e) => setDraft({ ...draft, hours: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="ed-due">
                    Срок план *
                  </label>
                  <input
                    id="ed-due"
                    type="date"
                    className="input"
                    value={draft.duePlan}
                    onChange={(e) => setDraft({ ...draft, duePlan: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="ed-fact">
                    Срок факт
                  </label>
                  <input
                    id="ed-fact"
                    type="date"
                    className="input"
                    value={draft.dueFact}
                    disabled={draft.status !== 'done'}
                    onChange={(e) => setDraft({ ...draft, dueFact: e.target.value })}
                  />
                  {draft.status !== 'done' && (
                    <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">Заполняется при завершении.</p>
                  )}
                </div>
              </div>

              {showBudget && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label" htmlFor="ed-bp">
                      Бюджет план, ₽
                    </label>
                    <input
                      id="ed-bp"
                      type="number"
                      min={0}
                      step={1000}
                      className="input"
                      value={draft.budgetPlan}
                      onChange={(e) => setDraft({ ...draft, budgetPlan: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label" htmlFor="ed-bf">
                      Бюджет факт, ₽
                    </label>
                    <input
                      id="ed-bf"
                      type="number"
                      min={0}
                      step={1000}
                      className="input"
                      value={draft.budgetFact}
                      onChange={(e) => setDraft({ ...draft, budgetFact: e.target.value })}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="label" htmlFor="ed-tags">
                  Теги (через запятую)
                </label>
                <input
                  id="ed-tags"
                  className="input"
                  value={draft.tags}
                  onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
                  placeholder="КР, фасад, сдача"
                />
              </div>

              <div>
                <span className="label">Вложения</span>
                {draft.files.length > 0 && (
                  <ul className="mb-2 space-y-1">
                    {draft.files.map((f) => (
                      <li
                        key={f.id}
                        className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-xs dark:bg-night/60"
                      >
                        <span className="truncate">
                          <Paperclip className="mr-1 inline h-3 w-3" />
                          {f.name} <span className="text-graphite-400">· {formatFileSize(f.size)}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setDraft({ ...draft, files: draft.files.filter((x) => x.id !== f.id) })}
                          className="text-graphite-400 hover:text-amber-dark dark:hover:text-amber-300"
                          aria-label={`Убрать файл ${f.name}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-line px-3 py-2 text-xs text-graphite-500 transition hover:border-teal hover:text-teal-dark dark:border-graphite-600 dark:text-graphite-400">
                  <Plus className="h-3.5 w-3.5" />
                  Добавить файлы
                  <input type="file" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
                </label>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-line pt-3 dark:border-graphite-700 sm:flex-row sm:justify-end">
                <button type="button" className="btn-secondary" onClick={cancelEdit}>
                  Отмена
                </button>
                <button type="submit" className="btn-primary">
                  <Save className="h-4 w-4" />
                  Сохранить
                </button>
              </div>
            </form>
          ) : (
            <div className="card p-4 sm:p-5">
              {canChange && (
                <div className="mb-4 rounded-lg border border-line/70 bg-white p-3 dark:border-graphite-700/60 dark:bg-night/50">
                  <label className="label" htmlFor="quick-status">
                    Статус задачи
                  </label>
                  <select
                    id="quick-status"
                    className="input"
                    value={task.status}
                    onChange={(e) => quickStatus(e.target.value as TaskStatus)}
                  >
                    {TASK_STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {TASK_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  {openPreds.length > 0 && (
                    <p className="mt-1.5 flex items-start gap-1 text-xs text-amber-dark dark:text-amber-300">
                      <Lock className="mt-0.5 h-3 w-3 shrink-0" />
                      «Готово» заблокировано до закрытия: {blockedSummary}
                    </p>
                  )}
                  {task.status === 'todo' && (
                    <button type="button" className="btn-primary mt-2.5 w-full" onClick={() => quickStatus('in_progress')}>
                      Взять в работу
                    </button>
                  )}
                  {task.status === 'review' && (
                    <button type="button" className="btn-primary mt-2.5 w-full" onClick={() => quickStatus('done')}>
                      Принять и завершить
                    </button>
                  )}
                  {task.status === 'done' && (
                    <div className="mt-2.5">
                      <label className="label" htmlFor="quick-fact">
                        Факт срока
                      </label>
                      <input
                        id="quick-fact"
                        type="date"
                        className="input"
                        value={task.dueFact ?? ''}
                        onChange={(e) => quickFact(e.target.value)}
                      />
                      <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
                        Отметьте фактическую дату завершения.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <h2 className="section-title mb-1">Параметры задачи</h2>
              <dl>
                <PropRow label="Статус">
                  <StatusBadge status={task.status} />
                </PropRow>
                <PropRow label="Исполнитель">
                  <span className="flex items-center justify-end gap-2">
                    <Avatar user={assignee} size="xs" />
                    <span className="font-medium">{assignee?.name ?? '—'}</span>
                  </span>
                </PropRow>
                <PropRow label="Стадия">
                  <StageBadge stage={task.stage} />
                </PropRow>
                <PropRow label="Приоритет">
                  <PriorityBadge priority={task.priority} />
                </PropRow>
                <PropRow label="Срок план">
                  <span className="font-semibold">{formatDate(task.duePlan)}</span>
                </PropRow>
                <PropRow label="Срок факт">
                  <span className="font-semibold">{task.dueFact ? formatDate(task.dueFact) : '—'}</span>
                </PropRow>
                <PropRow label="Отклонение">
                  <span
                    className={`text-xs font-medium ${
                      dev.tone === 'late' || dev.tone === 'bad'
                        ? 'text-amber-dark dark:text-amber-300'
                        : dev.tone === 'good'
                          ? 'text-teal-dark dark:text-teal-300'
                          : 'text-graphite-500 dark:text-graphite-400'
                    }`}
                  >
                    {dev.text}
                  </span>
                </PropRow>
                <PropRow label="Объект">
                  <Link to={`/projects/${task.projectId}`} className="link">
                    {project?.name ?? '—'}
                  </Link>
                </PropRow>
                <PropRow label="Постановщик">
                  <span className="flex items-center justify-end gap-2">
                    <Avatar user={author} size="xs" />
                    <span className="font-medium">{author?.name ?? '—'}</span>
                  </span>
                </PropRow>
                <PropRow label="План. часы">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-graphite-400" />
                    {task.hours} ч
                  </span>
                </PropRow>
                {showBudget && (
                  <>
                    <PropRow label="Бюджет план">
                      <span className="inline-flex items-center gap-1">
                        <Wallet className="h-3.5 w-3.5 text-graphite-400" />
                        {formatMoney(task.budgetPlan)}
                      </span>
                    </PropRow>
                    <PropRow label="Бюджет факт">
                      <span>{formatMoney(task.budgetFact)}</span>
                      <span
                        className={`block text-xs ${
                          task.budgetFact - task.budgetPlan > 0
                            ? 'text-amber-dark dark:text-amber-300'
                            : 'text-graphite-500 dark:text-graphite-400'
                        }`}
                      >
                        {task.budgetFact === 0 && task.budgetPlan === 0
                          ? '—'
                          : `${formatSignedMoney(task.budgetFact - task.budgetPlan)} к плану`}
                      </span>
                    </PropRow>
                  </>
                )}
                <PropRow label="Теги">
                  {task.tags.length === 0 ? (
                    <span className="text-graphite-400">—</span>
                  ) : (
                    <span className="flex flex-wrap justify-end gap-1">
                      {task.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-blueprint-light/70 px-1.5 py-0.5 text-xs text-graphite-600 dark:bg-graphite-700/60 dark:text-graphite-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </span>
                  )}
                </PropRow>
                <PropRow label="Вложения">
                  {task.files.length === 0 ? (
                    <span className="text-graphite-400">Нет файлов</span>
                  ) : (
                    <ul className="space-y-1">
                      {task.files.map((f) => (
                        <li key={f.id} className="flex items-center justify-end gap-1.5 text-xs">
                          <Paperclip className="h-3 w-3 shrink-0 text-graphite-400" />
                          <span className="truncate">{f.name}</span>
                          <span className="shrink-0 text-graphite-400">{formatFileSize(f.size)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </PropRow>
              </dl>
              <p className="mt-3 border-t border-line/60 pt-3 text-xs leading-relaxed text-graphite-400 dark:border-graphite-700/60 dark:text-graphite-500">
                Создана: {formatDateTime(task.createdAt)}
                <br />
                Обновлена: {formatDateTime(task.updatedAt)} · {timeAgo(task.updatedAt)}
                {task.files.length > 0 && (
                  <>
                    <br />
                    Вложения в MVP хранятся как метаданные (имя и размер).
                  </>
                )}
              </p>
            </div>
          )}
        </aside>

        {/* Основная колонка */}
        <div className="min-w-0 space-y-4 lg:order-1">
          {editing && draft ? (
            <section className="card space-y-4 p-4 sm:p-6">
              <h2 className="section-title">Название и описание</h2>
              <div>
                <label className="label" htmlFor="ed-title">
                  Название *
                </label>
                <input
                  id="ed-title"
                  className="input"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="ed-desc">
                  Описание
                </label>
                <textarea
                  id="ed-desc"
                  className="input min-h-[120px]"
                  value={draft.description}
                  onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                  placeholder="Состав работ, исходные данные, примечания"
                />
              </div>
            </section>
          ) : (
            <section className="card p-4 sm:p-6">
              <h2 className="section-title mb-2">Описание</h2>
              {task.description ? (
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-graphite dark:text-graphite-200">
                  {task.description}
                </p>
              ) : (
                <p className="text-sm text-graphite-500 dark:text-graphite-400">Описание не заполнено.</p>
              )}
              {!fullEdit && (
                <p className="mt-3 rounded-lg bg-white px-3 py-2 text-xs text-graphite-500 dark:bg-night/50 dark:text-graphite-400">
                  Вы — исполнитель задачи: можете менять статус, отмечать факт срока и комментировать. Остальные поля
                  редактирует постановщик, ГИП объекта или администратор.
                </p>
              )}
            </section>
          )}

          <TaskDependencies task={task} />

          <CommentsBlock task={task} />

          <section className="card p-4 sm:p-6">
            <h2 className="section-title mb-3 flex items-center gap-2">
              <History className="h-5 w-5 text-blueprint dark:text-blueprint-300" />
              История изменений
              <span className="badge bg-graphite-100 text-graphite-600 dark:bg-graphite-700 dark:text-graphite-300">
                {taskHistory.length}
              </span>
            </h2>
            {taskHistory.length === 0 ? (
              <p className="rounded-lg bg-white px-3 py-3 text-sm text-graphite-500 dark:bg-night/50 dark:text-graphite-400">
                Изменений пока не было.
              </p>
            ) : (
              <ol className="relative ml-1 space-y-3.5 border-l-2 border-line/80 pl-4 dark:border-graphite-700">
                {taskHistory.map((h) => {
                  const actor = users.find((u) => u.id === h.actorId);
                  return (
                    <li key={h.id} className="relative">
                      <span className="absolute -left-[23px] top-2 h-2.5 w-2.5 rounded-full border-2 border-white bg-blueprint dark:border-surface dark:bg-blueprint-400" />
                      <p className="text-sm leading-snug">
                        <span className="font-semibold">{actor?.name ?? 'Система'}</span>{' '}
                        <span className="text-graphite-600 dark:text-graphite-300">{h.action}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-graphite-400 dark:text-graphite-500" title={formatDateTime(h.createdAt)}>
                        {formatDateTime(h.createdAt)} · {timeAgo(h.createdAt)}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
