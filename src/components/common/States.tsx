import { CircleAlert, Info, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { Brand } from './Brand'
import { Alert, AlertDescription } from '../ui/alert'
import { Button } from '../ui/button'
import { Skeleton } from '../ui/skeleton'

export function PageLoader() {
  return (
    <main className="page-loader" aria-label="页面加载中">
      <div className="page-loader-mark"><Brand /><Sparkles fill="currentColor" /></div>
      <p>正在准备工作空间</p>
      <div className="loader-line" aria-hidden="true"><span /></div>
    </main>
  )
}

export function RouteContentSkeleton() {
  return (
    <section className="route-loader" aria-busy="true" aria-label="正在加载页面内容">
      <div className="route-loader-heading">
        <Skeleton className="route-loader-kicker" />
        <Skeleton className="route-loader-title" />
        <Skeleton className="route-loader-description" />
      </div>
      <div className="route-loader-summary">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index}>
            <Skeleton className="route-loader-label" />
            <Skeleton className="route-loader-value" />
          </div>
        ))}
      </div>
      <div className="route-loader-content">
        <Skeleton className="route-loader-content-title" />
        <Skeleton className="route-loader-content-line wide" />
        <Skeleton className="route-loader-content-line" />
        <Skeleton className="route-loader-content-block" />
      </div>
    </section>
  )
}

export function InlineError({ message }: { message: string }) {
  return (
    <Alert variant="destructive">
      <CircleAlert fill="currentColor" />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <Button onClick={action.onClick}>{action.label}</Button>}
    </div>
  )
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="skeleton-list" aria-label="正在加载">
      {Array.from({ length: rows }).map((_, index) => (
        <div className="skeleton-row" key={index}>
          <Skeleton className="skeleton-leading" style={{ width: 38, height: 38 }} />
          <div>
            <Skeleton style={{ width: `${Math.max(42, 75 - index * 7)}%`, height: 15 }} />
            <Skeleton style={{ width: '34%', height: 12 }} />
          </div>
          <Skeleton className="skeleton-trailing" style={{ width: 58, height: 24 }} />
        </div>
      ))}
    </div>
  )
}

export function ChatMessageSkeleton() {
  return (
    <div className="chat-message-skeleton" aria-label="正在加载对话">
      <div className="chat-skeleton-row assistant">
        <Skeleton className="chat-skeleton-avatar" />
        <div>
          <Skeleton style={{ width: 84, height: 12 }} />
          <Skeleton style={{ width: '92%', height: 14 }} />
          <Skeleton style={{ width: '76%', height: 14 }} />
          <Skeleton style={{ width: '54%', height: 14 }} />
        </div>
      </div>
      <div className="chat-skeleton-row user">
        <div>
          <Skeleton style={{ width: '68%', height: 14 }} />
          <Skeleton style={{ width: '46%', height: 14 }} />
        </div>
        <Skeleton className="chat-skeleton-avatar" />
      </div>
      <div className="chat-skeleton-row assistant compact">
        <Skeleton className="chat-skeleton-avatar" />
        <div>
          <Skeleton style={{ width: '88%', height: 14 }} />
          <Skeleton style={{ width: '62%', height: 14 }} />
        </div>
      </div>
    </div>
  )
}

export function Hint({ children }: { children: ReactNode }) {
  return (
    <div className="hint">
      <Info />
      <span>{children}</span>
    </div>
  )
}
