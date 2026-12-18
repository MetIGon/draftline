import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  ActionResult,
  AppNotification,
  BudgetItem,
  Comment,
  HistoryEntry,
  NotificationType,
  Priority,
  Project,
  ProjectInput,
  ProjectStage,
  ProjectStatus,
  Task,
  TaskInput,
  TaskStage,
  TaskStatus,
  Theme,
  User,
  UserInput,
} from '../types';
import { buildDemoData } from '../data/seed';
import { diffDays, formatDate, nowISO, todayISO } from '../lib/dates';
import { formatMoney } from '../lib/format';
import {
  PRIORITY_LABELS,
  PRIORITY_ORDER,
  PROJECT_STAGE_LABELS,
  PROJECT_STAGES,
  PROJECT_STATUS_LABELS,
  ROLE_LABELS,
  TASK_STAGES,
  TASK_STAGE_LABELS,
  TASK_STATUS_LABELS,
  TASK_STATUS_ORDER,
  USER_COLORS,
  PROJECT_STATUSES,
} from '../lib/labels';
import {
  canChangeTaskStatus,
  canComment,
  canCreateProject,
  canEditTask,
  canManageBudget,
  canManageComment,
  canManageProject,
  canManageUsers,
  canViewTask,
  isAdmin,
  openPredecessors,
  wouldCreateCycle,
} from '../lib/access';

/* ----------------------------- вспомогательное ---------------------------- */

const uid = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function indexTasks(tasks: Task[]): Record<string, Task> {
  const map: Record<string, Task> = {};
  tasks.forEach((t) => (map[t.id] = t));
  return map;
}

function fail(error: string): ActionResult {
  return { ok: false, error };
}

function getMe(state: AppState): User | null {
  return state.users.find((u) => u.id === state.currentUserId) ?? null;
}

function validateTaskCore(
  state: AppState,
  v: { title: string; projectId: string; assigneeId: string; duePlan: string; hours: number; budgetPlan: number; budgetFact: number },
): string | null {
  if (!v.title.trim()) return 'Укажите название задачи';
  const project = state.projects.find((p) => p.id === v.projectId);
  if (!project) return 'Выберите объект';
  const assignee = state.users.find((u) => u.id === v.assigneeId);
  if (!assignee) return 'Выберите исполнителя';
  if (!assignee.isActive) return 'Исполнитель деактивирован';
  if (assignee.role === 'admin') return 'Администратор не может быть исполнителем задачи';
  if (assignee.role === 'subcontractor' && assignee.projectId !== v.projectId) {
    return 'Субподрядчик может быть назначен только на задачи своего объекта';
  }
  if (!v.duePlan) return 'Укажите плановый срок';
  if (!Number.isFinite(v.hours) || v.hours < 0) return 'Часы должны быть неотрицательным числом';
  if (!Number.isFinite(v.budgetPlan) || v.budgetPlan < 0) return 'Бюджет план должен быть неотрицательным числом';
  if (!Number.isFinite(v.budgetFact) || v.budgetFact < 0) return 'Бюджет факт должен быть неотрицательным числом';
  return null;
}

