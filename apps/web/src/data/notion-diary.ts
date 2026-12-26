import notionDiaryData from '../../../../data/notion-diary.json'
import { toHealthDiaryEntries } from '@/data/notion-health-entries'
import { readNotionHealth } from '@/data/notion-health'

export type NotionDiaryArtist = {
  name: string
  appleUrl?: string
  neteaseUrl?: string
}

export type NotionDiaryEntry = {
  id: string
  source: string
  type: string
  notionPageId?: string
  notionDataSourceId?: string
  date: string
  timestamp: string
  endTimestamp?: string
  durationSeconds?: number
  title: string
  summary?: string
  tags: string[]
  url?: string
  links?: {
    douban?: string
    weread?: string
    podcast?: string
    notion?: string
  }
  metrics?: Record<string, string | number>
  location?: { lat?: number; lng?: number; name?: string; gpxUrl?: string }
  card?: {
    title: string
    subtitle?: string
    description?: string
    cover?: string
    status?: string
    category?: string
    rating?: number | null
    extra?: string
    url?: string
  }
  audio?: {
    mode: 'direct' | 'meting'
    tracks?: Array<{
      name: string
      artist: string
      artists?: NotionDiaryArtist[]
      url: string
      cover?: string
      lrc?: string
      notionPageId?: string
    }>
  }
}

function readStoredNotionDiary(): NotionDiaryEntry[] {
  try {
    const parsed: unknown = notionDiaryData
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry): entry is NotionDiaryEntry => {
      if (!entry || typeof entry !== 'object') return false
      const value = entry
      return (
        typeof value.id === 'string' &&
        typeof value.title === 'string' &&
        typeof value.date === 'string'
      )
    })
  } catch {
    return []
  }
}

function togglWorkoutKind(entry: NotionDiaryEntry) {
  const text = [entry.title, entry.summary, ...entry.tags].filter(Boolean).join(' ')
  if (/骑行|骑车|单车|自行车/.test(text)) return 'cycling'
  if (/跑步|跑步机|慢跑|快跑/.test(text)) return 'running'
  if (/步行|走路|散步/.test(text)) return 'walking'
  return undefined
}

function interval(entry: Pick<NotionDiaryEntry, 'timestamp' | 'endTimestamp'>) {
  const start = Date.parse(entry.timestamp)
  const end = Date.parse(entry.endTimestamp ?? entry.timestamp)
  return Number.isFinite(start) && Number.isFinite(end) && end >= start
    ? ([start, end] as const)
    : undefined
}

function overlaps(
  first: readonly [number, number],
  second: readonly [number, number],
  minimumRatio = 0.35,
) {
  const overlap = Math.max(0, Math.min(first[1], second[1]) - Math.max(first[0], second[0]))
  const shorter = Math.max(1, Math.min(first[1] - first[0], second[1] - second[0]))
  return overlap / shorter >= minimumRatio
}

function dedupeHealthDuplicates(entries: NotionDiaryEntry[]) {
  const healthWorkouts = entries.filter(
    (entry) => entry.source === 'health' && entry.type === 'workout',
  )
  const healthSleep = entries.filter((entry) => entry.source === 'health' && entry.type === 'sleep')
  const hidden = new Set<string>()

  for (const entry of entries) {
    if (entry.source !== 'toggl' || entry.type !== 'time') continue
    const workoutKind = togglWorkoutKind(entry)
    const entryInterval = interval(entry)
    if (workoutKind && entryInterval) {
      const matched = healthWorkouts.some(
        (workout) =>
          workout.tags.some(
            (tag) =>
              (workoutKind === 'running' && tag === '跑步') ||
              (workoutKind === 'walking' && tag === '步行') ||
              (workoutKind === 'cycling' && tag === '骑行'),
          ) &&
          workout.date === entry.date &&
          interval(workout) &&
          overlaps(entryInterval, interval(workout)!),
      )
      if (matched) hidden.add(entry.id)
      continue
    }

    if (
      !/睡眠|睡觉|就寝|起床/.test([entry.title, entry.summary, ...entry.tags].join(' ')) ||
      !entryInterval
    )
      continue
    const matched = healthSleep.some((night) => {
      const nightInterval = interval(night)
      return nightInterval && overlaps(entryInterval, nightInterval, 0.5)
    })
    if (matched) hidden.add(entry.id)
  }

  return entries.filter((entry) => !hidden.has(entry.id))
}

let cachedNotionDiary: NotionDiaryEntry[] | undefined

export function readNotionDiary(): NotionDiaryEntry[] {
  if (!cachedNotionDiary) {
    const entries = [...readStoredNotionDiary(), ...toHealthDiaryEntries(readNotionHealth())]
    const dailyReading = new Map<string, number>()
    for (const entry of entries) {
      if (entry.type !== 'reading-log') continue
      const bookPageId = entry.metrics?.BookPageId
      const seconds = Number(entry.metrics?.['阅读时长'] ?? entry.durationSeconds)
      if (typeof bookPageId !== 'string' || !Number.isFinite(seconds) || seconds <= 0) continue
      const key = `${bookPageId}|${entry.date}`
      dailyReading.set(key, (dailyReading.get(key) ?? 0) + seconds)
    }
    cachedNotionDiary = dedupeHealthDuplicates(entries)
      .map((entry) => {
        if (entry.type !== 'reading' || !entry.notionPageId) return entry
        const daily = dailyReading.get(`${entry.notionPageId}|${entry.date}`)
        if (!daily) return entry
        return { ...entry, metrics: { ...entry.metrics, 当日阅读时长: daily } }
      })
      .toSorted(
        (first, second) =>
          Date.parse(second.timestamp) - Date.parse(first.timestamp) ||
          first.id.localeCompare(second.id),
      )
  }

  return cachedNotionDiary
}

export function getNotionDiaryYears(entries: readonly NotionDiaryEntry[] = readNotionDiary()) {
  return [
    ...new Set(
      entries
        .map((entry) => Number.parseInt(entry.date.slice(0, 4), 10))
        .filter((year) => Number.isInteger(year)),
    ),
  ].sort((first, second) => first - second)
}

export function formatNotionDiaryDate(value: string) {
  const date = new Date(`${value}T00:00:00+08:00`)
  if (Number.isNaN(date.valueOf())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Shanghai',
  }).format(date)
}

export function getNotionDiaryDisplayTitle(
  entry: Pick<NotionDiaryEntry, 'card' | 'title' | 'type'>,
) {
  const title = entry.card?.title || entry.title
  if (entry.type !== 'reading-log') return title
  return title.replace(/^阅读记录\s*·\s*/, '').trim() || '阅读记录'
}

export function dedupeReadingEntries<
  T extends Pick<NotionDiaryEntry, 'type' | 'date' | 'notionPageId' | 'metrics'>,
>(entries: readonly T[]): T[] {
  const readingLogBookDates = new Set<string>()
  for (const entry of entries) {
    if (entry.type !== 'reading-log') continue
    const bookPageId = entry.metrics?.BookPageId
    if (typeof bookPageId === 'string') readingLogBookDates.add(`${bookPageId}|${entry.date}`)
  }
  return entries.filter((entry) => {
    if (entry.type !== 'reading' || !entry.notionPageId) return true
    return !readingLogBookDates.has(`${entry.notionPageId}|${entry.date}`)
  })
}
