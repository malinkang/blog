import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { notionPlaybackUrl } from '../notion-playback.ts'
import {
  isIsoDate,
  type ActivityEmbedPayload,
  type ChartsEmbedPayload,
  type DailyActivityRecord,
  type EmbedMediaCategory,
  type EmbedMediaItem,
  type HeatmapMetricMeta,
  type MediaEmbedCatalogPayload,
} from './embed-core.ts'

type RawDiaryEntry = {
  id?: string
  source?: string
  type?: string
  notionPageId?: string
  date?: string
  timestamp?: string
  durationSeconds?: number
  title?: string
  summary?: string
  tags?: string[]
  url?: string
  links?: {
    douban?: string
    weread?: string
    podcast?: string
    notion?: string
  }
  metrics?: Record<string, string | number>
  card?: {
    title?: string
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
    tracks?: Array<{
      name?: string
      artist?: string
      artists?: Array<{ name?: string; appleUrl?: string; neteaseUrl?: string }>
      url?: string
      cover?: string
      lrc?: string
      notionPageId?: string
    }>
  }
}

type RawHealthWorkout = {
  date?: string
  title?: string
  kind?: string
  durationSeconds?: number
  distanceMeters?: number
  calories?: number
}

type RawHealthSleep = {
  date?: string
  sleepMinutes?: number
  bedMinutes?: number
  deepRatio?: number
  remRatio?: number
}

type RawHealthWeight = {
  date?: string
  value?: number
}

type RawHealthSnapshot = {
  timezone?: string
  workouts?: RawHealthWorkout[]
  sleep?: RawHealthSleep[]
  weight?: RawHealthWeight[]
}

const ACTIVITY_METRICS: Record<string, HeatmapMetricMeta> = {
  all: { label: '综合活跃', unit: '次', decimals: 0, description: 'Notion 全源同步记录总数' },
  reading: { label: '阅读时长', unit: '分钟', decimals: 0, description: '微信读书每日阅读分钟数' },
  workout: { label: '运动时长', unit: '分钟', decimals: 0, description: '每日运动总时长' },
  running: { label: '跑步里程', unit: '公里', decimals: 2, description: '每日跑步距离' },
  walking: { label: '步行里程', unit: '公里', decimals: 2, description: '每日步行距离' },
  cycling: { label: '骑行里程', unit: '公里', decimals: 2, description: '每日骑行距离' },
  sleep: { label: '睡眠时长', unit: '小时', decimals: 1, description: '每晚有效睡眠小时数' },
  toggl: { label: '时间投入', unit: '小时', decimals: 1, description: 'Toggl 每日记录小时数' },
  music: { label: '听歌记录', unit: '首', decimals: 0, description: '每日收听曲目数' },
  podcast: { label: '播客收听', unit: '集', decimals: 0, description: '每日收听播客单集数' },
  media: { label: '影音书', unit: '部', decimals: 0, description: '每日观影、追剧与读书数' },
  movie: { label: '观影记录', unit: '部', decimals: 0, description: '每日电影记录数' },
  tv: { label: '追剧记录', unit: '部', decimals: 0, description: '每日剧集记录数' },
  book: { label: '读书记录', unit: '本', decimals: 0, description: '每日书架更新数' },
}

function resolveDataRoot(): string {
  if (process.env.HYOBAN_DATA_ROOT && existsSync(process.env.HYOBAN_DATA_ROOT)) {
    return resolve(process.env.HYOBAN_DATA_ROOT)
  }
  let current = dirname(fileURLToPath(import.meta.url))
  for (let depth = 0; depth < 8; depth += 1) {
    const candidate = join(current, 'data')
    if (existsSync(join(candidate, 'notion-diary.json'))) {
      return candidate
    }
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }
  return join(process.cwd(), 'data')
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!existsSync(filePath)) return fallback
    return JSON.parse(readFileSync(filePath, 'utf8')) as T
  } catch {
    return fallback
  }
}

let cachedDiary: RawDiaryEntry[] | undefined
let cachedHealth: RawHealthSnapshot | undefined
let cachedActivity: ActivityEmbedPayload | undefined
let cachedCharts: ChartsEmbedPayload | undefined
let cachedMedia: EmbedMediaItem[] | undefined

