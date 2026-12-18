import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { Logo, LogoMark } from '../components/Logo';
import { Avatar } from '../components/Avatar';
import { RoleBadge } from '../components/Badge';

const FEATURES = [
  'Объекты и стадии П / Р в одном контуре',
  'Доска и график работ с план/факт по срокам',
  'Зависимости «финиш-старт»: этап не закроется раньше предшественника',
  'Загрузка штатных, удалённых сотрудников и субподрядчиков',
  'План/факт по бюджету и уведомления внутри приложения',
];

export function LoginPage() {
  const me = useCurrentUser();
  const users = useAppStore((s) => s.users);
  const login = useAppStore((s) => s.login);
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  if (me) return <Navigate to="/" replace />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Введите e-mail и пароль');
      return;
    }
    const res = login(email, password);
    if (!res.ok) {
      setError(res.error ?? 'Не удалось войти');
      return;
    }
    navigate('/', { replace: true });
  };

  const quickLogin = (userId: string) => {
    const user = users.find((u) => u.id === userId);
    if (!user) return;
    setEmail(user.email);
    setPassword(user.password);
    setError('');
    const res = login(user.email, user.password);
    if (!res.ok) {
      setError(res.error ?? 'Не удалось войти');
      return;
    }
    navigate('/', { replace: true });
  };

  const demoUsers = users.filter((u) => u.isActive);

  return (
    <div className="bg-blueprint-grid flex min-h-screen items-center justify-center px-3 py-6 sm:px-6 sm:py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-2xl border border-line/70 bg-paper shadow-2xl dark:border-graphite-700/70 dark:bg-surface lg:grid-cols-[1.02fr_1fr]">
        {/* Брендинг */}
        <div className="bg-blueprint relative flex flex-col justify-between p-6 text-white sm:p-8">
          <div>
            <Logo variant="light" />
            <h1 className="heading-1 mt-7">Один контур вместо таблиц</h1>
            <p className="body-l mt-4 max-w-md text-white/80">
              DraftLine — трекер объектов проектирования: объекты, этапы, исполнители, субподряд, сроки и бюджет в одном
              экране. Проектировщик заходит и сразу видит свой этап.
            </p>
            <ul className="mt-5 space-y-2.5">
              {FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-sm text-white/90">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber" />
                  {f}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-8 hidden items-center gap-3 rounded-xl border border-white/15 bg-white/5 p-3 text-xs leading-relaxed text-white/75 lg:flex">
            <ShieldCheck className="h-5 w-5 shrink-0 text-teal" />
            <span>
              5 ролей доступа. Субподрядчик видит только свои задачи своего объекта — без бюджета и чужих задач.
            </span>
          </div>
        </div>

        {/* Форма входа */}
        <div className="flex flex-col p-5 sm:p-8">
          <div className="mb-5 lg:hidden">
            <div className="flex items-center gap-2 text-blueprint dark:text-white">
              <LogoMark className="h-8 w-8" />
              <span className="font-display text-xl font-semibold">DraftLine</span>
            </div>
          </div>

          <h2 className="heading-2">Вход в систему</h2>
          <p className="mt-1 text-sm text-graphite-500 dark:text-graphite-400">
            Введите e-mail и пароль. Аккаунты создаёт администратор.
          </p>

          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            <div>
              <label className="label" htmlFor="login-email">
                E-mail
              </label>
              <input
                id="login-email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="name@draftline.ru"
                autoComplete="username"
                autoFocus
              />
            </div>
            <div>
              <label className="label" htmlFor="login-password">
                Пароль
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="input pr-12"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center rounded-r-lg text-graphite-500 hover:text-graphite dark:text-graphite-400 dark:hover:text-graphite-200"
                  aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                  title={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-amber bg-amber-light px-3 py-2.5 text-sm text-amber-900 dark:border-amber/60 dark:bg-amber-950/60 dark:text-amber-100"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="btn-primary w-full">
              <LogIn className="h-4 w-4" />
              Войти
            </button>
          </form>

          <div className="mt-6 border-t border-line pt-4 dark:border-graphite-700">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-graphite-500 dark:text-graphite-400">
              <Lock className="h-3.5 w-3.5" />
              Демо-доступ по ролям
            </p>
            <p className="mb-2 text-xs text-graphite-500 dark:text-graphite-400">
              Нажмите на сотрудника, чтобы войти. Пароль демо-аккаунтов — <span className="font-mono font-semibold">demo123</span>.
            </p>
            <div className="thin-scroll -mx-1 max-h-64 space-y-1 overflow-y-auto px-1">
              {demoUsers.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => quickLogin(u.id)}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-line/80 px-2.5 py-2 text-left transition hover:border-teal hover:bg-teal-light/40 dark:border-graphite-700 dark:hover:bg-graphite-700/40"
                >
                  <Avatar user={u} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold leading-tight">{u.name}</span>
                    <span className="block truncate text-xs text-graphite-500 dark:text-graphite-400">{u.email}</span>
                  </span>
                  <RoleBadge role={u.role} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
