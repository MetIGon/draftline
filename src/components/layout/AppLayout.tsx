import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useAppStore, useCurrentUser } from '../../store/useAppStore';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { Logo } from '../Logo';
import { GlobalSearch } from '../GlobalSearch';
import { ToastContainer } from '../Toast';

export function AppLayout() {
  const me = useCurrentUser();
  const theme = useAppStore((s) => s.theme);
  const checkDeadlines = useAppStore((s) => s.checkDeadlines);
  const [drawer, setDrawer] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();

  // Проверка приближающихся и просроченных дедлайнов (п. 18 ТЗ)
  useEffect(() => {
    if (!me) return;
    checkDeadlines();
    const timer = window.setInterval(() => checkDeadlines(), 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [me?.id, me, checkDeadlines]);

  // Тема
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Закрываем мобильное меню и поиск при переходе
  useEffect(() => {
    setDrawer(false);
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  // Ctrl+K / Cmd+K — глобальный поиск
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Блокируем прокрутку под открытым мобильным меню
  useEffect(() => {
    if (!drawer) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawer]);

  if (!me) return <Navigate to="/login" replace />;

  return (
    <div className="app-canvas min-h-screen">
      <Header onMenu={() => setDrawer(true)} onSearch={() => setSearchOpen(true)} />

      {/* Боковое меню на ПК */}
      <aside className="fixed bottom-0 left-0 top-16 z-20 hidden w-64 flex-col border-r border-blueprint-800 bg-blueprint text-white dark:border-white/10 dark:bg-blueprint-950 lg:flex">
        <Sidebar />
      </aside>

      {/* Выдвижное меню на смартфоне/планшете */}
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Меню">
          <div
            className="absolute inset-0 bg-graphite-950/60 backdrop-blur-sm"
            onClick={() => setDrawer(false)}
            aria-hidden="true"
          />
          <aside className="absolute bottom-0 left-0 top-0 flex w-[300px] max-w-[86vw] flex-col bg-blueprint text-white shadow-2xl dark:bg-blueprint-950">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4">
              <Logo variant="light" />
              <button
                type="button"
                className="icon-btn text-white hover:bg-white/10"
                onClick={() => setDrawer(false)}
                aria-label="Закрыть меню"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <Sidebar onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <main className="pt-16 lg:pl-64">
        <div className="mx-auto w-full max-w-[1400px] px-3 py-4 sm:px-5 sm:py-6 lg:px-8">
          <Outlet />
        </div>
      </main>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastContainer />
    </div>
  );
}