function getRawDiary(): RawDiaryEntry[] {
  if (!cachedDiary) {
    const root = resolveDataRoot()
    const parsed = readJsonFile<unknown>(join(root, 'notion-diary.json'), [])
    cachedDiary = Array.isArray(parsed) ? (parsed as RawDiaryEntry[]) : []
  }
  return cachedDiary
}

function getRawHealth(): RawHealthSnapshot {
  if (!cachedHealth) {
    const root = resolveDataRoot()
    cachedHealth = readJsonFile<RawHealthSnapshot>(join(root, 'notion-health.json'), {
      timezone: 'Asia/Shanghai',
      workouts: [],
      sleep: [],
      weight: [],
    })
  }
  return cachedHealth
}

function classifyMediaEntry(entry: RawDiaryEntry): EmbedMediaCategory | undefined {
  if (entry.type === 'reading-log' || entry.source === 'toggl' || entry.source === 'health') {
    return undefined
  }
  if (entry.source === 'podcast' || entry.type === 'podcast' || entry.card?.category === '播客') {
    return 'podcast'
  }
  if (entry.source === 'music' || entry.type === 'music' || entry.card?.category === '音乐') {
    return 'music'
  }
  if (
    entry.type === 'reading' ||
    entry.card?.category === '读书' ||
    entry.card?.category === '阅读'
  ) {
    return 'book'
  }
  const labels = [entry.card?.category, ...(entry.tags ?? [])]
    .filter((label): label is string => typeof label === 'string')
    .map((label) => label.toLowerCase())
  if (
    labels.some(
      (label) =>
        label.includes('电视剧') || label.includes('剧集') || label === 'tv' || label === 'series',
    )
  ) {
    return 'tv'
  }
  if (entry.card?.category === '电影' || entry.source === 'douban') {
    return 'movie'
  }
  return undefined
}

