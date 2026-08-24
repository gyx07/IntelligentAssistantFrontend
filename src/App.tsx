import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminRoute, ProtectedRoute } from './components/RouteGuards'
import { PageLoader } from './components/common/States'

const AppShell = lazy(() => import('./components/layout/AppShell').then((module) => ({ default: module.AppShell })))
const LoginPage = lazy(() => import('./pages/auth/LoginPage').then((module) => ({ default: module.LoginPage })))
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage').then((module) => ({ default: module.RegisterPage })))
const ChatPage = lazy(() => import('./pages/chat/ChatPage').then((module) => ({ default: module.ChatPage })))
const HomePage = lazy(() => import('./pages/home/HomePage').then((module) => ({ default: module.HomePage })))
const KnowledgePage = lazy(() => import('./pages/knowledge/KnowledgePage').then((module) => ({ default: module.KnowledgePage })))
const FeishuPage = lazy(() => import('./pages/feishu/FeishuPage').then((module) => ({ default: module.FeishuPage })))
const UsersPage = lazy(() => import('./pages/admin/UsersPage').then((module) => ({ default: module.UsersPage })))
const ProfilePage = lazy(() => import('./pages/settings/ProfilePage').then((module) => ({ default: module.ProfilePage })))
const SecurityPage = lazy(() => import('./pages/settings/SecurityPage').then((module) => ({ default: module.SecurityPage })))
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
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/feishu" element={<Navigate to="/feishu/library" replace />} />
            <Route path="/feishu/new" element={<FeishuPage />} />
            <Route path="/feishu/library" element={<FeishuPage />} />
            <Route path="/feishu/requirements" element={<FeishuPage />} />
            <Route path="/feishu/credentials" element={<FeishuPage />} />
            <Route path="/settings/profile" element={<ProfilePage />} />
            <Route path="/settings/security" element={<SecurityPage />} />
            <Route element={<AdminRoute />}>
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
