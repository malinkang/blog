export type HeatmapMetricMeta = {
  label: string
  unit: string
  decimals: number
  description?: string
}

export type DailyActivityRecord = {
  all?: number
  reading?: number
  workout?: number
  running?: number
  walking?: number
  cycling?: number
  sleep?: number
  toggl?: number
  music?: number
  podcast?: number
  media?: number
  movie?: number
  tv?: number
  book?: number
  notes?: string[]
  [key: string]: number | string[] | undefined
}

export type ActivityEmbedPayload = {
  schemaVersion: 1
  generatedAt: string
  timezone: string
  dateRange: { min: string; max: string }
  years: number[]
  metrics: Record<string, HeatmapMetricMeta>
  days: Record<string, DailyActivityRecord>
}

export type ChartsEmbedPayload = {
  schemaVersion: 1
  generatedAt: string
  timezone: string
  years: number[]
  datasets: {
    reading: Array<{ date: string; minutes: number; count: number }>
    workout: Array<{
      date: string
      kind: string
      minutes: number
      km: number
      calories: number
      count: number
    }>
    sleep: Array<{
      date: string
      hours: number
      bedHours?: number
      deepPct?: number
      remPct?: number
      efficiency?: number
    }>
    weight: Array<{ date: string; value: number }>
    toggl: Array<{ date: string; category: string; hours: number; count: number }>
    media: Array<{
      date: string
      movie: number
      tv: number
      book: number
      music: number
      podcast: number
      total: number
    }>
  }
}

export type EmbedMediaCategory = 'music' | 'book' | 'podcast' | 'movie' | 'tv'

export type EmbedMediaItem = {
  id: string
  category: EmbedMediaCategory
  source: string
  title: string
  subtitle?: string
  cover?: string
  date?: string
  rating?: number
  status?: string
  extra?: string
  summary?: string
  note?: string
  url?: string
  links?: {
    douban?: string
    weread?: string
    podcast?: string
    notion?: string
    apple?: string
    netease?: string
  }
  playable?: boolean
  audioUrl?: string
  lrc?: string
  notionPageId?: string
  durationSeconds?: number
  readingMinutes?: number
  progress?: number
  tags?: string[]
}

export type MediaEmbedCatalogPayload = {
  schemaVersion: 1
  generatedAt: string
  category: string
  count: number
  items: EmbedMediaItem[]
}

export type DateRangeInput = {
  year?: number | string | undefined
  from?: string | undefined
  to?: string | undefined
  range?: string | undefined
}

export type ResolvedDateRange = {
  from: string
  to: string
  label: string
  presetKey: string
}

export type HeatmapConfig = DateRangeInput & {
  src?: string | undefined
  metric?: string | undefined
  valueField?: string | undefined
  title?: string | undefined
  subtitle?: string | undefined
  theme?: string | undefined
  unit?: string | undefined
  decimals?: number | undefined
  weekStart?: 'sun' | 'mon' | undefined
  controls?: boolean | undefined
  showHeader?: boolean | undefined
  showStats?: boolean | undefined
  showLegend?: boolean | undefined
  showFooter?: boolean | undefined
  showRange?: boolean | undefined
  minimal?: boolean | undefined
  caption?: string | undefined
}

export type ChartType = 'line' | 'area' | 'bar' | 'hbar' | 'donut'
export type ChartGroupBy = 'auto' | 'day' | 'week' | 'month' | 'quarter' | 'category'
export type ChartAggregate = 'sum' | 'avg' | 'max' | 'min' | 'last' | 'count'

export type ChartConfig = DateRangeInput & {
  type?: ChartType | undefined
  src?: string | undefined
  dataset?: string | undefined
  metric?: string | undefined
  kind?: string | undefined
  category?: string | undefined
  groupBy?: ChartGroupBy | undefined
  aggregate?: ChartAggregate | undefined
  limit?: number | undefined
  title?: string | undefined
  subtitle?: string | undefined
  color?: string | undefined
  unit?: string | undefined
  decimals?: number | undefined
  height?: number | undefined
  controls?: boolean | undefined
  showHeader?: boolean | undefined
  showStats?: boolean | undefined
  showFooter?: boolean | undefined
  showRange?: boolean | undefined
  minimal?: boolean | undefined
  caption?: string | undefined
  dateField?: string | undefined
  labelField?: string | undefined
  valueField?: string | undefined
}

export type MediaEmbedQueryItem = {
  id?: string | undefined
  category?: string | undefined
  query?: string | undefined
  title?: string | undefined
  subtitle?: string | undefined
  author?: string | undefined
  artist?: string | undefined
  show?: string | undefined
  cover?: string | undefined
  date?: string | undefined
  rating?: number | undefined
  status?: string | undefined
  extra?: string | undefined
  summary?: string | undefined
  note?: string | undefined
  url?: string | undefined
  links?: EmbedMediaItem['links'] | undefined
  playable?: boolean | undefined
  audio?: string | undefined
  audioUrl?: string | undefined
  lrc?: string | undefined
  notionPageId?: string | undefined
  durationSeconds?: number | undefined
  readingMinutes?: number | undefined
  progress?: number | undefined
  tags?: string[] | undefined
}

export type MediaEmbedConfig = DateRangeInput &
  MediaEmbedQueryItem & {
    src?: string | undefined
    ids?: string[] | undefined
    items?: MediaEmbedQueryItem[] | undefined
    layout?: 'card' | 'grid' | 'compact' | undefined
    sort?: 'date' | 'rating' | 'duration' | undefined
    limit?: number | undefined
    heading?: string | undefined
    caption?: string | undefined
    client?: boolean | undefined
    player?: 'aplayer' | 'card' | boolean | undefined
    minimal?: boolean | undefined
  }

export type HeatmapCell = {
  date: string
  value: number
  level: 0 | 1 | 2 | 3 | 4
  inRange: boolean
  notes: string[]
  weekIndex: number
  dayOfWeek: number
}

export type HeatmapMonthLabel = {
  weekIndex: number
  label: string
}

export type HeatmapGrid = {
  from: string
  to: string
  label: string
  weekCount: number
  weekStart: 'sun' | 'mon'
  cells: HeatmapCell[]
  months: HeatmapMonthLabel[]
  thresholds: [number, number, number, number]
  stats: {
    total: number
    activeDays: number
    totalDays: number
    maxValue: number
    maxDate: string | null
    maxStreak: number
    dailyAvg: number
  }
}

export type ChartPoint = {
  key: string
  label: string
  shortLabel: string
  value: number
  count: number
  date?: string
  detail?: string
}

export type ChartSeriesResult = {
  type: ChartType
  title: string
  unit: string
  decimals: number
  from: string
  to: string
  rangeLabel: string
  groupBy: Exclude<ChartGroupBy, 'auto'>
  aggregate: ChartAggregate
  points: ChartPoint[]
  stats: {
    total: number
    average: number
    max: number
    min: number
    latest: number
    delta: number | null
    peakLabel: string | null
  }
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const YEAR_RE = /^\d{4}$/

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false
  const parsed = parseIsoDateUtc(value)
  return parsed !== null && formatIsoDateUtc(parsed) === value
}

export function parseIsoDateUtc(value: string): Date | null {
  if (!ISO_DATE_RE.test(value)) return null
  const [yearStr, monthStr, dayStr] = value.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  const day = Number(dayStr)
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return date
}

