import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  History,
  ListTodo,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { Task } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { canSeeBudget, visibleProjects, visibleTasks } from '../lib/access';
import { addDays, formatDate, formatDateTime, timeAgo, todayISO } from '../lib/dates';
import { budgetTotals, deviationShort, formatMoneyCompact, formatSignedMoney, formatPercent, taskTiming } from '../lib/format';
import { latestHistoryFor, projectSchedule, userLoad, WEEK_CAPACITY_HOURS } from '../lib/selectors';
import { ROLE_DESCRIPTIONS } from '../lib/labels';
import { PageHeader } from '../components/PageHeader';
import { Avatar } from '../components/Avatar';
import { OverdueBadge, PriorityBadge, ProjectStageBadge, RoleBadge, StageBadge, StatusBadge } from '../components/Badge';
import { ProgressBar } from '../components/ProgressBar';
import { EmptyState } from '../components/EmptyState';

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'default',
  to,
}: {
  label: string;
  value: string | number;
  hint: string;
  icon: typeof Building2;
  tone?: 'default' | 'amber' | 'teal';
  to?: string;
}) {
  const iconCls =
    tone === 'amber'
      ? 'bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300'
      : tone === 'teal'
        ? 'bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300'
        : 'bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200';
  const inner = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">{label}</p>
        <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconCls}`}>
          <Icon className="h-4.5 w-4.5 h-[18px] w-[18px]" />
        </span>
      </div>
      <p className="mt-1 font-display text-2xl font-bold leading-tight sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">{hint}</p>
    </>
  );
  return to ? (
    <Link to={to} className="card block p-4 transition hover:shadow-md">
      {inner}
    </Link>
  ) : (
    <div className="card p-4">{inner}</div>
  );
}

function DeadlineRow({ task }: { task: Task }) {
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const assignee = users.find((u) => u.id === task.assigneeId);
  const project = projects.find((p) => p.id === task.projectId);
  return (
    <li className="flex items-start gap-3 py-2.5">
      <div className="w-12 shrink-0 rounded-lg bg-blueprint-light px-1 py-1 text-center dark:bg-blueprint/50">
        <span className="block font-display text-base font-bold leading-none text-blueprint dark:text-blueprint-200">
          {task.duePlan.slice(8, 10)}
        </span>
        <span className="mt-0.5 block text-xs font-semibold uppercase text-blueprint/70 dark:text-blueprint-300/80">
          {formatDate(task.duePlan).slice(3, 5)}.{formatDate(task.duePlan).slice(8, 10)}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <Link
          to={`/tasks/${task.id}`}
          className="block text-sm font-semibold leading-snug hover:text-blueprint dark:hover:text-blueprint-300"
        >
          <span className="mr-1.5 font-mono text-xs font-semibold text-graphite-500 dark:text-graphite-400">
            {task.code}
          </span>
          {task.title}
        </Link>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-graphite-500 dark:text-graphite-400">
          <span className="truncate">{project?.name}</span>
          <span className="inline-flex items-center gap-1">
            <Avatar user={assignee} size="xs" className="!h-4 !w-4 !text-[8px]" />
            {assignee?.name}
          </span>
        </p>
      </div>
      <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
        <PriorityBadge priority={task.priority} />
        <span className="text-xs text-graphite-400">план {formatDate(task.duePlan)}</span>
      </div>
    </li>
  );
}

export function DashboardPage() {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);
  const history = useAppStore((s) => s.history);
  if (!me) return null;

  const today = todayISO();
  const state = { users, projects, tasks };
  const vProjects = visibleProjects(state, me);
  const vTasks = visibleTasks(state, me);
  const vTaskIds = new Set(vTasks.map((t) => t.id));
  const vProjectIds = new Set(vProjects.map((p) => p.id));

  const activeProjects = vProjects.filter((p) => p.status === 'active');
  const upcoming = vTasks
    .filter((t) => t.status !== 'done' && t.duePlan >= today && t.duePlan <= addDays(today, 7))
    .sort((a, b) => a.duePlan.localeCompare(b.duePlan) || a.code.localeCompare(b.code));
  const overdue = vTasks
    .filter((t) => taskTiming(t, today).overdue)
    .sort((a, b) => a.duePlan.localeCompare(b.duePlan));
  const load = userLoad(tasks, me.id, today);
  const myOpen = vTasks.filter((t) => t.assigneeId === me.id && t.status !== 'done');
  const updates = latestHistoryFor(history, vProjectIds, vTaskIds, 8);

  const showPlanFact = canSeeBudget(me);
  const statusRank: Record<string, number> = { active: 0, paused: 1, planned: 2, delivered: 3, archived: 4 };
  const summaryProjects = [...vProjects].sort((a, b) => statusRank[a.status] - statusRank[b.status]);

  const dateLabel = new Date().toLocaleDateString('ru-RU', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const firstName = me.name.split(' ')[0] ?? me.name;

  const subtitleByRole: Record<string, string> = {
    admin: 'Сводка по всем объектам: сроки, просрочки, бюджет план/факт.',
    gip: 'Сводка по вашим объектам: план/факт сроков и бюджета, загрузка команды.',
    staff: 'Ваши задачи по всем объектам и доступные вам объекты.',
    remote: 'Только назначенные вам задачи.',
    subcontractor: 'Только ваши задачи на вашем объекте. Бюджеты и чужие задачи скрыты.',
  };

  return (
    <div>
      <PageHeader
        title={`Здравствуйте, ${firstName}!`}
        subtitle={
          <div className="flex flex-col gap-1.5">
            <span className="flex flex-wrap items-center gap-2">
              <RoleBadge role={me.role} />
              <span className="first-letter:uppercase">{dateLabel}</span>
            </span>
            <span>{subtitleByRole[me.role]}</span>
          </div>
        }
      />

      {me.role === 'subcontractor' && (
        <div className="mb-4 rounded-xl border border-amber/40 bg-amber-light/70 px-4 py-3 text-sm leading-relaxed text-amber-dark dark:bg-amber/10 dark:text-amber-200">
          <span className="font-semibold">Ограниченный доступ субподрядчика.</span> {ROLE_DESCRIPTIONS.subcontractor}
        </div>
      )}

      {/* Плитки сводки */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Активные объекты"
          value={activeProjects.length}
          hint={`Всего доступно объектов: ${vProjects.length}`}
          icon={Building2}
          to="/projects"
        />
        <StatCard
          label="Ближайшие дедлайны"
          value={upcoming.length}
          hint="Незакрытые этапы со сроком в течение 7 дней"
          icon={CalendarClock}
          tone="teal"
          to="/schedule"
        />
        <StatCard
          label="Просроченные этапы"
          value={overdue.length}
          hint={overdue.length > 0 ? 'Требуют внимания: срок плана прошёл' : 'Просрочек по доступным задачам нет'}
          icon={AlertTriangle}
          tone={overdue.length > 0 ? 'amber' : 'default'}
          to="/tasks?overdue=1"
        />
        <StatCard
          label="Моя загрузка на неделю"
          value={`${load.weekHours} ч`}
          hint={`Задач: ${load.weekCount} · норма ${WEEK_CAPACITY_HOURS} ч · активных: ${load.active}`}
          icon={Clock}
          tone={load.weekHours > WEEK_CAPACITY_HOURS || load.overdue > 0 ? 'amber' : 'teal'}
          to="/tasks"
        />
      </div>

      {/* Сводка план/факт для ГИПа и администратора */}
      {showPlanFact && (
        <section className="mt-6">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="heading-2">{me.role === 'admin' ? 'План/факт по объектам' : 'Мои объекты: план/факт'}</h2>
              <p className="text-sm text-graphite-500 dark:text-graphite-400">
                Отклонения по срокам сдачи и бюджету: факт − план.
              </p>
            </div>
            <Link to="/budget" className="btn-secondary hidden sm:inline-flex">
              <Wallet className="h-4 w-4" />
              Бюджет
            </Link>
          </div>

          {summaryProjects.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={Building2}
                title="Объектов пока нет"
                text="Создайте первый объект в разделе «Объекты» — он появится в сводке."
                action={
                  <Link to="/projects" className="btn-primary">
                    К объектам
                  </Link>
                }
              />
            </div>
          ) : (
            <>
              <div className="card hidden overflow-hidden lg:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px]">
                    <thead className="border-b border-line bg-blueprint-100/60 dark:border-graphite-700 dark:bg-night/40">
                      <tr>
                        <th className="table-th">Объект</th>
                        <th className="table-th">Стадия</th>
                        <th className="table-th">План сдачи</th>
                        <th className="table-th">Факт / отклонение по срокам</th>
                        <th className="table-th">Бюджет план</th>
                        <th className="table-th">Бюджет факт</th>
                        <th className="table-th">Отклонение бюджета</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summaryProjects.map((p) => {
                        const s = projectSchedule(p, tasks, today);
                        const b = budgetTotals(p.budgetItems);
                        return (
                          <tr
                            key={p.id}
                            className="border-b border-line/70 last:border-0 hover:bg-white dark:border-graphite-700/60 dark:hover:bg-graphite-700/20"
                          >
                            <td className="table-td">
                              <Link
                                to={`/projects/${p.id}`}
                                className="font-semibold hover:text-blueprint dark:hover:text-blueprint-300"
                              >
                                {p.name}
                              </Link>
                              <span className="block text-xs text-graphite-500 dark:text-graphite-400">{p.type}</span>
                            </td>
                            <td className="table-td">
                              <ProjectStageBadge stage={p.stage} />
                            </td>
                            <td className="table-td whitespace-nowrap font-medium">{formatDate(p.planEndDate)}</td>
                            <td className="table-td whitespace-nowrap">
                              <span className="font-medium">{s.factDate ? formatDate(s.factDate) : '—'}</span>
                              <span
                                className={`block text-xs ${
                                  s.tone === 'bad'
                                    ? 'font-medium text-amber-dark dark:text-amber-300'
                                    : s.tone === 'good'
                                      ? 'text-teal-dark dark:text-teal-300'
                                      : 'text-graphite-500 dark:text-graphite-400'
                                }`}
                              >
                                {s.text}
                              </span>
                            </td>
                            <td className="table-td whitespace-nowrap">{formatMoneyCompact(b.plan)}</td>
                            <td className="table-td whitespace-nowrap">{formatMoneyCompact(b.fact)}</td>
                            <td className="table-td whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
                                  b.deviation > 0
                                    ? 'text-amber-dark dark:text-amber-300'
                                    : 'text-teal-dark dark:text-teal-300'
                                }`}
                              >
                                {b.deviation > 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                                {formatSignedMoney(b.deviation)}
                              </span>
                              <span className="block text-xs text-graphite-500 dark:text-graphite-400">
                                {formatPercent(b.deviationPct)} · освоено {b.plan > 0 ? `${Math.round(b.percent)}%` : '—'}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
                {summaryProjects.map((p) => {
                  const s = projectSchedule(p, tasks, today);
                  const b = budgetTotals(p.budgetItems);
                  return (
                    <Link key={p.id} to={`/projects/${p.id}`} className="card block p-4 transition hover:shadow-md">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold leading-snug">{p.name}</p>
                          <p className="text-xs text-graphite-500 dark:text-graphite-400">{p.type}</p>
                        </div>
                        <ProjectStageBadge stage={p.stage} />
                      </div>
                      <div className="mt-3 space-y-1.5 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-graphite-500 dark:text-graphite-400">Сроки</span>
                          <span className="text-right">
                            <span className="font-medium">{formatDate(p.planEndDate)}</span>
                            {s.factDate ? ` → ${formatDate(s.factDate)}` : ''}
                            <span
                              className={`block text-xs ${
                                s.tone === 'bad'
                                  ? 'font-medium text-amber-dark dark:text-amber-300'
                                  : s.tone === 'good'
                                    ? 'text-teal-dark dark:text-teal-300'
                                    : 'text-graphite-500 dark:text-graphite-400'
                              }`}
                            >
                              {s.text}
                            </span>
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-graphite-500 dark:text-graphite-400">Бюджет</span>
                          <span className="text-right">
                            <span className="font-medium">
                              {formatMoneyCompact(b.plan)} / {formatMoneyCompact(b.fact)}
                            </span>
                            <span
                              className={`block text-xs font-medium ${
                                b.deviation > 0 ? 'text-amber-dark dark:text-amber-300' : 'text-teal-dark dark:text-teal-300'
                              }`}
                            >
                              {formatSignedMoney(b.deviation)} ({formatPercent(b.deviationPct)})
                            </span>
                          </span>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <ProgressBar value={s.progress} tone={s.overdue > 0 ? 'amber' : 'teal'} className="flex-1" />
                          <span className="text-xs font-semibold">{s.progress}%</span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {/* Ближайшие дедлайны */}
        <section className="card p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="section-title flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-teal" />
              Ближайшие дедлайны
            </h2>
            <span className="badge bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300">{upcoming.length}</span>
          </div>
          {upcoming.length === 0 ? (
            <p className="py-4 text-sm text-graphite-500 dark:text-graphite-400">
              На ближайшие 7 дней незакрытых этапов со сроком нет.
            </p>
          ) : (
            <ul className="divide-y divide-line/70 dark:divide-graphite-700/60">
              {upcoming.slice(0, 6).map((t) => (
                <DeadlineRow key={t.id} task={t} />
              ))}
            </ul>
          )}
          <Link to="/schedule" className="link mt-3 inline-flex items-center gap-1 text-sm">
            Открыть график работ <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        {/* Просроченные этапы */}
        <section className="card p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="section-title flex items-center gap-2">
              <AlertTriangle className={`h-5 w-5 ${overdue.length > 0 ? 'text-amber' : 'text-graphite-400'}`} />
              Просроченные этапы
            </h2>
            <span
              className={`badge ${
                overdue.length > 0
                  ? 'bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300'
                  : 'bg-graphite-100 text-graphite-500 dark:bg-graphite-700 dark:text-graphite-300'
              }`}
            >
              {overdue.length}
            </span>
          </div>
          {overdue.length === 0 ? (
            <p className="flex items-center gap-2 py-4 text-sm text-graphite-500 dark:text-graphite-400">
              <CheckCircle2 className="h-4 w-4 text-teal" />
              Просроченных этапов нет — график под контролем.
            </p>
          ) : (
            <ul className="divide-y divide-line/70 dark:divide-graphite-700/60">
              {overdue.slice(0, 6).map((t) => {
                const timing = taskTiming(t, today);
                const assignee = users.find((u) => u.id === t.assigneeId);
                const project = projects.find((p) => p.id === t.projectId);
                const dev = deviationShort(t, today);
                return (
                  <li key={t.id} className="flex items-start gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/tasks/${t.id}`}
                        className="block text-sm font-semibold leading-snug hover:text-blueprint dark:hover:text-blueprint-300"
                      >
                        <span className="mr-1.5 font-mono text-xs font-semibold text-graphite-500 dark:text-graphite-400">
                          {t.code}
                        </span>
                        {t.title}
                      </Link>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-graphite-500 dark:text-graphite-400">
                        <span className="truncate">{project?.name}</span>
                        <span className="inline-flex items-center gap-1">
                          <Avatar user={assignee} size="xs" className="!h-4 !w-4 !text-[8px]" />
                          {assignee?.name}
                        </span>
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <OverdueBadge days={timing.overdueDays} />
                        <span className="text-xs text-graphite-500 dark:text-graphite-400">{dev.text}</span>
                      </div>
                    </div>
                    <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                      <StageBadge stage={t.stage} />
                      <StatusBadge status={t.status} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <Link to="/tasks?overdue=1" className="link mt-3 inline-flex items-center gap-1 text-sm">
            Все просроченные задачи <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        {/* Моя загрузка на неделю */}
        <section className="card p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="section-title flex items-center gap-2">
              <Clock className="h-5 w-5 text-blueprint dark:text-blueprint-300" />
              Моя загрузка на неделю
            </h2>
            <Link to="/tasks" className="link text-sm">
              Мои задачи
            </Link>
          </div>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="font-display text-3xl font-bold leading-none">{load.weekHours} ч</p>
              <p className="mt-1 text-sm text-graphite-500 dark:text-graphite-400">
                {load.weekCount} задач(и) со сроком на неделе · норма {WEEK_CAPACITY_HOURS} ч
              </p>
            </div>
            <div className="text-right text-xs">
              <p>
                Активных: <span className="font-semibold">{load.active}</span>
              </p>
              <p className={load.overdue > 0 ? 'font-semibold text-amber-dark dark:text-amber-300' : 'text-graphite-500 dark:text-graphite-400'}>
                Просрочено: {load.overdue}
              </p>
            </div>
          </div>
          <ProgressBar
            value={(load.weekHours / WEEK_CAPACITY_HOURS) * 100}
            tone={load.weekHours > WEEK_CAPACITY_HOURS || load.overdue > 0 ? 'amber' : 'teal'}
            className="mt-3"
          />
          {load.weekTasks.length === 0 ? (
            <p className="mt-3 text-sm text-graphite-500 dark:text-graphite-400">
              На ближайшие 7 дней задач со сроком нет. Загляните в «Мои задачи», чтобы взять этап в работу.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {load.weekTasks.slice(0, 5).map((t) => {
                const timing = taskTiming(t, today);
                return (
                  <li key={t.id} className="flex items-center gap-2 text-sm">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${timing.overdue ? 'bg-amber' : 'bg-teal'}`}
                      title={timing.overdue ? 'Просрочено' : 'В срок'}
                    />
                    <Link to={`/tasks/${t.id}`} className="min-w-0 flex-1 truncate hover:underline">
                      <span className="mr-1.5 font-mono text-xs text-graphite-500 dark:text-graphite-400">{t.code}</span>
                      {t.title}
                    </Link>
                    <span className="shrink-0 text-xs text-graphite-500 dark:text-graphite-400">
                      {formatDate(t.duePlan)} · {t.hours} ч
                    </span>
                  </li>
                );
              })}
              {load.weekTasks.length > 5 && (
                <li className="text-xs text-graphite-500 dark:text-graphite-400">и ещё {load.weekTasks.length - 5} задач(и)…</li>
              )}
            </ul>
          )}
          {myOpen.length === 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-teal-dark dark:text-teal-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Назначенных вам открытых задач нет.
            </p>
          )}
        </section>

        {/* Последние обновления */}
        <section className="card p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="section-title flex items-center gap-2">
              <History className="h-5 w-5 text-blueprint dark:text-blueprint-300" />
              Последние обновления
            </h2>
          </div>
          {updates.length === 0 ? (
            <p className="py-4 text-sm text-graphite-500 dark:text-graphite-400">Изменений пока не было.</p>
          ) : (
            <ul className="divide-y divide-line/70 dark:divide-graphite-700/60">
              {updates.map((h) => {
                const actor = users.find((u) => u.id === h.actorId);
                const task = h.taskId ? tasks.find((t) => t.id === h.taskId) : null;
                const project = projects.find((p) => p.id === h.projectId);
                const to = h.entity === 'task' && h.taskId ? `/tasks/${h.taskId}` : `/projects/${h.projectId}`;
                return (
                  <li key={h.id} className="flex items-start gap-2.5 py-2.5">
                    <Avatar user={actor} size="xs" className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <Link to={to} className="block text-sm leading-snug hover:underline">
                        <span className="font-semibold">{actor?.name ?? 'Система'}</span>{' '}
                        <span className="text-graphite-600 dark:text-graphite-300">{h.action}</span>
                      </Link>
                      <p className="mt-0.5 text-xs text-graphite-400 dark:text-graphite-500" title={formatDateTime(h.createdAt)}>
                        {project?.name}
                        {task ? ` · ${task.code}` : ''} · {timeAgo(h.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {(me.role === 'staff' || me.role === 'remote' || me.role === 'subcontractor') && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-white/70 px-4 py-3 text-xs leading-relaxed text-graphite-500 dark:border-graphite-700 dark:bg-surface/70 dark:text-graphite-400">
          <ListTodo className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {me.role === 'remote'
              ? 'Удалённый исполнитель видит только назначенные ему задачи. Доступ к объекту ограничен списком этих задач.'
              : me.role === 'subcontractor'
                ? 'Субподрядчик видит только задачи своего объекта, назначенные ему. Бюджет и чужие задачи недоступны.'
                : 'Штатный проектировщик видит свои задачи по всем объектам, а также задачи объектов, в которых участвует.'}
          </span>
        </div>
      )}
    </div>
  );
}