/** Есть ли цикл в графе зависимостей (обход от taskId по dependsOn) */
function hasCycle(taskId: string, byId: Record<string, Task>): boolean {
  const seen = new Set<string>();
  const stack = [...(byId[taskId]?.dependsOn ?? [])];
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

/* -------------------------------- store ---------------------------------- */

export interface AppState {
  // данные
  users: User[];
  projects: Project[];
  tasks: Task[];
  comments: Comment[];
  history: HistoryEntry[];
  notifications: AppNotification[];
  nextCode: number;
  currentUserId: string | null;
  theme: Theme;

  // авторизация
  login: (email: string, password: string) => { ok: boolean; error?: string };
  logout: () => void;

  // профиль и тема
  updateProfile: (patch: { name?: string; position?: string; avatar?: string | null }) => ActionResult;
  changePassword: (oldPassword: string, newPassword: string) => ActionResult;
  setTheme: (theme: Theme) => void;

  // пользователи (админ)
  createUser: (input: UserInput) => ActionResult;
  updateUser: (id: string, input: UserInput) => ActionResult;
  toggleUserActive: (id: string) => ActionResult;

  // объекты
  createProject: (input: ProjectInput) => ActionResult;
  updateProject: (id: string, patch: Partial<ProjectInput>) => ActionResult;
  archiveProject: (id: string) => ActionResult;

  // бюджет
  updateBudgetItem: (projectId: string, itemId: string, patch: { plan?: number; fact?: number }) => ActionResult;
  addBudgetItem: (projectId: string, name: string, plan: number, fact: number) => ActionResult;
  removeBudgetItem: (projectId: string, itemId: string) => ActionResult;

  // задачи
  createTask: (input: TaskInput) => ActionResult;
  updateTask: (id: string, patch: Partial<Omit<Task, 'id' | 'code' | 'authorId' | 'createdAt' | 'updatedAt'>>) => ActionResult;
  changeTaskStatus: (id: string, status: TaskStatus) => ActionResult;
  addDependency: (taskId: string, dependsOnId: string) => ActionResult;
  removeDependency: (taskId: string, dependsOnId: string) => ActionResult;

  // комментарии
  addComment: (taskId: string, text: string) => ActionResult;
  editComment: (id: string, text: string) => ActionResult;
  deleteComment: (id: string) => ActionResult;

  // уведомления
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  checkDeadlines: () => void;

  // демо-данные
  resetDemo: () => void;
}

const initial = buildDemoData();

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initial,
      currentUserId: null,
      theme: 'light',

      /* ----------------------------- авторизация ---------------------------- */
      login: (email, password) => {
        const state = get();
        const normalized = email.trim().toLowerCase();
        const user = state.users.find((u) => u.email.toLowerCase() === normalized);
        if (!user || user.password !== password) {
          return { ok: false, error: 'Неверный e-mail или пароль' };
        }
        if (!user.isActive) {
          return { ok: false, error: 'Учётная запись деактивирована. Обратитесь к администратору.' };
        }
        set({ currentUserId: user.id });
        return { ok: true };
      },

      logout: () => set({ currentUserId: null }),

      /* ------------------------------- профиль ------------------------------ */
      updateProfile: (patch) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        const name = patch.name !== undefined ? patch.name.trim() : me.name;
        if (!name) return fail('Имя не может быть пустым');
        const updated: User = {
          ...me,
          name,
          position: patch.position !== undefined ? patch.position.trim() : me.position,
          avatar: patch.avatar !== undefined ? patch.avatar : me.avatar,
        };
        set({ users: state.users.map((u) => (u.id === me.id ? updated : u)) });
        return { ok: true };
      },

      changePassword: (oldPassword, newPassword) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        if (me.password !== oldPassword) return fail('Текущий пароль указан неверно');
        if (newPassword.length < 4) return fail('Новый пароль должен содержать не менее 4 символов');
        if (oldPassword === newPassword) return fail('Новый пароль должен отличаться от текущего');
        set({ users: state.users.map((u) => (u.id === me.id ? { ...u, password: newPassword } : u)) });
        return { ok: true };
      },

      setTheme: (theme) => set({ theme }),

      /* ------------------------------ пользователи -------------------------- */
      createUser: (input) => {
        const state = get();
        const me = getMe(state);
        if (!canManageUsers(me)) return fail('Управлять пользователями может только администратор');
        const name = input.name.trim();
        const email = input.email.trim().toLowerCase();
        if (!name) return fail('Укажите имя сотрудника');
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Укажите корректный e-mail');
        if (state.users.some((u) => u.email.toLowerCase() === email)) return fail('Пользователь с таким e-mail уже существует');
        if (!(input.role in ROLE_LABELS)) return fail('Выберите роль');
        if (input.password.length < 4) return fail('Пароль должен содержать не менее 4 символов');
        if (input.role === 'subcontractor') {
          if (!input.projectId || !state.projects.some((p) => p.id === input.projectId)) {
            return fail('Для субподрядчика выберите объект');
          }
        }
        const user: User = {
          id: uid('u'),
          name,
          email,
          password: input.password,
          role: input.role,
          position: input.position.trim(),
          avatar: input.avatar ?? null,
          projectId: input.role === 'subcontractor' ? input.projectId : null,
          color: USER_COLORS[state.users.length % USER_COLORS.length],
          isActive: input.isActive,
          createdAt: nowISO(),
        };
        set({ users: [...state.users, user] });
        return { ok: true, id: user.id };
      },

      updateUser: (id, input) => {
        const state = get();
        const me = getMe(state);
        if (!canManageUsers(me)) return fail('Управлять пользователями может только администратор');
        const target = state.users.find((u) => u.id === id);
        if (!target) return fail('Пользователь не найден');
        const name = input.name.trim();
        const email = input.email.trim().toLowerCase();
        if (!name) return fail('Укажите имя сотрудника');
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Укажите корректный e-mail');
        if (state.users.some((u) => u.id !== id && u.email.toLowerCase() === email)) {
          return fail('Пользователь с таким e-mail уже существует');
        }
        if (!(input.role in ROLE_LABELS)) return fail('Выберите роль');
        if (me && id === me.id) {
          if (input.role !== 'admin') return fail('Нельзя изменить роль собственной учётной записи');
          if (!input.isActive) return fail('Нельзя деактивировать собственную учётную запись');
        }
        if (input.password && input.password.length < 4) return fail('Пароль должен содержать не менее 4 символов');
        if (input.role === 'subcontractor') {
          if (!input.projectId || !state.projects.some((p) => p.id === input.projectId)) {
            return fail('Для субподрядчика выберите объект');
          }
        }
        const updated: User = {
          ...target,
          name,
          email,
          role: input.role,
          position: input.position.trim(),
          password: input.password ? input.password : target.password,
          projectId: input.role === 'subcontractor' ? input.projectId : null,
          isActive: input.isActive,
          avatar: input.avatar !== undefined ? input.avatar : target.avatar,
        };
        set({ users: state.users.map((u) => (u.id === id ? updated : u)) });
        return { ok: true, id };
      },

      toggleUserActive: (id) => {
        const state = get();
        const me = getMe(state);
        if (!canManageUsers(me)) return fail('Управлять пользователями может только администратор');
        if (me && me.id === id) return fail('Нельзя деактивировать собственную учётную запись');
        const target = state.users.find((u) => u.id === id);
        if (!target) return fail('Пользователь не найден');
        set({ users: state.users.map((u) => (u.id === id ? { ...u, isActive: !u.isActive } : u)) });
        return { ok: true };
      },

      /* --------------------------------- объекты ---------------------------- */
      createProject: (input) => {
        const state = get();
        const me = getMe(state);
        if (!canCreateProject(me)) return fail('Создавать объекты могут администратор и ГИП');
        if (!me) return fail('Требуется авторизация');
        const name = input.name.trim();
        if (!name) return fail('Укажите название объекта');
        if (!input.type.trim()) return fail('Укажите тип объекта');
        let gipId = input.gipId;
        if (me.role === 'gip') {
          gipId = me.id;
        } else {
          const gip = state.users.find((u) => u.id === gipId && u.role === 'gip' && u.isActive);
          if (!gip) return fail('Выберите ГИПа объекта');
        }
        if (!input.startDate || !input.planEndDate) return fail('Укажите даты начала и плановой сдачи');
        if (input.planEndDate < input.startDate) return fail('Плановая дата сдачи не может быть раньше даты начала');
        if (!PROJECT_STAGES.includes(input.stage)) return fail('Выберите стадию объекта');
        if (!Number.isFinite(input.budgetPlan) || input.budgetPlan < 0) return fail('Плановый бюджет должен быть неотрицательным числом');
        // Субподрядчики привязываются к объекту через карточку пользователя (поле «Объект»),
        // поэтому в список участников нового объекта не входят.
        const participantIds = Array.from(new Set(input.participantIds)).filter((pid) => {
          const u = state.users.find((x) => x.id === pid);
          if (!u || !u.isActive || u.role === 'admin' || u.id === gipId) return false;
          return u.role !== 'subcontractor';
        });
        const now = nowISO();
        const projectId = uid('p');
        const project: Project = {
          id: projectId,
          name,
          type: input.type.trim(),
          description: input.description.trim(),
          gipId,
          participantIds,
          startDate: input.startDate,
          planEndDate: input.planEndDate,
          factEndDate: null,
          stage: input.stage,
          status: input.status ?? 'planned',
          budgetItems: [
            { id: uid('bi'), name: 'Проектные работы', plan: input.budgetPlan, fact: 0 },
            { id: uid('bi'), name: 'Субподряд', plan: 0, fact: 0 },
            { id: uid('bi'), name: 'Согласования', plan: 0, fact: 0 },
          ],
          createdAt: now,
          createdBy: me.id,
        };
        const h: HistoryEntry = {
          id: uid('h'),
          entity: 'project',
          taskId: null,
          projectId,
          actorId: me.id,
          action: `Объект создан: ${name}`,
          createdAt: now,
        };
        set({ projects: [...state.projects, project], history: [h, ...state.history] });
        return { ok: true, id: projectId };
      },

      updateProject: (id, patch) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        const project = state.projects.find((p) => p.id === id);
        if (!project) return fail('Объект не найден');
        if (!canManageProject(me, project)) return fail('Управлять объектом может администратор или ГИП объекта');
        const draft: Project = { ...project };
        const changes: string[] = [];
        const notifs: AppNotification[] = [];
        const now = nowISO();

        if (patch.name !== undefined) {
          const name = patch.name.trim();
          if (!name) return fail('Название объекта не может быть пустым');
          draft.name = name;
        }
        if (patch.type !== undefined) {
          if (!patch.type.trim()) return fail('Укажите тип объекта');
          draft.type = patch.type.trim();
        }
        if (patch.description !== undefined) draft.description = patch.description.trim();

        if (patch.gipId !== undefined && patch.gipId !== project.gipId) {
          if (me.role !== 'admin') return fail('Назначить ГИПа может только администратор');
          const gip = state.users.find((u) => u.id === patch.gipId && u.role === 'gip' && u.isActive);
          if (!gip) return fail('Выберите ГИПа объекта');
          draft.gipId = gip.id;
        }

        if (patch.participantIds !== undefined) {
          draft.participantIds = Array.from(new Set(patch.participantIds)).filter((pid) => {
            const u = state.users.find((x) => x.id === pid);
            if (!u || u.role === 'admin' || u.id === draft.gipId) return false;
            if (u.role === 'subcontractor') return u.projectId === project.id;
            return true;
          });
        }

        if (patch.startDate !== undefined) {
          if (!patch.startDate) return fail('Укажите дату начала');
          draft.startDate = patch.startDate;
        }
        if (patch.planEndDate !== undefined) {
          if (!patch.planEndDate) return fail('Укажите плановую дату сдачи');
          draft.planEndDate = patch.planEndDate;
        }
        if (draft.planEndDate < draft.startDate) return fail('Плановая дата сдачи не может быть раньше даты начала');

        if (patch.stage !== undefined) {
          if (!PROJECT_STAGES.includes(patch.stage)) return fail('Некорректная стадия объекта');
          draft.stage = patch.stage;
        }

        if (patch.status !== undefined && patch.status !== project.status) {
          if (!PROJECT_STATUSES.includes(patch.status)) return fail('Некорректный статус объекта');
          if ((patch.status === 'archived' || project.status === 'archived') && me.role !== 'admin') {
            return fail('Архивировать объект и изменять архивный объект может только администратор');
          }
          draft.status = patch.status;
        }

        if (patch.factEndDate) draft.factEndDate = patch.factEndDate;
        if (draft.status !== 'delivered') draft.factEndDate = null;
        else if (!draft.factEndDate) draft.factEndDate = todayISO();

        const userName = (uidStr: string) => state.users.find((u) => u.id === uidStr)?.name ?? '—';
        if (project.name !== draft.name) changes.push(`Название: «${project.name}» → «${draft.name}»`);
        if (project.type !== draft.type) changes.push(`Тип: ${project.type} → ${draft.type}`);
        if (project.description !== draft.description) changes.push('Изменено описание');
        if (project.gipId !== draft.gipId) {
          changes.push(`ГИП: ${userName(project.gipId)} → ${userName(draft.gipId)}`);
          notifs.push({
            id: uid('n'),
            userId: draft.gipId,
            type: 'assigned',
            title: 'Вы назначены ГИПом объекта',
            text: `${draft.name}`,
            link: `/projects/${draft.id}`,
            createdAt: now,
            read: false,
            dedupeKey: null,
          });
        }
        if (!sameValue([...project.participantIds].sort(), [...draft.participantIds].sort())) changes.push('Изменён состав участников');
        if (project.startDate !== draft.startDate) changes.push(`Дата начала: ${formatDate(project.startDate)} → ${formatDate(draft.startDate)}`);
        if (project.planEndDate !== draft.planEndDate) changes.push(`Плановая сдача: ${formatDate(project.planEndDate)} → ${formatDate(draft.planEndDate)}`);
        if (project.stage !== draft.stage) changes.push(`Стадия: ${PROJECT_STAGE_LABELS[project.stage]} → ${PROJECT_STAGE_LABELS[draft.stage]}`);
        if (project.status !== draft.status) changes.push(`Статус: ${PROJECT_STATUS_LABELS[project.status]} → ${PROJECT_STATUS_LABELS[draft.status]}`);
        if ((project.factEndDate ?? null) !== (draft.factEndDate ?? null)) changes.push(`Факт сдачи: ${formatDate(project.factEndDate)} → ${formatDate(draft.factEndDate)}`);

        if (changes.length === 0) return { ok: true, id };
        const entries: HistoryEntry[] = changes.map((action) => ({
          id: uid('h'),
          entity: 'project',
          taskId: null,
          projectId: id,
          actorId: me.id,
          action,
          createdAt: now,
        }));
        set({
          projects: state.projects.map((p) => (p.id === id ? draft : p)),
          history: [...entries, ...state.history],
          notifications: [...notifs, ...state.notifications],
        });
        return { ok: true, id };
      },

      archiveProject: (id) => {
        const state = get();
        const me = getMe(state);
        if (!isAdmin(me)) return fail('Архивировать объект может только администратор');
        const project = state.projects.find((p) => p.id === id);
        if (!project) return fail('Объект не найден');
        if (project.status === 'archived') return fail('Объект уже в архиве');
        const now = nowISO();
        const h: HistoryEntry = {
          id: uid('h'),
          entity: 'project',
          taskId: null,
          projectId: id,
          actorId: me!.id,
          action: 'Объект перемещён в архив',
          createdAt: now,
        };
        set({
          projects: state.projects.map((p) => (p.id === id ? { ...p, status: 'archived' as ProjectStatus } : p)),
          history: [h, ...state.history],
        });
        return { ok: true, id };
      },

      /* --------------------------------- бюджет ----------------------------- */
      updateBudgetItem: (projectId, itemId, patch) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        const project = state.projects.find((p) => p.id === projectId);
        if (!project) return fail('Объект не найден');
        if (!canManageBudget(me, project)) return fail('Нет прав на изменение бюджета объекта');
        const item = project.budgetItems.find((i) => i.id === itemId);
        if (!item) return fail('Статья бюджета не найдена');
        const plan = patch.plan !== undefined ? patch.plan : item.plan;
        const fact = patch.fact !== undefined ? patch.fact : item.fact;
        if (!Number.isFinite(plan) || plan < 0 || !Number.isFinite(fact) || fact < 0) {
          return fail('Суммы должны быть неотрицательными числами');
        }
        if (plan === item.plan && fact === item.fact) return { ok: true };
        const now = nowISO();
        const parts: string[] = [];
        if (plan !== item.plan) parts.push(`план ${formatMoney(item.plan)} → ${formatMoney(plan)}`);
        if (fact !== item.fact) parts.push(`факт ${formatMoney(item.fact)} → ${formatMoney(fact)}`);
        const h: HistoryEntry = {
          id: uid('h'),
          entity: 'project',
          taskId: null,
          projectId,
          actorId: me.id,
          action: `Бюджет, статья «${item.name}»: ${parts.join('; ')}`,
          createdAt: now,
        };
        const notifs: AppNotification[] = [];
        const recipients = new Set<string>();
        state.users.forEach((u) => {
          if (u.role === 'admin' || u.id === project.gipId) recipients.add(u.id);
        });
        recipients.forEach((rid) => {
          if (rid === me.id) return;
          const u = state.users.find((x) => x.id === rid);
          if (!u || !u.isActive) return;
          notifs.push({
            id: uid('n'),
            userId: rid,
            type: 'budget_changed',
            title: 'Изменился бюджет',
            text: `${project.name}: статья «${item.name}» — план ${formatMoney(plan)}, факт ${formatMoney(fact)}`,
            link: `/projects/${projectId}?tab=budget`,
            createdAt: now,
            read: false,
            dedupeKey: null,
          });
        });
        set({
          projects: state.projects.map((p) =>
            p.id === projectId
              ? { ...p, budgetItems: p.budgetItems.map((i) => (i.id === itemId ? { ...i, plan, fact } : i)) }
              : p,
          ),
          history: [h, ...state.history],
          notifications: [...notifs, ...state.notifications],
        });
        return { ok: true };
      },

      addBudgetItem: (projectId, name, plan, fact) => {
        const state = get();
        const me = getMe(state);
        const project = state.projects.find((p) => p.id === projectId);
        if (!me || !project) return fail('Объект не найден');
        if (!canManageBudget(me, project)) return fail('Нет прав на изменение бюджета объекта');
        const trimmed = name.trim();
        if (!trimmed) return fail('Укажите название статьи');
        if (project.budgetItems.some((i) => i.name.toLowerCase() === trimmed.toLowerCase())) {
          return fail('Статья с таким названием уже есть');
        }
        if (!Number.isFinite(plan) || plan < 0 || !Number.isFinite(fact) || fact < 0) {
          return fail('Суммы должны быть неотрицательными числами');
        }
        const now = nowISO();
        const item: BudgetItem = { id: uid('bi'), name: trimmed, plan, fact };
        const h: HistoryEntry = {
          id: uid('h'),
          entity: 'project',
          taskId: null,
          projectId,
          actorId: me.id,
          action: `Бюджет: добавлена статья «${trimmed}» (план ${formatMoney(plan)}, факт ${formatMoney(fact)})`,
          createdAt: now,
        };
        set({
          projects: state.projects.map((p) => (p.id === projectId ? { ...p, budgetItems: [...p.budgetItems, item] } : p)),
          history: [h, ...state.history],
        });
        return { ok: true, id: item.id };
      },

      removeBudgetItem: (projectId, itemId) => {
        const state = get();
        const me = getMe(state);
        const project = state.projects.find((p) => p.id === projectId);
        if (!me || !project) return fail('Объект не найден');
        if (!canManageBudget(me, project)) return fail('Нет прав на изменение бюджета объекта');
        const item = project.budgetItems.find((i) => i.id === itemId);
        if (!item) return fail('Статья бюджета не найдена');
        const now = nowISO();
        const h: HistoryEntry = {
          id: uid('h'),
          entity: 'project',
          taskId: null,
          projectId,
          actorId: me.id,
          action: `Бюджет: удалена статья «${item.name}»`,
          createdAt: now,
        };
        set({
          projects: state.projects.map((p) =>
            p.id === projectId ? { ...p, budgetItems: p.budgetItems.filter((i) => i.id !== itemId) } : p,
          ),
          history: [h, ...state.history],
        });
        return { ok: true };
      },

      /* --------------------------------- задачи ----------------------------- */
      createTask: (input) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        const project = state.projects.find((p) => p.id === input.projectId);
        if (!project) return fail('Выберите объект');
        if (!canManageProject(me, project)) return fail('Создавать этапы может ГИП объекта или администратор');
        if (project.status === 'archived') return fail('Нельзя создавать задачи в архивном объекте');
        if (!TASK_STAGES.includes(input.stage)) return fail('Выберите стадию');
        if (!TASK_STATUS_ORDER.includes(input.status)) return fail('Выберите статус');
        if (!PRIORITY_ORDER.includes(input.priority)) return fail('Выберите приоритет');
        const coreError = validateTaskCore(state, {
          title: input.title,
          projectId: input.projectId,
          assigneeId: input.assigneeId,
          duePlan: input.duePlan,
          hours: input.hours,
          budgetPlan: input.budgetPlan,
          budgetFact: input.budgetFact,
        });
        if (coreError) return fail(coreError);

        const now = nowISO();
        const id = uid('t');
        const code = `DRL-${state.nextCode}`;
        const status = input.status;

        // Зависимости («финиш-старт»): видимость, запрет открытого предшественника для «Готово»
        const deps = Array.from(new Set(input.dependsOn ?? []));
        const byId = indexTasks(state.tasks);
        for (const depId of deps) {
          const dep = state.tasks.find((t) => t.id === depId);
          if (!dep) return fail('Зависимая задача не найдена');
          if (!canViewTask(state, me, dep)) return fail('Нет доступа к задаче, выбранной в зависимости');
        }
        if (status === 'done') {
          const open = openPredecessors({ dependsOn: deps }, byId);
          if (open.length > 0) {
            return {
              ok: false,
              error: `Нельзя создать задачу в «Готово»: сначала завершите предшественника ${open
                .map((p) => `${p.code} «${p.title}»`)
                .join(', ')}.`,
              blockedBy: open.map((p) => p.code),
            };
          }
        }

        const task: Task = {
          id,
          code,
          title: input.title.trim(),
          description: input.description.trim(),
          projectId: input.projectId,
          stage: input.stage,
          status,
          assigneeId: input.assigneeId,
          authorId: me.id,
          priority: input.priority,
          duePlan: input.duePlan,
          dueFact: status === 'done' ? input.dueFact || todayISO() : null,
          budgetPlan: input.budgetPlan,
          budgetFact: input.budgetFact,
          dependsOn: deps,
          tags: input.tags.map((t) => t.trim()).filter(Boolean),
          files: input.files,
          hours: input.hours,
          createdAt: now,
          updatedAt: now,
        };
        byId[id] = task;
        if (deps.length > 0 && hasCycle(id, byId)) {
          return fail('Нельзя добавить зависимость: образуется цикл (взаимная зависимость)');
        }
        const h: HistoryEntry = {
          id: uid('h'),
          entity: 'task',
          taskId: id,
          projectId: input.projectId,
          actorId: me.id,
          action: `Задача создана: ${code} · ${task.title}`,
          createdAt: now,
        };
        const depEntries: HistoryEntry[] = deps.map((depId) => ({
          id: uid('h'),
          entity: 'task',
          taskId: id,
          projectId: input.projectId,
          actorId: me.id,
          action: `Добавлена зависимость: ${byId[depId]?.code ?? depId} (финиш-старт)`,
          createdAt: now,
        }));
        const notifs: AppNotification[] = [];
        if (task.assigneeId !== me.id) {
          notifs.push({
            id: uid('n'),
            userId: task.assigneeId,
            type: 'assigned',
            title: 'Вам назначена задача',
            text: `${code} · ${task.title}`,
            link: `/tasks/${id}`,
            createdAt: now,
            read: false,
            dedupeKey: null,
          });
        }
        set({
          tasks: [...state.tasks, task],
          history: [h, ...depEntries, ...state.history],
          notifications: [...notifs, ...state.notifications],
          nextCode: state.nextCode + 1,
        });
        return { ok: true, id, code };
      },

      updateTask: (id, patch) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        const task = state.tasks.find((t) => t.id === id);
        if (!task) return fail('Задача не найдена');
        if (!canViewTask(state, me, task)) return fail('Нет доступа к задаче');

        const full = canEditTask(state, me, task);
        const isParticipant = task.assigneeId === me.id || task.authorId === me.id;
        if (!full && !isParticipant) return fail('Недостаточно прав для изменения задачи');

        const patchRec = patch as Record<string, unknown>;
        const changedKeys = (Object.keys(patchRec) as (keyof typeof patch)[]).filter(
          (k) => patchRec[k as string] !== undefined && !sameValue(task[k as keyof Task], patchRec[k as string]),
        );
        if (changedKeys.length === 0) return { ok: true, id };

        if (!full) {
          const forbidden = changedKeys.filter((k) => k !== 'status' && k !== 'dueFact');
          if (forbidden.length > 0) return fail('Вы можете менять только статус и факт срока');
          if (!canChangeTaskStatus(state, me, task)) return fail('Недостаточно прав для смены статуса');
        }

        const draft: Task = { ...task };
        for (const k of changedKeys) {
          (draft as unknown as Record<string, unknown>)[k as string] = patchRec[k as string];
        }
        draft.title = String(draft.title ?? '').trim();
        draft.description = String(draft.description ?? '').trim();
        if (Array.isArray(draft.tags)) draft.tags = draft.tags.map((t) => String(t).trim()).filter(Boolean);
        else draft.tags = [];
        if (!Array.isArray(draft.files)) draft.files = [];
        draft.dependsOn = Array.isArray(draft.dependsOn) ? Array.from(new Set(draft.dependsOn)) : [];

        if (!TASK_STAGES.includes(draft.stage as TaskStage)) return fail('Некорректная стадия');
        if (!TASK_STATUS_ORDER.includes(draft.status as TaskStatus)) return fail('Некорректный статус');
        if (!PRIORITY_ORDER.includes(draft.priority as Priority)) return fail('Некорректный приоритет');

        // Объект
        const targetProject = state.projects.find((p) => p.id === draft.projectId);
        if (!targetProject) return fail('Объект не найден');
        if (draft.projectId !== task.projectId) {
          if (!canManageProject(me, targetProject)) return fail('Недостаточно прав для переноса задачи в другой объект');
          if (targetProject.status === 'archived') return fail('Нельзя перенести задачу в архивный объект');
          const hasLinks =
            task.dependsOn.length > 0 || state.tasks.some((t) => t.id !== task.id && t.dependsOn.includes(task.id));
          if (hasLinks) return fail('Нельзя перенести задачу со связями — сначала снимите зависимости');
        }

        const coreError = validateTaskCore(state, {
          title: draft.title,
          projectId: draft.projectId,
          assigneeId: draft.assigneeId,
          duePlan: draft.duePlan,
          hours: draft.hours,
          budgetPlan: draft.budgetPlan,
          budgetFact: draft.budgetFact,
        });
        if (coreError) return fail(coreError);

        // Зависимости: проверка существования, видимости, циклов
        const depsChanged = !sameValue(task.dependsOn, draft.dependsOn);
        const byId = indexTasks(state.tasks);
        if (depsChanged) {
          for (const depId of draft.dependsOn) {
            if (depId === task.id) return fail('Задача не может зависеть от самой себя');
            const dep = state.tasks.find((t) => t.id === depId);
            if (!dep) return fail('Зависимая задача не найдена');
            if (!canViewTask(state, me, dep)) return fail('Нет доступа к задаче, выбранной в зависимости');
          }
          byId[task.id] = { ...task, dependsOn: draft.dependsOn };
          if (hasCycle(task.id, byId)) {
            return fail('Нельзя добавить зависимость: образуется цикл (взаимная зависимость)');
          }
        }
        if (task.status === 'done' && draft.status === 'done') {
          const added = draft.dependsOn.filter((d) => !task.dependsOn.includes(d));
          const openAdded = added.map((d) => byId[d]).filter((p) => p && p.status !== 'done');
          if (openAdded.length > 0) {
            return fail(
              `Задача уже в «Готово». Сначала верните её в работу или выберите завершённого предшественника (${openAdded
                .map((p) => p.code)
                .join(', ')}).`,
            );
          }
        }

        // Статус и правило «финиш-старт»
        const statusChanged = draft.status !== task.status;
        if (statusChanged && draft.status === 'done') {
          const open = openPredecessors({ dependsOn: draft.dependsOn }, byId);
          if (open.length > 0) {
            return {
              ok: false,
              error: `Нельзя перевести в «Готово»: сначала завершите предшественника ${open
                .map((p) => `${p.code} «${p.title}»`)
                .join(', ')}.`,
              blockedBy: open.map((p) => p.code),
            };
          }
        }
        if (draft.status === 'done') {
          if (!draft.dueFact) draft.dueFact = todayISO();
        } else {
          draft.dueFact = null;
        }

        // История изменений
        const now = nowISO();
        const userName = (uidStr: string) => state.users.find((u) => u.id === uidStr)?.name ?? '—';
        const projectName = (pid: string) => state.projects.find((p) => p.id === pid)?.name ?? '—';
        const taskCode = (tid: string) => state.tasks.find((t) => t.id === tid)?.code ?? tid;
        const changes: string[] = [];
        if (task.title !== draft.title) changes.push(`Название: «${task.title}» → «${draft.title}»`);
        if (task.description !== draft.description) changes.push('Изменено описание');
        if (task.projectId !== draft.projectId) changes.push(`Объект: ${projectName(task.projectId)} → ${projectName(draft.projectId)}`);
        if (task.stage !== draft.stage) changes.push(`Стадия: ${TASK_STAGE_LABELS[task.stage]} → ${TASK_STAGE_LABELS[draft.stage]}`);
        if (task.status !== draft.status) {
          changes.push(`Статус: ${TASK_STATUS_LABELS[task.status]} → ${TASK_STATUS_LABELS[draft.status]}`);
        }
        if (task.assigneeId !== draft.assigneeId) {
          changes.push(`Исполнитель: ${userName(task.assigneeId)} → ${userName(draft.assigneeId)}`);
        }
        if (task.priority !== draft.priority) changes.push(`Приоритет: ${PRIORITY_LABELS[task.priority]} → ${PRIORITY_LABELS[draft.priority]}`);
        if (task.duePlan !== draft.duePlan) changes.push(`Срок план: ${formatDate(task.duePlan)} → ${formatDate(draft.duePlan)}`);
        if ((task.dueFact ?? null) !== (draft.dueFact ?? null)) {
          changes.push(`Срок факт: ${formatDate(task.dueFact)} → ${formatDate(draft.dueFact)}`);
        }
        if (task.budgetPlan !== draft.budgetPlan) {
          changes.push(`Бюджет план: ${formatMoney(task.budgetPlan)} → ${formatMoney(draft.budgetPlan)}`);
        }
        if (task.budgetFact !== draft.budgetFact) {
          changes.push(`Бюджет факт: ${formatMoney(task.budgetFact)} → ${formatMoney(draft.budgetFact)}`);
        }
        if (task.hours !== draft.hours) changes.push(`Плановые часы: ${task.hours} → ${draft.hours}`);
        if (!sameValue(task.tags, draft.tags)) changes.push(`Теги: ${draft.tags.length ? draft.tags.join(', ') : '—'}`);
        draft.dependsOn
          .filter((d) => !task.dependsOn.includes(d))
          .forEach((d) => changes.push(`Добавлена зависимость: ${taskCode(d)} (финиш-старт)`));
        task.dependsOn
          .filter((d) => !draft.dependsOn.includes(d))
          .forEach((d) => changes.push(`Снята зависимость: ${taskCode(d)}`));
        draft.files
          .filter((f) => !task.files.some((x) => x.id === f.id))
          .forEach((f) => changes.push(`Прикреплён файл: ${f.name}`));
        task.files
          .filter((f) => !draft.files.some((x) => x.id === f.id))
          .forEach((f) => changes.push(`Удалён файл: ${f.name}`));

        if (changes.length === 0) return { ok: true, id };

        const entries: HistoryEntry[] = changes.map((action) => ({
          id: uid('h'),
          entity: 'task',
          taskId: id,
          projectId: draft.projectId,
          actorId: me.id,
          action,
          createdAt: now,
        }));

        // Уведомления
        const notifs: AppNotification[] = [];
        const notified = new Set<string>();
        const notify = (userId: string, type: NotificationType, title: string, text: string, link: string) => {
          if (userId === me.id) return;
          const key = `${userId}:${type}`;
          if (notified.has(key)) return;
          const u = state.users.find((x) => x.id === userId);
          if (!u || !u.isActive) return;
          notified.add(key);
          notifs.push({ id: uid('n'), userId, type, title, text, link, createdAt: now, read: false, dedupeKey: null });
        };

        if (statusChanged) {
          const text = `${draft.code} ${draft.title}: ${TASK_STATUS_LABELS[task.status]} → ${TASK_STATUS_LABELS[draft.status]}`;
          notify(task.authorId, 'status_changed', 'Изменён статус задачи', text, `/tasks/${id}`);
          notify(draft.assigneeId, 'status_changed', 'Изменён статус задачи', text, `/tasks/${id}`);
        }
        if (task.assigneeId !== draft.assigneeId) {
          notify(draft.assigneeId, 'assigned', 'Вам назначена задача', `${draft.code} · ${draft.title}`, `/tasks/${id}`);
        }
        if (task.duePlan !== draft.duePlan) {
          notify(
            draft.assigneeId,
            'due_changed',
            'Изменён срок задачи',
            `${draft.code} ${draft.title}: ${formatDate(task.duePlan)} → ${formatDate(draft.duePlan)}`,
            `/tasks/${id}`,
          );
        }
        if (task.budgetPlan !== draft.budgetPlan || task.budgetFact !== draft.budgetFact) {
          const gipId = state.projects.find((p) => p.id === draft.projectId)?.gipId;
          const recipients = state.users.filter((u) => u.role === 'admin' || u.id === gipId);
          recipients.forEach((u) =>
            notify(
              u.id,
              'budget_changed',
              'Изменился бюджет',
              `${draft.code} ${draft.title}: план ${formatMoney(draft.budgetPlan)}, факт ${formatMoney(draft.budgetFact)}`,
              `/tasks/${id}`,
            ),
          );
        }

        set({
          tasks: state.tasks.map((t) => (t.id === id ? { ...draft, updatedAt: now } : t)),
          history: [...entries, ...state.history],
          notifications: [...notifs, ...state.notifications],
        });
        return { ok: true, id };
      },

      changeTaskStatus: (id, status) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        const task = state.tasks.find((t) => t.id === id);
        if (!task) return fail('Задача не найдена');
        if (!canViewTask(state, me, task)) return fail('Нет доступа к задаче');
        if (!canChangeTaskStatus(state, me, task)) return fail('Недостаточно прав для смены статуса');
        if (!TASK_STATUS_ORDER.includes(status)) return fail('Некорректный статус');
        if (task.status === status) return { ok: true };

        const byId = indexTasks(state.tasks);
        if (status === 'done') {
          const open = openPredecessors(task, byId);
          if (open.length > 0) {
            return {
              ok: false,
              error: `Нельзя перевести в «Готово»: сначала завершите предшественника ${open
                .map((p) => `${p.code} «${p.title}»`)
                .join(', ')}.`,
              blockedBy: open.map((p) => p.code),
            };
          }
        }

        const now = nowISO();
        const updated: Task = {
          ...task,
          status,
          dueFact: status === 'done' ? todayISO() : null,
          updatedAt: now,
        };
        const h: HistoryEntry = {
          id: uid('h'),
          entity: 'task',
          taskId: id,
          projectId: task.projectId,
          actorId: me.id,
          action: `Статус: ${TASK_STATUS_LABELS[task.status]} → ${TASK_STATUS_LABELS[status]}`,
          createdAt: now,
        };
        const notifs: AppNotification[] = [];
        const recips = new Set<string>([task.authorId, task.assigneeId]);
        recips.forEach((rid) => {
          if (rid === me.id) return;
          const u = state.users.find((x) => x.id === rid);
          if (!u || !u.isActive) return;
          notifs.push({
            id: uid('n'),
            userId: rid,
            type: 'status_changed',
            title: 'Изменён статус задачи',
            text: `${task.code} ${task.title}: ${TASK_STATUS_LABELS[task.status]} → ${TASK_STATUS_LABELS[status]}`,
            link: `/tasks/${id}`,
            createdAt: now,
            read: false,
            dedupeKey: null,
          });
        });
        set({
          tasks: state.tasks.map((t) => (t.id === id ? updated : t)),
          history: [h, ...state.history],
          notifications: [...notifs, ...state.notifications],
        });
        return { ok: true };
      },

      addDependency: (taskId, dependsOnId) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        const task = state.tasks.find((t) => t.id === taskId);
        const dep = state.tasks.find((t) => t.id === dependsOnId);
        if (!task || !dep) return fail('Задача не найдена');
        if (!canViewTask(state, me, task)) return fail('Нет доступа к задаче');
        if (!canEditTask(state, me, task)) return fail('Управлять зависимостями может ГИП объекта, постановщик или администратор');
        if (!canViewTask(state, me, dep)) return fail('Нет доступа к выбранной задаче');
        if (taskId === dependsOnId) return fail('Задача не может зависеть от самой себя');
        if (task.dependsOn.includes(dependsOnId)) return fail('Такая зависимость уже существует');
        if (wouldCreateCycle(taskId, dependsOnId, state.tasks)) {
          return fail('Нельзя добавить зависимость: образуется цикл (взаимная зависимость)');
        }
        if (task.status === 'done' && dep.status !== 'done') {
          return fail('Задача уже в «Готово». Сначала верните её в работу или выберите завершённого предшественника.');
        }
        const now = nowISO();
        const h: HistoryEntry = {
          id: uid('h'),
          entity: 'task',
          taskId,
          projectId: task.projectId,
          actorId: me.id,
          action: `Добавлена зависимость: ${dep.code} (финиш-старт)`,
          createdAt: now,
        };
        set({
          tasks: state.tasks.map((t) =>
            t.id === taskId ? { ...t, dependsOn: [...t.dependsOn, dependsOnId], updatedAt: now } : t,
          ),
          history: [h, ...state.history],
        });
        return { ok: true };
      },

      removeDependency: (taskId, dependsOnId) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        const task = state.tasks.find((t) => t.id === taskId);
        const dep = state.tasks.find((t) => t.id === dependsOnId);
        if (!task) return fail('Задача не найдена');
        if (!canViewTask(state, me, task)) return fail('Нет доступа к задаче');
        if (!canEditTask(state, me, task)) return fail('Управлять зависимостями может ГИП объекта, постановщик или администратор');
        if (!task.dependsOn.includes(dependsOnId)) return fail('Зависимость не найдена');
        const now = nowISO();
        const h: HistoryEntry = {
          id: uid('h'),
          entity: 'task',
          taskId,
          projectId: task.projectId,
          actorId: me.id,
          action: `Снята зависимость: ${dep?.code ?? dependsOnId}`,
          createdAt: now,
        };
        set({
          tasks: state.tasks.map((t) =>
            t.id === taskId ? { ...t, dependsOn: t.dependsOn.filter((d) => d !== dependsOnId), updatedAt: now } : t,
          ),
          history: [h, ...state.history],
        });
        return { ok: true };
      },

      /* ------------------------------- комментарии -------------------------- */
      addComment: (taskId, text) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        const task = state.tasks.find((t) => t.id === taskId);
        if (!task) return fail('Задача не найдена');
        if (!canComment(state, me, task)) return fail('Нет доступа к задаче');
        const trimmed = text.trim();
        if (!trimmed) return fail('Введите текст комментария');
        const now = nowISO();
        const comment: Comment = {
          id: uid('c'),
          taskId,
          authorId: me.id,
          text: trimmed,
          createdAt: now,
          updatedAt: null,
        };
        const notifs: AppNotification[] = [];
        const recips = new Set<string>([task.assigneeId, task.authorId]);
        recips.forEach((rid) => {
          if (rid === me.id) return;
          const u = state.users.find((x) => x.id === rid);
          if (!u || !u.isActive) return;
          notifs.push({
            id: uid('n'),
            userId: rid,
            type: 'comment',
            title: 'Новый комментарий',
            text: `${me.name} в задаче ${task.code}: «${trimmed.length > 90 ? `${trimmed.slice(0, 90)}…` : trimmed}»`,
            link: `/tasks/${taskId}`,
            createdAt: now,
            read: false,
            dedupeKey: null,
          });
        });
        set({
          comments: [...state.comments, comment],
          notifications: [...notifs, ...state.notifications],
        });
        return { ok: true, id: comment.id };
      },

      editComment: (id, text) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        const comment = state.comments.find((c) => c.id === id);
        if (!comment) return fail('Комментарий не найден');
        if (!canManageComment(me, comment)) return fail('Редактировать можно только свои комментарии');
        const trimmed = text.trim();
        if (!trimmed) return fail('Текст комментария не может быть пустым');
        set({
          comments: state.comments.map((c) => (c.id === id ? { ...c, text: trimmed, updatedAt: nowISO() } : c)),
        });
        return { ok: true };
      },

      deleteComment: (id) => {
        const state = get();
        const me = getMe(state);
        if (!me) return fail('Требуется авторизация');
        const comment = state.comments.find((c) => c.id === id);
        if (!comment) return fail('Комментарий не найден');
        if (!canManageComment(me, comment)) return fail('Удалять можно только свои комментарии');
        set({ comments: state.comments.filter((c) => c.id !== id) });
        return { ok: true };
      },

      /* ------------------------------ уведомления --------------------------- */
      markNotificationRead: (id) => {
        const state = get();
        set({
          notifications: state.notifications.map((n) =>
            n.id === id && n.userId === state.currentUserId ? { ...n, read: true } : n,
          ),
        });
      },

      markAllNotificationsRead: () => {
        const state = get();
        set({
          notifications: state.notifications.map((n) =>
            n.userId === state.currentUserId ? { ...n, read: true } : n,
          ),
        });
      },

      checkDeadlines: () => {
        const state = get();
        const today = todayISO();
        const now = nowISO();
        const existing = new Set<string>();
        state.notifications.forEach((n) => {
          if (n.dedupeKey) existing.add(n.dedupeKey);
        });
        const toAdd: AppNotification[] = [];

        const push = (userId: string, type: NotificationType, title: string, text: string, link: string, key: string) => {
          const u = state.users.find((x) => x.id === userId);
          if (!u || !u.isActive) return;
          toAdd.push({ id: uid('n'), userId, type, title, text, link, createdAt: now, read: false, dedupeKey: key });
        };

        state.tasks.forEach((t) => {
          if (t.status === 'done') return;
          const project = state.projects.find((p) => p.id === t.projectId);
          if (t.duePlan < today) {
            const key = `overdue:${t.id}:${t.duePlan}`;
            if (existing.has(key)) return;
            existing.add(key);
            const recips = new Set<string>([t.assigneeId]);
            if (project) recips.add(project.gipId);
            recips.forEach((rid) =>
              push(
                rid,
                'overdue',
                'Задача просрочена',
                `${t.code} ${t.title}: срок был ${formatDate(t.duePlan)}`,
                `/tasks/${t.id}`,
                key,
              ),
            );
          } else {
            const left = diffDays(today, t.duePlan);
            if (left <= 3) {
              const key = `soon:${t.id}:${t.duePlan}`;
              if (existing.has(key)) return;
              existing.add(key);
              push(
                t.assigneeId,
                'deadline_soon',
                'Приближается дедлайн',
                `${t.code} ${t.title}: срок ${formatDate(t.duePlan)}`,
                `/tasks/${t.id}`,
                key,
              );
            }
          }
        });

        if (toAdd.length > 0) {
          set({ notifications: [...toAdd, ...state.notifications] });
        }
      },

      /* ----------------------------- демо-данные ---------------------------- */
      resetDemo: () => {
        const state = get();
        const demo = buildDemoData();
        const keep = demo.users.some((u) => u.id === state.currentUserId);
        set({
          ...demo,
          currentUserId: keep ? state.currentUserId : null,
        });
      },
    }),
    {
      name: 'draftline.v1',
      version: 1,
      partialize: (state) => ({
        users: state.users,
        projects: state.projects,
        tasks: state.tasks,
        comments: state.comments,
        history: state.history,
        notifications: state.notifications,
        nextCode: state.nextCode,
        currentUserId: state.currentUserId,
        theme: state.theme,
      }),
    },
  ),
);

/** Хук текущего пользователя */
export function useCurrentUser(): User | null {
  return useAppStore((s) => s.users.find((u) => u.id === s.currentUserId) ?? null);
}