export function formatIsoDateUtc(date: Date): string {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDaysUtc(isoDate: string, deltaDays: number): string {
  const date = parseIsoDateUtc(isoDate)
  if (!date) return isoDate
  date.setUTCDate(date.getUTCDate() + deltaDays)
  return formatIsoDateUtc(date)
}

export function diffDaysUtc(fromIso: string, toIso: string): number {
  const start = parseIsoDateUtc(fromIso)
  const end = parseIsoDateUtc(toIso)
  if (!start || !end) return 0
  return Math.round((end.getTime() - start.getTime()) / 86_400_000)
}

export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '0'
  if (decimals <= 0) return String(Math.round(value))
  const fixed = value.toFixed(decimals)
  return fixed.replace(/\.0+$/, '').replace(/(\.\d*?[1-9])0+$/, '$1')
}

export function formatDurationCompact(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  const totalMinutes = Math.round(seconds / 60)
  if (totalMinutes < 60) return `${totalMinutes} 分钟`
  const hours = Math.floor(totalMinutes / 60)
  const mins = totalMinutes % 60
  return mins > 0 ? `${hours} 小时 ${mins} 分钟` : `${hours} 小时`
}

export function resolveDateRange(
  input: DateRangeInput,
  bounds?: { min?: string | undefined; max?: string | undefined },
): ResolvedDateRange {
  const fallbackMax = isIsoDate(bounds?.max) ? bounds.max : formatIsoDateUtc(new Date())
  const fallbackMin = isIsoDate(bounds?.min) ? bounds.min : addDaysUtc(fallbackMax, -364)

  const yearRaw = input.year !== undefined ? String(input.year).trim() : undefined
  const rangeRaw = typeof input.range === 'string' ? input.range.trim().toLowerCase() : undefined
  const fromRaw = isIsoDate(input.from) ? input.from : undefined
  const toRaw = isIsoDate(input.to) ? input.to : undefined

  if (fromRaw || toRaw) {
    const start = fromRaw ?? (toRaw ? addDaysUtc(toRaw, -364) : fallbackMin)
    const end = toRaw ?? fallbackMax
    const [from, to] = start <= end ? [start, end] : [end, start]
    return {
      from,
      to,
      label: `${from} 至 ${to}`,
      presetKey: 'custom',
    }
  }

  if (yearRaw && YEAR_RE.test(yearRaw)) {
    const yearNum = Number(yearRaw)
    if (rangeRaw && /^q[1-4]$/.test(rangeRaw)) {
      const quarter = Number(rangeRaw.slice(1))
      const startMonth = String((quarter - 1) * 3 + 1).padStart(2, '0')
      const endMonthNum = quarter * 3
      const endDay = new Date(Date.UTC(yearNum, endMonthNum, 0)).getUTCDate()
      const from = `${yearRaw}-${startMonth}-01`
      const to = `${yearRaw}-${String(endMonthNum).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`
      return { from, to, label: `${yearRaw} 年 Q${quarter}`, presetKey: `${yearRaw}-${rangeRaw}` }
    }
    if (rangeRaw === 'h1') {
      return {
        from: `${yearRaw}-01-01`,
        to: `${yearRaw}-06-30`,
        label: `${yearRaw} 年上半年`,
        presetKey: `${yearRaw}-h1`,
      }
    }
    if (rangeRaw === 'h2') {
      return {
        from: `${yearRaw}-07-01`,
        to: `${yearRaw}-12-31`,
        label: `${yearRaw} 年下半年`,
        presetKey: `${yearRaw}-h2`,
      }
    }
    return {
      from: `${yearRaw}-01-01`,
      to: `${yearRaw}-12-31`,
      label: `${yearRaw} 年`,
      presetKey: yearRaw,
    }
  }

  if (rangeRaw) {
    if (YEAR_RE.test(rangeRaw)) {
      return {
        from: `${rangeRaw}-01-01`,
        to: `${rangeRaw}-12-31`,
        label: `${rangeRaw} 年`,
        presetKey: rangeRaw,
      }
    }
    const quarterMatch = /^(\d{4})-?(q[1-4])$/.exec(rangeRaw)
    if (quarterMatch?.[1] && quarterMatch[2]) {
      return resolveDateRange({ year: quarterMatch[1], range: quarterMatch[2] }, bounds)
    }
    const halfMatch = /^(\d{4})-?(h[12])$/.exec(rangeRaw)
    if (halfMatch?.[1] && halfMatch[2]) {
      return resolveDateRange({ year: halfMatch[1], range: halfMatch[2] }, bounds)
    }
    const daysMatch = /^(\d+)d$/.exec(rangeRaw)
    if (daysMatch?.[1]) {
      const count = Math.max(7, Math.min(3650, Number(daysMatch[1])))
      const from = addDaysUtc(fallbackMax, -(count - 1))
      return {
        from,
        to: fallbackMax,
        label: `近 ${count} 天`,
        presetKey: `${count}d`,
      }
    }
    if (rangeRaw === 'month' || rangeRaw === '30d') {
      const from = addDaysUtc(fallbackMax, -29)
      return { from, to: fallbackMax, label: '近 30 天', presetKey: '30d' }
    }
    if (rangeRaw === 'quarter' || rangeRaw === '90d') {
      const from = addDaysUtc(fallbackMax, -89)
      return { from, to: fallbackMax, label: '近 90 天', presetKey: '90d' }
    }
    if (rangeRaw === 'half-year' || rangeRaw === '180d') {
      const from = addDaysUtc(fallbackMax, -179)
      return { from, to: fallbackMax, label: '近半年', presetKey: '180d' }
    }
    if (rangeRaw === 'all') {
      return {
        from: fallbackMin,
        to: fallbackMax,
        label: `${fallbackMin.slice(0, 4)}–${fallbackMax.slice(0, 4)} 年`,
        presetKey: 'all',
      }
    }
    if (rangeRaw === 'year' || rangeRaw === 'last-12-months' || rangeRaw === '365d') {
      const from = addDaysUtc(fallbackMax, -364)
      return { from, to: fallbackMax, label: '近一年', presetKey: '365d' }
    }
  }

  const latestYear = fallbackMax.slice(0, 4)
  return {
    from: `${latestYear}-01-01`,
    to: `${latestYear}-12-31`,
    label: `${latestYear} 年`,
    presetKey: latestYear,
  }
}

export type NormalizedHeatmapData = {
  values: Map<string, { value: number; notes: string[] }>
  minDate: string | undefined
  maxDate: string | undefined
  years: number[]
  metricMeta: HeatmapMetricMeta
}

