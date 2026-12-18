import type { DragEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock, MessageSquare, Paperclip } from 'lucide-react';
import type { Task } from '../../types';
import { useAppStore, useCurrentUser } from '../../store/useAppStore';
import { openPredecessors, visibleTasks } from '../../lib/access';
import { formatDate, todayISO } from '../../lib/dates';
import { taskTiming } from '../../lib/format';
import { Avatar } from '../Avatar';
import { BlockedBadge, OverdueBadge, PriorityBadge, StageBadge } from '../Badge';

export function TaskCard({
  task,
  showProject = false,
  draggable = false,
  dragging = false,
  onDragStart,
  onDragEnd,
  footer,
}: {
  task: Task;
  showProject?: boolean;
  draggable?: boolean;
  dragging?: boolean;
  onDragStart?: (e: DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (e: DragEvent<HTMLDivElement>) => void;
  footer?: ReactNode;
}) {
  const me = useCurrentUser();
  const project = useAppStore((s) => s.projects.find((p) => p.id === task.projectId));
  const assignee = useAppStore((s) => s.users.find((u) => u.id === task.assigneeId));
  const users = useAppStore((s) => s.users);
  const projects = useAppStore((s) => s.projects);
  const allTasks = useAppStore((s) => s.tasks);
  const commentsCount = useAppStore((s) => s.comments.filter((c) => c.taskId === task.id).length);

  const byId: Record<string, Task> = {};
  allTasks.forEach((t) => (byId[t.id] = t));
  const visibleIds = new Set(visibleTasks({ users, projects, tasks: allTasks }, me).map((t) => t.id));
  const openPreds = task.status === 'done' ? [] : openPredecessors(task, byId);
  const shownOpenPreds = openPreds.filter((p) => visibleIds.has(p.id));
  const hiddenOpenCount = openPreds.length - shownOpenPreds.length;
  const timing = taskTiming(task, todayISO());
  const overdue = timing.overdue;

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={`card relative p-3 transition ${overdue ? 'border-l-4 border-l-amber' : ''} ${
        draggable ? 'cursor-grab active:cursor-grabbing' : ''
      } ${dragging ? 'opacity-40' : 'hover:shadow-md'}`}
    >
      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-xs font-semibold text-graphite-500 dark:text-graphite-400">{task.code}</span>
        <StageBadge stage={task.stage} />
        <PriorityBadge priority={task.priority} />
        {overdue && <OverdueBadge days={timing.overdueDays} />}
      </div>

      <Link
        to={`/tasks/${task.id}`}
        className="block text-sm font-semibold leading-snug text-graphite hover:text-blueprint dark:text-graphite-100 dark:hover:text-blueprint-300"
      >
        {task.title}
      </Link>

      {showProject && project && (
        <p className="mt-1 truncate text-xs text-graphite-500 dark:text-graphite-400">{project.name}</p>
      )}

      {(openPreds.length > 0 || task.tags.length > 0) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {openPreds.length > 0 && (
            <BlockedBadge
              codes={[
                ...shownOpenPreds.map((p) => p.code),
                ...(hiddenOpenCount > 0 ? [`+${hiddenOpenCount}`] : []),
              ]}
            />
          )}
          {task.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="rounded bg-blueprint-light/70 px-1.5 py-0.5 text-xs text-graphite-600 dark:bg-graphite-700/60 dark:text-graphite-300"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-graphite-500 dark:text-graphite-400">
        <span className="flex min-w-0 items-center gap-1.5">
          <Avatar user={assignee} size="xs" />
          <span className="truncate">{assignee?.name ?? 'Не назначен'}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1" title="Срок план / факт">
          <CalendarDays className="h-3.5 w-3.5" />
          {task.status === 'done' && task.dueFact ? (
            <span>
              {formatDate(task.duePlan)} → <span className="font-semibold text-graphite dark:text-graphite-200">{formatDate(task.dueFact)}</span>
            </span>
          ) : (
            <span className={overdue ? 'font-semibold text-amber-dark dark:text-amber-300' : ''}>
              {formatDate(task.duePlan)}
            </span>
          )}
        </span>
      </div>

      {(task.hours > 0 || task.files.length > 0 || commentsCount > 0) && (
        <div className="mt-2 flex items-center gap-3 text-xs text-graphite-400 dark:text-graphite-500">
          {task.hours > 0 && (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {task.hours} ч
            </span>
          )}
          {commentsCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="h-3 w-3" />
              {commentsCount}
            </span>
          )}
          {task.files.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <Paperclip className="h-3 w-3" />
              {task.files.length}
            </span>
          )}
        </div>
      )}

      {footer && <div className="mt-3 border-t border-line pt-2.5 dark:border-graphite-700">{footer}</div>}
    </div>
  );
}
