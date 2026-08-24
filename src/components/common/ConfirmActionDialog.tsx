import type { ReactNode } from 'react'
import { Button, AlertDialog } from '@radix-ui/themes'

interface ConfirmActionDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  loading?: boolean
  destructive?: boolean
  children?: ReactNode
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export function ConfirmActionDialog({
  open,
  title,
  description,
  confirmLabel,
  loading = false,
  destructive = false,
  children,
  onOpenChange,
  onConfirm,
}: ConfirmActionDialogProps) {
  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!loading) onOpenChange(nextOpen)
      }}
    >
      <AlertDialog.Content className="confirm-action-dialog" maxWidth="460px">
        <AlertDialog.Title>{title}</AlertDialog.Title>
        <AlertDialog.Description>{description}</AlertDialog.Description>
        {children}
        <div className="dialog-actions">
          <Button
            type="button"
            variant="soft"
            color="gray"
            disabled={loading}
            onClick={() => onOpenChange(false)}
          >
            返回检查
          </Button>
          <Button
            type="button"
            color={destructive ? 'red' : undefined}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </AlertDialog.Content>
    </AlertDialog.Root>
  )
}