function roundNum(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

function extractTogglCategory(entry: RawDiaryEntry): string {
  const subtitle = entry.card?.subtitle?.trim()
  if (subtitle) {
    const first = subtitle.split('·')[0]?.trim()
    if (first) return first
  }
  const nonGenericTag = entry.tags?.find((tag) => tag && tag !== '时间')
  if (nonGenericTag) return nonGenericTag
  return entry.title?.trim() || '其他'
}

function cleanTextSnippet(raw?: string, maxLen = 160): string | undefined {
  if (!raw) return undefined
  const normalized = raw.replace(/\s+/g, ' ').trim()
  if (!normalized) return undefined
  if (normalized.length <= maxLen) return normalized
  return `${normalized.slice(0, maxLen).trimEnd()}…`
}

export function buildActivityEmbedData(): ActivityEmbedPayload {
  if (cachedActivity) return cachedActivity

  const diary = getRawDiary()
  const health = getRawHealth()
  const dayMap = new Map<string, DailyActivityRecord>()

  const getDay = (date: string): DailyActivityRecord => {
    let record = dayMap.get(date)
    if (!record) {
      record = {}
      dayMap.set(date, record)
    }
    return record
  }

  const addMetric = (date: string, key: keyof DailyActivityRecord, delta: number) => {
    if (!isIsoDate(date) || !Number.isFinite(delta) || delta <= 0) return
    const record = getDay(date)
    const current = typeof record[key] === 'number' ? (record[key] as number) : 0
    record[key] = current + delta
  }

  const addNote = (date: string, note: string) => {
    if (!isIsoDate(date) || !note) return
    const record = getDay(date)
    if (!record.notes) record.notes = []
    if (record.notes.length < 3 && !record.notes.includes(note)) {
      record.notes.push(note)
    }
  }

  for (const entry of diary) {
    const date = entry.date
    if (!isIsoDate(date)) continue
    addMetric(date, 'all', 1)
    const title = (entry.card?.title || entry.title || '').replace(/^阅读记录\s*·\s*/, '').trim()

    if (entry.type === 'reading-log') {
      const seconds = Number(entry.metrics?.['阅读时长'] ?? entry.durationSeconds ?? 0)
      const minutes = seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 15
      addMetric(date, 'reading', minutes)
      if (title) addNote(date, `阅读：${title.slice(0, 22)}`)
      continue
    }

    if (entry.source === 'toggl' && entry.type === 'time') {
      const hours = Number(entry.durationSeconds ?? 0) / 3600
      if (hours > 0) addMetric(date, 'toggl', hours)
      continue
    }

    const mediaCategory = classifyMediaEntry(entry)
    if (mediaCategory === 'music') {
      addMetric(date, 'music', 1)
      if (title) addNote(date, `听歌：${title.slice(0, 20)}`)
    } else if (mediaCategory === 'podcast') {
      addMetric(date, 'podcast', 1)
      if (title) addNote(date, `播客：${title.slice(0, 20)}`)
    } else if (mediaCategory === 'book') {
      addMetric(date, 'book', 1)
      addMetric(date, 'media', 1)
      if (title) addNote(date, `读书：${title.slice(0, 22)}`)
    } else if (mediaCategory === 'movie') {
      addMetric(date, 'movie', 1)
      addMetric(date, 'media', 1)
      if (title) addNote(date, `电影：${title.slice(0, 22)}`)
    } else if (mediaCategory === 'tv') {
      addMetric(date, 'tv', 1)
      addMetric(date, 'media', 1)
      if (title) addNote(date, `剧集：${title.slice(0, 22)}`)
    }
  }

  for (const workout of health.workouts ?? []) {
    const date = workout.date
    if (!isIsoDate(date)) continue
    addMetric(date, 'all', 1)
    const minutes = Math.max(1, Math.round((workout.durationSeconds ?? 0) / 60))
    addMetric(date, 'workout', minutes)
    const km = (workout.distanceMeters ?? 0) / 1000
    if (km > 0) {
      if (workout.kind === 'running') addMetric(date, 'running', km)
      else if (workout.kind === 'walking') addMetric(date, 'walking', km)
      else if (workout.kind === 'cycling') addMetric(date, 'cycling', km)
    }
    if (workout.title) {
      const distLabel = km > 0 ? ` ${roundNum(km, 1)}km` : ''
      addNote(date, `运动：${workout.title}${distLabel}`)
    }
  }

  for (const night of health.sleep ?? []) {
    const date = night.date
    if (!isIsoDate(date)) continue
    const hours = (night.sleepMinutes ?? 0) / 60
    if (hours > 0) {
      const record = getDay(date)
      record.sleep = roundNum(hours, 2)
    }
  }

  const sortedDates = [...dayMap.keys()].sort()
  const days: Record<string, DailyActivityRecord> = {}
  const yearSet = new Set<number>()

  for (const date of sortedDates) {
    const rec = dayMap.get(date)!
    const compact: DailyActivityRecord = {}
    for (const [key, value] of Object.entries(rec)) {
      if (key === 'notes' && Array.isArray(value) && value.length > 0) {
        compact.notes = value
      } else if (typeof value === 'number' && value > 0) {
        const decimals = ACTIVITY_METRICS[key]?.decimals ?? 1
        compact[key] = roundNum(value, decimals)
      }
    }
    days[date] = compact
    const yearNum = Number(date.slice(0, 4))
    if (Number.isInteger(yearNum)) yearSet.add(yearNum)
  }

  cachedActivity = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    timezone: health.timezone || 'Asia/Shanghai',
    dateRange: {
      min: sortedDates[0] ?? '2026-01-01',
      max: sortedDates[sortedDates.length - 1] ?? '2026-12-31',
    },
    years: [...yearSet].sort((a, b) => b - a),
    metrics: ACTIVITY_METRICS,
    days,
  }
  return cachedActivity
}

