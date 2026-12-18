import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, Lock, Plus, RotateCcw, Search } from 'lucide-react';
import type { Project } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import {
  canCreateProject,
  canManageProject,
  isRestrictedRole,
  visibleProjects,
  visibleTasks,
} from '../lib/access';
import {
  PROJECT_STAGES,
  PROJECT_STAGE_LABELS,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  ROLE_DESCRIPTIONS,
} from '../lib/labels';
import { todayISO } from '../lib/dates';
import { taskTiming } from '../lib/format';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { ProjectCard } from '../components/project/ProjectCard';
import { ProjectFormModal } from '../components/ProjectFormModal';
import { ProjectStageBadge, ProjectStatusBadge } from '../components/Badge';

const STATUS_RANK: Record<Project['status'], number> = {
  active: 0,
  paused: 1,
  planned: 2,
  delivered: 3,
  archived: 4,
};

const SUBTITLE_BY_ROLE: Record<string, string> = {
  admin: 'Все объекты проектной организации: статусы, стадии, сроки и бюджет.',
  gip: 'Объекты, где вы — ГИП. Здесь можно создать новый объект и управлять этапами.',
  staff: 'Объекты, в которых вы участвуете или на которые у вас есть задачи.',
  remote: 'Объекты, по которым вам назначены задачи. Доступ ограничен вашими задачами.',
  subcontractor: 'Только ваш объект. Чужие задачи и бюджет скрыты.',
};

