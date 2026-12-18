import { NavLink } from 'react-router-dom';
import {
  Bell,
  Building2,
  CalendarRange,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Settings,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '../../types';
import { useAppStore, useCurrentUser } from '../../store/useAppStore';
import { ROLE_LABELS } from '../../lib/labels';
import { Avatar } from '../Avatar';
import { RoleBadge } from '../Badge';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
  end?: boolean;
  badge?: number;
}

const ALL: Role[] = ['admin', 'gip', 'staff', 'remote', 'subcontractor'];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const me = useCurrentUser();
  const unread = useAppStore((s) => s.notifications.filter((n) => n.userId === s.currentUserId && !n.read).length);
  const logout = useAppStore((s) => s.logout);
  if (!me) return null;

  const items = ([
    { to: '/', label: 'Главная', icon: LayoutDashboard, roles: ALL, end: true },
    { to: '/tasks', label: 'Мои задачи', icon: ListTodo, roles: ALL },
    { to: '/projects', label: 'Объекты', icon: Building2, roles: ALL },
    { to: '/schedule', label: 'График работ', icon: CalendarRange, roles: ALL },
    { to: '/team', label: 'Команда и субподряд', icon: Users, roles: ['admin', 'gip', 'staff'] },
    { to: '/budget', label: 'Бюджет', icon: Wallet, roles: ['admin', 'gip'] },
    { to: '/notifications', label: 'Уведомления', icon: Bell, roles: ALL, badge: unread },
    { to: '/users', label: 'Пользователи', icon: UserCog, roles: ['admin'] },
    { to: '/settings', label: 'Настройки', icon: Settings, roles: ALL },
  ] as NavItem[]).filter((i) => i.roles.includes(me.role));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <nav className="thin-scroll flex-1 overflow-y-auto px-3 py-4" aria-label="Основная навигация">
        <ul className="space-y-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center gap-3 rounded-lg border-l-4 px-3 py-2 text-sm transition ${
                      isActive
                        ? 'border-teal bg-white/10 font-semibold text-white'
                        : 'border-transparent text-white/75 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="flex-1 leading-tight">{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-amber px-1.5 py-0.5 text-xs font-bold text-graphite-950">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-2.5 rounded-lg bg-white/5 p-2.5">
          <Avatar user={me} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold leading-tight text-white">{me.name}</p>
            <p className="truncate text-xs text-white/60">{ROLE_LABELS[me.role]}</p>
          </div>
          <RoleBadge role={me.role} />
        </div>
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            logout();
          }}
          className="btn-ghost mt-2 w-full justify-start text-white/75 hover:bg-white/10 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Выйти
        </button>
        <p className="mt-2 px-1 text-xs leading-snug text-white/45">
          DraftLine · демо-режим · данные в localStorage
        </p>
      </div>
    </div>
  );
}
