import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'

interface ResizeHandleProps {
  ariaLabel: string
  className: string
  value: number
  min: number
  max: number
  defaultValue: number
  onChange: (value: number) => void
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

/** 读取并持久化用户调整后的面板宽度。 */
export function usePersistentPanelWidth(
  storageKey: string,
  defaultValue: number,
  min: number,
  max: number,
) {
  const [value, setValue] = useState(() => {
    const stored = Number(window.localStorage.getItem(storageKey))
    return Number.isFinite(stored) && stored > 0
      ? clamp(stored, min, max)
      : defaultValue
  })

  const updateValue = (nextValue: number) => {
    const normalized = clamp(nextValue, min, max)
    setValue(normalized)
    window.localStorage.setItem(storageKey, String(normalized))
  }

  return [value, updateValue] as const
}

/** 支持鼠标、触摸和键盘操作的纵向分隔线。 */
export function ResizeHandle({
  ariaLabel,
  className,
  value,
  min,
  max,
  defaultValue,
  onChange,
}: ResizeHandleProps) {
  const dragState = useRef<{ startX: number; startValue: number } | null>(null)
  const [active, setActive] = useState(false)

  useEffect(() => () => document.body.classList.remove('is-column-resizing'), [])

  const finishDragging = (event: PointerEvent<HTMLDivElement>) => {
    dragState.current = null
    setActive(false)
    document.body.classList.remove('is-column-resizing')
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 24 : 8
    let nextValue: number | null = null
    if (event.key === 'ArrowLeft') nextValue = value - step
    if (event.key === 'ArrowRight') nextValue = value + step
    if (event.key === 'Home') nextValue = min
    if (event.key === 'End') nextValue = max
    if (nextValue === null) return
    event.preventDefault()
    onChange(clamp(nextValue, min, max))
  }

  return (
    <div
      aria-label={ariaLabel}
      aria-orientation="vertical"
      aria-valuemax={max}
      aria-valuemin={min}
      aria-valuenow={Math.round(value)}
      aria-valuetext={`${Math.round(value)} 像素`}
      className={`resize-handle ${className}${active ? ' active' : ''}`}
      role="separator"
      tabIndex={0}
      title="拖动调整宽度，双击恢复默认"
      onDoubleClick={() => onChange(defaultValue)}
      onKeyDown={handleKeyDown}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        dragState.current = { startX: event.clientX, startValue: value }
        setActive(true)
        document.body.classList.add('is-column-resizing')
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => {
        if (!dragState.current) return
        const nextValue = dragState.current.startValue + event.clientX - dragState.current.startX
        onChange(clamp(nextValue, min, max))
      }}
      onPointerUp={finishDragging}
      onPointerCancel={finishDragging}
    />
  )
}
