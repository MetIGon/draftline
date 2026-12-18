import { Link } from 'react-router-dom';
import { ShieldAlert, Users } from 'lucide-react';
import type { Project } from '../../types';
import { useAppStore } from '../../store/useAppStore';
import { projectTeam } from '../../lib/access';
import { ROLE_LABELS } from '../../lib/labels';
import { todayISO } from '../../lib/dates';
import { Avatar } from '../Avatar';
import { RoleBadge } from '../Badge';
import { EmptyState } from '../EmptyState';

export function ParticipantsTab({ project }: { project: Project }) {
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const today = todayISO();

  const team = projectTeam({ users, projects, tasks }, project);
  // ГИП — первым, затем субподрядчики в конце
  const ordered = [...team].sort((a, b) => {
    const rank = (r: string) => (r === 'gip' ? 0 : r === 'subcontractor' ? 2 : 1);
    return rank(a.role) - rank(b.role) || a.name.localeCompare(b.name, 'ru');
  });

  if (ordered.length === 0) {
    return (
      <div className="card">
        <EmptyState icon={Users} title="Участников пока нет" text="Добавьте сотрудников в объект при редактировании." />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-graphite-500 dark:text-graphite-400">
        Участники объекта и их загрузка именно по этому объекту. Субподрядчик видит только свои задачи и не видит
        бюджет.
      </p>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ordered.map((u) => {
          const my = tasks.filter((t) => t.projectId === project.id && t.assigneeId === u.id);
          const active = my.filter((t) => t.status !== 'done');
          const overdue = active.filter((t) => t.duePlan < today);
          const hours = active.reduce((s, t) => s + t.hours, 0);
          return (
            <div
              key={u.id}
              className={`card p-4 ${
                u.role === 'subcontractor' ? 'border-amber/40 bg-amber-light/30 dark:bg-amber/5' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <Avatar user={u} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold leading-tight">
                    {u.name}
                    {u.id === project.gipId ? ' · ГИП объекта' : ''}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-graphite-500 dark:text-graphite-400">
                    {u.position || ROLE_LABELS[u.role]}
                  </p>
                  <div className="mt-1.5">
                    <RoleBadge role={u.role} />
                  </div>
                </div>
              </div>

              {u.role === 'subcontractor' && (
                <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-light px-2.5 py-2 text-xs leading-snug text-amber-dark dark:bg-amber/10 dark:text-amber-300">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Субподрядчик: видит только свои задачи этого объекта. Бюджет и чужие задачи скрыты.
                </p>
              )}

              <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line/70 pt-3 text-center dark:border-graphite-700/60">
                <div>
                  <dt className="text-xs text-graphite-500 dark:text-graphite-400">Активных</dt>
                  <dd className="font-display text-lg font-semibold">{active.length}</dd>
                </div>
                <div>
                  <dt className="text-xs text-graphite-500 dark:text-graphite-400">Просрочено</dt>
                  <dd className={`font-display text-lg font-semibold ${overdue.length > 0 ? 'text-amber-dark dark:text-amber-300' : ''}`}>
                    {overdue.length}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-graphite-500 dark:text-graphite-400">Часов</dt>
                  <dd className="font-display text-lg font-semibold">{hours}</dd>
                </div>
              </dl>

              <div className="mt-3 flex items-center justify-between text-xs">
                <Link to="/team" className="link">
                  Загрузка команды
                </Link>
                <span className="text-graphite-400">{my.length} задач всего</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
