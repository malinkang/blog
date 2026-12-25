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
    cachedNotionDiary = entries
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
