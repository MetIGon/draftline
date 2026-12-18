import { AlertTriangle, Lock, ShieldAlert } from 'lucide-react';
import type { Priority, ProjectStage, ProjectStatus, Role, TaskStage, TaskStatus } from '../types';
import {
  PRIORITY_COLORS,
  PRIORITY_LABELS,
  PROJECT_STAGE_LABELS,
  PROJECT_STATUS_COLORS,
  PROJECT_STATUS_LABELS,
  ROLE_KIND_LABELS,
  TASK_STAGE_LABELS,
  TASK_STATUS_COLORS,
  TASK_STATUS_LABELS,
} from '../lib/labels';

export function StatusBadge({ status }: { status: TaskStatus }) {
  return <span className={`badge ${TASK_STATUS_COLORS[status]}`}>{TASK_STATUS_LABELS[status]}</span>;
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <span className={`badge ${PRIORITY_COLORS[priority]}`}>{PRIORITY_LABELS[priority]}</span>;
}

export function PriorityDot({ priority }: { priority: Priority }) {
  const map: Record<Priority, string> = {
    low: 'bg-graphite-400',
    medium: 'bg-blueprint dark:bg-blueprint-400',
    high: 'bg-amber dark:bg-amber-400',
    critical: 'bg-amber-dark dark:bg-amber-300',
  };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-graphite-500 dark:text-graphite-400">
      <span className={`h-2 w-2 rounded-full ${map[priority]}`} />
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

/** Стадия задачи: П или Р */
export function StageBadge({ stage }: { stage: TaskStage }) {
  return (
    <span
      className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-blueprint/20 bg-blueprint-light px-1.5 text-xs font-bold text-blueprint dark:border-blueprint-300/20 dark:bg-blueprint/60 dark:text-blueprint-200"
      title={stage === 'P' ? 'Стадия П — проектная документация' : 'Стадия Р — рабочая документация'}
    >
      {TASK_STAGE_LABELS[stage]}
    </span>
  );
}

/** Стадия объекта: П / Р / согласование */
export function ProjectStageBadge({ stage }: { stage: ProjectStage }) {
  const cls =
    stage === 'approval'
      ? 'bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300'
      : 'bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200';
  const label = stage === 'approval' ? 'Согласование' : `Стадия ${PROJECT_STAGE_LABELS[stage]}`;
  return <span className={`badge ${cls}`}>{label}</span>;
}

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return <span className={`badge ${PROJECT_STATUS_COLORS[status]}`}>{PROJECT_STATUS_LABELS[status]}</span>;
}

export function RoleBadge({ role }: { role: Role }) {
  const cls: Record<Role, string> = {
    admin: 'bg-graphite text-white dark:bg-graphite-200 dark:text-graphite-950',
    gip: 'bg-blueprint text-white',
    staff: 'bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200',
    remote: 'bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300',
    subcontractor: 'border border-amber/40 bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300',
  };
  return (
    <span className={`badge ${cls[role]}`}>
      {role === 'subcontractor' && <ShieldAlert className="h-3 w-3" />}
      {ROLE_KIND_LABELS[role]}
    </span>
  );
}

export function OverdueBadge({ days, className = '' }: { days: number; className?: string }) {
  return (
    <span
      className={`badge border border-amber bg-amber text-graphite-950 ${className}`}
    >
      <AlertTriangle className="h-3 w-3" />
      Просрочено на {days} дн.
    </span>
  );
}

export function BlockedBadge({ codes, className = '' }: { codes: string[]; className?: string }) {
  return (
    <span
      className={`badge bg-graphite-200 text-graphite-700 dark:bg-graphite-700 dark:text-graphite-200 ${className}`}
      title={`Задача не будет переведена в «Готово», пока не закрыты предшественники: ${codes.join(', ')}`}
    >
      <Lock className="h-3 w-3" />
      Ждёт: {codes.join(', ')}
    </span>
  );
}
