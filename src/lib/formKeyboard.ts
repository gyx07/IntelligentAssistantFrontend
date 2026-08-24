import type { KeyboardEvent } from 'react'

export function submitFormOnEnter(event: KeyboardEvent<HTMLFormElement>) {
  if (
    event.key !== 'Enter'
    || event.nativeEvent.isComposing
    || event.shiftKey
    || event.altKey
    || event.ctrlKey
    || event.metaKey
  ) return

  const target = event.target as HTMLElement
  if (
    target.tagName === 'TEXTAREA'
    || target.tagName === 'BUTTON'
    || target.isContentEditable
    || target.closest('[role="combobox"]')
  ) return

  event.preventDefault()
  event.currentTarget.requestSubmit()
}
