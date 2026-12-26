import healthData from '../../../../data/notion-health.json'

export type WorkoutKind = 'running' | 'walking' | 'cycling' | 'other'

export type HealthWorkout = {
  id: string
  date: string
  start?: string
  end?: string
  title: string
  type: string
  category: string
  kind: WorkoutKind
  durationSeconds?: number
  distanceMeters?: number
  averagePaceSeconds?: number
  averageHeartRate?: number
  maxHeartRate?: number
  calories?: number
  cover?: string
  notionUrl: string
}

export type HealthSleep = {
  id: string
  date: string
  start?: string
  end?: string
  title: string
  sleepMinutes?: number
  bedMinutes?: number
  lightRatio?: number
  deepRatio?: number
  remRatio?: number
  awakeRatio?: number
  awakeCount?: number
  notionUrl: string
}

export type HealthWeight = {
  id: string
  date: string
  start: string
  value: number
  unit: string
  notionUrl: string
}

export type HealthCategory = 'workout' | 'sleep' | 'weight'

export type NotionHealthSnapshot = {
  schemaVersion: number
  timezone: string
  workouts: HealthWorkout[]
  sleep: HealthSleep[]
  weight: HealthWeight[]
}

export const WORKOUT_KINDS: Array<{ value: WorkoutKind; label: string }> = [
  { value: 'running', label: '跑步' },
  { value: 'walking', label: '步行' },
  { value: 'cycling', label: '骑行' },
  { value: 'other', label: '其他' },
]

export const WORKOUT_KIND_LABELS = Object.fromEntries(
  WORKOUT_KINDS.map((kind) => [kind.value, kind.label]),
) as Record<WorkoutKind, string>

export function readNotionHealth(): NotionHealthSnapshot {
  const parsed = healthData as Partial<NotionHealthSnapshot>
  return {
    schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1,
    timezone: typeof parsed.timezone === 'string' ? parsed.timezone : 'Asia/Shanghai',
    workouts: Array.isArray(parsed.workouts)
      ? parsed.workouts.filter(
          (workout): workout is HealthWorkout =>
            typeof workout?.id === 'string' &&
            typeof workout?.date === 'string' &&
            typeof workout?.title === 'string' &&
            typeof workout?.notionUrl === 'string',
        )
      : [],
    weight: parsed.weight ?? [],
    sleep: Array.isArray(parsed.sleep)
      ? parsed.sleep.filter(
          (night): night is HealthSleep =>
            typeof night?.id === 'string' &&
            typeof night?.date === 'string' &&
            typeof night?.title === 'string' &&
            typeof night?.notionUrl === 'string',
        )
      : [],
  }
}

export function getHealthRecords(snapshot: NotionHealthSnapshot, category: HealthCategory) {
  return snapshot[category === 'workout' ? 'workouts' : category]
}

export function getHealthYears(snapshot: NotionHealthSnapshot, category?: HealthCategory) {
  const records = category
    ? getHealthRecords(snapshot, category)
    : [...snapshot.workouts, ...snapshot.sleep, ...snapshot.weight]
  return [
    ...new Set(
      records.map((record) => record.date.slice(0, 4)).filter((year) => /^\d{4}$/.test(year)),
    ),
  ].sort((first, second) => second.localeCompare(first))
}

export function summarizeWorkouts(workouts: HealthWorkout[]) {
  const kinds = Object.fromEntries(WORKOUT_KINDS.map((kind) => [kind.value, 0])) as Record<
    WorkoutKind,
    number
  >
  let durationSeconds = 0
  let distanceMeters = 0
  for (const workout of workouts) {
    kinds[workout.kind] += 1
    durationSeconds += workout.durationSeconds ?? 0
    distanceMeters += workout.distanceMeters ?? 0
  }
  return { count: workouts.length, durationSeconds, distanceMeters, kinds }
}

function average(values: number[]) {
  return values.length > 0 ? values.reduce((total, value) => total + value, 0) / values.length : 0
}

function clockMinutes(value?: string) {
  if (!value) return undefined
  const date = new Date(value)
  if (Number.isNaN(date.valueOf())) return undefined
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  )
  return Number(parts.hour) * 60 + Number(parts.minute)
}

