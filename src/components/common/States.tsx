import { Button, Callout, Skeleton } from '@radix-ui/themes'
import { Info, WarningCircle } from '@phosphor-icons/react'
import type { ReactNode } from 'react'
import { Brand } from './Brand'

export function PageLoader() {
  return (
    <main className="page-loader" aria-label="页面加载中">
      <Brand />
      <div className="loader-line"><span /></div>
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
          <Skeleton width="38px" height="38px" />
          <div>
            <Skeleton width={`${Math.max(42, 75 - index * 7)}%`} height="15px" />
            <Skeleton width="34%" height="12px" />
          </div>
        </div>
      ))}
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