export function buildChartsEmbedData(): ChartsEmbedPayload {
  if (cachedCharts) return cachedCharts

  const diary = getRawDiary()
  const health = getRawHealth()
  const yearSet = new Set<number>()

  const readingMap = new Map<string, { minutes: number; count: number }>()
  const togglMap = new Map<
    string,
    { date: string; category: string; hours: number; count: number }
  >()
  const mediaMap = new Map<
    string,
    { movie: number; tv: number; book: number; music: number; podcast: number; total: number }
  >()

  for (const entry of diary) {
    const date = entry.date
    if (!isIsoDate(date)) continue
    yearSet.add(Number(date.slice(0, 4)))

    if (entry.type === 'reading-log') {
      const seconds = Number(entry.metrics?.['阅读时长'] ?? entry.durationSeconds ?? 0)
      const minutes = seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 15
      const prev = readingMap.get(date) ?? { minutes: 0, count: 0 }
      prev.minutes += minutes
      prev.count += 1
      readingMap.set(date, prev)
      continue
    }

    if (entry.source === 'toggl' && entry.type === 'time') {
      const hours = Number(entry.durationSeconds ?? 0) / 3600
      if (hours <= 0) continue
      const category = extractTogglCategory(entry)
      const key = `${date}|${category}`
      const prev = togglMap.get(key) ?? { date, category, hours: 0, count: 0 }
      prev.hours += hours
      prev.count += 1
      togglMap.set(key, prev)
      continue
    }

    const mediaCategory = classifyMediaEntry(entry)
    if (mediaCategory) {
      const prev = mediaMap.get(date) ?? {
        movie: 0,
        tv: 0,
        book: 0,
        music: 0,
        podcast: 0,
        total: 0,
      }
      prev[mediaCategory] += 1
      prev.total += 1
      mediaMap.set(date, prev)
    }
  }

  const workoutMap = new Map<
    string,
    { date: string; kind: string; minutes: number; km: number; calories: number; count: number }
  >()
  for (const workout of health.workouts ?? []) {
    const date = workout.date
    if (!isIsoDate(date)) continue
    yearSet.add(Number(date.slice(0, 4)))
    const kind = workout.kind || 'other'
    const key = `${date}|${kind}`
    const prev = workoutMap.get(key) ?? {
      date,
      kind,
      minutes: 0,
      km: 0,
      calories: 0,
      count: 0,
    }
    prev.minutes += Math.round((workout.durationSeconds ?? 0) / 60)
    prev.km += (workout.distanceMeters ?? 0) / 1000
    prev.calories += Math.round(workout.calories ?? 0)
    prev.count += 1
    workoutMap.set(key, prev)
  }

  const sleepRows: ChartsEmbedPayload['datasets']['sleep'] = []
  for (const night of health.sleep ?? []) {
    if (!isIsoDate(night.date) || !night.sleepMinutes) continue
    yearSet.add(Number(night.date.slice(0, 4)))
    const hours = roundNum(night.sleepMinutes / 60, 2)
    const bedHours = night.bedMinutes ? roundNum(night.bedMinutes / 60, 2) : undefined
    const efficiency =
      night.bedMinutes && night.bedMinutes > 0
        ? Math.round((night.sleepMinutes / night.bedMinutes) * 100)
        : undefined
    sleepRows.push({
      date: night.date,
      hours,
      ...(bedHours !== undefined ? { bedHours } : {}),
      ...(typeof night.deepRatio === 'number'
        ? { deepPct: Math.round(night.deepRatio * 100) }
        : {}),
      ...(typeof night.remRatio === 'number' ? { remPct: Math.round(night.remRatio * 100) } : {}),
      ...(efficiency !== undefined ? { efficiency } : {}),
    })
  }
  sleepRows.sort((a, b) => a.date.localeCompare(b.date))

  const weightRows: ChartsEmbedPayload['datasets']['weight'] = []
  for (const entry of health.weight ?? []) {
    if (!isIsoDate(entry.date) || typeof entry.value !== 'number') continue
    yearSet.add(Number(entry.date.slice(0, 4)))
    weightRows.push({ date: entry.date, value: roundNum(entry.value, 2) })
  }
  weightRows.sort((a, b) => a.date.localeCompare(b.date))

  cachedCharts = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    timezone: health.timezone || 'Asia/Shanghai',
    years: [...yearSet].sort((a, b) => b - a),
    datasets: {
      reading: [...readingMap.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, val]) => ({ date, minutes: val.minutes, count: val.count })),
      workout: [...workoutMap.values()]
        .sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind))
        .map((row) => ({
          ...row,
          km: roundNum(row.km, 2),
        })),
      sleep: sleepRows,
      weight: weightRows,
      toggl: [...togglMap.values()]
        .sort((a, b) => a.date.localeCompare(b.date) || a.category.localeCompare(b.category))
        .map((row) => ({
          ...row,
          hours: roundNum(row.hours, 2),
        })),
      media: [...mediaMap.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, val]) => ({ date, ...val })),
    },
  }
  return cachedCharts
}

