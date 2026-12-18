import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, ShieldAlert, Users } from 'lucide-react';
import type { Project, Task, User } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { canAccessTeam, visibleProjects, visibleTasks } from '../lib/access';
import { todayISO } from '../lib/dates';
import { userLoad, WEEK_CAPACITY_HOURS, type UserLoad } from '../lib/selectors';
import { ROLE_KIND_LABELS, ROLE_LABELS } from '../lib/labels';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { NoAccess } from '../components/NoAccess';
import { Avatar } from '../components/Avatar';
import { RoleBadge } from '../components/Badge';
import { ProgressBar } from '../components/ProgressBar';

const STATUS_RANK: Record<Project['status'], number> = {
  active: 0,
  paused: 1,
  planned: 2,
  delivered: 3,
  archived: 4,
};

type KindFilter = '' | 'gip' | 'staff' | 'remote' | 'subcontractor';

const KIND_TABS: { key: KindFilter; label: string; hint: string }[] = [
  { key: '', label: 'Вся команда', hint: 'Исполнители и субподрядчики' },
  { key: 'gip', label: ROLE_KIND_LABELS.gip, hint: ROLE_LABELS.gip },
  { key: 'staff', label: ROLE_KIND_LABELS.staff, hint: ROLE_LABELS.staff },
  { key: 'remote', label: ROLE_KIND_LABELS.remote, hint: ROLE_LABELS.remote },
  { key: 'subcontractor', label: ROLE_KIND_LABELS.subcontractor, hint: ROLE_LABELS.subcontractor },
];

const ROLE_KIND_ORDER: Record<string, number> = { gip: 0, staff: 1, remote: 2, subcontractor: 3 };

interface TeamMember {
  user: User;
  projects: Project[];
  load: UserLoad;
}

const SUBTITLE_BY_ROLE: Record<string, string> = {
  admin: 'Все исполнители и субподрядчики: объекты, активные и просроченные задачи, загрузка на неделю.',
  gip: 'Исполнители ваших объектов. Метрики и загрузка считаются только по объектам, где вы — ГИП.',
  staff: 'Список исполнителей и их загрузка. Раздел доступен штатным проектировщикам в режиме просмотра.',
};

function byName(a: Project, b: Project): number {
  return a.name.localeCompare(b.name, 'ru');
}

function ProjectChips({ projects, tied }: { projects: Project[]; tied?: boolean }) {
  if (projects.length === 0) return <span className="text-xs text-graphite-400">—</span>;
  return (
    <div className="flex max-w-[300px] flex-wrap gap-1">
      {projects.slice(0, 3).map((p) => (
        <Link
          key={p.id}
          to={`/projects/${p.id}`}
          title={p.name}
          className="max-w-full truncate rounded-md bg-blueprint-light/70 px-2 py-0.5 text-xs text-graphite-600 hover:text-blueprint hover:underline dark:bg-graphite-700/50 dark:text-graphite-300 dark:hover:text-blueprint-300"
        >
          {p.name}
        </Link>
      ))}
      {projects.length > 3 && (
        <span className="px-1 text-xs text-graphite-400" title={projects.slice(3).map((p) => p.name).join(', ')}>
          +{projects.length - 3}
        </span>
      )}
      {tied && (
        <span className="w-full text-xs text-amber-dark dark:text-amber-300">
          объект привязки субподрядчика
        </span>
      )}
    </div>
  );
}

function LoadCell({ load }: { load: UserLoad }) {
  const overloaded = load.weekHours > WEEK_CAPACITY_HOURS;
  const pct = (load.weekHours / WEEK_CAPACITY_HOURS) * 100;
  return (
    <div className="min-w-[190px]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
        <span className="font-semibold text-graphite dark:text-graphite-200">{load.weekHours} ч</span>
        <span className="text-graphite-500 dark:text-graphite-400">
          {load.weekCount} задач · норма {WEEK_CAPACITY_HOURS} ч
        </span>
      </div>
      <ProgressBar value={pct} tone={overloaded ? 'amber' : 'teal'} className="mt-1.5" />
      <p
        className={`mt-1 text-xs ${
          overloaded || load.overdue > 0
            ? 'font-medium text-amber-dark dark:text-amber-300'
            : 'text-teal-dark dark:text-teal-300'
        }`}
      >
        {overloaded
          ? `Перегрузка на ${load.weekHours - WEEK_CAPACITY_HOURS} ч`
          : load.overdue > 0
            ? `Есть просроченные задачи: ${load.overdue}`
            : 'В пределах нормы'}
      </p>
    </div>
  );
}

