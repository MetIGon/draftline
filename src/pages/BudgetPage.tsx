import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Wallet } from 'lucide-react';
import type { Project } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { canSeeBudget, visibleProjects } from '../lib/access';
import { budgetTotals, formatMoney, formatMoneyCompact, formatPercent, formatSignedMoney } from '../lib/format';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { NoAccess } from '../components/NoAccess';
import { ProgressBar } from '../components/ProgressBar';
import { ProjectStatusBadge } from '../components/Badge';

const STATUS_RANK: Record<Project['status'], number> = {
  active: 0,
  paused: 1,
  planned: 2,
  delivered: 3,
  archived: 4,
};

function devTone(dev: number): string {
  if (dev > 0) return 'text-amber-dark dark:text-amber-300';
  if (dev < 0) return 'text-teal-dark dark:text-teal-300';
  return 'text-graphite-500 dark:text-graphite-400';
}

export function BudgetPage() {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const tasks = useAppStore((s) => s.tasks);

  const state = useMemo(() => ({ users, projects, tasks }), [users, projects, tasks]);
  const vProjects = useMemo(() => visibleProjects(state, me), [state, me]);

  const rows = useMemo(
    () =>
      [...vProjects]
        .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.name.localeCompare(b.name, 'ru'))
        .map((project) => ({ project, totals: budgetTotals(project.budgetItems) })),
    [vProjects],
  );

  if (!me) return null;

  if (!canSeeBudget(me)) {
    return (
      <NoAccess
        title="Бюджет"
        text="Раздел «Бюджет» доступен только администратору и ГИПам объектов. Субподрядчики и штатные проектировщики бюджет не видят."
      />
    );
  }

  const overall = budgetTotals(rows.flatMap((r) => r.project.budgetItems));
  const overrun = overall.deviation > 0;
  const overrunCount = rows.filter((r) => r.totals.deviation > 0).length;

  return (
    <div>
      <PageHeader
        title="Бюджет"
        subtitle={
          <>
            {me.role === 'admin'
              ? 'Бюджет всех объектов: план, факт и отклонение по статьям.'
              : 'Бюджет ваших объектов: план, факт и отклонение по статьям.'}{' '}
            Доступно объектов: <span className="font-semibold">{rows.length}</span>
          </>
        }
      />

      {/* Итоги по доступным объектам */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
            План по всем объектам
          </p>
          <p className="mt-1 font-display text-xl font-bold sm:text-2xl">{formatMoney(overall.plan)}</p>
          <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">{formatMoneyCompact(overall.plan)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
            Факт по всем объектам
          </p>
          <p className="mt-1 font-display text-xl font-bold sm:text-2xl">{formatMoney(overall.fact)}</p>
          <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">{formatMoneyCompact(overall.fact)}</p>
        </div>
        <div className={`card p-4 ${overrun ? 'border-amber/50' : ''}`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
            Отклонение факт − план
          </p>
          <p className={`mt-1 font-display text-xl font-bold sm:text-2xl ${devTone(overall.deviation)}`}>
            {formatSignedMoney(overall.deviation)}
          </p>
          <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">
            {overrun
              ? `Перерасход · ${formatPercent(overall.deviationPct)}`
              : overall.deviation < 0
                ? `Экономия · ${formatPercent(overall.deviationPct)}`
                : 'По плану'}
            {overrunCount > 0 ? ` · объектов с перерасходом: ${overrunCount}` : ''}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
            Освоение бюджета
          </p>
          <p className="mt-1 font-display text-xl font-bold sm:text-2xl">
            {overall.plan > 0 || overall.fact > 0 ? `${Math.round(overall.percent)}%` : '—'}
          </p>
          <ProgressBar value={overall.percent} tone={overrun ? 'amber' : 'teal'} className="mt-2" />
        </div>
      </div>

      <p className="mt-3 text-xs text-graphite-500 dark:text-graphite-400">
        План/факт ведётся по статьям «Проектные работы», «Субподряд», «Согласования» и другим статьям объекта. Изменять
        суммы можно в карточке объекта на вкладке «Бюджет». Субподрядчики и штатные проектировщики раздел не видят.
      </p>

      {rows.length === 0 ? (
        <div className="card mt-4">
          <EmptyState
            icon={Wallet}
            title="Нет доступных объектов для бюджета"
            text={
              me.role === 'admin'
                ? 'В системе пока нет объектов. Создайте первый объект в разделе «Объекты» — статьи бюджета появятся автоматически.'
                : 'У вас пока нет объектов, где вы — ГИП. Создайте объект в разделе «Объекты», чтобы вести план/факт бюджета.'
            }
            action={
              <Link to="/projects" className="btn-primary">
                К объектам
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {/* ПК: таблица */}
          <div className="card mt-4 hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px]">
                <thead className="border-b border-line bg-blueprint-100/60 dark:border-graphite-700 dark:bg-night/40">
                  <tr>
                    <th className="table-th">Объект</th>
                    <th className="table-th">Статус</th>
                    <th className="table-th text-right">План, ₽</th>
                    <th className="table-th text-right">Факт, ₽</th>
                    <th className="table-th">Отклонение</th>
                    <th className="table-th">Освоение</th>
                    <th className="table-th" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ project: p, totals: b }) => {
                    const over = b.deviation > 0;
                    return (
                      <tr
                        key={p.id}
                        className="border-b border-line/70 last:border-0 hover:bg-white dark:border-graphite-700/60 dark:hover:bg-graphite-700/20"
                      >
                        <td className="table-td max-w-[280px]">
                          <Link
                            to={`/projects/${p.id}?tab=budget`}
                            className="font-semibold leading-snug hover:text-blueprint dark:hover:text-blueprint-300"
                          >
                            {p.name}
                          </Link>
                          <span className="block text-xs text-graphite-500 dark:text-graphite-400">
                            {p.type} · статей: {p.budgetItems.length}
                          </span>
                        </td>
                        <td className="table-td">
                          <ProjectStatusBadge status={p.status} />
                        </td>
                        <td className="table-td whitespace-nowrap text-right font-medium">{formatMoney(b.plan)}</td>
                        <td className="table-td whitespace-nowrap text-right font-medium">{formatMoney(b.fact)}</td>
                        <td className="table-td whitespace-nowrap">
                          <span className={`font-semibold ${devTone(b.deviation)}`}>
                            {b.deviation === 0 ? '0 ₽' : formatSignedMoney(b.deviation)}
                          </span>
                          <span className="block text-xs text-graphite-500 dark:text-graphite-400">
                            {b.deviation === 0
                              ? 'По плану'
                              : b.deviation > 0
                                ? `Перерасход · ${formatPercent(b.deviationPct)}`
                                : `Экономия · ${formatPercent(b.deviationPct)}`}
                          </span>
                        </td>
                        <td className="table-td w-44">
                          <div className="flex items-center gap-2">
                            <ProgressBar value={b.percent} tone={over ? 'amber' : 'teal'} className="w-24" />
                            <span className="text-xs tabular-nums text-graphite-500 dark:text-graphite-400">
                              {b.plan > 0 || b.fact > 0 ? `${Math.round(b.percent)}%` : '—'}
                            </span>
                          </div>
                        </td>
                        <td className="table-td text-right">
                          <Link
                            to={`/projects/${p.id}?tab=budget`}
                            className="link inline-flex items-center gap-1 whitespace-nowrap text-xs"
                            title={`Открыть бюджет объекта «${p.name}»`}
                          >
                            Детали
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="bg-white/70 font-semibold dark:bg-night/40">
                    <td className="table-td" colSpan={2}>
                      Итого по доступным объектам
                    </td>
                    <td className="table-td whitespace-nowrap text-right">{formatMoney(overall.plan)}</td>
                    <td className="table-td whitespace-nowrap text-right">{formatMoney(overall.fact)}</td>
                    <td className="table-td whitespace-nowrap">
                      <span className={devTone(overall.deviation)}>
                        {overall.deviation === 0 ? '0 ₽' : formatSignedMoney(overall.deviation)}
                      </span>{' '}
                      <span className="text-xs font-normal text-graphite-500 dark:text-graphite-400">
                        ({formatPercent(overall.deviationPct)})
                      </span>
                    </td>
                    <td className="table-td" colSpan={2}>
                      {overall.plan > 0 || overall.fact > 0 ? `${Math.round(overall.percent)}%` : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Смартфон и планшет: карточки */}
          <div className="mt-4 space-y-3 lg:hidden">
            {rows.map(({ project: p, totals: b }) => {
              const over = b.deviation > 0;
              return (
                <article key={p.id} className="card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/projects/${p.id}?tab=budget`}
                        className="font-semibold leading-snug hover:text-blueprint dark:hover:text-blueprint-300"
                      >
                        {p.name}
                      </Link>
                      <p className="text-xs text-graphite-500 dark:text-graphite-400">
                        {p.type} · статей: {p.budgetItems.length}
                      </p>
                    </div>
                    <ProjectStatusBadge status={p.status} />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                        План
                      </span>
                      <p className="font-semibold">{formatMoney(b.plan)}</p>
                    </div>
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                        Факт
                      </span>
                      <p className="font-semibold">{formatMoney(b.fact)}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span className={`text-sm font-semibold ${devTone(b.deviation)}`}>
                      {b.deviation === 0 ? '0 ₽ · по плану' : `${formatSignedMoney(b.deviation)} · ${formatPercent(b.deviationPct)}`}
                    </span>
                    <span className="text-xs text-graphite-500 dark:text-graphite-400">
                      {b.deviation === 0 ? '' : b.deviation > 0 ? 'перерасход' : 'экономия'}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <ProgressBar value={b.percent} tone={over ? 'amber' : 'teal'} className="flex-1" />
                    <span className="text-xs tabular-nums text-graphite-500 dark:text-graphite-400">
                      {b.plan > 0 || b.fact > 0 ? `${Math.round(b.percent)}%` : '—'}
                    </span>
                  </div>

                  <Link to={`/projects/${p.id}?tab=budget`} className="btn-secondary mt-3 w-full">
                    Открыть бюджет объекта
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </article>
              );
            })}

            <div className="card bg-white p-4 dark:bg-night/60">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">Итого по доступным объектам</span>
                <span className={`font-display text-lg font-bold ${devTone(overall.deviation)}`}>
                  {overall.deviation === 0 ? '0 ₽' : formatSignedMoney(overall.deviation)}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                <span>
                  <span className="block text-xs text-graphite-500 dark:text-graphite-400">План</span>
                  <span className="font-semibold">{formatMoney(overall.plan)}</span>
                </span>
                <span>
                  <span className="block text-xs text-graphite-500 dark:text-graphite-400">Факт</span>
                  <span className="font-semibold">{formatMoney(overall.fact)}</span>
                </span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <ProgressBar value={overall.percent} tone={overrun ? 'amber' : 'teal'} className="flex-1" />
                <span className="text-xs tabular-nums text-graphite-500 dark:text-graphite-400">
                  {overall.plan > 0 || overall.fact > 0 ? `${Math.round(overall.percent)}%` : '—'}
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
