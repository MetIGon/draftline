import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Archive,
  Building2,
  CalendarDays,
  CalendarRange,
  GitBranch,
  LayoutGrid,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  ShieldAlert,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { TaskStage } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { toast } from '../store/useToast';
import {
  canManageProject,
  canSeeBudget,
  canViewProject,
  isAdmin,
  isRestrictedRole,
  projectTeam,
  visibleProjects,
  visibleTasks,
} from '../lib/access';
import { formatDate, todayISO } from '../lib/dates';
import {
  budgetTotals,
  formatMoneyCompact,
  formatPercent,
  formatSignedMoney,
  taskTiming,
} from '../lib/format';
import { projectSchedule } from '../lib/selectors';
import { ROLE_DESCRIPTIONS, TASK_STAGES, TASK_STAGE_FULL } from '../lib/labels';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { Avatar } from '../components/Avatar';
import { ProgressBar } from '../components/ProgressBar';
import { ProjectStageBadge, ProjectStatusBadge } from '../components/Badge';
import { TaskBoard } from '../components/tasks/TaskBoard';
import { TaskFormModal } from '../components/TaskFormModal';
import { ProjectFormModal } from '../components/ProjectFormModal';
import { ScheduleTable } from '../components/project/ScheduleTable';
import { ParticipantsTab } from '../components/project/ParticipantsTab';
import { BudgetView } from '../components/project/BudgetView';
import { DependenciesTab } from '../components/project/DependenciesTab';

type TabKey = 'board' | 'schedule' | 'participants' | 'budget' | 'dependencies';

const TAB_KEYS: TabKey[] = ['board', 'schedule', 'participants', 'budget', 'dependencies'];

const STAGE_TABS: { key: 'all' | TaskStage; label: string }[] = [
  { key: 'all', label: 'Все стадии' },
  { key: 'P', label: TASK_STAGE_FULL.P },
  { key: 'R', label: TASK_STAGE_FULL.R },
];

function toneText(tone: 'good' | 'bad' | 'neutral'): string {
  if (tone === 'bad') return 'font-medium text-amber-dark dark:text-amber-300';
  if (tone === 'good') return 'text-teal-dark dark:text-teal-300';
  return 'text-graphite-500 dark:text-graphite-400';
}

