import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Paperclip, X } from 'lucide-react';
import type { Priority, TaskFile, TaskStage, TaskStatus } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { toast } from '../store/useToast';
import { eligibleAssignees, managedProjects, visibleTasks } from '../lib/access';
import { addDays, todayISO } from '../lib/dates';
import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  TASK_STAGES,
  TASK_STAGE_FULL,
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
} from '../lib/labels';
import { formatFileSize } from '../lib/format';
import { StatusBadge } from './Badge';
import { Modal } from './Modal';

export function TaskFormModal({
  open,
  onClose,
  presetProjectId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  presetProjectId?: string;
  onCreated?: (id: string) => void;
}) {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const allTasks = useAppStore((s) => s.tasks);
  const createTask = useAppStore((s) => s.createTask);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [stage, setStage] = useState<TaskStage>('P');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [duePlan, setDuePlan] = useState(addDays(todayISO(), 7));
  const [dueFact, setDueFact] = useState(todayISO());
  const [dependsOn, setDependsOn] = useState<string[]>([]);
  const [hours, setHours] = useState('8');
  const [budgetPlan, setBudgetPlan] = useState('0');
  const [budgetFact, setBudgetFact] = useState('0');
  const [tags, setTags] = useState('');
  const [files, setFiles] = useState<TaskFile[]>([]);

  const availableProjects = useMemo(
    () => managedProjects({ users, projects, tasks: [] }, me),
    [users, projects, me],
  );
  const state = useMemo(() => ({ users, projects, tasks: allTasks }), [users, projects, allTasks]);
  const depCandidates = useMemo(
    () =>
      visibleTasks(state, me)
        .filter((t) => t.projectId === projectId)
        .sort((a, b) => a.code.localeCompare(b.code)),
    [state, me, projectId],
  );

  useEffect(() => {
    if (!open) return;
    const presetOk = presetProjectId && availableProjects.some((p) => p.id === presetProjectId);
    const pid = presetOk ? (presetProjectId as string) : (availableProjects[0]?.id ?? '');
    setTitle('');
    setDescription('');
    setProjectId(pid);
    setStage('P');
    setStatus('todo');
    setAssigneeId('');
    setPriority('medium');
    setDuePlan(addDays(todayISO(), 7));
    setDueFact(todayISO());
    setDependsOn([]);
    setHours('8');
    setBudgetPlan('0');
    setBudgetFact('0');
    setTags('');
    setFiles([]);
  }, [open, presetProjectId, availableProjects]);

  const assignees = useMemo(() => eligibleAssignees(users, projectId), [users, projectId]);

  const handleProjectChange = (pid: string) => {
    setProjectId(pid);
    setDependsOn([]);
    const next = eligibleAssignees(users, pid);
    if (!next.some((u) => u.id === assigneeId)) setAssigneeId('');
  };

  const toggleDep = (id: string) => {
    setDependsOn((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const onFiles = (list: FileList | null) => {
    if (!list) return;
    const added: TaskFile[] = Array.from(list).map((f, i) => ({
      id: `f_${Date.now().toString(36)}_${i}`,
      name: f.name,
      size: f.size,
    }));
    setFiles((prev) => [...prev, ...added]);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return toast.error('Укажите название задачи');
    if (!projectId) return toast.error('Выберите объект');
    if (!assigneeId) return toast.error('Выберите исполнителя');
    if (!duePlan) return toast.error('Укажите плановый срок');
    const res = createTask({
      title,
      description,
      projectId,
      stage,
      status,
      assigneeId,
      priority,
      duePlan,
      dueFact: status === 'done' ? dueFact || todayISO() : null,
      dependsOn,
      hours: Number(hours) || 0,
      budgetPlan: Number(budgetPlan) || 0,
      budgetFact: Number(budgetFact) || 0,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      files,
    });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success(`Создана задача ${res.code ?? ''}`);
    onClose();
    if (res.id) onCreated?.(res.id);
  };

  return (
    <Modal open={open} onClose={onClose} title="Новый этап / задача" size="lg">
      {availableProjects.length === 0 ? (
        <p className="text-sm text-graphite-500 dark:text-graphite-400">
          Нет доступных объектов для создания задач. Сначала создайте объект в разделе «Объекты».
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <label className="label" htmlFor="tf-title">
              Название *
            </label>
            <input
              id="tf-title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: КР. Расчёт фундаментной плиты"
              autoFocus
            />
          </div>

          <div>
            <label className="label" htmlFor="tf-desc">
              Описание
            </label>
            <textarea
              id="tf-desc"
              className="input min-h-[76px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Состав работ, исходные данные, примечания"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="tf-project">
                Объект *
              </label>
              <select
                id="tf-project"
                className="input"
                value={projectId}
                onChange={(e) => handleProjectChange(e.target.value)}
                disabled={!!presetProjectId}
              >
                {availableProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="tf-assignee">
                Исполнитель *
              </label>
              <select
                id="tf-assignee"
                className="input"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
              >
                <option value="">— выберите исполнителя —</option>
                {assignees.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} · {u.position || u.role}
                  </option>
                ))}
              </select>
              {assignees.some((u) => u.role === 'subcontractor') && (
                <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
                  В списке — субподрядчики, привязанные к выбранному объекту.
                </p>
              )}
            </div>

            <div>
              <label className="label" htmlFor="tf-stage">
                Стадия *
              </label>
              <select
                id="tf-stage"
                className="input"
                value={stage}
                onChange={(e) => setStage(e.target.value as TaskStage)}
              >
                {TASK_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STAGE_FULL[s]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="tf-status">
                Статус *
              </label>
              <select
                id="tf-status"
                className="input"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                {TASK_STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label" htmlFor="tf-priority">
                Приоритет *
              </label>
              <select
                id="tf-priority"
                className="input"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                {PRIORITY_ORDER.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="tf-due">
                Срок план *
              </label>
              <input
                id="tf-due"
                type="date"
                className="input"
                value={duePlan}
                onChange={(e) => setDuePlan(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="tf-fact">
                Срок факт
              </label>
              <input
                id="tf-fact"
                type="date"
                className="input"
                value={status === 'done' ? dueFact : ''}
                disabled={status !== 'done'}
                onChange={(e) => setDueFact(e.target.value)}
              />
              <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
                {status === 'done'
                  ? 'Фактическая дата завершения; если не указать — сегодня.'
                  : 'Заполняется при статусе «Готово».'}
              </p>
            </div>

            <div>
              <label className="label" htmlFor="tf-hours">
                Плановые часы
              </label>
              <input
                id="tf-hours"
                type="number"
                min={0}
                step={1}
                className="input"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
              />
              <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
                Используются для расчёта загрузки команды на неделю.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:col-span-2">
              <div>
                <label className="label" htmlFor="tf-bp">
                  Бюджет план, ₽
                </label>
                <input
                  id="tf-bp"
                  type="number"
                  min={0}
                  step={1000}
                  className="input"
                  value={budgetPlan}
                  onChange={(e) => setBudgetPlan(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="tf-bf">
                  Бюджет факт, ₽
                </label>
                <input
                  id="tf-bf"
                  type="number"
                  min={0}
                  step={1000}
                  className="input"
                  value={budgetFact}
                  onChange={(e) => setBudgetFact(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div>
            <span className="label">Зависимости («финиш-старт»)</span>
            {depCandidates.length === 0 ? (
              <p className="rounded-lg bg-white px-3 py-2.5 text-xs text-graphite-500 dark:bg-night/50 dark:text-graphite-400">
                В выбранном объекте пока нет задач, от которых может зависеть новая задача.
              </p>
            ) : (
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-line p-2 dark:border-graphite-700">
                {depCandidates.map((t) => (
                  <label
                    key={t.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-blueprint-50 dark:hover:bg-night/60"
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-teal"
                      checked={dependsOn.includes(t.id)}
                      onChange={() => toggleDep(t.id)}
                      aria-label={`Зависит от ${t.code} ${t.title}`}
                    />
                    <span className="shrink-0 font-mono text-xs text-graphite-500 dark:text-graphite-400">{t.code}</span>
                    <span className="min-w-0 flex-1 truncate">{t.title}</span>
                    <StatusBadge status={t.status} />
                  </label>
                ))}
              </div>
            )}
            <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
              Задача не перейдёт в «Готово», пока выбранные предшественники не закрыты. Зависимости можно изменить
              позже в карточке задачи.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="tf-tags">
              Теги (через запятую)
            </label>
            <input
              id="tf-tags"
              className="input"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="КР, фасад, сдача"
            />
          </div>

          <div>
            <span className="label">Вложения</span>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-line px-4 py-3 text-sm text-graphite-500 transition hover:border-teal hover:text-teal-dark dark:border-graphite-600 dark:text-graphite-400">
              <Paperclip className="h-4 w-4" />
              Прикрепить файлы (в MVP сохраняются имя и размер)
              <input type="file" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
            </label>
            {files.length > 0 && (
              <ul className="mt-2 space-y-1">
                {files.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-1.5 text-sm dark:bg-night/60"
                  >
                    <span className="truncate">
                      {f.name} <span className="text-xs text-graphite-400">· {formatFileSize(f.size)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((x) => x.id !== f.id))}
                      className="text-graphite-400 hover:text-amber-dark dark:hover:text-amber-300"
                      aria-label={`Убрать файл ${f.name}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="text-xs text-graphite-500 dark:text-graphite-400">
            Постановщик: <span className="font-semibold text-graphite dark:text-graphite-200">{me?.name}</span>. Зависимости
            («финиш-старт») можно выбрать сразу при создании или добавить позже в карточке задачи.
          </p>

          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 dark:border-graphite-700 sm:flex-row sm:justify-end">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn-primary">
              Создать задачу
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
