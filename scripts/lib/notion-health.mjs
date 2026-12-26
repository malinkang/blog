const GENERIC_WORKOUT_CATEGORIES = new Map([
  ['跑步', 'running'],
  ['步行', 'walking'],
  ['骑行', 'cycling'],
])

const WORKOUT_KIND_LABELS = {
  running: '跑步',
  walking: '步行',
  cycling: '骑行',
  other: '其他',
}

function finiteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function roundRatio(value) {
  return Number.isFinite(value) ? Math.round(value * 10_000) / 10_000 : undefined
}

export function plainText(value) {
  if (!value) return ''
  if (Array.isArray(value)) return value.map(plainText).filter(Boolean).join('')
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  if (typeof value !== 'object') return ''
  return plainText(
    value.plain_text ?? value.text?.content ?? value.content ?? value.name ?? value.title,
  )
}

export function propertyNumber(property) {
  if (!property) return undefined
  if (property.type === 'number') return finiteNumber(property.number)
  if (property.type === 'formula') return finiteNumber(property.formula?.number)
  return undefined
}

export function propertyText(property) {
  if (!property) return ''
  if (property.type === 'title') return plainText(property.title).trim()
  if (property.type === 'rich_text') return plainText(property.rich_text).trim()
  if (property.type === 'formula') return plainText(property.formula?.string).trim()
  if (property.type === 'select') return property.select?.name?.trim() ?? ''
  return ''
}

export function propertyRelationIds(property) {
  return property?.type === 'relation'
    ? (property.relation ?? []).map((relation) => relation.id).filter(Boolean)
    : []
}

export function dateValue(property, key = 'start') {
  if (property?.type !== 'date') return undefined
  return property.date?.[key] ?? undefined
}

export function dateInTimezone(value, timeZone) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.valueOf())) return ''
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function classifyWorkoutKind(names) {
  for (const name of names) {
    const kind = GENERIC_WORKOUT_CATEGORIES.get(name)
    if (kind) return kind
  }
  const joined = names.join(' ')
  if (joined.includes('跑') || joined.includes('法特莱克')) return 'running'
  if (joined.includes('步行') || joined.includes('行走') || joined.includes('爬楼梯')) {
    return 'walking'
  }
  if (joined.includes('骑行') || joined.includes('单车')) return 'cycling'
  return 'other'
}

export function workoutKindLabel(kind) {
  return WORKOUT_KIND_LABELS[kind] ?? WORKOUT_KIND_LABELS.other
}

export function notionPageUrl(page) {
  return page.url || `https://www.notion.so/${String(page.id ?? '').replaceAll('-', '')}`
}

function fileUrl(file) {
  if (!file) return undefined
  if (file.type === 'external') return file.external?.url
  if (file.type === 'file') return file.file?.url
  return file.url
}

function pageCover(page) {
  const properties = page.properties ?? {}
  const property = Object.entries(properties).find(
    ([name, value]) =>
      ['封面', '海报', '图片', '相册', 'cover', 'poster', 'image'].includes(name) &&
      value?.type === 'files',
  )?.[1]
  return fileUrl(property?.files?.[0]) ?? fileUrl(page.cover)
}

export function normalizeWorkout(page, workoutTypeNames, timezone) {
  const properties = page.properties ?? {}
  const names = propertyRelationIds(properties['运动类型'])
    .map((id) => workoutTypeNames.get(id))
    .filter(Boolean)
  const title = propertyText(properties['标题']) || names[0] || page.id
  const kind = classifyWorkoutKind(names.length > 0 ? names : [title])
  const category =
    names.find((name) => GENERIC_WORKOUT_CATEGORIES.has(name)) ?? workoutKindLabel(kind)
  const type = names.find((name) => !GENERIC_WORKOUT_CATEGORIES.has(name)) ?? names[0] ?? title
  const start = dateValue(properties['开始时间'])
  const end = dateValue(properties['结束时间'])
  const durationSeconds = propertyNumber(properties['运动时长'])
  const distanceMeters = propertyNumber(properties['距离'])
  const averagePaceSeconds = propertyNumber(properties['平均配速'])
  const averageHeartRate = propertyNumber(properties['平均心率'])
  const maxHeartRate = propertyNumber(properties['最大心率'])
  const calories = propertyNumber(properties['消耗热量'])

  return {
    id: page.id,
    date: dateInTimezone(start, timezone),
    ...(start ? { start } : {}),
    ...(end ? { end } : {}),
    title,
    type,
    category,
    kind,
    ...(durationSeconds !== undefined ? { durationSeconds } : {}),
    ...(distanceMeters !== undefined ? { distanceMeters } : {}),
    ...(averagePaceSeconds !== undefined ? { averagePaceSeconds } : {}),
    ...(averageHeartRate !== undefined ? { averageHeartRate } : {}),
    ...(maxHeartRate !== undefined ? { maxHeartRate } : {}),
    ...(calories !== undefined ? { calories } : {}),
    ...(pageCover(page) ? { coverUrl: pageCover(page) } : {}),
    notionUrl: notionPageUrl(page),
  }
}

