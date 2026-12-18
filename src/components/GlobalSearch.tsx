import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ListTodo, Search, UserRound, X } from 'lucide-react';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { visibleProjects, visibleTasks, visibleUsers } from '../lib/access';
import { ROLE_LABELS, TASK_STATUS_LABELS } from '../lib/labels';
import { formatDate } from '../lib/dates';
import { Avatar } from './Avatar';
import { RoleBadge, StatusBadge } from './Badge';

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!me || !q) return null;
    const state = { users, projects, tasks };
    const projs = visibleProjects(state, me)
      .filter((p) => [p.name, p.type, p.description].some((s) => s.toLowerCase().includes(q)))
      .slice(0, 6);
    const tsk = visibleTasks(state, me)
      .filter((t) => [t.code, t.title, t.description, ...t.tags].some((s) => s.toLowerCase().includes(q)))
      .slice(0, 8);
    const ppl = visibleUsers(state, me)
      .filter((u) => [u.name, u.position, u.email, ROLE_LABELS[u.role]].some((s) => s.toLowerCase().includes(q)))
      .slice(0, 6);
    return { projs, tsk, ppl, total: projs.length + tsk.length + ppl.length };
  }, [me, q, users, projects, tasks]);

  if (!open) return null;

  const go = (to: string) => {
    navigate(to);
    onClose();
  };

  const teamTarget = me && ['admin', 'gip', 'staff'].includes(me.role) ? '/team' : '/settings';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center bg-graphite-950/60 px-3 pt-[8vh] backdrop-blur-sm sm:px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Глобальный поиск"
    >
      <div className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-2xl dark:border-graphite-700/70 dark:bg-surface">
        <div className="flex items-center gap-3 border-b border-line px-4 dark:border-graphite-700">
          <Search className="h-5 w-5 shrink-0 text-graphite-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск: объекты, задачи, сотрудники…"
            className="h-14 flex-1 bg-transparent text-base text-graphite outline-none placeholder:text-graphite-400 dark:text-graphite-100"
            aria-label="Поисковый запрос"
          />
          <button type="button" onClick={onClose} className="icon-btn -mr-2 text-graphite-500" aria-label="Закрыть поиск">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="thin-scroll flex-1 overflow-y-auto p-2">
          {!q && (
            <div className="px-4 py-6 text-sm text-graphite-500 dark:text-graphite-400">
              <p className="font-medium text-graphite dark:text-graphite-200">Глобальный поиск по доступным вам данным</p>
              <p className="mt-1">
                Введите название объекта, номер или название задачи (например, <span className="font-semibold">DRL-104</span>),
                имя сотрудника или должность. Результаты группируются по типу.
              </p>
            </div>
          )}

          {q && results && results.total === 0 && (
            <div className="px-4 py-8 text-center text-sm text-graphite-500 dark:text-graphite-400">
              По запросу «{query.trim()}» ничего не найдено.
              <br />
              Проверьте написание или учтите, что видны только доступные вам объекты и задачи.
            </div>
          )}

          {q && results && results.total > 0 && (
            <div className="space-y-3">
              {results.projs.length > 0 && (
                <section>
                  <h3 className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-graphite-500 dark:text-graphite-400">
                    Объекты · {results.projs.length}
                  </h3>
                  <ul>
                    {results.projs.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => go(`/projects/${p.id}`)}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-blueprint-light/70 dark:hover:bg-graphite-700/50"
                        >
                          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200">
                            <Building2 className="h-4 w-4" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{p.name}</span>
                            <span className="block truncate text-xs text-graphite-500 dark:text-graphite-400">{p.type}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {results.tsk.length > 0 && (
                <section>
                  <h3 className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-graphite-500 dark:text-graphite-400">
                    Задачи · {results.tsk.length}
                  </h3>
                  <ul>
                    {results.tsk.map((t) => {
                      const proj = projects.find((p) => p.id === t.projectId);
                      return (
                        <li key={t.id}>
                          <button
                            type="button"
                            onClick={() => go(`/tasks/${t.id}`)}
                            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-blueprint-light/70 dark:hover:bg-graphite-700/50"
                          >
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300">
                              <ListTodo className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold">
                                <span className="mr-1.5 font-mono text-xs text-graphite-500 dark:text-graphite-400">{t.code}</span>
                                {t.title}
                              </span>
                              <span className="block truncate text-xs text-graphite-500 dark:text-graphite-400">
                                {proj?.name} · срок {formatDate(t.duePlan)}
                              </span>
                            </span>
                            <span className="hidden shrink-0 sm:inline-flex">
                              <StatusBadge status={t.status} />
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              {results.ppl.length > 0 && (
                <section>
                  <h3 className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-graphite-500 dark:text-graphite-400">
                    Сотрудники · {results.ppl.length}
                  </h3>
                  <ul>
                    {results.ppl.map((u) => (
                      <li key={u.id}>
                        <button
                          type="button"
                          onClick={() => go(teamTarget)}
                          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-blueprint-light/70 dark:hover:bg-graphite-700/50"
                        >
                          <Avatar user={u} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{u.name}</span>
                            <span className="block truncate text-xs text-graphite-500 dark:text-graphite-400">{u.position}</span>
                          </span>
                          <RoleBadge role={u.role} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-xs text-graphite-400 dark:border-graphite-700 dark:text-graphite-500">
          <span>Esc — закрыть</span>
          <span className="inline-flex items-center gap-1">
            <UserRound className="h-3 w-3" /> Поиск учитывает права доступа вашей роли
          </span>
        </div>
      </div>
    </div>
  );
}
