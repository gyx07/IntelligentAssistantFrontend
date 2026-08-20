export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="brand" aria-label="知序助手">
      <span className="brand-mark" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      {!compact && (
        <span className="brand-copy">
          <strong>知序</strong>
          <small>Intelligent Assistant</small>
        </span>
      )}
    </div>
  )
}

