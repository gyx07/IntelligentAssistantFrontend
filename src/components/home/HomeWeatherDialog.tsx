import {
  CaretRight,
  Cloud,
  CloudRain,
  Lightning,
  Snowflake,
  Sun,
  Wind,
} from '@phosphor-icons/react'
import { Dialog } from '@radix-ui/themes'
import { useState } from 'react'
import type { HomeWeather, HomeWeatherForecastDay } from '../../types/api'

interface HomeWeatherDialogProps {
  weather: HomeWeather
  updateFailed?: boolean
}

function weatherIconFor(condition?: string | null) {
  if (!condition) return Cloud
  if (condition.includes('雷')) return Lightning
  if (condition.includes('雪')) return Snowflake
  if (condition.includes('雨')) return CloudRain
  if (condition.includes('晴')) return Sun
  return Cloud
}

function temperatureCopy(value: number | null | undefined) {
  return value === null || value === undefined ? '--' : `${Math.round(value)}°`
}

function weatherUpdatedCopy(value: string | null, includeDate = false) {
  if (!value) return '更新时间未知'
  return `更新于 ${new Date(value).toLocaleString('zh-CN', includeDate ? {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  } : {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })}`
}

function forecastDate(value: string) {
  return new Date(`${value}T00:00:00`)
}

function forecastDayCopy(day: HomeWeatherForecastDay, index: number) {
  if (index === 0) return '今天'
  if (index === 1) return '明天'
  return forecastDate(day.date).toLocaleDateString('zh-CN', { weekday: 'short' })
}

export function HomeWeatherDialog({ weather, updateFailed = false }: HomeWeatherDialogProps) {
  const todayWeather = weather.today
  const [selectedDate, setSelectedDate] = useState(() => todayWeather?.date ?? '')
  if (weather.status !== 'ready' || !todayWeather) return null

  const selectedWeather = weather.forecast.find((day) => day.date === selectedDate) ?? todayWeather
  const SummaryWeatherIcon = weatherIconFor(todayWeather.day_condition)
  const DetailWeatherIcon = weatherIconFor(selectedWeather.day_condition)

  return (
    <Dialog.Root
      onOpenChange={(open) => {
        if (open) setSelectedDate(todayWeather.date)
      }}
    >
      <Dialog.Trigger>
        <button
          type="button"
          className={`home-weather-card home-context-trigger${weather.stale || updateFailed ? ' is-stale' : ''}`}
          aria-label={`查看${weather.city ?? '当前城市'}天气详情`}
          title="查看天气详情"
        >
          <span className="home-weather-heading">
            <SummaryWeatherIcon weight="duotone" />
            <strong>{weather.city}</strong>
            <span>{todayWeather.day_condition || '天气'}</span>
          </span>
          <span className="home-weather-temperature">
            <strong>{temperatureCopy(todayWeather.low_celsius)} 至 {temperatureCopy(todayWeather.high_celsius)}</strong>
            <span>{todayWeather.wind || '风向未知'}{todayWeather.wind_power ? ` · ${todayWeather.wind_power}级` : ''}</span>
          </span>
          <small>
            {weather.stale || updateFailed ? '更新失败，显示上次结果' : weatherUpdatedCopy(weather.updated_at)}
          </small>
          <CaretRight className="home-context-cue" weight="bold" aria-hidden="true" />
        </button>
      </Dialog.Trigger>

      <Dialog.Content className="home-weather-dialog" maxWidth="720px">
        <div className="home-context-dialog-heading">
          <span className="home-context-dialog-icon"><DetailWeatherIcon weight="duotone" /></span>
          <div>
            <Dialog.Title>{weather.city}天气详情</Dialog.Title>
            <Dialog.Description>
              {forecastDate(selectedWeather.date).toLocaleDateString('zh-CN', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                weekday: 'long',
              })}
            </Dialog.Description>
          </div>
          <div className="home-weather-dialog-temperature">
            <strong>{temperatureCopy(selectedWeather.low_celsius)} 至 {temperatureCopy(selectedWeather.high_celsius)}</strong>
            <span>{selectedWeather.day_condition || '天气信息暂缺'}</span>
          </div>
        </div>

        {(weather.stale || updateFailed) && (
          <p className="home-weather-stale-note">
            当前展示上一次成功获取的天气，系统会按更新周期自动重试。
          </p>
        )}

        <div className="home-weather-selected-detail" aria-live="polite">
          <div>
            <span>白天天气</span>
            <strong>{selectedWeather.day_condition || '--'}</strong>
          </div>
          <div>
            <span>夜间天气</span>
            <strong>{selectedWeather.night_condition || '--'}</strong>
          </div>
          <div>
            <span>风向</span>
            <strong><Wind weight="duotone" />{selectedWeather.wind || '--'}</strong>
          </div>
          <div>
            <span>风力</span>
            <strong>{selectedWeather.wind_power ? `${selectedWeather.wind_power}级` : '--'}</strong>
          </div>
        </div>

        <section className="home-weather-forecast" aria-labelledby="home-weather-forecast-title">
          <div className="home-weather-forecast-heading">
            <h3 id="home-weather-forecast-title">近期预报</h3>
            <span>点击卡片查看详情，{weather.forecast.length} 天</span>
          </div>
          <div className="home-weather-forecast-grid">
            {weather.forecast.map((day, index) => {
              const ForecastIcon = weatherIconFor(day.day_condition)
              const isSelected = day.date === selectedWeather.date
              return (
                <button
                  type="button"
                  className={isSelected ? 'is-selected' : ''}
                  aria-label={`查看${forecastDate(day.date).toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' })}天气详情`}
                  aria-pressed={isSelected}
                  key={day.date}
                  onClick={() => setSelectedDate(day.date)}
                >
                  <div>
                    <strong>{forecastDayCopy(day, index)}</strong>
                    <time dateTime={day.date}>
                      {forecastDate(day.date).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })}
                    </time>
                  </div>
                  <ForecastIcon weight="duotone" />
                  <strong className="home-weather-forecast-condition">{day.day_condition || '--'}</strong>
                  <span className="home-weather-forecast-temperature">
                    {temperatureCopy(day.low_celsius)} / {temperatureCopy(day.high_celsius)}
                  </span>
                  <small>{day.wind || '风向未知'}{day.wind_power ? ` · ${day.wind_power}级` : ''}</small>
                  <span className="home-weather-forecast-action">
                    {isSelected ? '正在查看' : '查看详情'}
                    <CaretRight weight="bold" />
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <p className="home-weather-dialog-meta">
          {weatherUpdatedCopy(weather.updated_at, true)}
          <span>{weather.cached ? '已使用天气缓存' : '已获取最新天气'}</span>
        </p>
      </Dialog.Content>
    </Dialog.Root>
  )
}
