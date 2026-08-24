import { Button, Callout, Skeleton } from '@radix-ui/themes'
import { Info, Sparkle, WarningCircle } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Brand } from './Brand'

export function PageLoader() {
  return (
    <main className="page-loader" aria-label="页面加载中">
      <div className="page-loader-mark"><Brand /><Sparkle weight="fill" /></div>
      <p>正在准备工作空间</p>
      <div className="loader-line" aria-hidden="true"><span /></div>
    </main>
  )
}

export function InlineError({ message }: { message: string }) {
  return (
    <Callout.Root color="red" role="alert" size="1">
      <Callout.Icon><WarningCircle weight="fill" /></Callout.Icon>
      <Callout.Text>{message}</Callout.Text>
    </Callout.Root>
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
          <Skeleton className="skeleton-leading" width="38px" height="38px" />
          <div>
            <Skeleton width={`${Math.max(42, 75 - index * 7)}%`} height="15px" />
            <Skeleton width="34%" height="12px" />
          </div>
          <Skeleton className="skeleton-trailing" width="58px" height="24px" />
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
          <Skeleton width="84px" height="12px" />
          <Skeleton width="92%" height="14px" />
          <Skeleton width="76%" height="14px" />
          <Skeleton width="54%" height="14px" />
        </div>
      </div>
      <div className="chat-skeleton-row user">
        <div>
          <Skeleton width="68%" height="14px" />
          <Skeleton width="46%" height="14px" />
        </div>
        <Skeleton className="chat-skeleton-avatar" />
      </div>
      <div className="chat-skeleton-row assistant compact">
        <Skeleton className="chat-skeleton-avatar" />
        <div>
          <Skeleton width="88%" height="14px" />
          <Skeleton width="62%" height="14px" />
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
