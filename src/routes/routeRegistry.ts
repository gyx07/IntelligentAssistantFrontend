import { lazy } from 'react'

const loadHomePage = () => import('../pages/home/HomePage')
const loadChatPage = () => import('../pages/chat/ChatPage')
const loadSocialPage = () => import('../pages/social/SocialPage')
const loadActivityPage = () => import('../pages/activity/ActivityPage')
const loadKnowledgePage = () => import('../pages/knowledge/KnowledgePage')
const loadFeishuPage = () => import('../pages/feishu/FeishuPage')
const loadUsersPage = () => import('../pages/admin/UsersPage')
const loadAnalyticsPage = () => import('../pages/admin/AnalyticsPage')
const loadActivitiesPage = () => import('../pages/admin/ActivitiesPage')
const loadProfilePage = () => import('../pages/settings/ProfilePage')
const loadSecurityPage = () => import('../pages/settings/SecurityPage')

const routeLoaders: Record<string, () => Promise<unknown>> = {
  '/home': loadHomePage,
  '/chat': loadChatPage,
  '/social': loadSocialPage,
  '/activities': loadActivityPage,
  '/feishu': loadFeishuPage,
  '/settings/profile': loadProfilePage,
  '/settings/security': loadSecurityPage,
  '/admin/analytics': loadAnalyticsPage,
  '/admin/activities': loadActivitiesPage,
  '/knowledge': loadKnowledgePage,
  '/admin/users': loadUsersPage,
}

const commonRoutes = ['/home', '/chat', '/activities', '/social']

function resolveRouteKey(pathname: string) {
  return pathname.startsWith('/feishu/') ? '/feishu' : pathname
}

export function preloadRoute(pathname: string) {
  const loader = routeLoaders[resolveRouteKey(pathname)]
  if (loader) void loader()
}

export function preloadCommonRoutes(currentPathname: string) {
  commonRoutes.forEach((pathname) => {
    if (pathname !== currentPathname) preloadRoute(pathname)
  })
}

export const HomePage = lazy(() => loadHomePage().then((module) => ({ default: module.HomePage })))
export const ChatPage = lazy(() => loadChatPage().then((module) => ({ default: module.ChatPage })))
export const SocialPage = lazy(() => loadSocialPage().then((module) => ({ default: module.SocialPage })))
export const ActivityPage = lazy(() => loadActivityPage().then((module) => ({ default: module.ActivityPage })))
export const KnowledgePage = lazy(() => loadKnowledgePage().then((module) => ({ default: module.KnowledgePage })))
export const FeishuPage = lazy(() => loadFeishuPage().then((module) => ({ default: module.FeishuPage })))
export const UsersPage = lazy(() => loadUsersPage().then((module) => ({ default: module.UsersPage })))
export const AnalyticsPage = lazy(() => loadAnalyticsPage().then((module) => ({ default: module.AnalyticsPage })))
export const ActivitiesPage = lazy(() => loadActivitiesPage().then((module) => ({ default: module.ActivitiesPage })))
export const ProfilePage = lazy(() => loadProfilePage().then((module) => ({ default: module.ProfilePage })))
export const SecurityPage = lazy(() => loadSecurityPage().then((module) => ({ default: module.SecurityPage })))
