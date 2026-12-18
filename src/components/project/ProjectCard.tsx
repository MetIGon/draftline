import { Link } from 'react-router-dom';
import { AlertTriangle, CalendarDays, MapPin, Pencil, Users, Wallet } from 'lucide-react';
import type { Project } from '../../types';
import { useAppStore, useCurrentUser } from '../../store/useAppStore';
import { canManageProject, canSeeBudget, projectTeam } from '../../lib/access';
import { formatDate, todayISO } from '../../lib/dates';
import { budgetTotals, formatMoneyCompact, formatSignedMoney, formatPercent } from '../../lib/format';
import { projectSchedule } from '../../lib/selectors';
import { Avatar } from '../Avatar';
import { ProjectStageBadge, ProjectStatusBadge } from '../Badge';
import { ProgressBar } from '../ProgressBar';

export function ProjectCard({ project, onEdit }: { project: Project; onEdit?: (p: Project) => void }) {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const today = todayISO();

  const gip = users.find((u) => u.id === project.gipId);
  const schedule = projectSchedule(project, tasks, today);
  const budget = budgetTotals(project.budgetItems);
  const showBudget = canSeeBudget(me);
  const team = projectTeam({ users, projects, tasks }, project);
  const canEdit = canManageProject(me, project);
  const archived = project.status === 'archived';

  return (
    <article className={`card flex flex-col p-4 sm:p-5 ${archived ? 'opacity-75' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 flex flex-wrap items-center gap-1.5 text-xs text-graphite-500 dark:text-graphite-400">
            <MapPin className="h-3.5 w-3.5" />
            {project.type}
          </p>
          <Link
            to={`/projects/${project.id}`}
            className="font-display text-lg font-semibold leading-snug hover:text-blueprint dark:hover:text-blueprint-300"
          >
            {project.name}
          </Link>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <ProjectStatusBadge status={project.status} />
        </div>
      </div>

      {project.description && (
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-graphite-500 dark:text-graphite-400">
          {project.description}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <ProjectStageBadge stage={project.stage} />
        {schedule.overdue > 0 && (
          <span className="badge border border-amber/50 bg-amber-light text-amber-dark dark:bg-amber/15 dark:text-amber-300">
            <AlertTriangle className="h-3 w-3" />
            Просрочено этапов: {schedule.overdue}
          </span>
        )}
      </div>

      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-xs text-graphite-500 dark:text-graphite-400">
          <span>
            Этапы: {schedule.done} из {schedule.total} закрыто
          </span>
          <span className="font-semibold text-graphite dark:text-graphite-200">{schedule.progress}%</span>
        </div>
        <ProgressBar value={schedule.progress} tone={schedule.overdue > 0 ? 'amber' : 'teal'} />
      </div>

      <dl className="mt-4 grid gap-3 border-t border-line/70 pt-3 text-sm dark:border-graphite-700/60 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">ГИП</dt>
          <dd className="mt-1 flex items-center gap-2">
            <Avatar user={gip} size="xs" />
            <span className="truncate font-medium">{gip?.name ?? '—'}</span>
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
            Сроки: план / факт
          </dt>
          <dd className="mt-1 flex items-start gap-1.5">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-graphite-400" />
            <span>
              <span className="font-medium">{formatDate(project.planEndDate)}</span>
              <span className="text-graphite-400"> / {schedule.factDate ? formatDate(schedule.factDate) : '—'}</span>
              <span
                className={`block text-xs ${
                  schedule.tone === 'bad'
                    ? 'font-medium text-amber-dark dark:text-amber-300'
                    : schedule.tone === 'good'
                      ? 'text-teal-dark dark:text-teal-300'
                      : 'text-graphite-500 dark:text-graphite-400'
                }`}
              >
                {schedule.text}
              </span>
            </span>
          </dd>
        </div>
        {showBudget && (
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
              Бюджет: план / факт
            </dt>
            <dd className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <Wallet className="h-4 w-4 shrink-0 text-graphite-400" />
              <span className="font-medium">{formatMoneyCompact(budget.plan)}</span>
              <span className="text-graphite-400">/</span>
              <span className="font-medium">{formatMoneyCompact(budget.fact)}</span>
              <span
                className={`badge ${
                  budget.deviation > 0
                    ? 'bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300'
                    : 'bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300'
                }`}
              >
                {formatSignedMoney(budget.deviation)} · {formatPercent(budget.deviationPct)}
              </span>
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 pt-3 dark:border-graphite-700/60">
        <div className="flex items-center gap-1.5" title="Участники объекта">
          <Users className="h-4 w-4 text-graphite-400" />
          <div className="flex -space-x-1.5">
            {team.slice(0, 5).map((u) => (
              <Avatar key={u.id} user={u} size="xs" className="ring-2 ring-paper dark:ring-surface" />
            ))}
          </div>
          {team.length > 5 && <span className="text-xs text-graphite-500 dark:text-graphite-400">+{team.length - 5}</span>}
        </div>

        <div className="flex items-center gap-2">
          {canEdit && onEdit && (
            <button type="button" className="btn-ghost px-2.5" onClick={() => onEdit(project)} title="Редактировать объект">
              <Pencil className="h-4 w-4" />
              <span className="hidden sm:inline">Изменить</span>
            </button>
          )}
          <Link to={`/projects/${project.id}`} className="btn-secondary px-3 py-1.5 text-xs">
            Открыть объект
          </Link>
        </div>
      </div>
    </article>
  );
}
