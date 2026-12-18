import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import type { Role } from './types';
import { useCurrentUser } from './store/useAppStore';
import { AppLayout } from './components/layout/AppLayout';
import { NoAccess } from './components/NoAccess';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { MyTasksPage } from './pages/MyTasksPage';
import { TaskPage } from './pages/TaskPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectPage } from './pages/ProjectPage';
import { SchedulePage } from './pages/SchedulePage';
import { TeamPage } from './pages/TeamPage';
import { BudgetPage } from './pages/BudgetPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { UsersPage } from './pages/UsersPage';
import { SettingsPage } from './pages/SettingsPage';
import { NotFoundPage } from './pages/NotFoundPage';

/** Маршрут, доступный только перечисленным ролям */
function RoleRoute({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const me = useCurrentUser();
  if (!me) return <Navigate to="/login" replace />;
  if (!roles.includes(me.role)) return <NoAccess />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="tasks" element={<MyTasksPage />} />
        <Route path="tasks/:id" element={<TaskPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:id" element={<ProjectPage />} />
        <Route path="schedule" element={<SchedulePage />} />
        <Route
          path="team"
          element={
            <RoleRoute roles={['admin', 'gip', 'staff']}>
              <TeamPage />
            </RoleRoute>
          }
        />
        <Route
          path="budget"
          element={
            <RoleRoute roles={['admin', 'gip']}>
              <BudgetPage />
            </RoleRoute>
          }
        />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route
          path="users"
          element={
            <RoleRoute roles={['admin']}>
              <UsersPage />
            </RoleRoute>
          }
        />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