export function TeamPage() {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const [params, setParams] = useSearchParams();

  const today = todayISO();
  const q = params.get('q') ?? '';
  const kindParam = params.get('kind') ?? '';
  const kind: KindFilter = KIND_TABS.some((k) => k.key === kindParam) ? (kindParam as KindFilter) : '';
  const projectParam = params.get('project') ?? '';

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const reset = () => setParams(new URLSearchParams(), { replace: true });

  const members = useMemo<TeamMember[]>(() => {
    if (!me || !canAccessTeam(me)) return [];
    const state = { users, projects, tasks };
    let scopeProjects: Project[];
    let scopeTasks: Task[];
    let candidates: User[];

    if (me.role === 'admin') {
      scopeProjects = projects;
      scopeTasks = tasks;
      candidates = users.filter((u) => u.role !== 'admin');
    } else if (me.role === 'gip') {
      scopeProjects = projects.filter((p) => p.gipId === me.id);
      const scopeIds = new Set(scopeProjects.map((p) => p.id));
      scopeTasks = tasks.filter((t) => scopeIds.has(t.projectId));
      candidates = users.filter((u) => {
        if (u.role === 'admin' || u.role === 'gip') return false;
        if (u.role === 'subcontractor') {
          return !!u.projectId && scopeProjects.some((p) => p.id === u.projectId);
        }
        return (
          scopeProjects.some((p) => p.participantIds.includes(u.id)) ||
          scopeTasks.some((t) => t.assigneeId === u.id)
        );
      });
    } else {
      scopeProjects = visibleProjects(state, me);
      scopeTasks = visibleTasks(state, me);
      candidates = users.filter((u) => u.isActive && u.role !== 'admin' && u.role !== 'gip');
    }

    return candidates
      .map((u) => {
        const userProjects = scopeProjects
          .filter(
            (p) =>
              p.gipId === u.id ||
              p.participantIds.includes(u.id) ||
              (u.role === 'subcontractor' && u.projectId === p.id) ||
              scopeTasks.some((t) => t.projectId === p.id && t.assigneeId === u.id),
          )
          .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || byName(a, b));
        return { user: u, projects: userProjects, load: userLoad(scopeTasks, u.id, today) };
      })
      .sort(
        (a, b) =>
          ROLE_KIND_ORDER[a.user.role] - ROLE_KIND_ORDER[b.user.role] ||
          a.user.name.localeCompare(b.user.name, 'ru'),
      );
  }, [me, users, projects, tasks, today]);

  const projectOptions = useMemo<Project[]>(() => {
    if (!me || !canAccessTeam(me)) return [];
    if (me.role === 'admin') return [...projects].sort(byName);
    if (me.role === 'gip') return projects.filter((p) => p.gipId === me.id).sort(byName);
    return [...visibleProjects({ users, projects, tasks }, me)].sort(byName);
  }, [me, users, projects, tasks]);

  const projectId = projectOptions.some((p) => p.id === projectParam) ? projectParam : '';

  const counts = useMemo(() => {
    const res: Record<string, number> = { '': members.length, gip: 0, staff: 0, remote: 0, subcontractor: 0 };
    members.forEach((m) => {
      res[m.user.role] = (res[m.user.role] ?? 0) + 1;
    });
    return res;
  }, [members]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return members.filter((m) => {
      if (kind && m.user.role !== kind) return false;
      if (projectId && !m.projects.some((p) => p.id === projectId)) return false;
      if (query) {
        const hay = [
          m.user.name,
          m.user.position,
          ROLE_LABELS[m.user.role],
          ROLE_KIND_LABELS[m.user.role],
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [members, kind, projectId, q]);

  if (!me) return null;

  if (!canAccessTeam(me)) {
    return (
      <NoAccess
        title="Команда и субподряд"
        text="Раздел доступен администратору, ГИПу и штатным проектировщикам. Удалённые исполнители и субподрядчики работают только со своими задачами."
      />
    );
  }

  const kindTabs = KIND_TABS.filter((k) => k.key === '' || (counts[k.key] ?? 0) > 0);
  const filtersActive = !!(q || kind || projectId);
  const subtitle = (
    <>
      {SUBTITLE_BY_ROLE[me.role]} В команде:{' '}
      <span className="font-semibold">{members.length}</span> · штат {counts.staff ?? 0} · удалёнка {counts.remote ?? 0} ·
      субподряд {counts.subcontractor ?? 0}
      {me.role === 'admin' && (counts.gip ?? 0) > 0 ? ` · ГИП ${counts.gip}` : ''}
    </>
  );

  return (
    <div>
      <PageHeader title="Команда и субподряд" subtitle={subtitle} />

      {/* Сводка по типам занятости — кликом фильтрует список */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {kindTabs.map((k) => {
          const active = kind === k.key;
          return (
            <button
              key={k.key || 'all'}
              type="button"
              aria-pressed={active}
              onClick={() => update('kind', active ? '' : k.key)}
              className={`card p-4 text-left transition hover:shadow-md ${
                active ? 'border-teal ring-2 ring-teal/30 dark:border-teal/70' : ''
              }`}
            >
              <span className="block text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                {k.label}
              </span>
              <span className="mt-1 block font-display text-2xl font-bold leading-none">{counts[k.key] ?? 0}</span>
              <span className="mt-1 block text-xs text-graphite-500 dark:text-graphite-400">{k.hint}</span>
            </button>
          );
        })}
      </div>

      {/* Фильтры */}
      <div className="card mb-4 p-3 sm:p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-graphite-400" />
            <input
              className="input pl-9"
              placeholder="Поиск по имени, должности, роли…"
              value={q}
              onChange={(e) => update('q', e.target.value)}
              aria-label="Поиск по команде"
            />
          </div>
          <select
            className="input"
            value={kind}
            onChange={(e) => update('kind', e.target.value)}
            aria-label="Фильтр по типу занятости"
          >
            <option value="">Все типы занятости</option>
            {kindTabs
              .filter((k) => k.key !== '')
              .map((k) => (
                <option key={k.key} value={k.key}>
                  {k.hint} ({counts[k.key] ?? 0})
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
            {projectOptions.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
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
        <p className="mt-3 text-xs text-graphite-500 dark:text-graphite-400">
          Показано <span className="font-semibold text-graphite dark:text-graphite-200">{filtered.length}</span> из{' '}
          {members.length} сотрудников
          {kind ? ` · ${ROLE_LABELS[kind]}` : ''}
        </p>
      </div>

      {members.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Users}
            title="В команде пока нет исполнителей"
            text={
              me.role === 'gip'
                ? 'Исполнители появятся здесь, когда вы добавите участников в объект или назначите задачи. Создать объект можно в разделе «Объекты».'
                : 'Добавьте сотрудников в разделе «Пользователи» и назначьте их на этапы объектов.'
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Search}
            title="По выбранным фильтрам сотрудников нет"
            text="Попробуйте изменить условия поиска или сбросить фильтры."
            action={
              <button type="button" className="btn-secondary" onClick={reset}>
                <RotateCcw className="h-4 w-4" />
                Сбросить фильтры
              </button>
            }
          />
        </div>
      ) : (
        <>
          {/* ПК и планшет: таблица */}
          <div className="card hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px]">
                <thead className="border-b border-line bg-blueprint-100/60 dark:border-graphite-700 dark:bg-night/40">
                  <tr>
                    <th className="table-th">Сотрудник</th>
                    <th className="table-th">Роль</th>
                    <th className="table-th">Объекты</th>
                    <th className="table-th text-center">Активные</th>
                    <th className="table-th text-center">Просрочено</th>
                    <th className="table-th">Загрузка на неделю</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(({ user: u, projects: userProjects, load }) => {
                    const sub = u.role === 'subcontractor';
                    return (
                      <tr
                        key={u.id}
                        className={`border-b border-line/70 last:border-0 dark:border-graphite-700/60 ${
                          sub
                            ? 'bg-amber-light/30 dark:bg-amber/5'
                            : 'hover:bg-white dark:hover:bg-graphite-700/20'
                        } ${!u.isActive ? 'opacity-70' : ''}`}
                      >
                        <td className="table-td">
                          <div className="flex items-center gap-2.5">
                            <Avatar user={u} size="sm" />
                            <div className="min-w-0">
                              <p className="font-semibold leading-snug">{u.name}</p>
                              <p className="text-xs text-graphite-500 dark:text-graphite-400">{u.position || '—'}</p>
                              {!u.isActive && (
                                <span className="badge mt-1 bg-graphite-200 text-graphite-600 dark:bg-graphite-700 dark:text-graphite-300">
                                  Деактивирован
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="table-td">
                          <RoleBadge role={u.role} />
                          <span className="mt-1 block text-xs text-graphite-500 dark:text-graphite-400">
                            {u.role === 'gip' ? 'Руководитель объекта' : ROLE_LABELS[u.role]}
                          </span>
                          {sub && (
                            <span className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-dark dark:text-amber-300">
                              <ShieldAlert className="h-3 w-3 shrink-0" />
                              Ограниченная видимость
                            </span>
                          )}
                        </td>
                        <td className="table-td">
                          <ProjectChips projects={userProjects} tied={sub} />
                        </td>
                        <td className="table-td text-center">
                          <span className="font-display text-lg font-semibold">{load.active}</span>
                        </td>
                        <td className="table-td text-center">
                          <span
                            className={`font-display text-lg font-semibold ${
                              load.overdue > 0 ? 'text-amber-dark dark:text-amber-300' : ''
                            }`}
                          >
                            {load.overdue}
                          </span>
                        </td>
                        <td className="table-td">
                          <LoadCell load={load} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Смартфон и планшет: карточки */}
          <div className="space-y-3 lg:hidden">
            {filtered.map(({ user: u, projects: userProjects, load }) => {
              const sub = u.role === 'subcontractor';
              return (
                <article
                  key={u.id}
                  className={`card p-4 ${sub ? 'border-amber/40 bg-amber-light/30 dark:bg-amber/5' : ''} ${
                    !u.isActive ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Avatar user={u} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold leading-tight">{u.name}</p>
                      <p className="mt-0.5 truncate text-xs text-graphite-500 dark:text-graphite-400">
                        {u.position || '—'}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <RoleBadge role={u.role} />
                        {!u.isActive && (
                          <span className="badge bg-graphite-200 text-graphite-600 dark:bg-graphite-700 dark:text-graphite-300">
                            Деактивирован
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {sub && (
                    <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-light px-2.5 py-2 text-xs leading-snug text-amber-dark dark:bg-amber/10 dark:text-amber-300">
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Субподрядчик: видит только свои задачи своего объекта. Бюджет и чужие задачи скрыты.
                    </p>
                  )}

                  <div className="mt-3">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                      Объекты
                    </p>
                    <ProjectChips projects={userProjects} tied={sub} />
                  </div>

                  <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-line/70 pt-3 text-center dark:border-graphite-700/60">
                    <div>
                      <dt className="text-xs text-graphite-500 dark:text-graphite-400">Активные задачи</dt>
                      <dd className="font-display text-lg font-semibold">{load.active}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-graphite-500 dark:text-graphite-400">Просрочено</dt>
                      <dd
                        className={`font-display text-lg font-semibold ${
                          load.overdue > 0 ? 'text-amber-dark dark:text-amber-300' : ''
                        }`}
                      >
                        {load.overdue}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 border-t border-line/70 pt-3 dark:border-graphite-700/60">
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                      Загрузка на неделю
                    </p>
                    <LoadCell load={load} />
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <p className="mt-4 rounded-xl border border-line bg-white/70 px-4 py-3 text-xs leading-relaxed text-graphite-500 dark:border-graphite-700 dark:bg-surface/70 dark:text-graphite-400">
        Загрузка на неделю — плановые часы активных задач со сроком в ближайшие 7 дней (включая просроченные) в
        сравнении с нормой {WEEK_CAPACITY_HOURS} ч. Субподрядчики помечены отдельно: они видят только свои задачи своего
        объекта, без бюджета и чужих задач.{' '}
        {me.role === 'gip'
          ? 'Метрики ГИПа считаются только по его объектам.'
          : me.role === 'staff'
            ? 'Раздел доступен штатным проектировщикам в режиме просмотра.'
            : 'Администратор видит всех сотрудников, кроме собственной учётной записи.'}
      </p>
    </div>
  );
}
