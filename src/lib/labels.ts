import type { Priority, ProjectStage, ProjectStatus, Role, TaskStage, TaskStatus } from '../types';

export const ALL_ROLES: Role[] = ['admin', 'gip', 'staff', 'remote', 'subcontractor'];

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Администратор',
  gip: 'ГИП',
  staff: 'Штатный проектировщик',
  remote: 'Удалённый исполнитель',
  subcontractor: 'Субподрядчик',
};

/** Тип занятости для раздела «Команда и субподряд» */
export const ROLE_KIND_LABELS: Record<Role, string> = {
  admin: 'Администратор',
  gip: 'ГИП',
  staff: 'Штат',
  remote: 'Удалёнка',
  subcontractor: 'Субподряд',
};

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  admin: 'Создаёт объекты и пользователей, назначает ГИПов, видит все бюджеты, архивирует объекты, управляет пользователями.',
  gip: 'Управляет своими объектами: этапы, исполнители, план по срокам и бюджету, загрузка команды.',
  staff: 'Видит свои задачи по всем объектам, меняет статус, комментирует, отмечает факт сроков.',
  remote: 'Видит только назначенные ему задачи; доступ к объекту ограничен списком своих задач.',
  subcontractor: 'Видит только свои задачи своего объекта. Бюджеты и чужие задачи скрыты.',
};

export const TASK_STATUS_ORDER: TaskStatus[] = ['todo', 'in_progress', 'review', 'done'];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'К выполнению',
  in_progress: 'В работе',
  review: 'На проверке',
  done: 'Готово',
};

export const TASK_STATUS_SHORT: Record<TaskStatus, string> = {
  todo: 'К выполнению',
  in_progress: 'В работе',
  review: 'На проверке',
  done: 'Готово',
};

export const TASK_STATUS_COLORS: Record<TaskStatus, string> = {
  todo: 'bg-graphite-100 text-graphite-700 dark:bg-graphite-700/60 dark:text-graphite-200',
  in_progress: 'bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300',
  review: 'bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200',
  done: 'bg-teal-dark text-white dark:bg-teal-300 dark:text-teal-950',
};

export const PRIORITY_ORDER: Priority[] = ['low', 'medium', 'high', 'critical'];

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
  critical: 'Критический',
};

export const PRIORITY_WEIGHT: Record<Priority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export const PRIORITY_COLORS: Record<Priority, string> = {
  low: 'bg-graphite-100 text-graphite-600 dark:bg-graphite-700/60 dark:text-graphite-300',
  medium: 'bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200',
  high: 'bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300',
  critical: 'bg-amber text-graphite-950 dark:bg-amber-300 dark:text-graphite-950',
};

export const PROJECT_STAGES: ProjectStage[] = ['P', 'R', 'approval'];

export const PROJECT_STAGE_LABELS: Record<ProjectStage, string> = {
  P: 'П',
  R: 'Р',
  approval: 'Согласование',
};

export const PROJECT_STAGE_FULL: Record<ProjectStage, string> = {
  P: 'П — проектная документация',
  R: 'Р — рабочая документация',
  approval: 'Согласование',
};

export const TASK_STAGES: TaskStage[] = ['P', 'R'];

export const TASK_STAGE_LABELS: Record<TaskStage, string> = {
  P: 'П',
  R: 'Р',
};

export const TASK_STAGE_FULL: Record<TaskStage, string> = {
  P: 'П · ПД',
  R: 'Р · РД',
};

export const PROJECT_STATUSES: ProjectStatus[] = ['planned', 'active', 'paused', 'delivered', 'archived'];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planned: 'Планируется',
  active: 'В работе',
  paused: 'Приостановлен',
  delivered: 'Сдан',
  archived: 'Архив',
};

export const PROJECT_STATUS_COLORS: Record<ProjectStatus, string> = {
  planned: 'bg-graphite-100 text-graphite-700 dark:bg-graphite-700/60 dark:text-graphite-200',
  active: 'bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300',
  paused: 'bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300',
  delivered: 'bg-teal-dark text-white dark:bg-teal-300 dark:text-teal-950',
  archived: 'bg-graphite-200 text-graphite-600 dark:bg-graphite-800 dark:text-graphite-400',
};

export const PROJECT_TYPES = [
  'Жилой дом',
  'Торговый центр',
  'Склад',
  'Реконструкция',
  'Офисное здание',
  'Производственный объект',
  'Инженерные сети',
  'Другое',
];

export const DEFAULT_BUDGET_ITEMS = ['Проектные работы', 'Субподряд', 'Согласования'];

export const USER_COLORS = [
  '#1E3A5F',
  '#22796E',
  '#7A430A',
  '#243240',
  '#2B4E79',
  '#18584F',
  '#5E340B',
  '#4B5B6B',
];

export const NOTIFICATION_TYPE_LABELS = {
  assigned: 'Назначение',
  due_changed: 'Срок изменён',
  status_changed: 'Статус',
  comment: 'Комментарий',
  deadline_soon: 'Дедлайн',
  overdue: 'Просрочка',
  budget_changed: 'Бюджет',
} as const;
