import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import {
  normalizeHealthSnapshot,
  normalizeSleep,
  normalizeWeight,
  parseRoute,
  normalizeWorkout,
  propertyText,
} from './lib/notion-health.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const configPath = join(root, 'config/notion-health-sources.json')
const config = JSON.parse(await readFile(configPath, 'utf8'))
const notionApi = 'https://api.notion.com'
const notionPageSize = 100
const requestTimeoutMs = positiveInteger(process.env.NOTION_HEALTH_TIMEOUT_MS, 60_000)
const args = process.argv.slice(2)
const limitArgument = args.find((argument) => argument.startsWith('--limit='))
const recordLimit = Number.parseInt(
  limitArgument?.slice('--limit='.length) ?? process.env.NOTION_HEALTH_LIMIT ?? '0',
  10,
)
const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

async function cacheWorkoutCover(url, pageId) {
  if (!url) return undefined
  const parsed = new URL(url)
  const hash = createHash('sha256')
    .update(`health:${parsed.origin}${parsed.pathname}`)
    .digest('hex')
    .slice(0, 24)
  const filename = `${hash}.webp`
  const directory = join(root, 'apps/web/public/notion-diary/covers')
  const absolutePath = join(directory, filename)
  const publicPath = `/notion-diary/covers/${filename}`
  try {
    await readFile(absolutePath)
    return publicPath
  } catch {
    // Download below on a cache miss.
  }

  const proxy = pageId
    ? `https://www.notion.com/image/${encodeURIComponent(url)}?table=block&id=${encodeURIComponent(pageId)}&cache=v2&width=480`
    : url
  let response = await fetch(proxy, { signal: AbortSignal.timeout(30_000) })
  if (!response.ok && proxy !== url) {
    response = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  }
  if (!response.ok) throw new Error(`运动封面下载失败 ${response.status}`)
  const body = await sharp(Buffer.from(await response.arrayBuffer()))
    .rotate()
    .resize({ width: 240, withoutEnlargement: true })
    .webp({ quality: 75, effort: 4 })
    .toBuffer()
  await mkdir(directory, { recursive: true })
  await writeFile(absolutePath, body)
  return publicPath
}

function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function tokenForHealth() {
  let serviceTokens = {}
  if (process.env.NOTION_SERVICE_TOKENS_JSON) {
    try {
      serviceTokens = JSON.parse(process.env.NOTION_SERVICE_TOKENS_JSON)
    } catch {
      console.warn('[health] NOTION_SERVICE_TOKENS_JSON 不是有效 JSON，继续读取单独 Secret。')
    }
  }
  return (
    serviceTokens.health ??
    process.env.NOTION_TOKEN_HEALTH ??
    process.env.NOTION_TOKEN_MAIN ??
    process.env.NOTION_TOKEN
  )
}

