import { useEffect, useRef } from 'react'
import { BarChart, LineChart, PieChart } from 'echarts/charts'
import {
  GridComponent,
  LegendComponent,
  TooltipComponent,
} from 'echarts/components'
import { LabelLayout } from 'echarts/features'
import {
  init,
  use,
  type ECharts,
  type EChartsCoreOption,
} from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'


use([
  BarChart,
  LineChart,
  PieChart,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  LabelLayout,
  CanvasRenderer,
])

export function AnalyticsChart({
  option,
  label,
  className = '',
}: {
  option: EChartsCoreOption
  label: string
  className?: string
}) {
  const elementRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<ECharts | null>(null)

  useEffect(() => {
    const element = elementRef.current
    if (!element) return

    const chart = init(element, undefined, { renderer: 'canvas' })
    const observer = new ResizeObserver(() => chart.resize())
    chartRef.current = chart
    observer.observe(element)

    return () => {
      observer.disconnect()
      chart.dispose()
      chartRef.current = null
    }
  }, [])

  useEffect(() => {
    chartRef.current?.setOption(option, {
      notMerge: true,
      lazyUpdate: true,
    })
  }, [option])

  return (
    <div
      ref={elementRef}
      className={className}
      role="img"
      aria-label={label}
    />
  )
}

export type { EChartsCoreOption as AnalyticsChartOption }
