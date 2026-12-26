import type { NotionDiaryEntry } from '@/data/notion-diary'
import {
  formatClock,
  formatWeight,
  formatDistance,
  formatPace,
  formatSleepDuration,
  formatWorkoutDuration,
  readNotionHealth,
  sleepEfficiency,
  type HealthSleep,
  type HealthWorkout,
  type NotionHealthSnapshot,
} from '@/data/notion-health'
import healthRoutesData from '../../../../data/notion-health-routes.json'

const healthRoutes =
  (healthRoutesData as { routes?: Record<string, { segments?: unknown[] }> }).routes ?? {}

function timestampOr(value: string | undefined, fallback: string) {
  return value && !Number.isNaN(Date.parse(value)) ? value : fallback
}

function joinParts(...parts: Array<string | undefined>) {
  return parts.filter((part): part is string => Boolean(part)).join(' · ')
}

function percent(value: number | undefined) {
  return value === undefined || !Number.isFinite(value) ? undefined : `${Math.round(value * 100)}%`
}

function workoutEntry(workout: HealthWorkout): NotionDiaryEntry {
  const distance = formatDistance(workout.distanceMeters)
  const duration = formatWorkoutDuration(workout.durationSeconds)
  const pace = formatPace(workout.averagePaceSeconds)
  const heartRate =
    workout.averageHeartRate === undefined ? undefined : `平均心率 ${workout.averageHeartRate} bpm`
  const maxHeartRate =
    workout.maxHeartRate === undefined ? undefined : `最高心率 ${workout.maxHeartRate} bpm`
  const calories = workout.calories === undefined ? undefined : `消耗 ${workout.calories} 千卡`
  const subtitle = joinParts(workout.category, distance)
  const extra = joinParts(duration, pace ? `配速 ${pace}/公里` : undefined)
  const description = joinParts(heartRate, maxHeartRate, calories)
  const summary = joinParts(subtitle, extra, description)

  const metrics: Record<string, number> = {}
  if (workout.durationSeconds !== undefined) metrics['运动时长'] = workout.durationSeconds
  if (workout.distanceMeters !== undefined) metrics['距离'] = workout.distanceMeters
  if (workout.averagePaceSeconds !== undefined) metrics['平均配速'] = workout.averagePaceSeconds
  if (workout.averageHeartRate !== undefined) metrics['平均心率'] = workout.averageHeartRate
  if (workout.maxHeartRate !== undefined) metrics['最大心率'] = workout.maxHeartRate
  if (workout.calories !== undefined) metrics['消耗热量'] = workout.calories

  return {
    id: `health:workout:${workout.id}`,
    source: 'health',
    type: 'workout',
    notionPageId: workout.id,
    date: workout.date,
    timestamp: timestampOr(workout.start, `${workout.date}T00:00:00+08:00`),
    ...(workout.end ? { endTimestamp: workout.end } : {}),
    title: workout.title,
    ...(summary ? { summary } : {}),
    tags: [...new Set(['运动', workout.category].filter(Boolean))],
    url: workout.notionUrl,
    links: { notion: workout.notionUrl },
    ...(Object.keys(metrics).length > 0 ? { metrics } : {}),
    card: {
      title: workout.title,
      ...(subtitle ? { subtitle } : {}),
      ...(extra ? { extra } : {}),
      ...(description ? { description } : {}),
      ...(workout.category ? { status: workout.category } : {}),
      category: '运动',
      url: workout.notionUrl,
      ...(workout.cover ? { cover: workout.cover } : {}),
    },
    ...(Array.isArray(healthRoutes[workout.id]?.segments) &&
    healthRoutes[workout.id]!.segments!.length > 0
      ? {
          location: {
            gpxUrl: `/map/${workout.date.slice(0, 4)}/${workout.date.slice(5, 7)}/?route=health:${workout.id}`,
          },
        }
      : {}),
  }
}

function sleepEntry(night: HealthSleep): NotionDiaryEntry {
  const startClock = formatClock(night.start)
  const endClock = formatClock(night.end)
  const range = startClock && endClock ? `${startClock} → ${endClock}` : undefined
  const sleepDuration = formatSleepDuration(night.sleepMinutes)
  const bedDuration = formatSleepDuration(night.bedMinutes)
  const efficiency = sleepEfficiency(night)
  const subtitle = joinParts(range, sleepDuration)
  const extra = joinParts(
    bedDuration && efficiency !== undefined ? `卧床 ${bedDuration}` : undefined,
    efficiency === undefined ? undefined : `效率 ${efficiency}%`,
    night.awakeCount === undefined ? undefined : `清醒 ${night.awakeCount} 次`,
  )
  const stages = [
    night.deepRatio ? `深睡 ${percent(night.deepRatio)}` : undefined,
    night.lightRatio ? `浅睡 ${percent(night.lightRatio)}` : undefined,
    night.remRatio ? `快速眼动 ${percent(night.remRatio)}` : undefined,
    night.awakeRatio ? `清醒 ${percent(night.awakeRatio)}` : undefined,
  ]
  const description = joinParts(...stages)
  const summary = joinParts(subtitle, extra, description)

  const metrics: Record<string, number> = {}
  if (night.sleepMinutes !== undefined) metrics['睡眠时长（分钟）'] = night.sleepMinutes
  if (night.bedMinutes !== undefined) metrics['卧床时长（分钟）'] = night.bedMinutes
  if (night.lightRatio !== undefined) metrics['浅睡比例'] = night.lightRatio
  if (night.deepRatio !== undefined) metrics['深睡比例'] = night.deepRatio
  if (night.remRatio !== undefined) metrics['快速眼动睡眠比例'] = night.remRatio
  if (night.awakeRatio !== undefined) metrics['清醒比例'] = night.awakeRatio
  if (night.awakeCount !== undefined) metrics['清醒次数'] = night.awakeCount

  return {
    id: `health:sleep:${night.id}`,
    source: 'health',
    type: 'sleep',
    notionPageId: night.id,
    date: night.date,
    timestamp: timestampOr(night.start, timestampOr(night.end, `${night.date}T07:00:00+08:00`)),
    ...(night.end ? { endTimestamp: night.end } : {}),
    title: '睡眠',
    ...(summary ? { summary } : {}),
    tags: ['睡眠', '健康'],
    url: night.notionUrl,
    links: { notion: night.notionUrl },
    ...(Object.keys(metrics).length > 0 ? { metrics } : {}),
    card: {
      title: '睡眠',
      ...(subtitle ? { subtitle } : {}),
      ...(extra ? { extra } : {}),
      ...(description ? { description } : {}),
      category: '睡眠',
      url: night.notionUrl,
    },
  }
}

export function toHealthDiaryEntries(
  snapshot: NotionHealthSnapshot = readNotionHealth(),
): NotionDiaryEntry[] {
  return [
    ...snapshot.workouts.map(workoutEntry),
    ...snapshot.sleep.map(sleepEntry),
    ...snapshot.weight.map((record) => {
      const title = `体重 · ${formatWeight(record)}`
      return {
        id: `health:weight:${record.id}`,
        source: 'health',
        type: 'weight',
        notionPageId: record.id,
        date: record.date,
        timestamp: record.start,
        title,
        tags: ['体重', '健康'],
        url: record.notionUrl,
        card: {
          title,
          category: '体重',
          subtitle: formatClock(record.start),
          url: record.notionUrl,
        },
      }
    }),
  ]
}
