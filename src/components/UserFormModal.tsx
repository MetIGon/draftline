import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ShieldAlert } from 'lucide-react';
import type { Role, User } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { toast } from '../store/useToast';
import { ALL_ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS } from '../lib/labels';
import { Modal } from './Modal';

export function UserFormModal({
  open,
  onClose,
  user,
}: {
  open: boolean;
  onClose: () => void;
  user?: User | null;
}) {
  const me = useCurrentUser();
  const projects = useAppStore((s) => s.projects);
  const createUser = useAppStore((s) => s.createUser);
  const updateUser = useAppStore((s) => s.updateUser);

  const isEdit = !!user;
  const isSelf = !!user && user.id === me?.id;

  const [name, setName] = useState('');
  const [position, setPosition] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('staff');
  const [projectId, setProjectId] = useState('');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);

  const projectOptions = useMemo(() => projects, [projects]);

  useEffect(() => {
    if (!open) return;
    if (user) {
      setName(user.name);
      setPosition(user.position);
      setEmail(user.email);
      setRole(user.role);
      setProjectId(user.projectId ?? '');
      setPassword('');
      setIsActive(user.isActive);
    } else {
      setName('');
      setPosition('');
      setEmail('');
      setRole('staff');
      setProjectId('');
      setPassword('');
      setIsActive(true);
    }
  }, [open, user]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast.error('Укажите имя сотрудника');
    if (!email.trim()) return toast.error('Укажите e-mail');
    if (!isEdit && password.length < 4) return toast.error('Пароль должен содержать не менее 4 символов');
    if (role === 'subcontractor' && !projectId) return toast.error('Для субподрядчика выберите объект');

    const input = {
      name,
      position,
      email,
      role,
      projectId: role === 'subcontractor' ? projectId : null,
      password,
      isActive,
    };

    if (isEdit && user) {
      const res = updateUser(user.id, input);
      if (!res.ok) return toast.error(res.error);
      toast.success('Пользователь сохранён');
    } else {
      const res = createUser(input);
      if (!res.ok) return toast.error(res.error);
      toast.success('Пользователь создан');
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Редактирование пользователя' : 'Новый пользователь'}
      size="md"
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="uf-name">
              Имя и фамилия *
            </label>
            <input
              id="uf-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Анна Крылова"
              autoFocus
            />
          </div>
          <div>
            <label className="label" htmlFor="uf-position">
              Должность
            </label>
            <input
              id="uf-position"
              className="input"
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              placeholder="Ведущий инженер-конструктор"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="uf-email">
              E-mail (логин) *
            </label>
            <input
              id="uf-email"
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@draftline.ru"
              autoComplete="off"
            />
          </div>
          <div>
            <label className="label" htmlFor="uf-password">
              {isEdit ? 'Новый пароль' : 'Пароль *'}
            </label>
            <input
              id="uf-password"
              type="text"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isEdit ? 'Оставьте пустым, чтобы не менять' : 'Не менее 4 символов'}
              autoComplete="off"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="uf-role">
            Роль *
          </label>
          <select
            id="uf-role"
            className="input"
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            disabled={isSelf}
          >
            {ALL_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
          <p className="mt-1.5 rounded-lg bg-white px-3 py-2 text-xs leading-relaxed text-graphite-600 dark:bg-night/60 dark:text-graphite-400">
            {ROLE_DESCRIPTIONS[role]}
          </p>
          {isSelf && (
            <p className="mt-1 text-xs text-graphite-500 dark:text-graphite-400">
              Роль и активность собственной учётной записи изменить нельзя.
            </p>
          )}
        </div>

        {role === 'subcontractor' && (
          <div>
            <label className="label" htmlFor="uf-project">
              Объект субподрядчика *
            </label>
            <select id="uf-project" className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              <option value="">— выберите объект —</option>
              {projectOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-relaxed text-amber-dark dark:text-amber-300">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Субподрядчик видит только свои задачи на этом объекте. Бюджеты и чужие задачи ему недоступны.
            </p>
          </div>
        )}

        {isEdit && (
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2.5 text-sm dark:border-graphite-700">
            <input
              type="checkbox"
              className="h-4 w-4 accent-teal"
              checked={isActive}
              disabled={isSelf}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <span>
              <span className="font-medium">Учётная запись активна</span>
              <span className="block text-xs text-graphite-500 dark:text-graphite-400">
                Деактивированный сотрудник не сможет войти в систему.
              </span>
            </span>
          </label>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 dark:border-graphite-700 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="btn-primary">
            {isEdit ? 'Сохранить' : 'Создать пользователя'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
