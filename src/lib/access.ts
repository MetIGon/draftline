import type { Comment, DataState, Project, Task, User } from '../types';

/* ------------------------------------------------------------------ */
/*  Роли и права. Ключевое правило (п. 5.5 ТЗ): субподрядчик видит    */
/*  только свои задачи своего объекта и не видит бюджеты и чужие       */
/*  задачи. Удалённый исполнитель видит только назначенные ему задачи. */
/* ------------------------------------------------------------------ */

export const isAdmin = (u: User | null | undefined): boolean => !!u && u.role === 'admin';

export const canSeeBudget = (u: User | null | undefined): boolean => !!u && (u.role === 'admin' || u.role === 'gip');

export const canManageUsers = (u: User | null | undefined): boolean => isAdmin(u);

export const canCreateProject = (u: User | null | undefined): boolean => !!u && (u.role === 'admin' || u.role === 'gip');

export const isGipOfProject = (u: User | null | undefined, p: Project | null | undefined): boolean =>
  !!u && !!p && u.role === 'gip' && p.gipId === u.id;

export const canManageProject = (u: User | null | undefined, p: Project | null | undefined): boolean =>
  isAdmin(u) || isGipOfProject(u, p);

export const canAccessTeam = (u: User | null | undefined): boolean =>
  !!u && (u.role === 'admin' || u.role === 'gip' || u.role === 'staff');

/** Упрощённый (ограниченный) взгляд на объект: удалёнщик и субподрядчик */
export const isRestrictedRole = (u: User | null | undefined): boolean =>
  !!u && (u.role === 'remote' || u.role === 'subcontractor');

export function canManageBudget(u: User | null | undefined, p: Project | null | undefined): boolean {
  return canSeeBudget(u) && canManageProject(u, p);
}

/** Видимые пользователю объекты */
export function visibleProjects(state: DataState, u: User | null | undefined): Project[] {
  if (!u) return [];
  switch (u.role) {
    case 'admin':
      return state.projects;
    case 'gip':
      return state.projects.filter((p) => p.gipId === u.id);
    case 'staff':
      return state.projects.filter(
        (p) =>
          p.participantIds.includes(u.id) ||
          state.tasks.some((t) => t.projectId === p.id && (t.assigneeId === u.id || t.authorId === u.id)),
      );
    case 'remote':
      return state.projects.filter((p) => state.tasks.some((t) => t.projectId === p.id && t.assigneeId === u.id));
    case 'subcontractor':
      // Только «свой» объект (к которому привязан субподрядчик)
      return state.projects.filter((p) => p.id === u.projectId);
    default:
      return [];
  }
}

/** Видимые пользователю задачи */
export function visibleTasks(state: DataState, u: User | null | undefined): Task[] {
  if (!u) return [];
  switch (u.role) {
    case 'admin':
      return state.tasks;
    case 'gip': {
      const own = new Set(state.projects.filter((p) => p.gipId === u.id).map((p) => p.id));
      return state.tasks.filter((t) => own.has(t.projectId));
    }
    case 'staff': {
      const parts = new Set(state.projects.filter((p) => p.participantIds.includes(u.id)).map((p) => p.id));
      return state.tasks.filter((t) => t.assigneeId === u.id || t.authorId === u.id || parts.has(t.projectId));
    }
    case 'remote':
      // Строго только назначенные задачи
      return state.tasks.filter((t) => t.assigneeId === u.id);
    case 'subcontractor':
      // Только задачи своего объекта, назначенные ему
      return state.tasks.filter((t) => t.projectId === u.projectId && t.assigneeId === u.id);
    default:
      return [];
  }
}

export function canViewProject(state: DataState, u: User | null | undefined, p: Project | undefined | null): boolean {
  if (!u || !p) return false;
  return visibleProjects(state, u).some((x) => x.id === p.id);
}

export function canViewTask(state: DataState, u: User | null | undefined, t: Task | undefined | null): boolean {
  if (!u || !t) return false;
  return visibleTasks(state, u).some((x) => x.id === t.id);
}