export function ProjectsPage() {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);

  const today = todayISO();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const stage = params.get('stage') ?? '';
  const typeFilter = params.get('type') ?? '';

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const reset = () => setParams(new URLSearchParams(), { replace: true });

  const state = useMemo(() => ({ users, projects, tasks }), [users, projects, tasks]);
  const vProjects = useMemo(() => visibleProjects(state, me), [state, me]);
  const vTasks = useMemo(() => visibleTasks(state, me), [state, me]);
  const restricted = isRestrictedRole(me);

  const typeOptions = useMemo(
    () => Array.from(new Set(vProjects.map((p) => p.type))).sort((a, b) => a.localeCompare(b, 'ru')),
    [vProjects],
  );

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return [...vProjects]
      .filter((p) => {
        if (status && p.status !== status) return false;
        if (stage && p.stage !== stage) return false;
        if (typeFilter && p.type !== typeFilter) return false;
        if (query && ![p.name, p.type, p.description].some((s) => s.toLowerCase().includes(query))) return false;
        return true;
      })
      .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.name.localeCompare(b.name, 'ru'));
  }, [vProjects, q, status, stage, typeFilter]);

  if (!me) return null;

  const filtersActive = !!(q || status || stage || typeFilter);
  const canCreate = canCreateProject(me);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setFormOpen(true);
  };

  return (
    <div>
      <PageHeader
        title="Объекты"
        subtitle={
          <>
            {SUBTITLE_BY_ROLE[me.role]} Доступно объектов: <span className="font-semibold">{vProjects.length}</span>
          </>
        }
        actions={
          canCreate ? (
            <button type="button" className="btn-primary" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Новый объект
            </button>
          ) : undefined
        }
      />

      {restricted && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber/40 bg-amber-light/70 px-4 py-3 text-sm leading-relaxed text-amber-dark dark:bg-amber/10 dark:text-amber-200">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <span className="font-semibold">Ограниченный доступ.</span> {ROLE_DESCRIPTIONS[me.role]} Бюджет, состав
            участников и чужие задачи вам не показываются.
          </span>
        </div>
      )}

      {/* Фильтры */}
      <div className="card mb-4 p-3 sm:p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-graphite-400" />
            <input
              className="input pl-9"
              placeholder="Поиск по названию, типу, описанию…"
              value={q}
              onChange={(e) => update('q', e.target.value)}
              aria-label="Поиск по объектам"
            />
          </div>
          <select
            className="input"
            value={status}
            onChange={(e) => update('status', e.target.value)}
            aria-label="Фильтр по статусу объекта"
          >
            <option value="">Все статусы</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PROJECT_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={stage}
            onChange={(e) => update('stage', e.target.value)}
            aria-label="Фильтр по стадии объекта"
          >
            <option value="">Все стадии</option>
            {PROJECT_STAGES.map((s) => (
              <option key={s} value={s}>
                {PROJECT_STAGE_LABELS[s]}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={typeFilter}
            onChange={(e) => update('type', e.target.value)}
            aria-label="Фильтр по типу объекта"
          >
            <option value="">Все типы</option>
            {typeOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={reset}
            disabled={!filtersActive}
            className="btn-secondary"
            title="Сбросить фильтры"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="xl:hidden">Сбросить</span>
          </button>
        </div>
        {filtersActive && (
          <p className="mt-3 text-xs text-graphite-500 dark:text-graphite-400">
            Показано <span className="font-semibold text-graphite dark:text-graphite-200">{filtered.length}</span> из{' '}
            {vProjects.length} объектов
          </p>
        )}
      </div>

      {vProjects.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Building2}
            title={restricted ? 'Вам пока не назначено ни одного объекта' : 'Объектов пока нет'}
            text={
              restricted
                ? 'Объект появится здесь, когда ГИП или администратор назначит вам задачу и привяжет вас к объекту.'
                : 'Создайте первый объект: укажите тип, ГИПа, участников, сроки и плановый бюджет.'
            }
            action={
              canCreate ? (
                <button type="button" className="btn-primary" onClick={openCreate}>
                  <Plus className="h-4 w-4" />
                  Новый объект
                </button>
              ) : undefined
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Search}
            title="По выбранным фильтрам объектов нет"
            text="Попробуйте изменить условия поиска или сбросить фильтры."
            action={
              <button type="button" className="btn-secondary" onClick={reset}>
                <RotateCcw className="h-4 w-4" />
                Сбросить фильтры
              </button>
            }
          />
        </div>
      ) : restricted ? (
        /* Ограниченный взгляд (удалённый исполнитель, субподрядчик): без бюджета, участников и чужих задач */
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => {
            const own = vTasks.filter((t) => t.projectId === p.id);
            const active = own.filter((t) => t.status !== 'done');
            const overdue = active.filter((t) => taskTiming(t, today).overdue);
            const closed = own.filter((t) => t.status === 'done');
            return (
              <article key={p.id} className="card flex flex-col p-4 sm:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-graphite-500 dark:text-graphite-400">{p.type}</p>
                    <Link
                      to={`/projects/${p.id}`}
                      className="font-display text-lg font-semibold leading-snug hover:text-blueprint dark:hover:text-blueprint-300"
                    >
                      {p.name}
                    </Link>
                  </div>
                  <ProjectStatusBadge status={p.status} />
                </div>
                {p.description && (
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-graphite-500 dark:text-graphite-400">
                    {p.description}
                  </p>
                )}
                <div className="mt-3">
                  <ProjectStageBadge stage={p.stage} />
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line/70 pt-3 text-center dark:border-graphite-700/60">
                  <div>
                    <dt className="text-xs text-graphite-500 dark:text-graphite-400">Моих задач</dt>
                    <dd className="font-display text-lg font-semibold">{own.length}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-graphite-500 dark:text-graphite-400">В работе</dt>
                    <dd className="font-display text-lg font-semibold text-teal-dark dark:text-teal-300">
                      {active.length}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-graphite-500 dark:text-graphite-400">Просрочено</dt>
                    <dd
                      className={`font-display text-lg font-semibold ${
                        overdue.length > 0 ? 'text-amber-dark dark:text-amber-300' : ''
                      }`}
                    >
                      {overdue.length}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-line/70 pt-3 dark:border-graphite-700/60">
                  <span className="text-xs text-graphite-500 dark:text-graphite-400">Закрыто задач: {closed.length}</span>
                  <Link to={`/projects/${p.id}`} className="btn-secondary px-3 py-1.5 text-xs">
                    Открыть объект
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              onEdit={canManageProject(me, p) ? openEdit : undefined}
            />
          ))}
        </div>
      )}

      <ProjectFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        project={editing}
        onSaved={(id) => {
          if (!editing) navigate(`/projects/${id}`);
        }}
      />
    </div>
  );
}