export function normalizeHeatmapSource(raw: unknown, config: HeatmapConfig): NormalizedHeatmapData {
  const metric = config.metric || config.valueField || 'all'
  const values = new Map<string, { value: number; notes: string[] }>()
  let minDate: string | undefined
  let maxDate: string | undefined
  let years: number[] = []
  let metricMeta: HeatmapMetricMeta = {
    label: metric === 'all' ? '活跃记录' : metric,
    unit: config.unit ?? '次',
    decimals: config.decimals ?? 0,
  }

  const recordPoint = (date: string, amount: number, notes: string[] = []) => {
    if (!isIsoDate(date) || !Number.isFinite(amount) || amount <= 0) return
    const existing = values.get(date)
    if (existing) {
      existing.value += amount
      for (const note of notes) {
        if (existing.notes.length < 4 && !existing.notes.includes(note)) {
          existing.notes.push(note)
        }
      }
    } else {
      values.set(date, { value: amount, notes: notes.slice(0, 4) })
    }
    if (!minDate || date < minDate) minDate = date
    if (!maxDate || date > maxDate) maxDate = date
  }

  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>
    if (obj.days && typeof obj.days === 'object' && !Array.isArray(obj.days)) {
      const payload = obj as Partial<ActivityEmbedPayload>
      const meta = payload.metrics?.[metric]
      if (meta) {
        metricMeta = {
          label: meta.label,
          unit: config.unit ?? meta.unit,
          decimals: config.decimals ?? meta.decimals,
          ...(meta.description ? { description: meta.description } : {}),
        }
      }
      if (Array.isArray(payload.years)) {
        years = payload.years.filter((year): year is number => Number.isInteger(year))
      }
      if (isIsoDate(payload.dateRange?.min)) minDate = payload.dateRange.min
      if (isIsoDate(payload.dateRange?.max)) maxDate = payload.dateRange.max

      for (const [date, entry] of Object.entries(obj.days as Record<string, unknown>)) {
        if (!entry || typeof entry !== 'object') continue
        const rec = entry as DailyActivityRecord
        const rawValue = rec[metric]
        const numeric = typeof rawValue === 'number' ? rawValue : Number(rawValue)
        const notes = Array.isArray(rec.notes)
          ? rec.notes.filter((item): item is string => typeof item === 'string')
          : []
        if (Number.isFinite(numeric) && numeric > 0) {
          recordPoint(date, numeric, notes)
        }
      }
    } else if (Array.isArray(obj.items) || Array.isArray(obj.records) || Array.isArray(obj.data)) {
      const list = (obj.items ?? obj.records ?? obj.data) as unknown[]
      return normalizeHeatmapSource(list, config)
    } else {
      for (const [date, val] of Object.entries(obj)) {
        if (!isIsoDate(date)) continue
        const numeric = typeof val === 'number' ? val : Number(val)
        if (Number.isFinite(numeric) && numeric > 0) {
          recordPoint(date, numeric)
        }
      }
    }
  } else if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const dateCandidate =
        (typeof row.date === 'string' && row.date.slice(0, 10)) ||
        (typeof row.day === 'string' && row.day.slice(0, 10)) ||
        (typeof row.timestamp === 'string' && row.timestamp.slice(0, 10)) ||
        ''
      if (!isIsoDate(dateCandidate)) continue
      const valueKey =
        config.valueField ??
        (metric !== 'all' && metric in row ? metric : undefined) ??
        ['value', 'count', 'minutes', 'hours', 'km', 'score', 'durationSeconds'].find(
          (key) => key in row,
        )
      let amount = 1
      if (valueKey) {
        const parsed = Number(row[valueKey])
        if (Number.isFinite(parsed)) {
          amount = valueKey === 'durationSeconds' ? Math.round(parsed / 60) : parsed
        }
      }
      const note =
        typeof row.label === 'string'
          ? row.label
          : typeof row.title === 'string'
            ? row.title
            : undefined
      recordPoint(dateCandidate, amount, note ? [note] : [])
    }
  }

  if (years.length === 0) {
    const yearSet = new Set<number>()
    for (const date of values.keys()) {
      const parsedYear = Number(date.slice(0, 4))
      if (Number.isInteger(parsedYear)) yearSet.add(parsedYear)
    }
    years = [...yearSet].sort((a, b) => b - a)
  }

  if (config.unit) metricMeta.unit = config.unit
  if (typeof config.decimals === 'number') metricMeta.decimals = config.decimals

  return { values, minDate, maxDate, years, metricMeta }
}

function computeThresholds(positiveValues: number[]): [number, number, number, number] {
  if (positiveValues.length === 0) return [1, 2, 3, 4]
  const sorted = [...positiveValues].sort((a, b) => a - b)
  const pick = (ratio: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))] ?? 1
  const q1 = pick(0.25)
  const q2 = pick(0.5)
  const q3 = pick(0.75)
  const max = sorted[sorted.length - 1] ?? 1
  if (q1 === max) {
    return [max * 0.25, max * 0.5, max * 0.75, max]
  }
  return [q1, Math.max(q1, q2), Math.max(q2, q3), max]
}

function levelForValue(
  value: number,
  thresholds: [number, number, number, number],
): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0) return 0
  if (value <= thresholds[0]) return 1
  if (value <= thresholds[1]) return 2
  if (value <= thresholds[2]) return 3
  return 4
}

export function buildHeatmapGrid(
  values: Map<string, { value: number; notes: string[] }>,
  range: ResolvedDateRange,
  weekStart: 'sun' | 'mon' = 'sun',
): HeatmapGrid {
  const fromDate = parseIsoDateUtc(range.from)
  const toDate = parseIsoDateUtc(range.to)
  if (!fromDate || !toDate) {
    return {
      from: range.from,
      to: range.to,
      label: range.label,
      weekCount: 0,
      weekStart,
      cells: [],
      months: [],
      thresholds: [1, 2, 3, 4],
      stats: {
        total: 0,
        activeDays: 0,
        totalDays: 0,
        maxValue: 0,
        maxDate: null,
        maxStreak: 0,
        dailyAvg: 0,
      },
    }
  }

  const startOffset = weekStart === 'mon' ? (fromDate.getUTCDay() + 6) % 7 : fromDate.getUTCDay()
  const endDow = weekStart === 'mon' ? (toDate.getUTCDay() + 6) % 7 : toDate.getUTCDay()
  const endPad = 6 - endDow

  const gridStart = addDaysUtc(range.from, -startOffset)
  const gridEnd = addDaysUtc(range.to, endPad)
  const totalGridDays = diffDaysUtc(gridStart, gridEnd) + 1
  const weekCount = Math.ceil(totalGridDays / 7)

  const positiveValues: number[] = []
  let total = 0
  let activeDays = 0
  let totalDays = 0
  let maxValue = 0
  let maxDate: string | null = null
  let maxStreak = 0
  let currentStreak = 0

  for (let offset = 0; offset < totalGridDays; offset += 1) {
    const iso = addDaysUtc(gridStart, offset)
    const inRange = iso >= range.from && iso <= range.to
    if (!inRange) continue
    totalDays += 1
    const entry = values.get(iso)
    const val = entry?.value ?? 0
    if (val > 0) {
      positiveValues.push(val)
      total += val
      activeDays += 1
      currentStreak += 1
      if (currentStreak > maxStreak) maxStreak = currentStreak
      if (val > maxValue) {
        maxValue = val
        maxDate = iso
      }
    } else {
      currentStreak = 0
    }
  }

  const thresholds = computeThresholds(positiveValues)
  const cells: HeatmapCell[] = []
  const months: HeatmapMonthLabel[] = []
  let lastMonthKey = ''
  const monthNames = [
    '1月',
    '2月',
    '3月',
    '4月',
    '5月',
    '6月',
    '7月',
    '8月',
    '9月',
    '10月',
    '11月',
    '12月',
  ]

  for (let offset = 0; offset < totalGridDays; offset += 1) {
    const iso = addDaysUtc(gridStart, offset)
    const weekIndex = Math.floor(offset / 7)
    const dayOfWeek = offset % 7
    const inRange = iso >= range.from && iso <= range.to
    const entry = inRange ? values.get(iso) : undefined
    const val = entry?.value ?? 0

    cells.push({
      date: iso,
      value: val,
      level: inRange ? levelForValue(val, thresholds) : 0,
      inRange,
      notes: entry?.notes ?? [],
      weekIndex,
      dayOfWeek,
    })

    if (inRange) {
      const monthKey = iso.slice(0, 7)
      if (monthKey !== lastMonthKey) {
        const monthIdx = Number(iso.slice(5, 7)) - 1
        const prev = months[months.length - 1]
        if (!prev || weekIndex - prev.weekIndex >= 2) {
          months.push({
            weekIndex,
            label: monthNames[monthIdx] ?? monthKey,
          })
        }
        lastMonthKey = monthKey
      }
    }
  }

  return {
    from: range.from,
    to: range.to,
    label: range.label,
    weekCount,
    weekStart,
    cells,
    months,
    thresholds,
    stats: {
      total,
      activeDays,
      totalDays,
      maxValue,
      maxDate,
      maxStreak,
      dailyAvg: totalDays > 0 ? total / totalDays : 0,
    },
  }
}

