import type { ReactNode } from 'react'

export function SectionHeader({
  title,
  description,
  icon,
  meta,
  action,
  className = '',
}: {
  title: string
  description?: string
  icon?: ReactNode
  meta?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <header className={`section-heading product-section-heading${className ? ` ${className}` : ''}`}>
      <div className="product-section-copy">
        {icon && <span className="product-section-icon" aria-hidden="true">{icon}</span>}
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </div>
      {(meta || action) && (
        <div className="product-section-aside">
          {meta && <span className="product-section-meta">{meta}</span>}
          {action}
        </div>
      )}
    </header>
  )
}
