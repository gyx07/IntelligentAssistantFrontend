import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
} from '@phosphor-icons/react'
import { Dialog } from '@radix-ui/themes'
import { useMemo, useState } from 'react'

interface HomeCalendarDialogProps {
  today: Date
}

const weekdayLabels = ['一', '二', '三', '四', '五', '六', '日']

function startOfMonth(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), 1)
}

function sameDate(left: Date, right: Date) {
  return left.getFullYear() === right.getFullYear()
    && left.getMonth() === right.getMonth()
    && left.getDate() === right.getDate()
}

function localDateValue(value: Date) {
  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function calendarWeeks(month: Date) {
  const firstDay = startOfMonth(month)
  const leadingDays = (firstDay.getDay() + 6) % 7
  const firstCell = new Date(
    firstDay.getFullYear(),
    firstDay.getMonth(),
    1 - leadingDays,
  )

  return Array.from({ length: 6 }, (_, weekIndex) => (
    Array.from({ length: 7 }, (_, dayIndex) => new Date(
      firstCell.getFullYear(),
      firstCell.getMonth(),
      firstCell.getDate() + weekIndex * 7 + dayIndex,
    ))
  ))
}

export function HomeCalendarDialog({ today }: HomeCalendarDialogProps) {
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(today))
  const weeks = useMemo(() => calendarWeeks(visibleMonth), [visibleMonth])

  const moveMonth = (offset: number) => {
    setVisibleMonth((current) => new Date(
      current.getFullYear(),
      current.getMonth() + offset,
      1,
    ))
  }

  return (
    <Dialog.Root
      onOpenChange={(open) => {
        if (open) setVisibleMonth(startOfMonth(today))
      }}
    >
      <Dialog.Trigger>
        <button
          type="button"
          className="home-date-card home-context-trigger"
          aria-label="打开详细日历"
          title="查看详细日历"
        >
          <CalendarBlank weight="duotone" />
          <span className="home-date-copy">
            <strong>{today.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}</strong>
            <span>{today.toLocaleDateString('zh-CN', { year: 'numeric', weekday: 'long' })}</span>
          </span>
          <CaretRight className="home-context-cue" weight="bold" aria-hidden="true" />
        </button>
      </Dialog.Trigger>

      <Dialog.Content className="home-calendar-dialog" maxWidth="640px">
        <div className="home-context-dialog-heading">
          <span className="home-context-dialog-icon"><CalendarBlank weight="duotone" /></span>
          <div>
            <Dialog.Title>详细日历</Dialog.Title>
            <Dialog.Description>
              查看完整月份，可切换前后月份。
            </Dialog.Description>
          </div>
        </div>

        <div className="home-calendar-toolbar">
          <button type="button" onClick={() => moveMonth(-1)} aria-label="上一个月">
            <CaretLeft weight="bold" />
          </button>
          <strong>
            {visibleMonth.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' })}
          </strong>
          <button type="button" onClick={() => moveMonth(1)} aria-label="下一个月">
            <CaretRight weight="bold" />
          </button>
          <button
            type="button"
            className="home-calendar-today"
            onClick={() => setVisibleMonth(startOfMonth(today))}
          >
            回到今天
          </button>
        </div>

        <div className="home-calendar-table-wrap">
          <table className="home-calendar-table">
            <caption className="sr-only">
              {visibleMonth.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' })}月历
            </caption>
            <thead>
              <tr>
                {weekdayLabels.map((label) => <th scope="col" key={label}>周{label}</th>)}
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={localDateValue(week[0])}>
                  {week.map((day) => {
                    const isCurrentMonth = day.getMonth() === visibleMonth.getMonth()
                    const isToday = sameDate(day, today)
                    return (
                      <td
                        className={`${isCurrentMonth ? '' : 'is-outside'}${isToday ? ' is-today' : ''}`}
                        key={localDateValue(day)}
                      >
                        <time dateTime={localDateValue(day)} aria-current={isToday ? 'date' : undefined}>
                          {day.getDate()}
                          {isToday && <small>今天</small>}
                        </time>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="home-calendar-current-date">
          今天是 {today.toLocaleDateString('zh-CN', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long',
          })}
        </p>
      </Dialog.Content>
    </Dialog.Root>
  )
}