const CHART_DATASET_DEFAULTS: Record<
  string,
  { metric: string; unit: string; decimals: number; aggregate: ChartAggregate; title: string }
> = {
  reading: { metric: 'minutes', unit: '分钟', decimals: 0, aggregate: 'sum', title: '阅读时长' },
  workout: { metric: 'km', unit: '公里', decimals: 1, aggregate: 'sum', title: '运动里程' },
  sleep: { metric: 'hours', unit: '小时', decimals: 1, aggregate: 'avg', title: '睡眠时长' },
  weight: { metric: 'value', unit: 'kg', decimals: 1, aggregate: 'avg', title: '体重变化' },
  toggl: { metric: 'hours', unit: '小时', decimals: 1, aggregate: 'sum', title: '时间投入' },
  media: { metric: 'total', unit: '项', decimals: 0, aggregate: 'sum', title: '影音书记录' },
}

const MEDIA_CATEGORY_LABELS: Record<string, string> = {
  movie: '电影',
  tv: '剧集',
  book: '读书',
  music: '音乐',
  podcast: '播客',
}

const WORKOUT_KIND_LABELS: Record<string, string> = {
  running: '跑步',
  walking: '步行',
  cycling: '骑行',
  other: '其他运动',
}

function isoWeekKey(isoDate: string): string {
  const date = parseIsoDateUtc(isoDate)
  if (!date) return isoDate
  const day = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7)
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`
}

function bucketForDate(
  isoDate: string,
  groupBy: Exclude<ChartGroupBy, 'auto' | 'category'>,
): { key: string; label: string; shortLabel: string } {
  if (groupBy === 'day') {
    return {
      key: isoDate,
      label: isoDate,
      shortLabel: isoDate.slice(5),
    }
  }
  if (groupBy === 'week') {
    const wk = isoWeekKey(isoDate)
    return {
      key: wk,
      label: wk,
      shortLabel: wk.slice(5),
    }
  }
  if (groupBy === 'quarter') {
    const month = Number(isoDate.slice(5, 7))
    const q = Math.ceil(month / 3)
    const year = isoDate.slice(0, 4)
    return {
      key: `${year}-Q${q}`,
      label: `${year} Q${q}`,
      shortLabel: `Q${q}`,
    }
  }
  const monthKey = isoDate.slice(0, 7)
  const monthNum = Number(isoDate.slice(5, 7))
  return {
    key: monthKey,
    label: `${isoDate.slice(0, 4)}年${monthNum}月`,
    shortLabel: `${monthNum}月`,
  }
}

function listMonthBuckets(
  fromIso: string,
  toIso: string,
): Array<{ key: string; label: string; shortLabel: string }> {
  const start = parseIsoDateUtc(fromIso)
  const end = parseIsoDateUtc(toIso)
  if (!start || !end) return []
  const buckets: Array<{ key: string; label: string; shortLabel: string }> = []
  let year = start.getUTCFullYear()
  let month = start.getUTCMonth() + 1
  const endYear = end.getUTCFullYear()
  const endMonth = end.getUTCMonth() + 1
  let guard = 0
  while ((year < endYear || (year === endYear && month <= endMonth)) && guard < 120) {
    const key = `${year}-${String(month).padStart(2, '0')}`
    buckets.push({ key, label: `${year}年${month}月`, shortLabel: `${month}月` })
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
    guard += 1
  }
  return buckets
}

function reduceBucket(values: number[], aggregate: ChartAggregate): number {
  if (values.length === 0) return 0
  if (aggregate === 'count') return values.length
  if (aggregate === 'sum') return values.reduce((acc, item) => acc + item, 0)
  if (aggregate === 'avg') return values.reduce((acc, item) => acc + item, 0) / values.length
  if (aggregate === 'max') return Math.max(...values)
  if (aggregate === 'min') return Math.min(...values)
  return values[values.length - 1] ?? 0
}

export function buildChartSeries(raw: unknown, config: ChartConfig): ChartSeriesResult {
  const chartType: ChartType = config.type ?? 'bar'
  const datasetName = config.dataset ?? 'reading'
  const defaults = CHART_DATASET_DEFAULTS[datasetName] ?? {
    metric: config.metric ?? 'value',
    unit: config.unit ?? '',
    decimals: config.decimals ?? 1,
    aggregate: 'sum' as ChartAggregate,
    title: config.title ?? '数据图表',
  }
  const metric = config.metric ?? defaults.metric
  const aggregate: ChartAggregate = config.aggregate ?? defaults.aggregate

  const unitByMetric: Record<string, { unit: string; decimals: number }> = {
    minutes: { unit: '分钟', decimals: 0 },
    hours: { unit: '小时', decimals: 1 },
    bedHours: { unit: '小时', decimals: 1 },
    km: { unit: '公里', decimals: 1 },
    calories: { unit: '千卡', decimals: 0 },
    value: { unit: datasetName === 'weight' ? 'kg' : '', decimals: 1 },
    efficiency: { unit: '%', decimals: 0 },
    count: { unit: '次', decimals: 0 },
    total: { unit: '项', decimals: 0 },
  }
  const inferredUnit = unitByMetric[metric]
  const unit = config.unit ?? inferredUnit?.unit ?? defaults.unit
  const decimals = config.decimals ?? inferredUnit?.decimals ?? defaults.decimals

  let rows: Array<Record<string, unknown>> = []
  let minDate: string | undefined
  let maxDate: string | undefined

  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>
    if (obj.datasets && typeof obj.datasets === 'object') {
      const datasets = obj.datasets as Record<string, unknown>
      const picked = datasets[datasetName]
      if (Array.isArray(picked)) {
        rows = picked.filter((item): item is Record<string, unknown> =>
          Boolean(item && typeof item === 'object'),
        )
      }
    } else if (obj.days && typeof obj.days === 'object') {
      for (const [date, entry] of Object.entries(obj.days as Record<string, unknown>)) {
        if (!entry || typeof entry !== 'object') continue
        rows.push({ date, ...(entry as Record<string, unknown>) })
      }
    } else if (Array.isArray(obj.points) || Array.isArray(obj.data) || Array.isArray(obj.items)) {
      const list = (obj.points ?? obj.data ?? obj.items) as unknown[]
      rows = list.filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object'),
      )
    } else if (Array.isArray(obj.labels) && Array.isArray(obj.values)) {
      const labels = obj.labels as unknown[]
      const vals = obj.values as unknown[]
      rows = labels.map((label, idx) => ({
        label: String(label),
        value: Number(vals[idx] ?? 0),
      }))
    }
  } else if (Array.isArray(raw)) {
    rows = raw.filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object'),
    )
  }

  const dateField = config.dateField ?? 'date'
  for (const row of rows) {
    const dateValue =
      typeof row[dateField] === 'string' ? (row[dateField] as string).slice(0, 10) : ''
    if (isIsoDate(dateValue)) {
      if (!minDate || dateValue < minDate) minDate = dateValue
      if (!maxDate || dateValue > maxDate) maxDate = dateValue
    }
  }

  const hasDatedRows = Boolean(minDate && maxDate)
  const resolvedRange = resolveDateRange(config, { min: minDate, max: maxDate })

  const filtered = rows.filter((row) => {
    if (hasDatedRows) {
      const dateValue =
        typeof row[dateField] === 'string' ? (row[dateField] as string).slice(0, 10) : ''
      if (isIsoDate(dateValue)) {
        if (dateValue < resolvedRange.from || dateValue > resolvedRange.to) return false
      }
    }
    if (config.kind && typeof row.kind === 'string' && row.kind !== config.kind) return false
    if (config.category && typeof row.category === 'string' && row.category !== config.category)
      return false
    return true
  })

  const isCategoryChart =
    chartType === 'hbar' || chartType === 'donut' || config.groupBy === 'category'
  const spanDays = diffDaysUtc(resolvedRange.from, resolvedRange.to) + 1
  const resolvedGroupBy: Exclude<ChartGroupBy, 'auto'> = isCategoryChart
    ? 'category'
    : config.groupBy && config.groupBy !== 'auto'
      ? config.groupBy
      : datasetName === 'weight'
        ? 'day'
        : spanDays <= 45
          ? 'day'
          : spanDays <= 140
            ? 'week'
            : 'month'

  let points: ChartPoint[] = []

  if (resolvedGroupBy === 'category') {
    const totals = new Map<string, number[]>()
    if (datasetName === 'media') {
      for (const row of filtered) {
        for (const key of ['movie', 'tv', 'book', 'music', 'podcast'] as const) {
          const val = Number(row[key] ?? 0)
          if (val > 0) {
            const label = MEDIA_CATEGORY_LABELS[key] ?? key
            const list = totals.get(label) ?? []
            list.push(val)
            totals.set(label, list)
          }
        }
      }
    } else {
      const labelField =
        config.labelField ??
        (datasetName === 'workout' ? 'kind' : datasetName === 'toggl' ? 'category' : 'label')
      const valueField = config.valueField ?? metric
      for (const row of filtered) {
        const rawLabel = row[labelField] ?? row.category ?? row.kind ?? row.name ?? row.title
        if (typeof rawLabel !== 'string' || !rawLabel.trim()) continue
        const label =
          datasetName === 'workout' ? (WORKOUT_KIND_LABELS[rawLabel] ?? rawLabel) : rawLabel.trim()
        const numeric = Number(row[valueField] ?? row.value ?? 1)
        if (!Number.isFinite(numeric) || numeric <= 0) continue
        const list = totals.get(label) ?? []
        list.push(numeric)
        totals.set(label, list)
      }
    }

    const limit = Math.max(1, config.limit ?? 8)
    points = [...totals.entries()]
      .map(([label, list]) => ({
        key: label,
        label,
        shortLabel: label.length > 10 ? `${label.slice(0, 9)}…` : label,
        value: reduceBucket(list, aggregate),
        count: list.length,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, limit)
  } else if (!hasDatedRows) {
    const labelField = config.labelField ?? 'label'
    const valueField = config.valueField ?? metric
    points = filtered.map((row, idx) => {
      const rawLabel = row[labelField] ?? row.name
      const label =
        typeof rawLabel === 'string' || typeof rawLabel === 'number'
          ? String(rawLabel)
          : `#${idx + 1}`
      return {
        key: label,
        label,
        shortLabel: label,
        value: Number(row[valueField] ?? row.value ?? 0),
        count: 1,
      }
    })
  } else {
    const buckets = new Map<
      string,
      { label: string; shortLabel: string; values: number[]; date?: string }
    >()
    const shouldZeroFillMonths = resolvedGroupBy === 'month' && aggregate === 'sum'
    if (shouldZeroFillMonths) {
      for (const item of listMonthBuckets(resolvedRange.from, resolvedRange.to)) {
        buckets.set(item.key, { label: item.label, shortLabel: item.shortLabel, values: [] })
      }
    }

    const valueField = config.valueField ?? metric
    for (const row of filtered) {
      const dateValue =
        typeof row[dateField] === 'string' ? (row[dateField] as string).slice(0, 10) : ''
      if (!isIsoDate(dateValue)) continue
      const numeric = Number(row[valueField] ?? row.value)
      if (!Number.isFinite(numeric)) continue
      const bucket = bucketForDate(dateValue, resolvedGroupBy)
      const existing = buckets.get(bucket.key)
      if (existing) {
        existing.values.push(numeric)
      } else {
        buckets.set(bucket.key, {
          label: bucket.label,
          shortLabel: bucket.shortLabel,
          values: [numeric],
          date: dateValue,
        })
      }
    }

    points = [...buckets.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([key, bucket]) => ({
        key,
        label: bucket.label,
        shortLabel: bucket.shortLabel,
        value: bucket.values.length > 0 ? reduceBucket(bucket.values, aggregate) : 0,
        count: bucket.values.length,
        ...(bucket.date ? { date: bucket.date } : {}),
      }))
  }

  const nonZero = points.filter((point) => point.count > 0 || point.value > 0)
  const vals = points.map((point) => point.value)
  const activeVals = nonZero.map((point) => point.value)
  const total = vals.reduce((acc, item) => acc + item, 0)
  const average =
    activeVals.length > 0 ? activeVals.reduce((a, b) => a + b, 0) / activeVals.length : 0
  let max = 0
  let min = 0
  let peakLabel: string | null = null
  if (activeVals.length > 0) {
    max = Math.max(...activeVals)
    min = Math.min(...activeVals)
    const peakPoint = nonZero.find((point) => point.value === max)
    peakLabel = peakPoint?.label ?? null
  }
  const latest = activeVals.length > 0 ? (activeVals[activeVals.length - 1] ?? 0) : 0
  const delta =
    activeVals.length >= 2 ? (activeVals[activeVals.length - 1] ?? 0) - (activeVals[0] ?? 0) : null

  return {
    type: chartType,
    title: config.title ?? defaults.title,
    unit,
    decimals,
    from: resolvedRange.from,
    to: resolvedRange.to,
    rangeLabel: resolvedRange.label,
    groupBy: resolvedGroupBy,
    aggregate,
    points,
    stats: {
      total,
      average,
      max,
      min,
      latest,
      delta,
      peakLabel,
    },
  }
}

