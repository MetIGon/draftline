import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Wallet } from 'lucide-react';
import type { BudgetItem, Project } from '../../types';
import { useAppStore, useCurrentUser } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { canManageBudget } from '../../lib/access';
import { budgetTotals, formatMoney, formatMoneyCompact, formatPercent, formatSignedMoney } from '../../lib/format';
import { EmptyState } from '../EmptyState';
import { ProgressBar } from '../ProgressBar';

function useBudgetItem(item: BudgetItem, projectId: string, editable: boolean) {
  const updateBudgetItem = useAppStore((s) => s.updateBudgetItem);
  const [plan, setPlan] = useState(String(item.plan));
  const [fact, setFact] = useState(String(item.fact));

  useEffect(() => {
    setPlan(String(item.plan));
    setFact(String(item.fact));
  }, [item.plan, item.fact]);

  const commit = () => {
    if (!editable) return;
    const p = Number(String(plan).replace(/\s/g, '').replace(',', '.'));
    const f = Number(String(fact).replace(/\s/g, '').replace(',', '.'));
    if (!Number.isFinite(p) || p < 0 || !Number.isFinite(f) || f < 0) {
      toast.error('Суммы должны быть неотрицательными числами');
      setPlan(String(item.plan));
      setFact(String(item.fact));
      return;
    }
    if (p === item.plan && f === item.fact) return;
    const res = updateBudgetItem(projectId, item.id, { plan: p, fact: f });
    if (!res.ok) {
      toast.error(res.error);
      setPlan(String(item.plan));
      setFact(String(item.fact));
    } else {
      toast.success(`Статья «${item.name}» обновлена`);
    }
  };

  return { plan, setPlan, fact, setFact, commit };
}

function DevLabel({ item }: { item: BudgetItem }) {
  const dev = item.fact - item.plan;
  const pct = item.plan > 0 ? (dev / item.plan) * 100 : item.fact > 0 ? 100 : 0;
  if (dev === 0) return <span className="text-xs text-graphite-500 dark:text-graphite-400">По плану</span>;
  if (dev > 0) {
    return (
      <span className="text-xs font-semibold text-amber-dark dark:text-amber-300">
        Перерасход {formatSignedMoney(dev)} ({formatPercent(pct)})
      </span>
    );
  }
  return (
    <span className="text-xs font-semibold text-teal-dark dark:text-teal-300">
      Экономия {formatSignedMoney(dev)} ({formatPercent(pct)})
    </span>
  );
}