/** Видимые пользователи (для поиска, команды, выбора исполнителя) */
export function visibleUsers(state: DataState, u: User | null | undefined): User[] {
  if (!u) return [];
  switch (u.role) {
    case 'admin':
      return state.users;
    case 'gip':
      // ГИП видит всех исполнителей (нужно для назначения), кроме других администраторов
      return state.users.filter((x) => x.role !== 'admin' || x.id === u.id);
    case 'staff':
      return state.users.filter((x) => x.isActive && x.role !== 'admin');
    case 'remote':
    case 'subcontractor': {
      // Только себя и постановщиков/ГИПов своих задач
      const myTasks = state.tasks.filter((t) => t.assigneeId === u.id);
      const ids = new Set<string>([u.id]);
      myTasks.forEach((t) => {
        ids.add(t.authorId);
        const p = state.projects.find((x) => x.id === t.projectId);
        if (p) ids.add(p.gipId);
      });
      return state.users.filter((x) => ids.has(x.id) && x.isActive);
    }
    default:
      return [];
  }
}

/** Полное редактирование задачи: админ, ГИП объекта, постановщик */
export function canEditTask(state: DataState, u: User | null | undefined, t: Task): boolean {
  if (!u) return false;
  if (isAdmin(u)) return true;
  const p = state.projects.find((x) => x.id === t.projectId);
  if (isGipOfProject(u, p)) return true;
  return t.authorId === u.id && canViewTask(state, u, t);
}

/** Смена статуса и отметка факта: админ, ГИП объекта, исполнитель, постановщик */
export function canChangeTaskStatus(state: DataState, u: User | null | undefined, t: Task): boolean {
  if (!u) return false;
  if (isAdmin(u)) return true;
  const p = state.projects.find((x) => x.id === t.projectId);
  if (isGipOfProject(u, p)) return true;
  return t.assigneeId === u.id || t.authorId === u.id;
}

export function canComment(state: DataState, u: User | null | undefined, t: Task): boolean {
  return canViewTask(state, u, t);
}

export function canManageComment(u: User | null | undefined, c: Comment): boolean {
  if (!u) return false;
  return u.role === 'admin' || c.authorId === u.id;
}

/** Открытые предшественники задачи (финиш-старт): пока они не в «Готово», задача блокирована */
export function openPredecessors(task: Pick<Task, 'dependsOn'>, tasksById: Record<string, Task>): Task[] {
  return task.dependsOn.map((id) => tasksById[id]).filter((p): p is Task => !!p && p.status !== 'done');
}

/** Добавление ребра «taskId зависит от dependsOnId» создаст цикл? */
export function wouldCreateCycle(taskId: string, dependsOnId: string, tasks: Task[]): boolean {
  // Цикл есть, если от dependsOnId по цепочке зависимостей можно дойти до taskId
  const byId: Record<string, Task> = {};
  tasks.forEach((t) => (byId[t.id] = t));
  const seen = new Set<string>();
  const stack = [dependsOnId];
  while (stack.length) {
    const cur = stack.pop() as string;
    if (cur === taskId) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    const t = byId[cur];
    if (t) t.dependsOn.forEach((d) => stack.push(d));
  }
  return false;
}

/** Задачи, которые зависят от данной (что зависит от неё) */
export function dependentsOf(taskId: string, tasks: Task[]): Task[] {
  return tasks.filter((t) => t.dependsOn.includes(taskId));
}

/** Исполнители, доступные для назначения на задачи объекта */
export function eligibleAssignees(users: User[], projectId: string): User[] {
  return users.filter(
    (u) =>
      u.isActive &&
      u.role !== 'admin' &&
      (u.role !== 'subcontractor' || u.projectId === projectId),
  );
}

/** Участники объекта (для вкладки «Участники» и команды) */
export function projectTeam(state: DataState, p: Project): User[] {
  const ids = new Set<string>([p.gipId, ...p.participantIds]);
  state.tasks.filter((t) => t.projectId === p.id).forEach((t) => ids.add(t.assigneeId));
  return state.users.filter((u) => ids.has(u.id) && u.role !== 'admin');
}

/** Объекты, доступные ГИПу для управления (для форм) */
export function managedProjects(state: DataState, u: User | null | undefined): Project[] {
  if (!u) return [];
  return state.projects.filter((p) => canManageProject(u, p) && p.status !== 'archived');
}
