import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Info } from 'lucide-react';
import type { Project, ProjectStage, ProjectStatus } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { toast } from '../store/useToast';
import { addDays, todayISO } from '../lib/dates';
import {
  PROJECT_STAGES,
  PROJECT_STAGE_FULL,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  PROJECT_TYPES,
} from '../lib/labels';
import { Avatar } from './Avatar';
import { Modal } from './Modal';
import { RoleBadge } from './Badge';

export function ProjectFormModal({
  open,
  onClose,
  project,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  project?: Project | null;
  onSaved?: (id: string) => void;
}) {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const createProject = useAppStore((s) => s.createProject);
  const updateProject = useAppStore((s) => s.updateProject);

  const isEdit = !!project;
  const isAdmin = me?.role === 'admin';

  const [name, setName] = useState('');
  const [type, setType] = useState(PROJECT_TYPES[0]);
  const [description, setDescription] = useState('');
  const [gipId, setGipId] = useState('');
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [startDate, setStartDate] = useState(todayISO());
  const [planEndDate, setPlanEndDate] = useState(addDays(todayISO(), 60));
  const [stage, setStage] = useState<ProjectStage>('P');
  const [status, setStatus] = useState<ProjectStatus>('planned');
  const [factEndDate, setFactEndDate] = useState('');
  const [budgetPlan, setBudgetPlan] = useState('0');

  const gipUsers = useMemo(() => users.filter((u) => u.role === 'gip' && (u.isActive || u.id === project?.gipId)), [users, project]);

  const participantCandidates = useMemo(
    () =>
      users.filter(
        (u) =>
          u.role !== 'admin' &&
          u.role !== 'gip' &&
          u.role !== 'subcontractor' &&
          (u.isActive || !!project?.participantIds.includes(u.id)),
      ),
    [users, project],
  );

  const tiedSubcontractors = useMemo(
    () => (project ? users.filter((u) => u.role === 'subcontractor' && u.projectId === project.id) : []),
    [users, project],
  );

  useEffect(() => {
    if (!open) return;
    if (project) {
      setName(project.name);
      setType(project.type);
      setDescription(project.description);
      setGipId(project.gipId);
      setParticipantIds(project.participantIds);
      setStartDate(project.startDate);
      setPlanEndDate(project.planEndDate);
      setStage(project.stage);
      setStatus(project.status);
      setFactEndDate(project.factEndDate ?? '');
      setBudgetPlan('0');
    } else {
      const defaultGip = me?.role === 'gip' ? me.id : (gipUsers[0]?.id ?? '');
      setName('');
      setType(PROJECT_TYPES[0]);
      setDescription('');
      setGipId(defaultGip);
      setParticipantIds([]);
      setStartDate(todayISO());
      setPlanEndDate(addDays(todayISO(), 60));
      setStage('P');
      setStatus('planned');
      setFactEndDate('');
      setBudgetPlan('0');
    }
  }, [open, project, me, gipUsers]);

  const toggleParticipant = (id: string) => {
    setParticipantIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Укажите название объекта');
    if (!startDate || !planEndDate) return toast.error('Укажите даты начала и плановой сдачи');
    if (planEndDate < startDate) return toast.error('Плановая дата сдачи не может быть раньше даты начала');

    if (isEdit && project) {
      const res = updateProject(project.id, {
        name,
        type,
        description,
        gipId: isAdmin ? gipId : project.gipId,
        participantIds,
        startDate,
        planEndDate,
        stage,
        status,
        factEndDate: factEndDate || null,
      });
      if (!res.ok) return toast.error(res.error);
      toast.success('Объект сохранён');
      onClose();
      onSaved?.(project.id);
    } else {
      const res = createProject({
        name,
        type,
        description,
        gipId,
        participantIds,
        startDate,
        planEndDate,
        stage,
        status,
        budgetPlan: Number(budgetPlan) || 0,
      });
      if (!res.ok) return toast.error(res.error);
      toast.success('Объект создан');
      onClose();
      if (res.id) onSaved?.(res.id);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Редактирование объекта' : 'Новый объект'} size="lg">
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label className="label" htmlFor="pf-name">
            Название *
          </label>
          <input
            id="pf-name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Например: ЖК «Северная гавань»"
            autoFocus
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="pf-type">
              Тип объекта *
            </label>
            <select id="pf-type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
              {Array.from(new Set([...PROJECT_TYPES, ...(type ? [type] : [])])).map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="pf-gip">
              ГИП объекта *
            </label>
            {isAdmin ? (
              <select id="pf-gip" className="input" value={gipId} onChange={(e) => setGipId(e.target.value)}>
                <option value="">— выберите ГИПа —</option>
                {gipUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            ) : (
              <input id="pf-gip" className="input" value={me?.name ?? ''} disabled />
            )}
            {!isAdmin && (
              <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
                ГИПом создаваемого объекта становитесь вы. Сменить ГИПа может администратор.
              </p>
            )}
          </div>
        </div>

        <div>
          <label className="label" htmlFor="pf-desc">
            Описание
          </label>
          <textarea
            id="pf-desc"
            className="input min-h-[76px]"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Краткое описание объекта, состав работ, особенности"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="pf-start">
              Дата начала *
            </label>
            <input
              id="pf-start"
              type="date"
              className="input"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="pf-end">
              Плановая дата сдачи *
            </label>
            <input
              id="pf-end"
              type="date"
              className="input"
              value={planEndDate}
              onChange={(e) => setPlanEndDate(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="pf-stage">
              Стадия *
            </label>
            <select
              id="pf-stage"
              className="input"
              value={stage}
              onChange={(e) => setStage(e.target.value as ProjectStage)}
            >
              {PROJECT_STAGES.map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STAGE_FULL[s]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isEdit ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pf-status">
                Статус объекта
              </label>
              <select
                id="pf-status"
                className="input"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                disabled={!isAdmin && (project?.status === 'archived' || status === 'archived')}
              >
                {PROJECT_STATUSES.filter((s) => s !== 'archived' || isAdmin || project?.status === 'archived').map(
                  (s) => (
                    <option key={s} value={s}>
                      {PROJECT_STATUS_LABELS[s]}
                    </option>
                  ),
                )}
              </select>
              {!isAdmin && (
                <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">Архивирует объекты только администратор.</p>
              )}
            </div>
            {status === 'delivered' ? (
              <div>
                <label className="label" htmlFor="pf-fact">
                  Факт сдачи
                </label>
                <input
                  id="pf-fact"
                  type="date"
                  className="input"
                  value={factEndDate}
                  onChange={(e) => setFactEndDate(e.target.value)}
                />
                <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
                  Если не указать — будет проставлена сегодняшняя дата.
                </p>
              </div>
            ) : (
              <div className="rounded-lg bg-white px-3 py-2 text-xs text-graphite-500 dark:bg-night/60 dark:text-graphite-400">
                Бюджет объекта редактируется во вкладке «Бюджет» карточки объекта.
              </div>
            )}
          </div>
        ) : (
          <div>
            <label className="label" htmlFor="pf-budget">
              Плановый бюджет, ₽
            </label>
            <input
              id="pf-budget"
              type="number"
              min={0}
              step={10000}
              className="input sm:max-w-xs"
              value={budgetPlan}
              onChange={(e) => setBudgetPlan(e.target.value)}
            />
            <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
              Сумма попадёт в статью «Проектные работы». Остальные статьи (субподряд, согласования) можно детализировать
              во вкладке «Бюджет».
            </p>
          </div>
        )}

        <div>
          <span className="label">Участники</span>
          {participantCandidates.length === 0 ? (
            <p className="text-sm text-graphite-500 dark:text-graphite-400">Нет доступных сотрудников.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {participantCandidates.map((u) => (
                <label
                  key={u.id}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition ${
                    participantIds.includes(u.id)
                      ? 'border-teal bg-teal-light/60 dark:border-teal/60 dark:bg-teal/10'
                      : 'border-line hover:bg-blueprint-50 dark:border-graphite-700 dark:hover:bg-graphite-700/40'
                  } ${!u.isActive ? 'opacity-60' : ''}`}
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-teal"
                    checked={participantIds.includes(u.id)}
                    onChange={() => toggleParticipant(u.id)}
                  />
                  <Avatar user={u} size="xs" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{u.name}</span>
                    <span className="block truncate text-xs text-graphite-500 dark:text-graphite-400">
                      {u.position || '—'}
                      {!u.isActive ? ' · неактивен' : ''}
                    </span>
                  </span>
                  <RoleBadge role={u.role} />
                </label>
              ))}
            </div>
          )}
        </div>

        {tiedSubcontractors.length > 0 && (
          <div className="rounded-lg border border-amber/30 bg-amber-light/60 p-3 dark:bg-amber/10">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-dark dark:text-amber-300">
              <Info className="h-3.5 w-3.5" />
              Субподрядчики объекта (привязка — в разделе «Пользователи»)
            </p>
            <ul className="space-y-1">
              {tiedSubcontractors.map((u) => (
                <li key={u.id} className="flex items-center gap-2 text-sm">
                  <Avatar user={u} size="xs" />
                  <span className="font-medium">{u.name}</span>
                  <span className="truncate text-xs text-graphite-500 dark:text-graphite-400">{u.position}</span>
                  <RoleBadge role={u.role} />
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 dark:border-graphite-700 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="btn-primary">
            {isEdit ? 'Сохранить изменения' : 'Создать объект'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
