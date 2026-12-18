import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  Mail,
  Moon,
  Palette,
  RotateCcw,
  Save,
  Sun,
  Trash2,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import type { Theme } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { toast } from '../store/useToast';
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from '../lib/labels';
import { PageHeader } from '../components/PageHeader';
import { Avatar } from '../components/Avatar';
import { RoleBadge } from '../components/Badge';

/** Максимальный размер фото профиля — 300 КБ */
const MAX_AVATAR_BYTES = 300 * 1024;

function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          className="input pr-12"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-lg text-graphite-500 hover:text-graphite dark:text-graphite-400 dark:hover:text-graphite-200"
          aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}
          title={show ? 'Скрыть пароль' : 'Показать пароль'}
        >
          {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
}

const THEME_OPTIONS: { value: Theme; label: string; hint: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Светлая', hint: 'Чертёж на бумаге', icon: Sun },
  { value: 'dark', label: 'Тёмная', hint: 'Для работы вечером', icon: Moon },
];

export function SettingsPage() {
  const me = useCurrentUser();
  const theme = useAppStore((s) => s.theme);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const changePassword = useAppStore((s) => s.changePassword);
  const setTheme = useAppStore((s) => s.setTheme);
  const resetDemo = useAppStore((s) => s.resetDemo);

  /* ------------------------------- профиль ------------------------------- */
  const [name, setName] = useState(me?.name ?? '');
  const [position, setPosition] = useState(me?.position ?? '');
  const [avatarDraft, setAvatarDraft] = useState<string | null>(me?.avatar ?? null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!me) return;
    setName(me.name);
    setPosition(me.position);
    setAvatarDraft(me.avatar);
    // Синхронизация полей при смене пользователя или сохранении профиля
  }, [me?.id, me?.name, me?.position, me?.avatar]);

  /* ------------------------------- пароль -------------------------------- */
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwError, setPwError] = useState('');

  if (!me) return null;

  const dirty = name !== me.name || position !== me.position || avatarDraft !== me.avatar;
  const avatarPreview = { ...me, name: name.trim() || me.name, avatar: avatarDraft };

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Можно загрузить только изображение (PNG, JPG, WEBP, GIF)');
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      toast.error('Файл слишком большой: максимум 300 КБ');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatarDraft(reader.result);
    };
    reader.onerror = () => toast.error('Не удалось прочитать файл');
    reader.readAsDataURL(file);
  };

  const submitProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Имя не может быть пустым');
      return;
    }
    const res = updateProfile({ name, position, avatar: avatarDraft });
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.success('Профиль сохранён');
  };

  const resetProfileDraft = () => {
    setName(me.name);
    setPosition(me.position);
    setAvatarDraft(me.avatar);
  };

  const submitPassword = (e: FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (!currentPw || !newPw || !confirmPw) {
      setPwError('Заполните все поля: текущий пароль, новый пароль и подтверждение');
      return;
    }
    if (newPw.length < 4) {
      setPwError('Новый пароль должен содержать не менее 4 символов');
      return;
    }
    if (newPw !== confirmPw) {
      setPwError('Подтверждение не совпадает с новым паролем');
      return;
    }
    if (newPw === currentPw) {
      setPwError('Новый пароль должен отличаться от текущего');
      return;
    }
    const res = changePassword(currentPw, newPw);
    if (!res.ok) {
      setPwError(res.error);
      return;
    }
    setCurrentPw('');
    setNewPw('');
    setConfirmPw('');
    toast.success('Пароль изменён');
  };

  const onResetDemo = () => {
    const ok = window.confirm(
      'Сбросить все данные к демо-состоянию? Объекты, задачи, пользователи, комментарии, уведомления и бюджет вернутся к исходным; все внесённые изменения будут потеряны.',
    );
    if (!ok) return;
    resetDemo();
    // Демо-аккаунт остаётся в сессии, созданный вручную — потребует повторного входа
    if (useAppStore.getState().currentUserId) {
      toast.success('Демо-данные восстановлены');
    }
  };

  return (
    <div>
      <PageHeader
        title="Настройки"
        subtitle="Профиль, пароль, оформление и сброс демо-данных. Изменения профиля и пароля сохраняются в браузере."
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Профиль */}
          <section className="card p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blueprint-light text-blueprint dark:bg-blueprint/50 dark:text-blueprint-200">
                <UserIcon className="h-5 w-5" />
              </span>
              <div>
                <h2 className="section-title">Профиль</h2>
                <p className="mt-0.5 text-sm text-graphite-500 dark:text-graphite-400">
                  Имя, должность и фото видны другим сотрудникам в задачах, комментариях, команде и поиске.
                </p>
              </div>
            </div>

            <form onSubmit={submitProfile} className="mt-5 space-y-5" noValidate>
              {/* Фото */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <Avatar user={avatarPreview} size="xl" className="ring-4 ring-paper dark:ring-night" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">Фото профиля</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-graphite-500 dark:text-graphite-400">
                    PNG, JPG, WEBP или GIF, не больше 300 КБ. Файл читается локально и хранится в браузере как data URL —
                    на сервер ничего не отправляется.
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={onFileChange}
                      aria-label="Загрузить фото профиля"
                    />
                    <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()}>
                      <Upload className="h-4 w-4" />
                      {avatarDraft ? 'Заменить фото' : 'Загрузить фото'}
                    </button>
                    {avatarDraft && (
                      <button
                        type="button"
                        className="btn-ghost text-amber-dark hover:bg-amber-light dark:text-amber-300 dark:hover:bg-amber/15"
                        onClick={() => setAvatarDraft(null)}
                      >
                        <Trash2 className="h-4 w-4" />
                        Удалить фото
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="st-name">
                    Имя и фамилия *
                  </label>
                  <input
                    id="st-name"
                    className="input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Анна Крылова"
                    autoComplete="name"
                  />
                </div>
                <div>
                  <label className="label" htmlFor="st-position">
                    Должность
                  </label>
                  <input
                    id="st-position"
                    className="input"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    placeholder="Ведущий инженер-конструктор"
                    autoComplete="organization-title"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 dark:border-graphite-700 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-graphite-500 dark:text-graphite-400">
                  {dirty ? 'Есть несохранённые изменения' : 'Все изменения сохранены'}
                </p>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button type="button" className="btn-secondary" onClick={resetProfileDraft} disabled={!dirty}>
                    <RotateCcw className="h-4 w-4" />
                    Отменить
                  </button>
                  <button type="submit" className="btn-primary" disabled={!dirty}>
                    <Save className="h-4 w-4" />
                    Сохранить профиль
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Смена пароля */}
          <section className="card p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300">
                <KeyRound className="h-5 w-5" />
              </span>
              <div>
                <h2 className="section-title">Смена пароля</h2>
                <p className="mt-0.5 text-sm text-graphite-500 dark:text-graphite-400">
                  Пароль используется для входа по e-mail. Минимальная длина — 4 символа.
                </p>
              </div>
            </div>

            <form onSubmit={submitPassword} className="mt-5 space-y-4" noValidate>
              <div className="grid gap-4 sm:grid-cols-3">
                <PasswordField
                  id="st-pw-current"
                  label="Текущий пароль"
                  value={currentPw}
                  onChange={(v) => {
                    setCurrentPw(v);
                    if (pwError) setPwError('');
                  }}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <PasswordField
                  id="st-pw-new"
                  label="Новый пароль"
                  value={newPw}
                  onChange={(v) => {
                    setNewPw(v);
                    if (pwError) setPwError('');
                  }}
                  placeholder="Не менее 4 символов"
                  autoComplete="new-password"
                />
                <PasswordField
                  id="st-pw-confirm"
                  label="Повторите новый пароль"
                  value={confirmPw}
                  onChange={(v) => {
                    setConfirmPw(v);
                    if (pwError) setPwError('');
                  }}
                  placeholder="Ещё раз"
                  autoComplete="new-password"
                />
              </div>

              {pwError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-amber bg-amber-light px-3 py-2.5 text-sm text-amber-900 dark:border-amber/60 dark:bg-amber-950/60 dark:text-amber-100"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{pwError}</span>
                </div>
              )}

              <div className="flex flex-col gap-2 border-t border-line pt-4 dark:border-graphite-700 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-start gap-1.5 text-xs leading-relaxed text-graphite-500 dark:text-graphite-400">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Демо-аккаунты изначально используют пароль demo123. Сброс демо-данных возвращает его.
                </p>
                <button
                  type="submit"
                  className="btn-primary shrink-0"
                  disabled={!currentPw || !newPw || !confirmPw}
                >
                  <Lock className="h-4 w-4" />
                  Изменить пароль
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Боковая колонка */}
        <div className="space-y-5">
          {/* Учётная запись */}
          <section className="card p-4 sm:p-5">
            <h2 className="section-title">Учётная запись</h2>
            <p className="mt-0.5 text-sm text-graphite-500 dark:text-graphite-400">
              E-mail и роль назначает администратор — изменить их самостоятельно нельзя.
            </p>

            <dl className="mt-4 space-y-3">
              <div>
                <dt className="label">E-mail (логин)</dt>
                <dd className="flex items-center gap-2 rounded-lg border border-line bg-white px-3 py-2.5 text-sm dark:border-graphite-700 dark:bg-night/50">
                  <Mail className="h-4 w-4 shrink-0 text-graphite-400" />
                  <span className="min-w-0 break-all">{me.email}</span>
                </dd>
              </div>
              <div>
                <dt className="label">Роль</dt>
                <dd className="rounded-lg border border-line bg-white px-3 py-2.5 dark:border-graphite-700 dark:bg-night/50">
                  <div className="flex flex-wrap items-center gap-2">
                    <RoleBadge role={me.role} />
                    <span className="text-sm font-medium">{ROLE_LABELS[me.role]}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-graphite-500 dark:text-graphite-400">
                    {ROLE_DESCRIPTIONS[me.role]}
                  </p>
                </dd>
              </div>
            </dl>

            {me.role === 'admin' ? (
              <Link to="/users" className="btn-secondary mt-4 w-full">
                Открыть пользователей
              </Link>
            ) : (
              <p className="mt-4 rounded-lg bg-white px-3 py-2 text-xs leading-relaxed text-graphite-500 dark:bg-night/50 dark:text-graphite-400">
                Чтобы изменить e-mail, роль или объект субподрядчика, обратитесь к администратору.
              </p>
            )}
          </section>

          {/* Тема оформления */}
          <section className="card p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300">
                <Palette className="h-5 w-5" />
              </span>
              <div>
                <h2 className="section-title">Оформление</h2>
                <p className="mt-0.5 text-sm text-graphite-500 dark:text-graphite-400">
                  Тема применяется сразу и сохраняется между сессиями.
                </p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2" role="group" aria-label="Тема оформления">
              {THEME_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTheme(opt.value)}
                    className={`relative rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-teal bg-teal-light/50 ring-2 ring-teal/30 dark:border-teal/70 dark:bg-teal/10'
                        : 'border-line bg-white hover:border-teal/50 dark:border-graphite-700 dark:bg-surface dark:hover:border-teal/50'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon
                        className={`h-4 w-4 ${active ? 'text-teal-dark dark:text-teal-300' : 'text-graphite-500 dark:text-graphite-400'}`}
                      />
                      <span className="text-sm font-semibold">{opt.label}</span>
                      {active && <Check className="ml-auto h-4 w-4 text-teal-dark dark:text-teal-300" />}
                    </span>
                    <span className="mt-1 block text-xs text-graphite-500 dark:text-graphite-400">{opt.hint}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Сброс демо-данных */}
          <section className="card border-amber/40 p-4 sm:p-5 dark:border-amber/30">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300">
                <RotateCcw className="h-5 w-5" />
              </span>
              <div>
                <h2 className="section-title">Демо-данные</h2>
                <p className="mt-0.5 text-sm text-graphite-500 dark:text-graphite-400">
                  Вернуть объекты, задачи, пользователей, комментарии, уведомления и бюджет к исходному демо-состоянию.
                </p>
              </div>
            </div>

            <ul className="mt-4 space-y-1.5 text-xs leading-relaxed text-graphite-600 dark:text-graphite-300">
              <li className="flex gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber" />
                Все внесённые изменения, включая созданные объекты, задачи и пользователей, будут потеряны.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber" />
                Для демо-аккаунтов сессия сохранится; если вы вошли под созданной учётной записью, потребуется войти
                заново.
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber" />
                Выбранная тема оформления при сбросе не меняется.
              </li>
            </ul>

            <button type="button" className="btn-accent mt-4 w-full" onClick={onResetDemo}>
              <RotateCcw className="h-4 w-4" />
              Сбросить демо-данные
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