export function buildMediaEmbedCatalog(): EmbedMediaItem[] {
  if (cachedMedia) return cachedMedia

  const diary = getRawDiary()
  const items: EmbedMediaItem[] = []

  for (const entry of diary) {
    if (!entry.id || !entry.title) continue
    const category = classifyMediaEntry(entry)
    if (!category) continue

    const track = entry.audio?.tracks?.[0]
    const firstArtist = track?.artists?.[0]
    const subtitle =
      category === 'music' || category === 'podcast'
        ? track?.artist || entry.card?.subtitle
        : entry.card?.subtitle

    const rawRating =
      typeof entry.card?.rating === 'number' && entry.card.rating > 0
        ? entry.card.rating
        : typeof entry.metrics?.['评分'] === 'number' && entry.metrics['评分'] > 0
          ? entry.metrics['评分']
          : undefined

    const readingSeconds = Number(entry.metrics?.['阅读时长'] ?? 0)
    const readingMinutes =
      category === 'book' && Number.isFinite(readingSeconds) && readingSeconds > 0
        ? Math.round(readingSeconds / 60)
        : undefined

    const rawProgress = Number(entry.metrics?.['阅读进度'] ?? NaN)
    const progress =
      category === 'book' && Number.isFinite(rawProgress) && rawProgress > 0 && rawProgress <= 1
        ? roundNum(rawProgress, 3)
        : undefined

    const links: NonNullable<EmbedMediaItem['links']> = {
      ...(entry.links?.douban ? { douban: entry.links.douban } : {}),
      ...(entry.links?.weread ? { weread: entry.links.weread } : {}),
      ...(entry.links?.podcast ? { podcast: entry.links.podcast } : {}),
      ...(entry.links?.notion ? { notion: entry.links.notion } : {}),
      ...(firstArtist?.appleUrl ? { apple: firstArtist.appleUrl } : {}),
      ...(firstArtist?.neteaseUrl ? { netease: firstArtist.neteaseUrl } : {}),
    }
    if (entry.url?.includes('music.apple.com') && !links.apple) links.apple = entry.url
    if (entry.url?.includes('music.163.com') && !links.netease) links.netease = entry.url

    const cover = entry.card?.cover || track?.cover
    const summary = cleanTextSnippet(entry.card?.description || entry.summary, 180)
    const url = entry.card?.url || entry.url
    const playable = Boolean(track?.url && (category === 'music' || category === 'podcast'))
    const notionPageId = playable
      ? track?.notionPageId || entry.notionPageId || entry.id.split(':').slice(1).join(':')
      : undefined
    const audioUrl =
      playable && track?.url ? notionPlaybackUrl(track.url, notionPageId ?? '') : undefined
    const lrc = playable && track?.lrc ? track.lrc : undefined

    items.push({
      id: entry.id,
      category,
      source: entry.source || category,
      title: entry.card?.title || entry.title,
      ...(subtitle ? { subtitle } : {}),
      ...(cover ? { cover } : {}),
      ...(isIsoDate(entry.date) ? { date: entry.date } : {}),
      ...(rawRating !== undefined ? { rating: rawRating } : {}),
      ...(entry.card?.status ? { status: entry.card.status } : {}),
      ...(entry.card?.extra ? { extra: entry.card.extra } : {}),
      ...(summary ? { summary } : {}),
      ...(url ? { url } : {}),
      ...(Object.keys(links).length > 0 ? { links } : {}),
      ...(playable ? { playable } : {}),
      ...(audioUrl ? { audioUrl } : {}),
      ...(lrc ? { lrc } : {}),
      ...(notionPageId ? { notionPageId } : {}),
      ...(typeof entry.durationSeconds === 'number' && entry.durationSeconds > 0
        ? { durationSeconds: entry.durationSeconds }
        : {}),
      ...(readingMinutes !== undefined ? { readingMinutes } : {}),
      ...(progress !== undefined ? { progress } : {}),
      ...(Array.isArray(entry.tags) && entry.tags.length > 0 ? { tags: entry.tags } : {}),
    })
  }

  items.sort((first, second) => (second.date ?? '').localeCompare(first.date ?? ''))
  cachedMedia = items
  return cachedMedia
}

export function buildMediaCategoryPayload(
  category: 'music' | 'book' | 'podcast' | 'video' | 'all',
): MediaEmbedCatalogPayload {
  const all = buildMediaEmbedCatalog()
  const filtered =
    category === 'all'
      ? all
      : category === 'video'
        ? all.filter((item) => item.category === 'movie' || item.category === 'tv')
        : all.filter((item) => item.category === category)

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    category,
    count: filtered.length,
    items: filtered,
  }
}