async function requestPages(token, database, version, cursor) {
  let lastError
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    try {
      const response = await fetch(`${notionApi}${database.endpoint}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Notion-Version': version,
        },
        body: JSON.stringify({
          page_size: notionPageSize,
          ...(cursor ? { start_cursor: cursor } : {}),
        }),
        signal: AbortSignal.timeout(requestTimeoutMs),
      })
      if (response.ok) return response.json()

      const message = await response.text()
      const status = response.status
      const error = new Error(`Notion API ${status}: ${message}`)
      error.status = status
      if (status !== 429 && status < 500) throw error
      lastError = error
      const retryAfterSeconds = Number(response.headers.get('retry-after'))
      if (attempt < 6) {
        await sleep(
          Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
            ? retryAfterSeconds * 1_000
            : attempt * 1_000,
        )
      }
    } catch (error) {
      lastError = error
      if (error.status && error.status !== 429 && error.status < 500) throw error
      if (attempt === 6) throw error
      await sleep(attempt * 1_000)
    }
  }
  throw lastError ?? new Error('Notion API request failed')
}

async function queryDatabase(token, database, label) {
  const query = async (endpoint, version) => {
    const pages = []
    let cursor
    do {
      const payload = await requestPages(token, { endpoint, database }, version, cursor)
      pages.push(...(payload.results ?? []))
      if (recordLimit > 0 && pages.length >= recordLimit) return pages.slice(0, recordLimit)
      cursor = payload.has_more ? payload.next_cursor : undefined
    } while (cursor)
    return pages
  }

  if (database.dataSourceId) {
    try {
      return await query(`/v1/data_sources/${database.dataSourceId}/query`, '2025-09-03')
    } catch (error) {
      if (error.status !== 404) throw error
      console.warn(`[health] ${label} 的 data source 不存在，回退旧版 database 接口。`)
    }
  }
  if (!database.databaseId) throw new Error(`${label} 缺少 databaseId`)
  return query(`/v1/databases/${database.databaseId}/query`, '2022-06-28')
}

async function readExistingSnapshot(path) {
  try {
    const value = JSON.parse(await readFile(path, 'utf8'))
    return value && typeof value === 'object' ? value : undefined
  } catch {
    return undefined
  }
}

async function writeJsonIfChanged(path, value) {
  const contents = `${JSON.stringify(value, null, 2)}\n`
  let previous
  try {
    previous = await readFile(path, 'utf8')
  } catch {
    previous = undefined
  }
  if (previous === contents) return false
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, contents)
  return true
}

const token = tokenForHealth()
if (!token) {
  console.error('[health] 缺少 NOTION_TOKEN_HEALTH（或 NOTION_TOKEN_MAIN / NOTION_TOKEN）。')
  process.exit(1)
}

const outputPath = join(root, config.output)
const [workoutTypePages, workoutPages, sleepPages, weightPages] = await Promise.all([
  queryDatabase(token, config.databases.workoutTypes, 'workoutTypes'),
  queryDatabase(token, config.databases.workouts, 'workouts'),
  queryDatabase(token, config.databases.sleep, 'sleep'),
  queryDatabase(token, config.databases.weight, 'weight'),
])
const workoutTypeNames = new Map(
  workoutTypePages.map((page) => [page.id, propertyText(page.properties?.['标题'])]),
)
const workouts = Array(workoutPages.length)
let workoutIndex = 0
await Promise.all(
  Array.from({ length: 16 }, async () => {
    while (workoutIndex < workoutPages.length) {
      const index = workoutIndex++
      const page = workoutPages[index]
      const workout = normalizeWorkout(page, workoutTypeNames, config.timezone)
      if (!workout.coverUrl) {
        workouts[index] = workout
        continue
      }
      try {
        const cover = await cacheWorkoutCover(workout.coverUrl, page.id)
        const { coverUrl, ...rest } = workout
        workouts[index] = { ...rest, cover }
      } catch (error) {
        console.warn(`[health] 运动封面不可用 ${page.id}: ${error.message}`)
        const { coverUrl, ...rest } = workout
        workouts[index] = rest
      }
    }
  }),
)
const sleepRecords = sleepPages.map((page) => normalizeSleep(page, config.timezone))
const snapshot = normalizeHealthSnapshot({
  workouts,
  sleep: sleepRecords,
  timezone: config.timezone,
})

if (recordLimit === 0 && snapshot.workouts.length === 0 && snapshot.sleep.length === 0) {
  throw new Error('Notion 返回 0 条运动和睡眠记录，拒绝覆盖现有快照')
}

const existing = await readExistingSnapshot(outputPath)
if (
  recordLimit === 0 &&
  existing?.workouts?.length > 0 &&
  existing?.sleep?.length > 0 &&
  (snapshot.workouts.length === 0 || snapshot.sleep.length === 0)
) {
  throw new Error('运动或睡眠记录为空，拒绝覆盖现有快照')
}

snapshot.weight = weightPages
  .map((page) => normalizeWeight(page, config.timezone))
  .filter(Boolean)
  .sort((first, second) => Date.parse(second.start) - Date.parse(first.start))
if (!snapshot.weight.length && existing?.weight?.length) throw new Error('体重记录为空，保留原快照')
if (recordLimit) {
  console.log('[health] sample', workouts.length, sleepRecords.length, snapshot.weight.length)
  process.exit(0)
}
const changed = await writeJsonIfChanged(outputPath, snapshot)
console.log(
  `[health] ${changed ? '写入' : '未改变'} ${config.output}：运动 ${snapshot.workouts.length} 条，睡眠 ${snapshot.sleep.length} 条。`,
)
const routePath = join(root, 'data/notion-health-routes.json')
const previous = (await readExistingSnapshot(routePath))?.routes ?? {}
const routes = new Map()
const queue = workoutPages.values()
async function downloadRoutes() {
  for (const page of queue) {
    const url = page.properties.gpx?.files?.[0]?.file?.url
    if (!url) continue
    const key = new URL(url).pathname
    const cached = previous[page.id]
    if (cached?.key === key && cached.segments?.length) {
      routes.set(page.id, cached)
      continue
    }
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(30000) })
        if (!response.ok) throw new Error(String(response.status))
        const segments = parseRoute(await response.text())
        if (segments.length) {
          const pointCount = segments.reduce((sum, points) => sum + points.length, 0)
          routes.set(page.id, { key, segments, pointCount })
        }
        break
      } catch {
        if (attempt === 3) {
          if (cached) routes.set(page.id, cached)
          console.warn('[health] GPX unavailable', page.id)
        }
      }
    }
  }
}
await Promise.all(Array.from({ length: 16 }, downloadRoutes))
const ordered = Object.fromEntries(
  [...routes].sort(([first], [second]) => first.localeCompare(second)),
)
await writeFile(routePath, JSON.stringify({ schemaVersion: 1, routes: ordered }) + '\n')
console.log('[health] routes', routes.size, 'weight', snapshot.weight.length)