export function normalizeMediaCategoryInput(raw?: string): EmbedMediaCategory | 'video' | 'all' {
  if (!raw) return 'all'
  const lower = raw.trim().toLowerCase()
  if (lower === 'music' || lower === 'song' || lower === 'audio' || lower === '音乐') return 'music'
  if (
    lower === 'book' ||
    lower === 'reading' ||
    lower === 'weread' ||
    lower === '读书' ||
    lower === '图书'
  ) {
    return 'book'
  }
  if (lower === 'podcast' || lower === 'episode' || lower === '播客') return 'podcast'
  if (lower === 'movie' || lower === 'film' || lower === '电影') return 'movie'
  if (
    lower === 'tv' ||
    lower === 'series' ||
    lower === 'drama' ||
    lower === '电视剧' ||
    lower === '剧集'
  ) {
    return 'tv'
  }
  if (lower === 'video' || lower === 'douban' || lower === '影视') return 'video'
  return 'all'
}

function matchesCategory(
  itemCategory: EmbedMediaCategory,
  target: EmbedMediaCategory | 'video' | 'all',
): boolean {
  if (target === 'all') return true
  if (target === 'video') return itemCategory === 'movie' || itemCategory === 'tv'
  return itemCategory === target
}

function mergeManualOverrides(base: EmbedMediaItem, override: MediaEmbedQueryItem): EmbedMediaItem {
  const subtitle =
    override.subtitle ?? override.artist ?? override.author ?? override.show ?? base.subtitle
  const audioUrl = override.audioUrl ?? override.audio ?? base.audioUrl
  const lrc = override.lrc ?? base.lrc
  const notionPageId = override.notionPageId ?? base.notionPageId
  const playable =
    typeof override.playable === 'boolean' ? override.playable : Boolean(audioUrl || base.playable)
  return {
    ...base,
    ...(override.title ? { title: override.title } : {}),
    ...(subtitle ? { subtitle } : {}),
    ...(override.cover ? { cover: override.cover } : {}),
    ...(override.date ? { date: override.date } : {}),
    ...(typeof override.rating === 'number' ? { rating: override.rating } : {}),
    ...(override.status ? { status: override.status } : {}),
    ...(override.extra ? { extra: override.extra } : {}),
    ...(override.summary ? { summary: override.summary } : {}),
    ...(override.note ? { note: override.note } : {}),
    ...(override.url ? { url: override.url } : {}),
    ...(override.links ? { links: { ...base.links, ...override.links } } : {}),
    ...(playable ? { playable } : {}),
    ...(audioUrl ? { audioUrl } : {}),
    ...(lrc ? { lrc } : {}),
    ...(notionPageId ? { notionPageId } : {}),
    ...(typeof override.durationSeconds === 'number'
      ? { durationSeconds: override.durationSeconds }
      : {}),
    ...(typeof override.readingMinutes === 'number'
      ? { readingMinutes: override.readingMinutes }
      : {}),
    ...(typeof override.progress === 'number' ? { progress: override.progress } : {}),
    ...(override.tags ? { tags: override.tags } : {}),
  }
}