function BudgetTableRow({
  item,
  projectId,
  editable,
  onRemove,
}: {
  item: BudgetItem;
  projectId: string;
  editable: boolean;
  onRemove: () => void;
}) {
  const { plan, setPlan, fact, setFact, commit } = useBudgetItem(item, projectId, editable);
  const dev = item.fact - item.plan;
  const pct = item.plan > 0 ? (item.fact / item.plan) * 100 : item.fact > 0 ? 100 : 0;

  return (
    <tr className="border-b border-line/70 last:border-0 dark:border-graphite-700/60">
      <td className="table-td font-medium">{item.name}</td>
      <td className="table-td w-40">
        {editable ? (
          <input
            className="input-inline"
            inputMode="numeric"
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            aria-label={`План статьи ${item.name}`}
          />
        ) : (
          formatMoney(item.plan)
        )}
      </td>
      <td className="table-td w-40">
        {editable ? (
          <input
            className="input-inline"
            inputMode="numeric"
            value={fact}
            onChange={(e) => setFact(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            aria-label={`Факт статьи ${item.name}`}
          />
        ) : (
          formatMoney(item.fact)
        )}
      </td>
      <td className="table-td whitespace-nowrap">
        <span
          className={`font-semibold ${
            dev > 0
              ? 'text-amber-dark dark:text-amber-300'
              : dev < 0
                ? 'text-teal-dark dark:text-teal-300'
                : 'text-graphite-500 dark:text-graphite-400'
          }`}
        >
          {dev === 0 ? '0 ₽' : formatSignedMoney(dev)}
        </span>
        <span className="block">
          <DevLabel item={item} />
        </span>
      </td>
      <td className="table-td w-44">
        <div className="flex items-center gap-2">
          <ProgressBar value={pct} tone={dev > 0 ? 'amber' : 'teal'} className="w-24" />
          <span className="text-xs tabular-nums text-graphite-500 dark:text-graphite-400">
            {item.plan > 0 || item.fact > 0 ? `${Math.round(pct)}%` : '—'}
          </span>
        </div>
      </td>
      {editable && (
        <td className="table-td w-12 text-right">
          <button
            type="button"
            onClick={onRemove}
            className="icon-btn text-graphite-400 hover:bg-amber-light hover:text-amber-dark dark:hover:bg-amber/15 dark:hover:text-amber-300"
            title="Удалить статью"
            aria-label={`Удалить статью ${item.name}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </td>
      )}
    </tr>
  );
}

function BudgetMobileCard({
  item,
  projectId,
  editable,
  onRemove,
}: {
  item: BudgetItem;
  projectId: string;
  editable: boolean;
  onRemove: () => void;
}) {
  const { plan, setPlan, fact, setFact, commit } = useBudgetItem(item, projectId, editable);
  const dev = item.fact - item.plan;
  const pct = item.plan > 0 ? (item.fact / item.plan) * 100 : item.fact > 0 ? 100 : 0;

  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold leading-snug">{item.name}</h3>
        {editable && (
          <button
            type="button"
            onClick={onRemove}
            className="icon-btn -mr-2 -mt-2 text-graphite-400 hover:bg-amber-light hover:text-amber-dark dark:hover:bg-amber/15 dark:hover:text-amber-300"
            aria-label={`Удалить статью ${item.name}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <span className="label">План, ₽</span>
          {editable ? (
            <input
              className="input-inline text-base"
              inputMode="numeric"
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              aria-label={`План статьи ${item.name}`}
            />
          ) : (
            <p className="font-semibold">{formatMoney(item.plan)}</p>
          )}
        </div>
        <div>
          <span className="label">Факт, ₽</span>
          {editable ? (
            <input
              className="input-inline text-base"
              inputMode="numeric"
              value={fact}
              onChange={(e) => setFact(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
              aria-label={`Факт статьи ${item.name}`}
            />
          ) : (
            <p className="font-semibold">{formatMoney(item.fact)}</p>
          )}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <ProgressBar value={pct} tone={dev > 0 ? 'amber' : 'teal'} className="flex-1" />
        <span className="text-xs tabular-nums text-graphite-500 dark:text-graphite-400">{Math.round(pct)}%</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <DevLabel item={item} />
        <span className="text-xs text-graphite-500 dark:text-graphite-400">Отклонение {formatSignedMoney(dev)}</span>
      </div>
    </div>
  );
}

export function BudgetView({ project }: { project: Project }) {
  const me = useCurrentUser();
  const addBudgetItem = useAppStore((s) => s.addBudgetItem);
  const removeBudgetItem = useAppStore((s) => s.removeBudgetItem);
  const editable = canManageBudget(me, project);

  const [name, setName] = useState('');
  const [plan, setPlan] = useState('');
  const [fact, setFact] = useState('');

  const totals = budgetTotals(project.budgetItems);
  const overrun = totals.deviation > 0;

  const remove = (item: BudgetItem) => {
    if (!window.confirm(`Удалить статью «${item.name}» из бюджета объекта?`)) return;
    const res = removeBudgetItem(project.id, item.id);
    if (!res.ok) toast.error(res.error);
    else toast.success('Статья удалена');
  };

  const add = (e: FormEvent) => {
    e.preventDefault();
    const p = Number(plan.replace(/\s/g, '').replace(',', '.')) || 0;
    const f = Number(fact.replace(/\s/g, '').replace(',', '.')) || 0;
    if (!p && !f && !name.trim()) return toast.error('Укажите название статьи');
    const res = addBudgetItem(project.id, name, p, f);
    if (!res.ok) return toast.error(res.error);
    toast.success('Статья добавлена');
    setName('');
    setPlan('');
    setFact('');
  };

  return (
    <div className="space-y-4">
      {/* Итоги */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">План</p>
          <p className="mt-1 font-display text-xl font-bold">{formatMoney(totals.plan)}</p>
          <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">{formatMoneyCompact(totals.plan)}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">Факт</p>
          <p className="mt-1 font-display text-xl font-bold">{formatMoney(totals.fact)}</p>
          <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">{formatMoneyCompact(totals.fact)}</p>
        </div>
        <div className={`card p-4 ${overrun ? 'border-amber/50' : ''}`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
            Отклонение факт − план
          </p>
          <p
            className={`mt-1 font-display text-xl font-bold ${
              overrun
                ? 'text-amber-dark dark:text-amber-300'
                : totals.deviation < 0
                  ? 'text-teal-dark dark:text-teal-300'
                  : ''
            }`}
          >
            {formatSignedMoney(totals.deviation)}
          </p>
          <p className="mt-0.5 text-xs text-graphite-500 dark:text-graphite-400">
            {overrun ? `Перерасход · ${formatPercent(totals.deviationPct)}` : totals.deviation < 0 ? `Экономия · ${formatPercent(totals.deviationPct)}` : 'По плану'}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">Освоение бюджета</p>
          <p className="mt-1 font-display text-xl font-bold">
            {totals.plan > 0 || totals.fact > 0 ? `${Math.round(totals.percent)}%` : '—'}
          </p>
          <ProgressBar value={totals.percent} tone={overrun ? 'amber' : 'teal'} className="mt-2" />
        </div>
      </div>

      {editable && (
        <p className="text-xs text-graphite-500 dark:text-graphite-400">
          Значения плана и факта можно менять прямо в таблице — изменение сохранится после ухода из поля. ГИП и
          администратор видят итог; субподрядчику раздел недоступен.
        </p>
      )}

      {project.budgetItems.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Wallet}
            title="Статьи бюджета не заполнены"
            text="Добавьте статьи: проектные работы, субподряд, согласования."
          />
        </div>
      ) : (
        <>
          {/* ПК: таблица */}
          <div className="card hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead className="border-b border-line bg-blueprint-100/60 dark:border-graphite-700 dark:bg-night/40">
                  <tr>
                    <th className="table-th">Статья</th>
                    <th className="table-th">План, ₽</th>
                    <th className="table-th">Факт, ₽</th>
                    <th className="table-th">Отклонение</th>
                    <th className="table-th">Освоение</th>
                    {editable && <th className="table-th" />}
                  </tr>
                </thead>
                <tbody>
                  {project.budgetItems.map((item) => (
                    <BudgetTableRow
                      key={item.id}
                      item={item}
                      projectId={project.id}
                      editable={editable}
                      onRemove={() => remove(item)}
                    />
                  ))}
                  <tr className="bg-white/70 font-semibold dark:bg-night/40">
                    <td className="table-td">Итого по объекту</td>
                    <td className="table-td">{formatMoney(totals.plan)}</td>
                    <td className="table-td">{formatMoney(totals.fact)}</td>
                    <td className={`table-td ${overrun ? 'text-amber-dark dark:text-amber-300' : totals.deviation < 0 ? 'text-teal-dark dark:text-teal-300' : ''}`}>
                      {formatSignedMoney(totals.deviation)}{' '}
                      <span className="text-xs font-normal">
                        ({formatPercent(totals.deviationPct)})
                      </span>
                    </td>
                    <td className="table-td" colSpan={editable ? 2 : 1}>
                      {totals.plan > 0 ? `${Math.round(totals.percent)}%` : '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Смартфон: карточки */}
          <div className="space-y-3 md:hidden">
            {project.budgetItems.map((item) => (
              <BudgetMobileCard
                key={item.id}
                item={item}
                projectId={project.id}
                editable={editable}
                onRemove={() => remove(item)}
              />
            ))}
            <div className="card bg-white p-4 dark:bg-night/60">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Итого по объекту</span>
                <span className={`font-display text-lg font-bold ${overrun ? 'text-amber-dark dark:text-amber-300' : ''}`}>
                  {formatSignedMoney(totals.deviation)}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
                <span>
                  <span className="block text-xs text-graphite-500 dark:text-graphite-400">План</span>
                  <span className="font-semibold">{formatMoney(totals.plan)}</span>
                </span>
                <span>
                  <span className="block text-xs text-graphite-500 dark:text-graphite-400">Факт</span>
                  <span className="font-semibold">{formatMoney(totals.fact)}</span>
                </span>
              </div>
            </div>
          </div>
        </>
      )}

      {editable && (
        <form onSubmit={add} className="card p-4">
          <h3 className="section-title mb-3">Добавить статью</h3>
          <div className="grid gap-3 sm:grid-cols-[1fr_160px_160px_auto] sm:items-end">
            <div>
              <label className="label" htmlFor="bi-name">
                Название статьи
              </label>
              <input
                id="bi-name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Например: Авторский надзор"
              />
            </div>
            <div>
              <label className="label" htmlFor="bi-plan">
                План, ₽
              </label>
              <input
                id="bi-plan"
                className="input"
                inputMode="numeric"
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
                placeholder="0"
              />
            </div>
            <div>
              <label className="label" htmlFor="bi-fact">
                Факт, ₽
              </label>
              <input
                id="bi-fact"
                className="input"
                inputMode="numeric"
                value={fact}
                onChange={(e) => setFact(e.target.value)}
                placeholder="0"
              />
            </div>
            <button type="submit" className="btn-primary">
              <Plus className="h-4 w-4" />
              Добавить
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
