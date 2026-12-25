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
  cachedNotionDiary ??= [
    ...readStoredNotionDiary(),
    ...toHealthDiaryEntries(readNotionHealth()),
  ].toSorted(
    (first, second) =>
      Date.parse(second.timestamp) - Date.parse(first.timestamp) ||
      first.id.localeCompare(second.id),
  )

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