export function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const archiveProject = useAppStore((s) => s.archiveProject);

  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [stageFilter, setStageFilter] = useState<'all' | TaskStage>('all');
  const [mineOnly, setMineOnly] = useState(false);

  const state = useMemo(() => ({ users, projects, tasks }), [users, projects, tasks]);
  const vProjects = useMemo(() => visibleProjects(state, me), [state, me]);
  const vTasks = useMemo(() => visibleTasks(state, me), [state, me]);

  const project = projects.find((p) => p.id === id) ?? null;
  const today = todayISO();

  if (!me) return null;

  if (!project) {
    return (
      <div>
        <PageHeader title="Объект не найден" back={{ to: '/projects', label: 'Объекты' }} />
        <div className="card">
          <EmptyState
            icon={Building2}
            title="Такого объекта нет"
            text="Возможно, ссылка устарела или объект был удалён из демо-данных."
            action={
              <Link to="/projects" className="btn-primary">
                К списку объектов
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (!vProjects.some((p) => p.id === project.id)) {
    return (
      <div>
        <PageHeader title="Нет доступа к объекту" back={{ to: '/projects', label: 'Объекты' }} />
        <div className="card">
          <EmptyState
            icon={Lock}
            title="Объект вам недоступен"
            text="Доступ к объекту имеют администратор, ГИП объекта, участники объекта и исполнители его задач. Субподрядчик видит только свой объект и только назначенные ему задачи."
            action={
              <Link to="/projects" className="btn-primary">
                К доступным объектам
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const projectTasks = vTasks.filter((t) => t.projectId === project.id);
  const gip = users.find((u) => u.id === project.gipId);
  const team = projectTeam(state, project);
  const sched = projectSchedule(project, tasks, today);
  const budget = budgetTotals(project.budgetItems);
  const showBudget = canSeeBudget(me);
  const restricted = isRestrictedRole(me);

  const headerSubtitle = (
    <div className="flex flex-wrap items-center gap-1.5">
      <span>{project.type}</span>
      <span className="text-graphite-300 dark:text-graphite-600">·</span>
      <ProjectStatusBadge status={project.status} />
      <ProjectStageBadge stage={project.stage} />
    </div>
  );

  /* ------------------- Ограниченный взгляд: удалёнка / субподряд ------------------- */
  if (restricted) {
    const activeOwn = projectTasks.filter((t) => t.status !== 'done');
    const overdueOwn = activeOwn.filter((t) => taskTiming(t, today).overdue);
    const doneOwn = projectTasks.filter((t) => t.status === 'done');

    return (
      <div>
        <PageHeader back={{ to: '/projects', label: 'Объекты' }} title={project.name} subtitle={headerSubtitle} />

        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber/40 bg-amber-light/70 px-4 py-3 text-sm leading-relaxed text-amber-dark dark:bg-amber/10 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <span className="font-semibold">Ограниченный доступ.</span> {ROLE_DESCRIPTIONS[me.role]} На этой странице
            показаны только ваши задачи по объекту; бюджет, участники и чужие задачи скрыты.
          </span>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="card p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">Тип объекта</p>
            <p className="mt-1 font-semibold leading-snug">{project.type}</p>
          </div>
          <div className="card p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">Стадия</p>
            <div className="mt-1.5">
              <ProjectStageBadge stage={project.stage} />
            </div>
          </div>
          <div className="card p-3.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
              Мои задачи
            </p>
            <p className="mt-1 font-display text-2xl font-bold leading-none">{projectTasks.length}</p>
            <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
              в работе {activeOwn.length} · закрыто {doneOwn.length}
            </p>
          </div>
          <div className={`card p-3.5 ${overdueOwn.length > 0 ? 'border-amber/50' : ''}`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
              Просрочено
            </p>
            <p
              className={`mt-1 font-display text-2xl font-bold leading-none ${
                overdueOwn.length > 0 ? 'text-amber-dark dark:text-amber-300' : ''
              }`}
            >
              {overdueOwn.length}
            </p>
            <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">из моих активных задач</p>
          </div>
        </div>

        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="heading-2">Мои задачи по объекту</h2>
            <p className="text-sm text-graphite-500 dark:text-graphite-400">
              Перетаскивайте карточки между колонками, чтобы менять статус. На смартфоне статус меняется списком.
            </p>
          </div>
          <Link to="/tasks" className="btn-secondary hidden sm:inline-flex">
            Все мои задачи
          </Link>
        </div>

        {projectTasks.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={LayoutGrid}
              title="Назначенных вам задач по объекту пока нет"
              text="Когда ГИП назначит вам этап, он появится здесь и в разделе «Мои задачи»."
            />
          </div>
        ) : (
          <TaskBoard tasks={projectTasks} />
        )}

        <p className="mt-4 rounded-xl border border-line bg-white/70 px-4 py-3 text-xs leading-relaxed text-graphite-500 dark:border-graphite-700 dark:bg-surface/70 dark:text-graphite-400">
          {me.role === 'subcontractor'
            ? 'Субподрядчик видит только этапы своего объекта, назначенные ему. Бюджет, участники и чужие задачи недоступны.'
            : 'Удалённый исполнитель видит только назначенные ему задачи. Доступ к объекту ограничен списком этих задач.'}
        </p>
      </div>
    );
  }

  /* ------------------------------ Полный взгляд ------------------------------ */
  const canManage = canManageProject(me, project);
  const archived = project.status === 'archived';
  const admin = isAdmin(me);

  const rawTab = params.get('tab') as TabKey | null;
  const requestedTab: TabKey = rawTab && TAB_KEYS.includes(rawTab) ? rawTab : 'board';
  const tab: TabKey = requestedTab === 'budget' && !showBudget ? 'board' : requestedTab;

  const setTab = (key: TabKey) => {
    const next = new URLSearchParams(params);
    if (key === 'board') next.delete('tab');
    else next.set('tab', key);
    setParams(next, { replace: true });
  };

  const tabs: { key: TabKey; label: string; icon: LucideIcon; count?: number }[] = [
    { key: 'board', label: 'Доска', icon: LayoutGrid, count: projectTasks.length },
    { key: 'schedule', label: 'График работ', icon: CalendarRange },
    { key: 'participants', label: 'Участники', icon: Users, count: team.length },
    ...(showBudget ? [{ key: 'budget' as TabKey, label: 'Бюджет', icon: Wallet }] : []),
    { key: 'dependencies', label: 'Зависимости', icon: GitBranch },
  ];

  const boardTasks = projectTasks.filter(
    (t) => (stageFilter === 'all' || t.stage === stageFilter) && (!mineOnly || t.assigneeId === me.id),
  );

  const resetBoardFilters = () => {
    setStageFilter('all');
    setMineOnly(false);
  };

  const onArchive = () => {
    if (!window.confirm(`Переместить объект «${project.name}» в архив? Он останется доступен для просмотра.`)) return;
    const res = archiveProject(project.id);
    if (!res.ok) toast.error(res.error);
    else toast.success('Объект перемещён в архив');
  };

  return (
    <div>
      <PageHeader
        back={{ to: '/projects', label: 'Объекты' }}
        title={project.name}
        subtitle={headerSubtitle}
        actions={
          <>
            {canManage && !archived && (
              <button type="button" className="btn-primary" onClick={() => setTaskModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Новый этап
              </button>
            )}
            {canManage && (
              <button type="button" className="btn-secondary" onClick={() => setEditOpen(true)}>
                <Pencil className="h-4 w-4" />
                Редактировать объект
              </button>
            )}
            {admin && !archived && (
              <button
                type="button"
                className="btn-secondary text-amber-dark hover:border-amber/50 hover:bg-amber-light dark:text-amber-300 dark:hover:bg-amber-900/30"
                onClick={onArchive}
              >
                <Archive className="h-4 w-4" />
                В архив
              </button>
            )}
          </>
        }
      />

      {archived && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-line bg-white px-4 py-3 text-sm text-graphite-600 dark:border-graphite-700 dark:bg-surface dark:text-graphite-300">
          <Archive className="mt-0.5 h-4 w-4 shrink-0 text-graphite-400" />
          <span>
            <span className="font-semibold">Объект в архиве.</span> Создавать новые этапы нельзя, данные доступны для
            просмотра. Вернуть объект в работу можно через редактирование статуса.
          </span>
        </div>
      )}

      {/* Сводка по объекту */}
      <section className="card p-4 sm:p-5">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="min-w-0">
            {project.description ? (
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-graphite dark:text-graphite-200">
                {project.description}
              </p>
            ) : (
              <p className="text-sm text-graphite-500 dark:text-graphite-400">Описание объекта не заполнено.</p>
            )}

            <dl className="mt-4 grid gap-4 border-t border-line/70 pt-4 text-sm dark:border-graphite-700/60 sm:grid-cols-2 xl:grid-cols-3">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                  ГИП объекта
                </dt>
                <dd className="mt-1 flex items-center gap-2">
                  <Avatar user={gip} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{gip?.name ?? '—'}</span>
                    <span className="block truncate text-xs text-graphite-500 dark:text-graphite-400">
                      {gip?.position || 'Главный инженер проекта'}
                    </span>
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                  Тип объекта
                </dt>
                <dd className="mt-1 font-medium">{project.type}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                  Дата начала
                </dt>
                <dd className="mt-1 flex items-center gap-1.5 font-medium">
                  <CalendarDays className="h-4 w-4 text-graphite-400" />
                  {formatDate(project.startDate)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                  Плановая сдача
                </dt>
                <dd className="mt-1 font-medium">{formatDate(project.planEndDate)}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                  Факт сдачи
                </dt>
                <dd className="mt-1 font-medium">{sched.factDate ? formatDate(sched.factDate) : '—'}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                  Участники
                </dt>
                <dd className="mt-1 flex items-center gap-2">
                  <span className="flex -space-x-1.5">
                    {team.slice(0, 4).map((u) => (
                      <Avatar key={u.id} user={u} size="xs" className="ring-2 ring-paper dark:ring-surface" />
                    ))}
                  </span>
                  <span className="text-xs text-graphite-500 dark:text-graphite-400">
                    {team.length > 0 ? `${team.length} чел.` : 'не назначены'}
                  </span>
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-line/70 bg-white p-4 dark:border-graphite-700/60 dark:bg-night/50">
            <div>
              <div className="mb-1 flex items-center justify-between text-xs text-graphite-500 dark:text-graphite-400">
                <span>
                  Готовность: закрыто {sched.done} из {sched.total} этапов
                </span>
                <span className="font-semibold text-graphite dark:text-graphite-200">{sched.progress}%</span>
              </div>
              <ProgressBar value={sched.progress} tone={sched.overdue > 0 ? 'amber' : 'teal'} />
              {sched.overdue > 0 && (
                <p className="mt-1.5 text-xs font-medium text-amber-dark dark:text-amber-300">
                  Просрочено этапов: {sched.overdue}
                </p>
              )}
            </div>

            <div className="mt-4 border-t border-line/70 pt-3 dark:border-graphite-700/60">
              <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                Сроки: план / факт
              </p>
              <p className="mt-1 text-sm">
                <span className="font-semibold">{formatDate(project.planEndDate)}</span>
                <span className="text-graphite-400"> / {sched.factDate ? formatDate(sched.factDate) : '—'}</span>
              </p>
              <p className={`mt-0.5 text-xs ${toneText(sched.tone)}`}>{sched.text}</p>
            </div>

            {showBudget ? (
              <div className="mt-4 border-t border-line/70 pt-3 dark:border-graphite-700/60">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                    Бюджет: план / факт
                  </p>
                  <button type="button" className="link text-xs" onClick={() => setTab('budget')}>
                    Открыть бюджет
                  </button>
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className="font-semibold">{formatMoneyCompact(budget.plan)}</span>
                  <span className="text-graphite-400">/</span>
                  <span className="font-semibold">{formatMoneyCompact(budget.fact)}</span>
                  <span
                    className={`badge ${
                      budget.deviation > 0
                        ? 'bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300'
                        : 'bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300'
                    }`}
                  >
                    {formatSignedMoney(budget.deviation)} · {formatPercent(budget.deviationPct)}
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">
                  {budget.deviation > 0
                    ? 'Перерасход к плану'
                    : budget.deviation < 0
                      ? 'Экономия к плану'
                      : 'Факт соответствует плану'}
                  {budget.plan > 0 ? ` · освоено ${Math.round(budget.percent)}%` : ''}
                </p>
              </div>
            ) : (
              <div className="mt-4 flex items-start gap-1.5 border-t border-line/70 pt-3 text-xs leading-relaxed text-graphite-500 dark:border-graphite-700/60 dark:text-graphite-400">
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Бюджет объекта и отклонения по нему видят только ГИП и администратор.</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Вкладки */}
      <div
        className="thin-scroll mt-4 flex gap-1 overflow-x-auto border-b border-line dark:border-graphite-700"
        role="tablist"
        aria-label="Разделы объекта"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 border-b-2 px-3.5 text-sm font-semibold transition ${
                active
                  ? 'border-teal text-blueprint dark:text-blueprint-300'
                  : 'border-transparent text-graphite-500 hover:text-graphite dark:text-graphite-400 dark:hover:text-graphite-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {t.count !== undefined && (
                <span
                  className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                    active
                      ? 'bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200'
                      : 'bg-graphite-100 text-graphite-600 dark:bg-graphite-700/60 dark:text-graphite-300'
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4" role="tabpanel">
        {tab === 'board' && (
          <>
            <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
              <div
                className="inline-flex flex-wrap rounded-lg border border-line bg-white p-0.5 dark:border-graphite-700 dark:bg-surface"
                role="group"
                aria-label="Фильтр по стадии"
              >
                {STAGE_TABS.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    aria-pressed={stageFilter === s.key}
                    onClick={() => setStageFilter(s.key)}
                    className={`inline-flex min-h-[38px] items-center rounded-md px-3 text-xs font-semibold transition ${
                      stageFilter === s.key
                        ? 'bg-blueprint-light text-blueprint dark:bg-graphite-700 dark:text-white'
                        : 'text-graphite-500 hover:text-graphite dark:text-graphite-400 dark:hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              <label className="inline-flex min-h-[40px] cursor-pointer select-none items-center gap-2 rounded-lg px-1 text-sm text-graphite-600 dark:text-graphite-300">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-teal"
                  checked={mineOnly}
                  onChange={(e) => setMineOnly(e.target.checked)}
                />
                Только мои задачи
              </label>

              {(stageFilter !== 'all' || mineOnly) && (
                <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs" onClick={resetBoardFilters}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Сбросить фильтр
                </button>
              )}

              <span className="text-xs text-graphite-500 dark:text-graphite-400 sm:ml-auto">
                Показано <span className="font-semibold text-graphite dark:text-graphite-200">{boardTasks.length}</span> из{' '}
                {projectTasks.length} этапов
              </span>
            </div>

            {boardTasks.length === 0 ? (
              <div className="card">
                <EmptyState
                  icon={LayoutGrid}
                  title={
                    projectTasks.length === 0
                      ? canManage && !archived
                        ? 'В объекте пока нет этапов'
                        : 'Вам пока не назначено ни одного этапа этого объекта'
                      : 'По выбранному фильтру задач нет'
                  }
                  text={
                    projectTasks.length === 0
                      ? canManage && !archived
                        ? 'Создайте первый этап: укажите исполнителя, стадию (П или Р), срок, приоритет и плановые часы.'
                        : archived
                          ? 'Объект находится в архиве.'
                          : 'Этапы появятся здесь, когда вас добавят в участники объекта или назначат вам задачу.'
                      : 'Попробуйте выбрать другую стадию или снять фильтр «Только мои задачи».'
                  }
                  action={
                    projectTasks.length === 0 ? (
                      canManage && !archived ? (
                        <button type="button" className="btn-primary" onClick={() => setTaskModalOpen(true)}>
                          <Plus className="h-4 w-4" />
                          Новый этап
                        </button>
                      ) : undefined
                    ) : (
                      <button type="button" className="btn-secondary" onClick={resetBoardFilters}>
                        <RotateCcw className="h-4 w-4" />
                        Сбросить фильтр
                      </button>
                    )
                  }
                />
              </div>
            ) : (
              <TaskBoard tasks={boardTasks} />
            )}
          </>
        )}

        {tab === 'schedule' && (
          <div>
            <div className="card mb-3 flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
              <span>
                <span className="text-graphite-500 dark:text-graphite-400">План сдачи: </span>
                <span className="font-semibold">{formatDate(project.planEndDate)}</span>
              </span>
              <span>
                <span className="text-graphite-500 dark:text-graphite-400">Факт сдачи: </span>
                <span className="font-semibold">{sched.factDate ? formatDate(sched.factDate) : '—'}</span>
              </span>
              <span className={toneText(sched.tone)}>{sched.text}</span>
              <span className="text-graphite-500 dark:text-graphite-400 sm:ml-auto">
                Этапов: {sched.total} · закрыто {sched.done} · просрочено{' '}
                <span className={sched.overdue > 0 ? 'font-semibold text-amber-dark dark:text-amber-300' : 'font-semibold'}>
                  {sched.overdue}
                </span>
              </span>
            </div>
            <ScheduleTable
              tasks={projectTasks}
              emptyText={
                projectTasks.length === 0
                  ? 'Как только в объекте появятся этапы, они отобразятся в графике работ с план/факт сроками и зависимостями.'
                  : 'По вашим задачам в этом объекте график пуст.'
              }
            />
          </div>
        )}

        {tab === 'participants' && <ParticipantsTab project={project} />}

        {tab === 'budget' && showBudget && <BudgetView project={project} />}

        {tab === 'dependencies' && <DependenciesTab tasks={projectTasks} />}
      </div>

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        presetProjectId={project.id}
        onCreated={(taskId) => navigate(`/tasks/${taskId}`)}
      />
      <ProjectFormModal open={editOpen} onClose={() => setEditOpen(false)} project={project} />
    </div>
  );
}
