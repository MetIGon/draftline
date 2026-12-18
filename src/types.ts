export type Role = 'admin' | 'gip' | 'staff' | 'remote' | 'subcontractor';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type Priority = 'low' | 'medium' | 'high' | 'critical';
export type ProjectStage = 'P' | 'R' | 'approval';
export type TaskStage = 'P' | 'R';
export type ProjectStatus = 'planned' | 'active' | 'paused' | 'delivered' | 'archived';
export type Theme = 'light' | 'dark';

export interface User {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  position: string;
  avatar: string | null;
  /** Объект, к которому привязан субподрядчик (для остальных ролей — null) */
  projectId: string | null;
  color: string;
  isActive: boolean;
  createdAt: string;
}

export interface BudgetItem {
  id: string;
  name: string;
  plan: number;
  fact: number;
}

export interface Project {
  id: string;
  name: string;
  type: string;
  description: string;
  gipId: string;
  participantIds: string[];
  startDate: string;
  planEndDate: string;
  factEndDate: string | null;
  stage: ProjectStage;
  status: ProjectStatus;
  budgetItems: BudgetItem[];
  createdAt: string;
  createdBy: string;
}

export interface TaskFile {
  id: string;
  name: string;
  size: number;
}

export interface Task {
  id: string;
  code: string;
  title: string;
  description: string;
  projectId: string;
  stage: TaskStage;
  status: TaskStatus;
  assigneeId: string;
  authorId: string;
  priority: Priority;
  duePlan: string;
  dueFact: string | null;
  budgetPlan: number;
  budgetFact: number;
  dependsOn: string[];
  tags: string[];
  files: TaskFile[];
  hours: number;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: string;
  taskId: string;
  authorId: string;
  text: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface HistoryEntry {
  id: string;
  entity: 'task' | 'project';
  taskId: string | null;
  projectId: string;
  actorId: string;
  action: string;
  createdAt: string;
}

export type NotificationType =
  | 'assigned'
  | 'due_changed'
  | 'status_changed'
  | 'comment'
  | 'deadline_soon'
  | 'overdue'
  | 'budget_changed';

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  text: string;
  link: string;
  createdAt: string;
  read: boolean;
  dedupeKey: string | null;
}

export interface TaskInput {
  title: string;
  description: string;
  projectId: string;
  stage: TaskStage;
  status: TaskStatus;
  assigneeId: string;
  priority: Priority;
  duePlan: string;
  dueFact?: string | null;
  dependsOn?: string[];
  budgetPlan: number;
  budgetFact: number;
  tags: string[];
  files: TaskFile[];
  hours: number;
}

export interface ProjectInput {
  name: string;
  type: string;
  description: string;
  gipId: string;
  participantIds: string[];
  startDate: string;
  planEndDate: string;
  stage: ProjectStage;
  status?: ProjectStatus;
  factEndDate?: string | null;
  budgetPlan: number;
}

export interface UserInput {
  name: string;
  email: string;
  role: Role;
  position: string;
  password: string;
  projectId: string | null;
  isActive: boolean;
  avatar?: string | null;
}

export interface DataState {
  users: User[];
  projects: Project[];
  tasks: Task[];
}

export type ActionResult = { ok: true; id?: string; code?: string } | { ok: false; error: string; blockedBy?: string[] };