function buildManualMediaItem(
  spec: MediaEmbedQueryItem,
  fallbackCategory: EmbedMediaCategory = 'book',
): EmbedMediaItem | null {
  if (!spec.title) return null
  const normalized = normalizeMediaCategoryInput(spec.category)
  const category: EmbedMediaCategory =
    normalized === 'all' ? fallbackCategory : normalized === 'video' ? 'movie' : normalized
  const subtitle = spec.subtitle ?? spec.artist ?? spec.author ?? spec.show
  const audioUrl = spec.audioUrl ?? spec.audio
  const playable = typeof spec.playable === 'boolean' ? spec.playable : Boolean(audioUrl)
  return {
    id: spec.id ?? `manual:${category}:${spec.title}`,
    category,
    source: 'manual',
    title: spec.title,
    ...(subtitle ? { subtitle } : {}),
    ...(spec.cover ? { cover: spec.cover } : {}),
    ...(spec.date ? { date: spec.date } : {}),
    ...(typeof spec.rating === 'number' ? { rating: spec.rating } : {}),
    ...(spec.status ? { status: spec.status } : {}),
    ...(spec.extra ? { extra: spec.extra } : {}),
    ...(spec.summary ? { summary: spec.summary } : {}),
    ...(spec.note ? { note: spec.note } : {}),
    ...(spec.url ? { url: spec.url } : {}),
    ...(spec.links ? { links: spec.links } : {}),
    ...(playable ? { playable } : {}),
    ...(audioUrl ? { audioUrl } : {}),
    ...(spec.lrc ? { lrc: spec.lrc } : {}),
    ...(spec.notionPageId ? { notionPageId: spec.notionPageId } : {}),
    ...(typeof spec.durationSeconds === 'number' ? { durationSeconds: spec.durationSeconds } : {}),
    ...(typeof spec.readingMinutes === 'number' ? { readingMinutes: spec.readingMinutes } : {}),
    ...(typeof spec.progress === 'number' ? { progress: spec.progress } : {}),
    ...(spec.tags ? { tags: spec.tags } : {}),
  }
}

