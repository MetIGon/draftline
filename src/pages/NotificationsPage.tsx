import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BellOff,
  CalendarClock,
  Check,
  CheckCheck,
  Clock,
  MessageSquare,
  RefreshCw,
  UserPlus,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { NotificationType } from '../types';
import { useAppStore, useCurrentUser } from '../store/useAppStore';
import { toast } from '../store/useToast';
import { formatDateTime, timeAgo } from '../lib/dates';
import { NOTIFICATION_TYPE_LABELS } from '../lib/labels';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';

const TYPE_META: Record<NotificationType, { icon: LucideIcon; cls: string }> = {
  assigned: {
    icon: UserPlus,
    cls: 'bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200',
  },
  due_changed: {
    icon: CalendarClock,
    cls: 'bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300',
  },
  status_changed: {
    icon: RefreshCw,
    cls: 'bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300',
  },
  comment: {
    icon: MessageSquare,
    cls: 'bg-blueprint-light text-blueprint dark:bg-blueprint/60 dark:text-blueprint-200',
  },
  deadline_soon: {
    icon: Clock,
    cls: 'bg-amber-light text-amber-dark dark:bg-amber/20 dark:text-amber-300',
  },
  overdue: {
    icon: AlertTriangle,
    cls: 'bg-amber text-graphite-950 dark:bg-amber-300 dark:text-graphite-950',
  },
  budget_changed: {
    icon: Wallet,
    cls: 'bg-teal-light text-teal-dark dark:bg-teal/20 dark:text-teal-300',
  },
};

export function NotificationsPage() {
  const me = useCurrentUser();
  const allNotifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const [params, setParams] = useSearchParams();

  const unreadOnly = params.get('unread') === '1';

  const mine = useMemo(
    () =>
      allNotifications
        .filter((n) => n.userId === me?.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [allNotifications, me?.id],
  );

  if (!me) return null;

  const unreadCount = mine.filter((n) => !n.read).length;
  const filtered = unreadOnly ? mine.filter((n) => !n.read) : mine;

  const setUnreadOnly = (value: boolean) => {
    const next = new URLSearchParams(params);
    if (value) next.set('unread', '1');
    else next.delete('unread');
    setParams(next, { replace: true });
  };

  const markAll = () => {
    if (unreadCount === 0) return;
    markAllNotificationsRead();
    toast.success('Все уведомления отмечены прочитанными');
  };

  return (
    <div>
      <PageHeader
        title="Уведомления"
        subtitle={
          <>
            События по вашим задачам и объектам: назначения, сроки, статусы, комментарии, дедлайны и бюджет. Всего:{' '}
            <span className="font-semibold">{mine.length}</span> · непрочитанных:{' '}
            <span className="font-semibold">{unreadCount}</span>
          </>
        }
        actions={
          <button type="button" className="btn-secondary" onClick={markAll} disabled={unreadCount === 0}>
            <CheckCheck className="h-4 w-4" />
            Отметить все прочитанными
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex rounded-lg border border-line bg-blueprint-100/70 p-0.5 dark:border-graphite-700 dark:bg-night/60"
          role="group"
          aria-label="Фильтр уведомлений"
        >
          <button
            type="button"
            aria-pressed={!unreadOnly}
            onClick={() => setUnreadOnly(false)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition ${
              !unreadOnly
                ? 'bg-white text-blueprint shadow-sm dark:bg-graphite-700 dark:text-white'
                : 'text-graphite-500 hover:text-graphite dark:text-graphite-400 dark:hover:text-white'
            }`}
          >
            Все
            <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-graphite-100 px-1.5 text-xs font-semibold text-graphite-600 dark:bg-graphite-700/70 dark:text-graphite-200">
              {mine.length}
            </span>
          </button>
          <button
            type="button"
            aria-pressed={unreadOnly}
            onClick={() => setUnreadOnly(true)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition ${
              unreadOnly
                ? 'bg-white text-blueprint shadow-sm dark:bg-graphite-700 dark:text-white'
                : 'text-graphite-500 hover:text-graphite dark:text-graphite-400 dark:hover:text-white'
            }`}
          >
            Непрочитанные
            <span
              className={`inline-flex min-w-[22px] items-center justify-center rounded-full px-1.5 text-xs font-semibold ${
                unreadCount > 0
                  ? 'bg-amber text-graphite-950'
                  : 'bg-graphite-100 text-graphite-500 dark:bg-graphite-700/70 dark:text-graphite-300'
              }`}
            >
              {unreadCount}
            </span>
          </button>
        </div>
        <p className="text-xs text-graphite-500 dark:text-graphite-400">
          {unreadOnly
            ? `Непрочитанных: ${filtered.length}`
            : `Показано: ${filtered.length} из ${mine.length}`}
        </p>
      </div>

      {mine.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={BellOff}
            title="Уведомлений пока нет"
            text="Здесь появятся назначения задач, изменения сроков и статусов, новые комментарии, приближающиеся дедлайны, просрочки и изменения бюджета."
          />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={CheckCheck}
            title="Непрочитанных уведомлений нет"
            text="Все уведомления просмотрены. Новые события появятся здесь автоматически."
            action={
              <button type="button" className="btn-secondary" onClick={() => setUnreadOnly(false)}>
                Показать все уведомления
              </button>
            }
          />
        </div>
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line/70 dark:divide-graphite-700/60">
            {filtered.map((n) => {
              const meta = TYPE_META[n.type];
              const Icon = meta.icon;
              return (
                <li
                  key={n.id}
                  className={`flex items-stretch transition ${
                    n.read ? '' : 'bg-teal-light/30 dark:bg-teal/5'
                  }`}
                >
                  <Link
                    to={n.link}
                    onClick={() => markNotificationRead(n.id)}
                    className="flex min-w-0 flex-1 items-start gap-3 px-4 py-3.5 transition hover:bg-white dark:hover:bg-graphite-700/20"
                  >
                    <span
                      className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${meta.cls}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span
                          className={`text-sm leading-snug ${
                            n.read
                              ? 'font-medium text-graphite dark:text-graphite-200'
                              : 'font-semibold text-graphite dark:text-white'
                          }`}
                        >
                          {n.title}
                        </span>
                        {!n.read && <span className="badge bg-teal-dark text-white">Новое</span>}
                        <span className="text-xs text-graphite-400 dark:text-graphite-500">
                          {NOTIFICATION_TYPE_LABELS[n.type]}
                        </span>
                      </span>
                      <span className="mt-0.5 block break-words text-sm text-graphite-600 dark:text-graphite-300">
                        {n.text}
                      </span>
                      <span
                        className="mt-1 block text-xs text-graphite-400 dark:text-graphite-500"
                        title={formatDateTime(n.createdAt)}
                      >
                        {timeAgo(n.createdAt)}
                      </span>
                    </span>
                  </Link>
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="icon-btn my-auto mr-2 text-graphite-400 hover:text-teal-dark dark:hover:text-teal-300"
                      title="Отметить прочитанным"
                      aria-label={`Отметить уведомление «${n.title}» прочитанным`}
                    >
                      <Check className="h-5 w-5" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <p className="mt-4 rounded-xl border border-line bg-white/70 px-4 py-3 text-xs leading-relaxed text-graphite-500 dark:border-graphite-700 dark:bg-surface/70 dark:text-graphite-400">
        Уведомления работают внутри приложения: внешние каналы (почта, мессенджеры) в MVP не подключены. Проверка
        приближающихся дедлайнов и просрочек выполняется при входе и каждые 5 минут; повторные уведомления по одной и той
        же задаче и сроку не дублируются.
      </p>
    </div>
  );
}
