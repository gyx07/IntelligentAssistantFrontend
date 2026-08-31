import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminRoute, ProtectedRoute } from './components/RouteGuards'
import { PageLoader } from './components/common/States'
import {
  ActivitiesPage,
  ActivityPage,
  AnalyticsPage,
  ChatPage,
  FeishuPage,
  HomePage,
  KnowledgePage,
  ProfilePage,
  SecurityPage,
  SocialPage,
  UsersPage,
} from './routes/routeRegistry'

const AppShell = lazy(() => import('./components/layout/AppShell').then((module) => ({ default: module.AppShell })))
const LoginPage = lazy(() => import('./pages/auth/LoginPage').then((module) => ({ default: module.LoginPage })))
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage').then((module) => ({ default: module.RegisterPage })))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })))

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route index element={<Navigate to="/home" replace />} />
              <Route path="/home" element={<HomePage />} />
              <Route path="/social" element={<SocialPage />} />
              <Route path="/activities" element={<ActivityPage />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/feishu" element={<Navigate to="/feishu/library" replace />} />
              <Route path="/feishu/new" element={<FeishuPage />} />
              <Route path="/feishu/library" element={<FeishuPage />} />
              <Route path="/feishu/requirements" element={<FeishuPage />} />
              <Route path="/feishu/credentials" element={<FeishuPage />} />
              <Route path="/settings/profile" element={<ProfilePage />} />
              <Route path="/settings/security" element={<SecurityPage />} />
              <Route element={<AdminRoute />}>
                <Route path="/admin/analytics" element={<AnalyticsPage />} />
                <Route path="/admin/activities" element={<ActivitiesPage />} />
                <Route path="/knowledge" element={<KnowledgePage />} />
                <Route path="/admin/users" element={<UsersPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
