import { ArrowRight } from '@phosphor-icons/react'

export interface ProfileFieldChange {
  label: string
  before: string
  after: string
}

interface ProfileChangeSummaryProps {
  changes: ProfileFieldChange[]
}

export function ProfileChangeSummary({ changes }: ProfileChangeSummaryProps) {
  return (
    <div className="profile-change-summary">
      <div className="profile-change-summary-heading">
        <span>本次修改</span>
        <strong>{changes.length} 项</strong>
      </div>
      <div className="profile-change-list" role="list" aria-label="本次资料变更">
        {changes.map((change) => (
          <div
            className="profile-change-row"
            key={change.label}
            role="listitem"
            aria-label={`${change.label}：${change.before} 修改为 ${change.after}`}
          >
            <span className="profile-change-label">{change.label}</span>
            <div className="profile-change-values" aria-hidden="true">
              <strong title={change.before}>{change.before}</strong>
              <ArrowRight />
              <strong title={change.after}>{change.after}</strong>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