function findSingleMediaItem(
  spec: MediaEmbedQueryItem,
  catalog: readonly EmbedMediaItem[],
  defaultCategory: EmbedMediaCategory | 'video' | 'all' = 'all',
): EmbedMediaItem | null {
  const targetCat = spec.category ? normalizeMediaCategoryInput(spec.category) : defaultCategory
  const candidates = catalog.filter((item) => matchesCategory(item.category, targetCat))

  if (spec.id) {
    const cleanId = spec.id.trim()
    const match = candidates.find(
      (item) =>
        item.id === cleanId ||
        item.id.endsWith(`:${cleanId}`) ||
        item.id.replaceAll('-', '').endsWith(cleanId.replaceAll('-', '')),
    )
    if (match) return mergeManualOverrides(match, spec)
  }

  if (spec.url) {
    const targetUrl = spec.url.trim()
    const match = candidates.find(
      (item) =>
        item.url === targetUrl ||
        Object.values(item.links ?? {}).some((link) => link === targetUrl),
    )
    if (match) return mergeManualOverrides(match, spec)
  }

  const query = (spec.query ?? spec.title)?.trim().toLowerCase()
  if (query) {
    const exact = candidates.find((item) => item.title.trim().toLowerCase() === query)
    if (exact) return mergeManualOverrides(exact, spec)
    const partial = candidates.find((item) => {
      const haystack = [item.title, item.subtitle, item.extra, ...(item.tags ?? [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
    if (partial) return mergeManualOverrides(partial, spec)
  }

  return buildManualMediaItem(
    spec,
    targetCat === 'all' ? 'book' : targetCat === 'video' ? 'movie' : targetCat,
  )
}

export function resolveMediaEmbedItems(
  config: MediaEmbedConfig,
  catalog: readonly EmbedMediaItem[],
): EmbedMediaItem[] {
  const defaultCategory = normalizeMediaCategoryInput(config.category)

  if (Array.isArray(config.items) && config.items.length > 0) {
    const resolved: EmbedMediaItem[] = []
    for (const spec of config.items) {
      const found = findSingleMediaItem(spec, catalog, defaultCategory)
      if (found) resolved.push(found)
    }
    return resolved
  }

  if (Array.isArray(config.ids) && config.ids.length > 0) {
    const resolved: EmbedMediaItem[] = []
    for (const id of config.ids) {
      const found = findSingleMediaItem({ id }, catalog, defaultCategory)
      if (found) resolved.push(found)
    }
    return resolved
  }

  if (
    config.id ||
    config.query ||
    (config.title && !config.year && !config.from && !config.to && !config.limit)
  ) {
    const found = findSingleMediaItem(config, catalog, defaultCategory)
    return found ? [found] : []
  }

  let pool = catalog.filter((item) => matchesCategory(item.category, defaultCategory))

  if (config.year || config.from || config.to || config.range) {
    const dates = pool
      .map((item) => item.date)
      .filter(isIsoDate)
      .sort()
    const range = resolveDateRange(config, { min: dates[0], max: dates[dates.length - 1] })
    pool = pool.filter((item) => item.date && item.date >= range.from && item.date <= range.to)
  }

  if (config.status) {
    pool = pool.filter((item) => item.status === config.status)
  }

  const sort = config.sort ?? 'date'
  const sorted = [...pool].sort((first, second) => {
    if (sort === 'rating') {
      return (
        (second.rating ?? -1) - (first.rating ?? -1) ||
        (second.date ?? '').localeCompare(first.date ?? '')
      )
    }
    if (sort === 'duration') {
      const firstDur = first.readingMinutes ?? Math.round((first.durationSeconds ?? 0) / 60)
      const secondDur = second.readingMinutes ?? Math.round((second.durationSeconds ?? 0) / 60)
      return secondDur - firstDur || (second.date ?? '').localeCompare(first.date ?? '')
    }
    return (second.date ?? '').localeCompare(first.date ?? '')
  })

  const limit = Math.max(1, Math.min(24, config.limit ?? 4))
  return sorted.slice(0, limit)
}

function renderStars(rating: number): string {
  const normalized = rating > 10 ? rating / 100 : rating
  const score10 = normalized <= 1 ? normalized * 10 : normalized
  const filled = Math.max(0, Math.min(5, Math.round(score10 / 2)))
  return `${'★'.repeat(filled)}${'☆'.repeat(5 - filled)} ${score10.toFixed(1)}`
}

const CATEGORY_BADGE_LABELS: Record<EmbedMediaCategory, string> = {
  music: '音乐',
  book: '图书',
  podcast: '播客',
  movie: '电影',
  tv: '剧集',
}

function buildMediaLinks(item: EmbedMediaItem): Array<{ label: string; href: string }> {
  const links: Array<{ label: string; href: string }> = []
  const seen = new Set<string>()
  const push = (label: string, href?: string) => {
    if (!href || seen.has(href)) return
    seen.add(href)
    links.push({ label, href })
  }

  if (item.category === 'music') {
    push(
      'Apple Music',
      item.links?.apple ?? (item.url?.includes('music.apple.com') ? item.url : undefined),
    )
    push(
      '网易云音乐',
      item.links?.netease ?? (item.url?.includes('music.163.com') ? item.url : undefined),
    )
    if (links.length === 0 && item.url) push('收听链接', item.url)
    push('Notion', item.links?.notion)
  } else if (item.category === 'book') {
    push('微信读书', item.links?.weread)
    push('豆瓣读书', item.links?.douban)
    if (links.length === 0 && item.url) push('查看图书', item.url)
    push('Notion', item.links?.notion)
  } else if (item.category === 'podcast') {
    push(
      '播客链接',
      item.links?.podcast ?? (item.url && !item.url.includes('notion.com') ? item.url : undefined),
    )
    push('Notion', item.links?.notion ?? (item.url?.includes('notion.com') ? item.url : undefined))
  } else {
    push(
      '豆瓣主页',
      item.links?.douban ?? (item.url?.includes('douban.com') ? item.url : undefined),
    )
    if (links.length === 0 && item.url) push('查看详情', item.url)
    push('Notion', item.links?.notion)
  }

  return links.slice(0, 3)
}

function renderMediaLinkHtml(link: { label: string; href: string }): string {
  const icon =
    link.label === 'Notion'
      ? '<span class="sb-media-card__link-icon sb-media-card__link-icon--notion" aria-hidden="true">N</span>'
      : link.label.startsWith('豆瓣')
        ? '<span class="sb-media-card__link-icon i-simple-icons-douban" aria-hidden="true"></span>'
        : ''
  const iconOnly = Boolean(icon)
  return `<a class="sb-media-card__link${iconOnly ? ' sb-media-card__link--icon' : ''}" href="${escapeHtml(link.href)}" target="_blank" rel="noopener noreferrer" aria-label="${escapeHtml(link.label)}" title="${escapeHtml(link.label)}">${icon}<span class="${iconOnly ? 'sr-only' : ''}">${escapeHtml(link.label)}</span>${iconOnly ? '' : ' ↗'}</a>`
}

export type InlineAPlayerTrack = {
  id: string
  source: 'music' | 'podcast'
  name: string
  artist: string
  url: string
  cover?: string
  lrc?: string
  notionPageId?: string
}

function toInlineAPlayerTrack(item: EmbedMediaItem): InlineAPlayerTrack | null {
  if (!item.audioUrl) return null
  const source: 'music' | 'podcast' = item.category === 'podcast' ? 'podcast' : 'music'
  const cover = item.cover || (source === 'podcast' ? '/site/podcast-cover.svg' : undefined)
  return {
    id: item.id,
    source,
    name: item.title,
    artist: item.subtitle || (source === 'podcast' ? '播客' : '未知艺术家'),
    url: item.audioUrl,
    ...(cover ? { cover } : {}),
    ...(item.lrc ? { lrc: item.lrc } : {}),
    ...(item.notionPageId ? { notionPageId: item.notionPageId } : {}),
  }
}

function renderInlineAPlayerSlotHtml(
  tracks: readonly InlineAPlayerTrack[],
  compact = false,
): string {
  const payload = JSON.stringify(tracks).replaceAll('<', '\\u003c')
  const first = tracks[0]
  const fallbackAudio = first
    ? `<noscript><audio class="sb-aplayer__noscript" controls preload="none" src="${escapeHtml(first.url)}"></audio></noscript>`
    : ''
  return `<div class="sb-aplayer-host${compact ? ' is-compact' : ''}" data-sb-aplayer data-compact="${compact ? '1' : '0'}">
    <script type="application/json" class="sb-aplayer__tracks">${payload}</script>
    <div class="sb-aplayer__mount" data-aplayer-mount></div>
    ${fallbackAudio}
  </div>`
}

function renderInlineAPlayerCardHtml(
  items: readonly EmbedMediaItem[],
  config: MediaEmbedConfig,
): string {
  const tracks = items
    .map(toInlineAPlayerTrack)
    .filter((track): track is InlineAPlayerTrack => track !== null)
  const single = items.length === 1 ? items[0] : undefined
  const slotHtml = renderInlineAPlayerSlotHtml(tracks, false)
  if (config.minimal) {
    return `<article class="sb-aplayer-card is-minimal">${slotHtml}</article>`
  }

  if (!single) {
    const notes = items
      .filter((item) => item.note)
      .map(
        (item) =>
          `<li><strong>${escapeHtml(item.title)}</strong>：${escapeHtml(item.note ?? '')}</li>`,
      )
      .join('')
    const notesHtml = notes ? `<ul class="sb-aplayer-card__notes">${notes}</ul>` : ''
    return `<article class="sb-aplayer-card is-playlist">${slotHtml}${notesHtml}</article>`
  }

  const badge = CATEGORY_BADGE_LABELS[single.category]
  const links = buildMediaLinks(single)
  const metaBits: string[] = []
  if (single.status) metaBits.push(single.status)
  if (single.durationSeconds && single.durationSeconds > 0) {
    metaBits.push(formatDurationCompact(single.durationSeconds))
  }
  if (single.date) metaBits.push(single.date)

  const descText = single.note || single.summary || ''
  const trimmedDesc = descText.length > 140 ? `${descText.slice(0, 140).trimEnd()}…` : descText
  const linksHtml =
    links.length > 0
      ? `<div class="sb-aplayer-card__links">${links.map(renderMediaLinkHtml).join('')}</div>`
      : ''
  const footVisible = Boolean(trimmedDesc || metaBits.length > 0 || linksHtml)

  return `<article class="sb-aplayer-card sb-aplayer-card--${single.category}">
    ${slotHtml}
    ${
      footVisible
        ? `<div class="sb-aplayer-card__foot">
      ${trimmedDesc ? `<p class="sb-media-card__desc${single.note ? ' is-note' : ''}">${escapeHtml(trimmedDesc)}</p>` : ''}
      <div class="sb-aplayer-card__meta-row">
        <div class="sb-aplayer-card__meta">
          <span class="sb-media-card__badge sb-media-card__badge--${single.category}">${escapeHtml(badge)}</span>
          ${metaBits.length > 0 ? `<span class="sb-aplayer-card__meta-text">${escapeHtml(metaBits.join(' · '))}</span>` : ''}
        </div>
        ${linksHtml}
      </div>
    </div>`
        : ''
    }
  </article>`
}

export function renderSingleMediaCardHtml(
  item: EmbedMediaItem,
  compact = false,
  useAPlayer = true,
): string {
  const inlineTrack = useAPlayer ? toInlineAPlayerTrack(item) : null
  const badge = CATEGORY_BADGE_LABELS[item.category]
  const isSquare = item.category === 'music' || item.category === 'podcast'
  const coverSrc = item.cover || (item.category === 'podcast' ? '/site/podcast-cover.svg' : '')
  const primaryHref =
    item.links?.douban ||
    item.links?.weread ||
    item.links?.apple ||
    item.links?.netease ||
    item.url ||
    item.links?.notion
  const links = buildMediaLinks(item)

  const metaBits: string[] = []
  if (item.subtitle) metaBits.push(item.subtitle)
  if (item.extra) metaBits.push(item.extra)
  if (item.readingMinutes && item.readingMinutes > 0) {
    metaBits.push(`已读 ${formatDurationCompact(item.readingMinutes * 60)}`)
  } else if (item.durationSeconds && item.durationSeconds > 0) {
    metaBits.push(formatDurationCompact(item.durationSeconds))
  }
  if (item.date) metaBits.push(item.date)

  const descriptionText = item.note || item.summary || ''
  const trimmedDesc =
    descriptionText.length > (compact ? 72 : 140)
      ? `${descriptionText.slice(0, compact ? 72 : 140).trimEnd()}…`
      : descriptionText

  const coverInner = coverSrc
    ? `<img src="${escapeHtml(coverSrc)}" alt="${escapeHtml(item.title)}" loading="lazy" decoding="async" />`
    : `<span class="sb-media-card__placeholder">${escapeHtml(badge)}</span>`

  const playButtonOverlay =
    item.playable && !inlineTrack
      ? `<button type="button" class="sb-media-card__play-fab" data-music-play-id="${escapeHtml(item.id)}" aria-label="播放 ${escapeHtml(item.title)}" title="播放"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.8-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14Z"/></svg></button>`
      : ''

  const playActionButton =
    item.playable && !inlineTrack
      ? `<button type="button" class="sb-media-card__play-btn" data-music-play-id="${escapeHtml(item.id)}"><svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.8-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14Z"/></svg><span>站内播放</span></button>`
      : ''

  const titleHtml = primaryHref
    ? `<a class="sb-media-card__title" href="${escapeHtml(primaryHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>`
    : `<span class="sb-media-card__title">${escapeHtml(item.title)}</span>`

  const progressHtml =
    typeof item.progress === 'number' && item.progress > 0 && item.progress <= 1
      ? `<div class="sb-media-card__progress" aria-label="阅读进度 ${Math.round(item.progress * 100)}%"><span class="sb-media-card__progress-track"><span class="sb-media-card__progress-fill" style="width:${Math.round(item.progress * 100)}%"></span></span><span class="sb-media-card__progress-text">${Math.round(item.progress * 100)}%</span></div>`
      : ''

  const linksHtml =
    playActionButton || links.length > 0
      ? `<div class="sb-media-card__actions">${playActionButton}${links
          .map(renderMediaLinkHtml)
          .join('')}</div>`
      : ''
  const isWatched = item.status === '看过'
  const showCategoryBadge = item.category !== 'movie'
  const coverStatus = isWatched
    ? `<span class="sb-media-card__cover-status">${escapeHtml(item.status ?? '')}</span>`
    : ''

  if (inlineTrack) {
    const aplayerSlot = renderInlineAPlayerSlotHtml([inlineTrack], true)
    const compactMetaBits: string[] = []
    if (item.durationSeconds && item.durationSeconds > 0) {
      compactMetaBits.push(formatDurationCompact(item.durationSeconds))
    }
    if (item.date) compactMetaBits.push(item.date)
    return `<article class="sb-media-card sb-media-card--${item.category} sb-media-card--has-aplayer${compact ? ' is-compact' : ''}">
      <div class="sb-media-card__aplayer-wrap">
        ${aplayerSlot}
        <div class="sb-media-card__body">
          <div class="sb-media-card__top">
            ${showCategoryBadge ? `<span class="sb-media-card__badge sb-media-card__badge--${item.category}">${escapeHtml(badge)}</span>` : ''}
            ${item.status && !isWatched ? `<span class="sb-media-card__status">${escapeHtml(item.status)}</span>` : ''}
            ${compactMetaBits.length > 0 ? `<span class="sb-media-card__meta-inline">${escapeHtml(compactMetaBits.join(' · '))}</span>` : ''}
          </div>
          ${trimmedDesc ? `<p class="sb-media-card__desc${item.note ? ' is-note' : ''}">${escapeHtml(trimmedDesc)}</p>` : ''}
          ${linksHtml}
        </div>
      </div>
    </article>`
  }

  return `<article class="sb-media-card sb-media-card--${item.category}${compact ? ' is-compact' : ''}">
    <div class="sb-media-card__cover ${isSquare ? 'is-square' : 'is-portrait'}">
      ${coverInner}
      ${coverStatus}
      ${playButtonOverlay}
    </div>
    <div class="sb-media-card__body">
      <div class="sb-media-card__top">
        ${showCategoryBadge ? `<span class="sb-media-card__badge sb-media-card__badge--${item.category}">${escapeHtml(badge)}</span>` : ''}
        ${item.status && !isWatched ? `<span class="sb-media-card__status">${escapeHtml(item.status)}</span>` : ''}
        ${typeof item.rating === 'number' && item.rating > 0 ? `<span class="sb-media-card__rating">${escapeHtml(renderStars(item.rating))}</span>` : ''}
      </div>
      <div class="sb-media-card__heading">${titleHtml}</div>
      ${metaBits.length > 0 ? `<p class="sb-media-card__meta">${escapeHtml(metaBits.join(' · '))}</p>` : ''}
      ${progressHtml}
      ${trimmedDesc ? `<p class="sb-media-card__desc${item.note ? ' is-note' : ''}">${escapeHtml(trimmedDesc)}</p>` : ''}
      ${linksHtml}
    </div>
  </article>`
}

export function renderMediaCollectionHtml(
  items: readonly EmbedMediaItem[],
  config: MediaEmbedConfig,
): string {
  const layout = config.layout ?? (items.length > 1 ? 'grid' : 'card')
  const compact = layout === 'compact' || layout === 'grid'
  const useAPlayer = config.player !== false && config.player !== 'card'
  const allPlayableAudio =
    useAPlayer &&
    items.length > 0 &&
    items.every(
      (item) =>
        Boolean(item.audioUrl) && (item.category === 'music' || item.category === 'podcast'),
    )
  const useStandaloneAPlayer =
    allPlayableAudio &&
    (config.player === 'aplayer' || config.player === true || config.layout !== 'grid')
  const heading = config.heading
    ? `<div class="sb-embed__head"><div class="sb-embed__title-group"><span class="sb-embed__title">${escapeHtml(config.heading)}</span></div><span class="sb-embed__range-pill">共 ${items.length} 项</span></div>`
    : ''
  const body =
    items.length > 0
      ? useStandaloneAPlayer
        ? renderInlineAPlayerCardHtml(items, config)
        : `<div class="sb-media-list sb-media-list--${layout}">${items.map((item) => renderSingleMediaCardHtml(item, compact, useAPlayer)).join('')}</div>`
      : `<div class="sb-embed__empty">未在 Notion 同步数据中找到匹配的条目。</div>`
  const caption = config.caption
    ? `<figcaption class="sb-embed__caption">${escapeHtml(config.caption)}</figcaption>`
    : ''
  return `${heading}${body}${caption}`
}