export function formatClock(value?: string) {
  const minutes = clockMinutes(value)
  if (minutes === undefined) return ''
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export function averageClock(values: Array<string | undefined>) {
  const minutes = values.map(clockMinutes).filter((value): value is number => value !== undefined)
  if (minutes.length === 0) return undefined
  let x = 0
  let y = 0
  for (const value of minutes) {
    const angle = (value / 1440) * Math.PI * 2
    x += Math.cos(angle)
    y += Math.sin(angle)
  }
  const averageMinutes = ((Math.atan2(y, x) / (Math.PI * 2)) * 1440 + 1440) % 1440
  const roundedMinutes = Math.round(averageMinutes) % 1440
  return `${String(Math.floor(roundedMinutes / 60)).padStart(2, '0')}:${String(
    roundedMinutes % 60,
  ).padStart(2, '0')}`
}

export function formatWeight(record: HealthWeight) {
  const value = record.value.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
  return `${value} ${record.unit}`
}

export function sleepEfficiency(night: HealthSleep) {
  if (!night.sleepMinutes || !night.bedMinutes || night.bedMinutes <= 0) return undefined
  if (night.sleepMinutes < 0 || night.sleepMinutes > night.bedMinutes) return undefined
  return Math.round((night.sleepMinutes / night.bedMinutes) * 100)
}

export function summarizeSleep(nights: HealthSleep[]) {
  const sleepMinutes = nights
    .map((night) => night.sleepMinutes)
    .filter((value): value is number => value !== undefined)
  const bedMinutes = nights
    .map((night) => night.bedMinutes)
    .filter((value): value is number => value !== undefined)
  const valid = nights.filter((night) => sleepEfficiency(night) !== undefined)
  const totalSleep = valid.reduce((total, night) => total + (night.sleepMinutes ?? 0), 0)
  const totalBed = valid.reduce((total, night) => total + (night.bedMinutes ?? 0), 0)
  return {
    nights: nights.length,
    averageSleepMinutes: Math.round(average(sleepMinutes)),
    averageBedMinutes: Math.round(average(bedMinutes)),
    averageSleepClock: averageClock(nights.map((night) => night.start)),
    averageWakeClock: averageClock(nights.map((night) => night.end)),
    averageEfficiency: totalBed > 0 ? Math.round((totalSleep / totalBed) * 100) : undefined,
  }
}

export function formatWorkoutDuration(seconds?: number) {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) return ''
  if (seconds < 60) return `${Math.round(seconds)} 秒`
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes} 分钟`
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return remainder > 0 ? `${hours} 小时 ${remainder} 分` : `${hours} 小时`
}

export function formatSleepDuration(minutes?: number) {
  if (minutes === undefined || !Number.isFinite(minutes) || minutes <= 0) return ''
  const hours = Math.floor(minutes / 60)
  const remainder = Math.round(minutes % 60)
  if (hours === 0) return `${remainder} 分钟`
  return remainder > 0 ? `${hours} 小时 ${remainder} 分` : `${hours} 小时`
}

export function formatDistance(meters?: number, compact = false) {
  if (meters === undefined || !Number.isFinite(meters) || meters <= 0) return ''
  const kilometers = meters / 1000
  if (compact) {
    return `${new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(kilometers)} 公里`
  }
  return `${kilometers.toFixed(2).replace(/\.?0+$/, '')} 公里`
}

export function formatPace(seconds?: number) {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds <= 0) return ''
  const wholeMinutes = Math.floor(seconds / 60)
  const remainderSeconds = Math.round(seconds % 60)
  const minutes = remainderSeconds === 60 ? wholeMinutes + 1 : wholeMinutes
  const secondsPart = remainderSeconds === 60 ? 0 : remainderSeconds
  return `${minutes}′${String(secondsPart).padStart(2, '0')}″`
}

export function formatHealthDate(date: string) {
  const [year, month, day] = date.split('-').map(Number)
  if (!year || !month || !day) return { day: '', meta: '' }
  const weekday = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    weekday: 'short',
  }).format(new Date(`${date}T12:00:00+08:00`))
  return { day: String(day).padStart(2, '0'), meta: `${month} 月 · ${weekday}` }
}

export function formatMonthLabel(monthKey: string) {
  const [, month] = monthKey.split('-').map(Number)
  return `${month} 月`
}

export function groupByMonth<T extends { date: string }>(items: T[]) {
  return [...Map.groupBy(items, (item) => item.date.slice(0, 7))].map(([key, entries]) => ({
    key,
    label: formatMonthLabel(key),
    entries,
  }))
}
