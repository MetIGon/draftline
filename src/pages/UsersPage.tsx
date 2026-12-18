import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import type { Role, User } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { toast } from '../store/useToast';
import { canManageUsers } from '../lib/access';
import { ALL_ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS } from '../lib/labels';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { NoAccess } from '../components/NoAccess';
import { Avatar } from '../components/Avatar';
import { RoleBadge } from '../components/Badge';
import { UserFormModal } from '../components/UserFormModal';

const ROLE_RANK: Record<Role, number> = {
  admin: 0,
  gip: 1,
  staff: 2,
  remote: 3,
  subcontractor: 4,
};

function ActiveBadge({ active }: { active: boolean }) {
  return active ? (
    <span className="badge bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300">
      <span className="h-1.5 w-1.5 rounded-full bg-teal" />
      Активен
    </span>
  ) : (
    <span className="badge bg-graphite-200 text-graphite-600 dark:bg-graphite-700 dark:text-graphite-300">
      <span className="h-1.5 w-1.5 rounded-full bg-graphite-400" />
      Деактивирован
    </span>
  );
}

export function UsersPage() {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const toggleUserActive = useAppStore((s) => s.toggleUserActive);
  const [params, setParams] = useSearchParams();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);

  const q = params.get('q') ?? '';
  const roleParam = params.get('role') ?? '';
  const role: '' | Role = (ALL_ROLES as string[]).includes(roleParam) ? (roleParam as Role) : '';

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const reset = () => setParams(new URLSearchParams(), { replace: true });

  const projectName = (id: string | null): string => {
    if (!id) return '';
    return projects.find((p) => p.id === id)?.name ?? '';
  };

  const counts = useMemo(() => {
    const res: Record<string, number> = { '': users.length };
    ALL_ROLES.forEach((r) => (res[r] = 0));
    users.forEach((u) => (res[u.role] = (res[u.role] ?? 0) + 1));
    return res;
  }, [users]);

  const sorted = useMemo(
    () =>
      [...users].sort(
        (a, b) =>
          Number(b.isActive) - Number(a.isActive) ||
          ROLE_RANK[a.role] - ROLE_RANK[b.role] ||
          a.name.localeCompare(b.name, 'ru'),
      ),
    [users],
  );

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return sorted.filter((u) => {
      if (role && u.role !== role) return false;
      if (query) {
        const hay = [u.name, u.email, u.position, ROLE_LABELS[u.role], projectName(u.projectId)].join(' ').toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [sorted, role, q, projects]);

  if (!me) return null;

  if (!canManageUsers(me)) {
    return (
      <NoAccess
        title="Пользователи"
        text="Управление учётными записями доступно только администратору. Остальные сотрудники могут изменить свои имя, должность, фото и пароль в разделе «Настройки»."
      />
    );
  }

  const activeCount = users.filter((u) => u.isActive).length;
  const filtersActive = !!(q || role);

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    setEditing(u);
    setModalOpen(true);
  };

  const toggleActive = (u: User) => {
    const isSelf = u.id === me.id;
    if (isSelf) return;
    const ok = window.confirm(
      u.isActive
        ? `Деактивировать сотрудника «${u.name}»? Он не сможет войти в систему, а назначить его на новые задачи будет нельзя.`
        : `Активировать сотрудника «${u.name}»? Он снова сможет входить в систему.`,
    );
    if (!ok) return;
    const res = toggleUserActive(u.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(u.isActive ? `Сотрудник «${u.name}» деактивирован` : `Сотрудник «${u.name}» активирован`);
  };

  const subProjectCell = (u: User) => {
    if (u.role !== 'subcontractor') return <span className="text-graphite-400">—</span>;
    const name = projectName(u.projectId);
    if (!u.projectId || !name) {
      return <span className="text-xs font-medium text-amber-dark dark:text-amber-300">Объект не выбран</span>;
    }
    return (
      <Link
        to={`/projects/${u.projectId}`}
        className="inline-flex max-w-[240px] items-start gap-1.5 text-sm text-graphite hover:text-blueprint hover:underline dark:text-graphite-200 dark:hover:text-blueprint-300"
        title={`Открыть объект «${name}»`}
      >
        <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-dark dark:text-amber-300" />
        <span className="leading-snug">{name}</span>
      </Link>
    );
  };

  const toggleTitle = (u: User): string => {
    if (u.id === me.id) return 'Нельзя деактивировать собственную учётную запись';
    return u.isActive ? 'Деактивировать сотрудника' : 'Активировать сотрудника';
  };

  return (
    <div>
      <PageHeader
        title="Пользователи"
        subtitle={
          <>
            Учётные записи сотрудников и субподрядчиков. Всего: <span className="font-semibold">{users.length}</span> ·
            активных: <span className="font-semibold">{activeCount}</span> · деактивированных:{' '}
            <span className="font-semibold">{users.length - activeCount}</span>
          </>
        }
        actions={
          <button type="button" className="btn-primary" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Новый пользователь
          </button>
        }
      />

      {/* Права ролей */}
      <details className="card group mb-4 overflow-hidden">
        <summary className="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3 text-sm font-semibold transition hover:bg-blueprint-50 dark:hover:bg-graphite-700/20 [&::-webkit-details-marker]:hidden">
          <ShieldCheck className="h-4 w-4 shrink-0 text-teal-dark dark:text-teal-300" />
          <span className="flex-1">Права и видимость ролей</span>
          <span className="hidden text-xs font-normal text-graphite-500 dark:text-graphite-400 sm:inline">
            нажмите, чтобы раскрыть
          </span>
        </summary>
        <div className="grid gap-3 border-t border-line/70 p-4 dark:border-graphite-700/60 sm:grid-cols-2">
          {ALL_ROLES.map((r) => (
            <div
              key={r}
              className={`rounded-lg border px-3 py-2.5 ${
                r === 'subcontractor'
                  ? 'border-amber/40 bg-amber-light/40 dark:border-amber/30 dark:bg-amber/5'
                  : 'border-line/70 bg-white dark:border-graphite-700/60 dark:bg-night/40'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <RoleBadge role={r} />
                <span className="text-xs font-medium text-graphite-500 dark:text-graphite-400">{ROLE_LABELS[r]}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-graphite-600 dark:text-graphite-300">
                {ROLE_DESCRIPTIONS[r]}
              </p>
            </div>
          ))}
        </div>
      </details>

      {/* Фильтры */}
      <div className="card mb-4 p-3 sm:p-4">
        <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-graphite-400" />
            <input
              className="input pl-9"
              placeholder="Поиск по имени, e-mail, должности…"
              value={q}
              onChange={(e) => update('q', e.target.value)}
              aria-label="Поиск по пользователям"
            />
          </div>
          <select
            className="input"
            value={role}
            onChange={(e) => update('role', e.target.value)}
            aria-label="Фильтр по роли"
          >
            <option value="">Все роли ({users.length})</option>
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]} ({counts[r] ?? 0})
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
            <span className="md:hidden xl:inline">Сбросить</span>
          </button>
        </div>
        <p className="mt-3 text-xs text-graphite-500 dark:text-graphite-400">
          Показано <span className="font-semibold text-graphite dark:text-graphite-200">{filtered.length}</span> из{' '}
          {users.length} пользователей
          {role ? ` · ${ROLE_LABELS[role]}` : ''}
          {q.trim() ? ` · поиск: «${q.trim()}»` : ''}
        </p>
      </div>

      {users.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Users}
            title="Пользователей пока нет"
            text="Создайте первую учётную запись, чтобы сотрудники могли войти в систему."
            action={
              <button type="button" className="btn-primary" onClick={openCreate}>
                <Plus className="h-4 w-4" />
                Новый пользователь
              </button>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Search}
            title="По выбранным фильтрам пользователей нет"
            text="Попробуйте изменить запрос или роль, либо сбросьте фильтры."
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
          {/* ПК: таблица */}
          <div className="card hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px]">
                <thead className="border-b border-line bg-blueprint-100/60 dark:border-graphite-700 dark:bg-night/40">
                  <tr>
                    <th className="table-th">Сотрудник</th>
                    <th className="table-th">E-mail</th>
                    <th className="table-th">Роль</th>
                    <th className="table-th">Объект субподрядчика</th>
                    <th className="table-th">Статус</th>
                    <th className="table-th text-right">Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u) => {
                    const isSelf = u.id === me.id;
                    const isSub = u.role === 'subcontractor';
                    return (
                      <tr
                        key={u.id}
                        className={`border-b border-line/70 last:border-0 dark:border-graphite-700/60 ${
                          isSub ? 'bg-amber-light/20 dark:bg-amber/5' : ''
                        } ${u.isActive ? 'hover:bg-white dark:hover:bg-graphite-700/20' : 'bg-graphite-100/70 opacity-80 dark:bg-night/30'}`}
                      >
                        <td className="table-td">
                          <div className="flex items-center gap-2.5">
                            <Avatar user={u} size="md" />
                            <div className="min-w-0">
                              <p className="flex flex-wrap items-center gap-1.5 font-semibold leading-snug">
                                <span>{u.name}</span>
                                {isSelf && (
                                  <span className="badge bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200">
                                    это вы
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-graphite-500 dark:text-graphite-400">{u.position || '—'}</p>
                            </div>
                          </div>
                        </td>
                        <td className="table-td">
                          <a
                            href={`mailto:${u.email}`}
                            className="break-all text-sm text-graphite-600 hover:text-blueprint hover:underline dark:text-graphite-300 dark:hover:text-blueprint-300"
                          >
                            {u.email}
                          </a>
                        </td>
                        <td className="table-td">
                          <RoleBadge role={u.role} />
                          <span className="mt-1 block text-xs text-graphite-500 dark:text-graphite-400">
                            {ROLE_LABELS[u.role]}
                          </span>
                        </td>
                        <td className="table-td">{subProjectCell(u)}</td>
                        <td className="table-td">
                          <ActiveBadge active={u.isActive} />
                        </td>
                        <td className="table-td">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              className="btn-secondary whitespace-nowrap px-3 py-1.5 text-xs"
                              onClick={() => openEdit(u)}
                              title={`Редактировать пользователя «${u.name}»`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Изменить
                            </button>
                            <button
                              type="button"
                              className={`btn-secondary whitespace-nowrap px-3 py-1.5 text-xs ${
                                u.isActive
                                  ? 'text-amber-dark hover:border-amber/50 dark:text-amber-300'
                                  : 'text-teal-dark hover:border-teal/50 dark:text-teal-300'
                              }`}
                              onClick={() => toggleActive(u)}
                              disabled={isSelf}
                              title={toggleTitle(u)}
                            >
                              {u.isActive ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                              {u.isActive ? 'Деактивировать' : 'Активировать'}
                            </button>
                          </div>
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
            {filtered.map((u) => {
              const isSelf = u.id === me.id;
              const isSub = u.role === 'subcontractor';
              return (
                <article
                  key={u.id}
                  className={`card p-4 ${isSub ? 'border-amber/40 bg-amber-light/20 dark:bg-amber/5' : ''} ${
                    u.isActive ? '' : 'opacity-80'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Avatar user={u} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 font-semibold leading-tight">
                        <span>{u.name}</span>
                        {isSelf && (
                          <span className="badge bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200">
                            это вы
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">{u.position || '—'}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <RoleBadge role={u.role} />
                        <ActiveBadge active={u.isActive} />
                      </div>
                    </div>
                  </div>

                  <dl className="mt-3 space-y-2 border-t border-line/70 pt-3 text-sm dark:border-graphite-700/60">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <dt className="w-20 shrink-0 text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                        E-mail
                      </dt>
                      <dd className="min-w-0 flex-1">
                        <a href={`mailto:${u.email}`} className="break-all hover:text-blueprint hover:underline dark:hover:text-blueprint-300">
                          {u.email}
                        </a>
                      </dd>
                    </div>
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <dt className="w-20 shrink-0 text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                        Роль
                      </dt>
                      <dd className="min-w-0 flex-1 text-graphite-600 dark:text-graphite-300">{ROLE_LABELS[u.role]}</dd>
                    </div>
                    {isSub && (
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <dt className="w-20 shrink-0 text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                          Объект
                        </dt>
                        <dd className="min-w-0 flex-1">{subProjectCell(u)}</dd>
                      </div>
                    )}
                  </dl>

                  {isSelf && (
                    <p className="mt-3 rounded-lg bg-white px-3 py-2 text-xs text-graphite-500 dark:bg-night/50 dark:text-graphite-400">
                      Собственную учётную запись нельзя деактивировать или сменить ей роль.
                    </p>
                  )}

                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line/70 pt-3 dark:border-graphite-700/60">
                    <button
                      type="button"
                      className="btn-secondary px-3 text-xs"
                      onClick={() => openEdit(u)}
                      title={`Редактировать пользователя «${u.name}»`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Изменить
                    </button>
                    <button
                      type="button"
                      className={`btn-secondary px-3 text-xs ${
                        u.isActive
                          ? 'text-amber-dark hover:border-amber/50 dark:text-amber-300'
                          : 'text-teal-dark hover:border-teal/50 dark:text-teal-300'
                      }`}
                      onClick={() => toggleActive(u)}
                      disabled={isSelf}
                      title={toggleTitle(u)}
                    >
                      {u.isActive ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                      {u.isActive ? 'Деактивировать' : 'Активировать'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <p className="mt-4 rounded-xl border border-line bg-white/70 px-4 py-3 text-xs leading-relaxed text-graphite-500 dark:border-graphite-700 dark:bg-surface/70 dark:text-graphite-400">
        Список отсортирован: сначала активные сотрудники, затем по роли (администратор → ГИП → штат → удалёнка →
        субподряд) и по имени. Деактивированный сотрудник не может войти в систему; его задачи и история сохраняются.
        Субподрядчик привязывается к одному объекту и видит только свои задачи на нём — без бюджета и чужих задач.
      </p>

      <UserFormModal open={modalOpen} onClose={() => setModalOpen(false)} user={editing} />
    </div>
  );
}