export function normalizeSleep(page, timezone) {
  const properties = page.properties ?? {}
  const start = dateValue(properties['睡眠时间'])
  const end = dateValue(properties['睡眠时间'], 'end')
  const date =
    dateValue(properties['日期']) ||
    dateInTimezone(end ?? start, timezone) ||
    propertyText(properties['名称'])
  const lightRatio = roundRatio(propertyNumber(properties['浅睡比例']))
  const deepRatio = roundRatio(propertyNumber(properties['深睡比例']))
  const remRatio = roundRatio(propertyNumber(properties['快速眼动睡眠比例']))
  const knownRatio = (lightRatio ?? 0) + (deepRatio ?? 0) + (remRatio ?? 0)
  const awakeRatio =
    lightRatio === undefined && deepRatio === undefined && remRatio === undefined
      ? undefined
      : roundRatio(Math.min(1, Math.max(0, 1 - knownRatio)))
  const sleepMinutes = propertyNumber(properties['睡眠时长（分钟）'])
  const bedMinutes = propertyNumber(properties['卧床时长（分钟）'])
  const awakeCount = propertyNumber(properties['清醒次数'])

  return {
    id: page.id,
    date,
    ...(start ? { start } : {}),
    ...(end ? { end } : {}),
    title: propertyText(properties['名称']) || date,
    ...(sleepMinutes !== undefined ? { sleepMinutes } : {}),
    ...(bedMinutes !== undefined ? { bedMinutes } : {}),
    ...(lightRatio !== undefined ? { lightRatio } : {}),
    ...(deepRatio !== undefined ? { deepRatio } : {}),
    ...(remRatio !== undefined ? { remRatio } : {}),
    ...(awakeRatio !== undefined ? { awakeRatio } : {}),
    ...(awakeCount !== undefined ? { awakeCount } : {}),
    notionUrl: notionPageUrl(page),
  }
}

export function normalizeHealthSnapshot({ workouts, sleep, timezone }) {
  return {
    schemaVersion: 1,
    timezone,
    workouts: workouts
      .filter((workout) => workout.date)
      .sort(
        (first, second) =>
          String(second.start ?? '').localeCompare(String(first.start ?? '')) ||
          first.id.localeCompare(second.id),
      ),
    sleep: sleep
      .filter((night) => night.date)
      .sort(
        (first, second) =>
          second.date.localeCompare(first.date) ||
          String(second.start ?? '').localeCompare(String(first.start ?? '')) ||
          first.id.localeCompare(second.id),
      ),
  }
}

export function normalizeWeight(page, timezone) {
  const properties = page.properties
  const start = dateValue(properties['时间'])
  const date = dateInTimezone(start, timezone)
  const value = propertyNumber(properties['重量'])
  const unit = propertyText(properties['单位'])
  if (!date || !value || value <= 0 || !unit) return undefined
  return { id: page.id, date, start, value, unit, notionUrl: page.url }
}

export function parseRoute(xml) {
  const segments = []
  for (const segment of xml.matchAll(/<trkseg\b[^>]*>([\s\S]*?)<\/trkseg>/gi)) {
    const points = []
    for (const [tag] of segment[1].matchAll(/<trkpt\b[^>]*>/gi)) {
      const lat = Number(tag.match(/\blat=["']([^"']+)["']/i)?.[1])
      const lng = Number(tag.match(/\blon=["']([^"']+)["']/i)?.[1])
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
        points.push([Number(lng.toFixed(5)), Number(lat.toFixed(5))])
      }
    }
    if (points.length > 1) segments.push(points)
  }
  const total = segments.reduce((sum, points) => sum + points.length, 0)
  return segments.map((points) => {
    const count = Math.max(2, Math.round((120 * points.length) / total))
    if (points.length <= count) return points
    return Array.from(
      { length: count },
      (_, index) => points[Math.round((index * (points.length - 1)) / (count - 1))],
    )
  })
}
