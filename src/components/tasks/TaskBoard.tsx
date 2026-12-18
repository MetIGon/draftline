import { useMemo, useState, type DragEvent } from 'react';
import type { Task, TaskStatus } from '../../types';
import { useAppStore, useCurrentUser } from '../../store/useAppStore';
import { toast } from '../../store/useToast';
import { canChangeTaskStatus } from '../../lib/access';
import { PRIORITY_WEIGHT, TASK_STATUS_COLORS, TASK_STATUS_LABELS, TASK_STATUS_ORDER } from '../../lib/labels';
import { TaskCard } from './TaskCard';

const COLUMN_DOT: Record<TaskStatus, string> = {
  todo: 'bg-graphite-400',
  in_progress: 'bg-teal',
  review: 'bg-blueprint dark:bg-blueprint-400',
  done: 'bg-teal-dark dark:bg-teal-300',
};

export function TaskBoard({
  tasks,
  showProject = false,
  emptyText = 'Задач пока нет',
}: {
  tasks: Task[];
  showProject?: boolean;
  emptyText?: string;
}) {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const allTasks = useAppStore((s) => s.tasks);
  const changeTaskStatus = useAppStore((s) => s.changeTaskStatus);

  const [dragId, setDragId] = useState<string | null>(null);
  const [overStatus, setOverStatus] = useState<TaskStatus | null>(null);

  const state = useMemo(() => ({ users, projects, tasks: allTasks }), [users, projects, allTasks]);

  const grouped = useMemo(() => {
    const groups: Record<TaskStatus, Task[]> = { todo: [], in_progress: [], review: [], done: [] };
    tasks.forEach((t) => groups[t.status].push(t));
    TASK_STATUS_ORDER.forEach((s) => {
      groups[s].sort((a, b) => {
        const pw = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (pw !== 0) return pw;
        return a.duePlan.localeCompare(b.duePlan);
      });
    });
    return groups;
  }, [tasks]);

  const moveTask = (taskId: string, status: TaskStatus) => {
    const task = allTasks.find((t) => t.id === taskId);
    if (!task) return;
    if (task.status === status) return;
    const res = changeTaskStatus(taskId, status);
    if (!res.ok) {
      toast.error(res.error);
    } else {
      toast.success(`${task.code}: статус «${TASK_STATUS_LABELS[status]}»`);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, status: TaskStatus) => {
    e.preventDefault();
    const id = dragId || e.dataTransfer.getData('text/plain');
    setDragId(null);
    setOverStatus(null);
    if (id) moveTask(id, status);
  };

  if (tasks.length === 0) {
    return (
      <div className="card px-6 py-10 text-center text-sm text-graphite-500 dark:text-graphite-400">{emptyText}</div>
    );
  }

  return (
    <div>
      {/* ПК и планшет: канбан с drag-and-drop */}
      <div className="hidden gap-3 md:grid md:grid-cols-2 xl:grid-cols-4">
        {TASK_STATUS_ORDER.map((status) => {
          const items = grouped[status];
          const isOver = overStatus === status;
          return (
            <div
              key={status}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (overStatus !== status) setOverStatus(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setOverStatus((cur) => (cur === status ? null : cur));
                }
              }}
              onDrop={(e) => handleDrop(e, status)}
              className={`flex min-h-[160px] flex-col rounded-xl border p-2 transition ${
                isOver
                  ? 'border-teal bg-teal-light/60 ring-2 ring-teal/40 dark:bg-teal/10'
                  : 'border-line/70 bg-graphite-100/60 dark:border-graphite-700/60 dark:bg-graphite-800/40'
              }`}
              data-status={status}
            >
              <div className="mb-2 flex items-center gap-2 px-1.5 pt-1">
                <span className={`h-2.5 w-2.5 rounded-full ${COLUMN_DOT[status]}`} />
                <h3 className="font-display text-sm font-semibold">{TASK_STATUS_LABELS[status]}</h3>
                <span
                  className={`ml-auto inline-flex min-w-[24px] items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-semibold ${TASK_STATUS_COLORS[status]}`}
                >
                  {items.length}
                </span>
              </div>

              <div className="thin-scroll flex max-h-[calc(100vh-260px)] min-h-[100px] flex-1 flex-col gap-2 overflow-y-auto p-0.5">
                {items.length === 0 && (
                  <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-line px-3 py-6 text-center text-xs text-graphite-400 dark:border-graphite-600 dark:text-graphite-500">
                    {status === 'done' ? 'Закрытые этапы появятся здесь' : 'Перетащите карточку сюда'}
                  </div>
                )}
                {items.map((task) => {
                  const canMove = canChangeTaskStatus(state, me, task);
                  return (
                    <div
                      key={task.id}
                      title={
                        canMove
                          ? 'Перетащите карточку в другую колонку, чтобы сменить статус'
                          : 'Недостаточно прав для смены статуса этой задачи'
                      }
                    >
                      <TaskCard
                        task={task}
                        showProject={showProject}
                        draggable={canMove}
                        dragging={dragId === task.id}
                        onDragStart={(e) => {
                          if (!canMove) {
                            e.preventDefault();
                            return;
                          }
                          setDragId(task.id);
                          e.dataTransfer.setData('text/plain', task.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => {
                          setDragId(null);
                          setOverStatus(null);
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Смартфон: список с переключением статуса */}
      <div className="space-y-3 md:hidden">
        {TASK_STATUS_ORDER.flatMap((s) => grouped[s]).map((task) => {
          const canMove = canChangeTaskStatus(state, me, task);
          return (
            <TaskCard
              key={task.id}
              task={task}
              showProject={showProject}
              footer={
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
                    Статус
                  </span>
                  <select
                    value={task.status}
                    disabled={!canMove}
                    onChange={(e) => moveTask(task.id, e.target.value as TaskStatus)}
                    className="input"
                    aria-label={`Статус задачи ${task.code}`}
                  >
                    {TASK_STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {TASK_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </label>
              }
            />
          );
        })}
      </div>
    </div>
  );
}
