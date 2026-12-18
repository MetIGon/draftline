import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CalendarCheck2,
  CalendarRange,
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  Search,
  type LucideIcon,
} from 'lucide-react';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { isRestrictedRole, visibleProjects, visibleTasks } from '../lib/access';
import { formatDate, todayISO } from '../lib/dates';
import { taskTiming } from '../lib/format';
import { projectSchedule } from '../lib/selectors';
import { ROLE_DESCRIPTIONS, TASK_STAGES, TASK_STAGE_LABELS } from '../lib/labels';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { ScheduleTable } from '../components/project/ScheduleTable';

function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: LucideIcon;
  tone?: 'default' | 'amber' | 'teal';
}) {
  const iconCls =
    tone === 'amber'
      ? 'bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300'
      : tone === 'teal'
        ? 'bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300'
        : 'bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200';
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">{label}</p>
        <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconCls}`}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      <p className="mt-1 font-display text-2xl font-bold leading-tight">{value}</p>
      <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">{hint}</p>
    </div>
  );
}

export function SchedulePage() {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const [params, setParams] = useSearchParams();

  const today = todayISO();
  const projectParam = params.get('project') ?? '';
  const stage = params.get('stage') ?? '';
  const overdueOnly = params.get('overdue') === '1';

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const reset = () => setParams(new URLSearchParams(), { replace: true });

  const state = useMemo(() => ({ users, projects, tasks }), [users, projects, tasks]);
  const vProjects = useMemo(
    () => [...visibleProjects(state, me)].sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    [state, me],
  );
  const vTasks = useMemo(() => visibleTasks(state, me), [state, me]);

  const restricted = isRestrictedRole(me);
  // Если объект из URL недоступен роли — работаем как «Все объекты»
  const selectedProject = vProjects.find((p) => p.id === projectParam) ?? null;
  const projectId = selectedProject?.id ?? '';

  const filtered = useMemo(
    () =>
      vTasks.filter((t) => {
        if (projectId && t.projectId !== projectId) return false;
        if (stage && t.stage !== stage) return false;
        if (overdueOnly && !taskTiming(t, today).overdue) return false;
        return true;
      }),
    [vTasks, projectId, stage, overdueOnly, today],
  );

  if (!me) return null;

  const doneCount = filtered.filter((t) => t.status === 'done').length;
  const overdueCount = filtered.filter((t) => taskTiming(t, today).overdue).length;
  const progressPct = filtered.length > 0 ? Math.round((doneCount / filtered.length) * 100) : 0;
  const activeProjects = vProjects.filter((p) => p.status === 'active').length;
  const deviatedProjects = vProjects.filter((p) => projectSchedule(p, tasks, today).tone === 'bad').length;
  const selectedSchedule = selectedProject ? projectSchedule(selectedProject, tasks, today) : null;

  const filtersActive = !!(projectId || stage || overdueOnly);

  return (
    <div>
      <PageHeader
        title="График работ"
        subtitle="План/факт по срокам этапов и связям «финиш-старт»: исполнитель, отклонение, просрочка и зависимости."
      />

      {restricted && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber/40 bg-amber-light/70 px-4 py-3 text-sm leading-relaxed text-amber-dark dark:bg-amber/10 dark:text-amber-200">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <span className="font-semibold">Ограниченный доступ.</span> {ROLE_DESCRIPTIONS[me.role]} В графике показаны
            только назначенные вам этапы.
          </span>
        </div>
      )}

      {/* Сводка */}
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="Этапов в выборке"
          value={filtered.length}
          hint={`Всего доступно этапов: ${vTasks.length}`}
          icon={CalendarRange}
        />
        <StatTile
          label="Закрыто"
          value={doneCount}
          hint={`${progressPct}% от этапов в выборке`}
          icon={CheckCircle2}
          tone="teal"
        />
        <StatTile
          label="Просрочено"
          value={overdueCount}
          hint={overdueCount > 0 ? 'Срок плана уже прошёл' : 'Просроченных этапов нет'}
          icon={AlertTriangle}
          tone={overdueCount > 0 ? 'amber' : 'default'}
        />
        <StatTile
          label="Объекты с отклонением по сдаче"
          value={deviatedProjects}
          hint={`Активных объектов: ${activeProjects} из ${vProjects.length}`}
          icon={Clock}
          tone={deviatedProjects > 0 ? 'amber' : 'teal'}
        />
      </div>

      {/* Фильтры */}
      <div className="card mb-4 p-3 sm:p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.4fr_1fr_auto_auto]">
          <select
            className="input"
            value={projectId}
            onChange={(e) => update('project', e.target.value)}
            aria-label="Выбор объекта"
          >
            <option value="">Все объекты</option>
            {vProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            className="input"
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
          <button
            type="button"
            onClick={() => update('overdue', overdueOnly ? '' : '1')}
            aria-pressed={overdueOnly}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition md:min-h-0 ${
              overdueOnly
                ? 'border-amber bg-amber-light text-amber-dark dark:border-amber/60 dark:bg-amber/20 dark:text-amber-300'
                : 'border-line bg-white text-graphite hover:bg-blueprint-50 dark:border-graphite-600 dark:bg-surface dark:text-graphite-100 dark:hover:bg-graphite-700/50'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            Только просроченные
          </button>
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
          {vTasks.length} доступных этапов
          {overdueOnly ? ' · только просроченные' : ''}
        </p>
      </div>

      {/* План/факт выбранного объекта */}
      {selectedProject && selectedSchedule && (
        <div className="card mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
          <span className="min-w-0">
            <span className="block text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
              Объект
            </span>
            <span className="font-semibold">{selectedProject.name}</span>
          </span>
          <span>
            <span className="block text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
              План сдачи
            </span>
            <span className="font-semibold">{formatDate(selectedProject.planEndDate)}</span>
          </span>
          <span>
            <span className="block text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
              Факт сдачи
            </span>
            <span className="font-semibold">
              {selectedSchedule.factDate ? formatDate(selectedSchedule.factDate) : '—'}
            </span>
          </span>
          <span
            className={`font-medium ${
              selectedSchedule.tone === 'bad'
                ? 'text-amber-dark dark:text-amber-300'
                : selectedSchedule.tone === 'good'
                  ? 'text-teal-dark dark:text-teal-300'
                  : 'text-graphite-500 dark:text-graphite-400'
            }`}
          >
            {selectedSchedule.text}
          </span>
          <Link to={`/projects/${selectedProject.id}?tab=schedule`} className="link text-sm sm:ml-auto">
            Открыть объект
          </Link>
        </div>
      )}

      {vTasks.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={CalendarCheck2}
            title="В графике пока нет доступных этапов"
            text={
              restricted
                ? 'График заполнится, когда вам назначат задачи. Удалённый исполнитель и субподрядчик видят только свои этапы.'
                : 'Этапы появятся в графике, когда ГИП или администратор создаст задачи в объектах.'
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Search}
            title="По выбранным фильтрам этапов нет"
            text="Попробуйте выбрать другой объект или стадию либо сбросить фильтры."
            action={
              <button type="button" className="btn-secondary" onClick={reset}>
                <RotateCcw className="h-4 w-4" />
                Сбросить фильтры
              </button>
            }
          />
        </div>
      ) : (
        <ScheduleTable tasks={filtered} showProject={!projectId} />
      )}
    </div>
  );
}
