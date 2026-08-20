import { CheckCircle, ShieldCheck, XCircle } from '@phosphor-icons/react'
import { Button } from '@radix-ui/themes'
import type { ProjectApproval } from '../../lib/ragStream'

const FIELD_LABELS: Record<string, string> = {
  status: '状态',
  priority: '优先级',
  due_date: '截止日期',
  reminder_days_before: '提前提醒天数',
}

const VALUE_LABELS: Record<string, string> = {
  not_started: '未开始',
  in_progress: '进行中',
  blocked: '已阻塞',
  completed: '已完成',
  cancelled: '已取消',
  low: '低',
  medium: '中',
  high: '高',
  urgent: '紧急',
}

function displayValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '未设置'
  const normalized = String(value)
  return VALUE_LABELS[normalized] ?? normalized
}

export function ApprovalCard({
  approval,
  busy,
  onDecision,
}: {
  approval: ProjectApproval
  busy: boolean
  onDecision: (decision: 'approve' | 'reject') => void
}) {
  const changedFields = Object.keys(FIELD_LABELS).filter(
    (field) => approval.before[field] !== approval.after[field],
  )

  return (
    <section className="approval-card" aria-label="项目变更审批">
      <div className="approval-card-icon"><ShieldCheck weight="duotone" /></div>
      <div className="approval-card-body">
        <div className="approval-card-heading">
          <div>
            <span>需要你的确认</span>
            <strong>{approval.target.title}</strong>
          </div>
          <small>审批前系统不会修改数据</small>
        </div>
        <div className="approval-change-list">
          {changedFields.map((field) => (
            <div key={field}>
              <span>{FIELD_LABELS[field]}</span>
              <del>{displayValue(approval.before[field])}</del>
              <i aria-hidden="true">→</i>
              <ins>{displayValue(approval.after[field])}</ins>
            </div>
          ))}
        </div>
        <div className="approval-card-actions">
          <Button
            type="button"
            variant="soft"
            color="gray"
            disabled={busy}
            onClick={() => onDecision('reject')}
          >
            <XCircle /> 拒绝
          </Button>
          <Button
            type="button"
            disabled={busy}
            onClick={() => onDecision('approve')}
          >
            <CheckCircle /> {busy ? '正在处理…' : '批准并执行'}
          </Button>
        </div>
      </div>
    </section>
  )
}
