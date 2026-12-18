import { Link } from 'react-router-dom';
import { Bell, LogOut, Menu, Moon, Search, Sun } from 'lucide-react';
import { useAppStore, useCurrentUser } from '../../store/useAppStore';
import { ROLE_LABELS } from '../../lib/labels';
import { Avatar } from '../Avatar';
import { Logo } from '../Logo';

export function Header({ onMenu, onSearch }: { onMenu: () => void; onSearch: () => void }) {
  const me = useCurrentUser();
  const unread = useAppStore((s) => s.notifications.filter((n) => n.userId === s.currentUserId && !n.read).length);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const logout = useAppStore((s) => s.logout);

  return (
    <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center gap-2 border-b border-white/10 bg-blueprint px-3 text-white shadow-md sm:gap-3 sm:px-5 lg:px-6 dark:bg-blueprint-900">
      <button
        type="button"
        className="icon-btn -ml-1 text-white hover:bg-white/10 lg:hidden"
        onClick={onMenu}
        aria-label="Открыть меню"
      >
        <Menu className="h-5 w-5" />
      </button>

      <Logo />

      <button
        type="button"
        onClick={onSearch}
        className="ml-auto hidden w-full max-w-xs items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-left text-sm text-white/70 transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal/60 md:flex lg:max-w-md"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate">Поиск объектов, задач, людей…</span>
        <kbd className="hidden rounded border border-white/20 px-1.5 py-0.5 text-xs font-semibold text-white/70 lg:inline">
          Ctrl K
        </kbd>
      </button>

      <div className="ml-auto flex items-center gap-0.5 sm:gap-1 md:ml-1">
        <button
          type="button"
          className="icon-btn text-white hover:bg-white/10 md:hidden"
          onClick={onSearch}
          aria-label="Поиск"
        >
          <Search className="h-5 w-5" />
        </button>

        <button
          type="button"
          className="icon-btn hidden text-white hover:bg-white/10 sm:inline-flex"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
          aria-label="Переключить тему"
        >
          {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>

        <Link
          to="/notifications"
          className="icon-btn relative text-white hover:bg-white/10"
          aria-label={`Уведомления${unread > 0 ? `, непрочитанных: ${unread}` : ''}`}
          title="Уведомления"
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute right-0.5 top-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full bg-amber px-1 text-xs font-bold leading-[18px] text-graphite-950">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </Link>

        {me && (
          <Link
            to="/settings"
            className="ml-0.5 flex items-center gap-2 rounded-lg p-1 transition hover:bg-white/10 sm:ml-1 sm:pr-2"
            title="Профиль и настройки"
          >
            <Avatar user={me} size="sm" />
            <span className="hidden text-left lg:block">
              <span className="block max-w-[140px] truncate text-sm font-semibold leading-tight">{me.name}</span>
              <span className="block text-xs leading-tight text-white/70">{ROLE_LABELS[me.role]}</span>
            </span>
          </Link>
        )}

        <button
          type="button"
          className="icon-btn hidden text-white hover:bg-white/10 sm:inline-flex"
          onClick={logout}
          title="Выйти"
          aria-label="Выйти"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
