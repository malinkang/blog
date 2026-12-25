import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

import {
  classifyDoubanMedia,
  doubanSubjectId,
  selectCanonicalDoubanPages,
} from './lib/notion-dedupe.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const configPath = join(root, 'config/notion-sources.json')
const config = JSON.parse(await readFile(configPath, 'utf8'))
const notionApi = 'https://api.notion.com'
const notionPageSize = 100
const maxAssetBytes = 20 * 1024 * 1024
const assetConcurrency = positiveInteger(process.env.NOTION_ASSET_CONCURRENCY, 24)
const relationConcurrency = positiveInteger(process.env.NOTION_RELATION_CONCURRENCY, 4)
const pageConcurrency = positiveInteger(process.env.NOTION_PAGE_CONCURRENCY, 16)
const resolveConcurrency = positiveInteger(process.env.NOTION_RESOLVE_CONCURRENCY, 32)
const assetTimeoutMs = positiveInteger(process.env.NOTION_ASSET_TIMEOUT_MS, 25_000)
const assetRetries = positiveInteger(process.env.NOTION_ASSET_RETRIES, 2)
const relationIntervalMs = positiveInteger(process.env.NOTION_RELATION_INTERVAL_MS, 150)

const args = process.argv.slice(2)
const servicesArgument = args
  .find((argument) => argument.startsWith('--services='))
  ?.slice('--services='.length)
const databasesArgument = args
  .find((argument) => argument.startsWith('--database='))
  ?.slice('--database='.length)
const limitArgument = args
  .find((argument) => argument.startsWith('--limit='))
  ?.slice('--limit='.length)
const selectedServices = new Set(
  (servicesArgument ?? process.env.NOTION_SYNC_SERVICES ?? '')
    .split(',')
    .map((service) => service.trim())
    .filter(Boolean),
)
const selectedDatabases = new Set(
  (databasesArgument ?? '')
    .split(',')
    .map((database) => database.trim())
    .filter(Boolean),
)
const entryLimit = Number.parseInt(limitArgument ?? process.env.NOTION_SYNC_LIMIT ?? '0', 10)
const isSelected = (service) => selectedServices.size === 0 || selectedServices.has(service.id)
const isDatabaseSelected = (database) =>
  selectedDatabases.size === 0 || selectedDatabases.has(database.id)
if (process.env.NOTION_FULL_SYNC === 'false') {
  console.warn('[notion] 当前同步脚本仅支持全量同步，忽略 NOTION_FULL_SYNC=false。')
}
console.log(
  `[notion] 同步模式：全量${selectedServices.size ? `（${[...selectedServices].join(',')}）` : ''}`,
)

const propertyAliases = {
  title: [
    '标题',
    '名称',
    '书名',
    '电影名',
    '片名',
    '剧名',
    '歌名',
    '歌曲',
    '项目',
    '任务',
    '播客',
    'title',
    'name',
  ],
  date: [
    '日期',
    '时间',
    '开始时间',
    '创建时间',
    '发生时间',
    '完成时间',
    'date',
    'start',
    'started',
  ],
  endDate: ['结束时间', '结束日期', 'end', 'ended'],
  summary: [
    '短评',
    '剧情简介',
    '备注',
    '简介',
    '描述',
    '内容',
    '正文',
    '说明',
    'note',
    'summary',
    'description',
  ],
  tags: [
    '标签',
    '豆瓣标签',
    '类型',
    '运动类型',
    '分类',
    'project',
    '项目',
    'tag',
    'tags',
    'category',
  ],
  mediaType: [
    '豆瓣类型',
    '影视类型',
    '媒体类型',
    '媒介类型',
    '条目类型',
    '内容类型',
    '类型',
    '分类',
    'kind',
    'type',
    'media type',
  ],
  cover: ['封面', '海报', '图片', '相册', 'cover', 'poster', 'image'],
  audio: ['音频', '音频文件', 'audio', 'audio file'],
  lyrics: ['歌词', 'lrc', 'lyrics'],
  transcript: ['逐字稿', 'transcript', 'lrc', 'lyrics'],
  artist: ['歌手', '艺术家', 'artist', 'author'],
  podcast: ['Podcast', '所属播客'],
  artistAppleUrl: [
    '苹果链接',
    '苹果音乐链接',
    '苹果音乐',
    'Apple Music 链接',
    'Apple Music',
    'appleUrl',
  ],
  artistNeteaseUrl: [
    '网易云链接',
    '网易云音乐链接',
    '网易云音乐',
    '网易云',
    'NetEase Cloud Music',
    'neteaseUrl',
    'netease',
  ],
  url: ['链接', '网址', '豆瓣', 'url', 'link'],
  doubanUrl: ['豆瓣链接', '豆瓣读书', '豆瓣电影', '豆瓣', 'douban'],
  wereadUrl: ['微信读书链接', '微信读书', 'weread', 'we-read'],
  project: ['Project', '项目'],
  client: ['Client', '客户'],
  togglTags: ['标签', 'Tag', 'Tags'],
  bookshelf: ['书架', '书籍', 'Book', 'Bookshelf'],
  duration: ['时长', 'Duration'],
  readCount: ['格式化已读数', '已读数', 'Read Count'],
  highlightCount: ['格式化划线数', '划线数', 'Highlight Count'],
  noteCount: ['格式化笔记数', '笔记数', 'Note Count'],
  status: ['状态', '观看状态', '阅读状态', 'status'],
  rating: ['豆瓣评分', '我的评分', '评分', '星级', 'rating'],
  year: ['上映年份', '年份', '出版年份', 'year'],
  country: ['制片国家', '国家', '地区', 'country'],
  isbn: ['ISBN', 'isbn'],
  latitude: ['纬度', 'latitude', 'lat'],
  longitude: ['经度', 'longitude', 'lng', 'lon'],
  gpx: ['gpx', '轨迹', '轨迹文件'],
}

function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value ?? '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

function createLimiter(concurrency) {
  let active = 0
  const queue = []
  const runNext = () => {
    while (active < concurrency && queue.length > 0) {
      const task = queue.shift()
      active += 1
      const runTask = async () => {
        try {
          task.resolve(await task.operation())
        } catch (error) {
          task.reject(error)
        } finally {
          active -= 1
          runNext()
        }
      }
      void runTask()
    }
  }
  return (operation) =>
    new Promise((resolve, reject) => {
      queue.push({ operation, resolve, reject })
      runNext()
    })
}

function createRateLimiter(intervalMilliseconds) {
  let nextStart = 0
  let tail = Promise.resolve()
  return (operation) => {
    const run = tail.then(async () => {
      const delay = Math.max(0, nextStart - Date.now())
      if (delay > 0) await sleep(delay)
      nextStart = Date.now() + intervalMilliseconds
      return operation()
    })
    tail = run.catch(() => {})
    return run
  }
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const results = Array.from({ length: items.length })
  let nextIndex = 0
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex
      nextIndex += 1
      results[index] = await mapper(items[index], index)
    }
  })
  await Promise.all(workers)
  return results
}

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))
const assetLimiter = createLimiter(assetConcurrency)
const relationLimiter = createRateLimiter(relationIntervalMs)
const relationRecordPromises = new Map()

function tokenFor(serviceId) {
  let serviceTokens = {}
  if (process.env.NOTION_SERVICE_TOKENS_JSON) {
    try {
      serviceTokens = JSON.parse(process.env.NOTION_SERVICE_TOKENS_JSON)
    } catch {
      console.warn('[notion] NOTION_SERVICE_TOKENS_JSON 不是有效 JSON，继续读取单独 Secret。')
    }
  }

  return (
    serviceTokens[serviceId] ??
    process.env[`NOTION_TOKEN_${serviceId.toUpperCase()}`] ??
    (serviceId === 'weread' ? process.env.NOTION_TOKEN_WEREAD : undefined) ??
    process.env.NOTION_TOKEN_MAIN ??
    process.env.NOTION_TOKEN
  )
}

function normalizeName(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[\s_\-./]+/g, '')
}

function matchesAlias(name, aliases) {
  const normalized = normalizeName(name)
  return aliases.some((alias) => normalizeName(alias) === normalized)
}

function findProperty(properties, aliases) {
  for (const alias of aliases) {
    const property = Object.entries(properties ?? {}).find(([name]) =>
      matchesAlias(name, [alias]),
    )?.[1]
    if (property) return property
  }
  return undefined
}

function plainText(value) {
  if (!value) return ''
  if (Array.isArray(value)) return value.map(plainText).filter(Boolean).join('')
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')
    return String(value).replace(/\uFFFD/g, '')
  if (typeof value !== 'object') return ''
  return plainText(
    value.plain_text ?? value.text?.content ?? value.content ?? value.name ?? value.title,
  )
}

function propertyValues(property) {
  if (!property) return []
  switch (property.type) {
    case 'title':
      return [plainText(property.title)].filter(Boolean)
    case 'rich_text':
      return [plainText(property.rich_text)].filter(Boolean)
    case 'select':
      return [property.select?.name].filter(Boolean)
    case 'status':
      return [property.status?.name].filter(Boolean)
    case 'multi_select':
      return (property.multi_select ?? []).map((item) => item.name).filter(Boolean)
    case 'people':
      return (property.people ?? []).map((item) => item.name ?? item.id).filter(Boolean)
    case 'relation':
      return (property.relation ?? []).map((item) => item.id).filter(Boolean)
    case 'number':
      return property.number === null || property.number === undefined ? [] : [property.number]
    case 'checkbox':
      return [Boolean(property.checkbox)]
    case 'url':
      return property.url ? [property.url] : []
    case 'email':
      return property.email ? [property.email] : []
    case 'phone_number':
      return property.phone_number ? [property.phone_number] : []
    case 'date':
      return property.date?.start ? [property.date.start] : []
    case 'files':
      return (property.files ?? []).flatMap((file) => (fileUrl(file) ? [fileUrl(file)] : []))
    case 'formula':
      return propertyValues(property.formula)
    case 'string':
      return property.string ? [property.string] : []
    default:
      return []
  }
}

function firstValue(properties, aliases) {
  for (const alias of aliases) {
    const property = Object.entries(properties ?? {}).find(([name]) =>
      matchesAlias(name, [alias]),
    )?.[1]
    const value = propertyValues(property)[0]
    if (value !== undefined && value !== '') return value
  }
  return undefined
}

function firstUrl(properties, aliases) {
  for (const alias of aliases) {
    const property = Object.entries(properties ?? {}).find(([name]) =>
      matchesAlias(name, [alias]),
    )?.[1]
    const value = propertyValues(property).find((candidate) =>
      /^https?:\/\//i.test(String(candidate)),
    )
    if (value) return String(value)
  }
  return undefined
}

function values(properties, aliases) {
  return [...new Set(propertyValues(findProperty(properties, aliases)).map(String).filter(Boolean))]
}

function valuesForAliases(properties, aliases) {
  return [
    ...new Set(
      Object.entries(properties ?? {})
        .filter(([name]) => aliases.some((alias) => matchesAlias(name, [alias])))
        .filter(([, property]) => property?.type !== 'relation')
        .flatMap(([, property]) => propertyValues(property))
        .map(String)
        .filter(Boolean),
    ),
  ]
}

function fileUrl(file) {
  if (!file) return undefined
  if (file.type === 'external') return file.external?.url
  if (file.type === 'file') return file.file?.url
  return file.url
}

function pageCover(page, properties) {
  const propertyCover = findProperty(properties, propertyAliases.cover)
  const propertyUrl =
    propertyCover?.type === 'files' ? fileUrl(propertyCover.files?.[0]) : undefined
  return propertyUrl ?? fileUrl(page.cover)
}

function propertyFiles(properties, aliases) {
  const property = findProperty(properties, aliases)
  return property?.type === 'files' ? (property.files ?? []) : []
}

function relationRecord(page) {
  const properties = page.properties ?? {}
  const name = String(firstValue(properties, propertyAliases.title) ?? '').trim()
  if (!name) return undefined
  const appleUrl = firstUrl(properties, propertyAliases.artistAppleUrl)
  const neteaseUrl = firstUrl(properties, propertyAliases.artistNeteaseUrl)
  const url = firstUrl(properties, propertyAliases.url)
  const doubanUrl = firstUrl(properties, propertyAliases.doubanUrl)
  const wereadUrl =
    firstUrl(properties, propertyAliases.wereadUrl) ??
    (url && /weread\.qq\.com/i.test(url) ? url : undefined)
  const cover = pageCover(page, properties)
  const summary = String(firstValue(properties, propertyAliases.summary) ?? '').trim()
  const status = String(firstValue(properties, propertyAliases.status) ?? '').trim()
  return {
    id: page.id,
    name,
    ...(appleUrl ? { appleUrl } : {}),
    ...(neteaseUrl ? { neteaseUrl } : {}),
    ...(url ? { url } : {}),
    ...(doubanUrl ? { doubanUrl } : {}),
    ...(wereadUrl ? { wereadUrl } : {}),
    ...(cover ? { cover } : {}),
    ...(summary ? { summary } : {}),
    ...(status ? { status } : {}),
  }
}

async function relationRecords(token, property) {
  if (property?.type !== 'relation' || !token) return []

  const records = await mapWithConcurrency(
    property.relation ?? [],
    relationConcurrency,
    async (relation) => {
      if (!relation.id) return undefined
      if (!relationRecordPromises.has(relation.id)) {
        relationRecordPromises.set(
          relation.id,
          relationLimiter(async () => {
            let lastError
            for (let attempt = 1; attempt <= 6; attempt += 1) {
              try {
                const response = await fetch(`${notionApi}/v1/pages/${relation.id}`, {
                  headers: {
                    Authorization: `Bearer ${token}`,
                    'Notion-Version': '2025-09-03',
                  },
                  signal: AbortSignal.timeout(30_000),
                })
                if (response.ok) {
                  const page = await response.json()
                  return relationRecord(page)
                }
                const retryable = response.status === 429 || response.status >= 500
                const retryAfterSeconds = Number(response.headers.get('retry-after'))
                await response.body?.cancel().catch(() => {})
                const error = new Error(`Notion relation ${response.status}`)
                error.retryable = retryable
                error.retryAfterMs =
                  Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
                    ? retryAfterSeconds * 1_000
                    : undefined
                throw error
              } catch (error) {
                lastError = error
                if (error.retryable === false || attempt === 6) break
                await sleep(error.retryAfterMs ?? attempt * 1_000)
              }
            }
            if (lastError?.retryable !== false) {
              console.warn(`[notion] relation 页面读取失败：${lastError?.message ?? '未知错误'}`)
            }
            return undefined
          }).catch(() => undefined),
        )
      }

      try {
        return await relationRecordPromises.get(relation.id)
      } catch {
        return undefined
      }
    },
  )

  return records.filter(Boolean)
}

function extractNeteaseId(url) {
  const match = String(url ?? '').match(/music\.163\.com\/(?:#\/)?song\/?\?id=(\d+)/)
  return match?.[1]
}

function isMetingUrl(url) {
  return /meting-api\.malinkang\.com\/api\?/.test(String(url ?? ''))
}

function stableAudioUrl(url) {
  const value = String(url ?? '').trim()
  if (!value) return undefined
  try {
    const parsed = new URL(value)
    if (parsed.hostname === 'prod-files-secure.s3.us-west-2.amazonaws.com') {
      return `${parsed.origin}${parsed.pathname}`
    }
  } catch {
    // Keep non-URL values unchanged; Notion may return a relative or malformed value.
  }
  return value
}

function hasMusicAssets(page) {
  const properties = page.properties ?? {}
  return (
    propertyFiles(properties, propertyAliases.audio).length > 0 &&
    propertyFiles(properties, propertyAliases.lyrics).length > 0
  )
}

function dateParts(value, timezone) {
  const source = String(value || '')
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(source)
  const timestamp = dateOnly
    ? `${source}T00:00:00+08:00`
    : source.match(/[zZ]|[+-]\d{2}:?\d{2}$/)
      ? source
      : `${source}+08:00`
  const date = new Date(timestamp)
  if (Number.isNaN(date.valueOf())) return { date: '', timestamp: timestamp }
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  )
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    timestamp,
  }
}

function typeFor(database, source) {
  return database.type ?? source.type ?? 'note'
}

function doubanMediaCategory(database, mediaTypeValues, tagValues) {
  return classifyDoubanMedia({
    databaseCategory: database.category,
    mediaTypeValues,
    tagValues,
  })
}

function fieldDate(properties, aliases, fallback, timezone) {
  const property = findProperty(properties, aliases)
  const value = property?.type === 'date' ? property.date?.start : firstValue(properties, aliases)
  return dateParts(value ?? fallback, timezone)
}

function propertyNumber(property) {
  const values = propertyValues(property)
  const value = values[0]
  if (typeof value === 'number') return value
  if (value === undefined) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return ''
  if (seconds < 60) return `${Math.round(seconds)} 秒`
  const totalMinutes = Math.round(seconds / 60)
  if (totalMinutes < 60) return `${totalMinutes} 分钟`
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return minutes > 0 ? `${hours} 小时 ${minutes} 分钟` : `${hours} 小时`
}

function parseCount(value) {
  const match = String(value ?? '').match(/\d+/)
  return match ? Number.parseInt(match[0], 10) : 0
}

function relationCount(properties, aliases) {
  const property = findProperty(properties, aliases)
  return property?.type === 'relation' ? (property.relation?.length ?? 0) : 0
}

function formatClock(value, timezone) {
  const date = new Date(value)
  if (Number.isNaN(date.valueOf())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: timezone,
  }).format(date)
}

function formatTimeRange(startValue, endValue, timezone) {
  const startClock = formatClock(startValue, timezone)
  const endClock = formatClock(endValue, timezone)
  if (!startClock) return ''
  if (!endClock) return startClock
  const startDate = dateParts(startValue, timezone).date
  const endDate = dateParts(endValue, timezone).date
  return `${startClock}–${endDate && startDate && endDate !== startDate ? '次日' : ''}${endClock}`
}

async function activityEntry(page, source, database, timezone, token) {
  const properties = page.properties
  const isReading = database.type === 'reading-log'
  const range = properties[isReading ? '日期' : '时间']?.date
  if (!range?.start) return
  const start = dateParts(range.start, timezone)
  const durationSeconds = propertyNumber(findProperty(properties, propertyAliases.duration)) ?? 0
  const related = (aliases) => relationRecords(token, findProperty(properties, aliases))
  const entry = {
    id: `${source.id}:${page.id}`,
    source: source.id,
    type: database.type,
    notionPageId: page.id,
    notionDataSourceId: database.dataSourceId,
    date: start.date,
    timestamp: start.timestamp,
    durationSeconds,
    url: page.url,
    links: { notion: page.url },
  }
  if (isReading) {
    const highlights =
      relationCount(properties, ['划线']) ||
      parseCount(firstValue(properties, propertyAliases.highlightCount))
    const notes =
      relationCount(properties, ['笔记']) ||
      parseCount(firstValue(properties, propertyAliases.noteCount))
    const count = parseCount(firstValue(properties, propertyAliases.readCount))
    if (durationSeconds <= 0 && !highlights && !notes && !count) return
    const books = await related(propertyAliases.bookshelf)
    if (books.length === 0) return
    const book = books[0]
    const title = book.name
    const extra = [
      books.length > 1
        ? books
            .slice(1)
            .map((item) => `《${item.name}》`)
            .join('、')
        : '',
      count && `${count} 本`,
      highlights && `划线 ${highlights} 条`,
      notes && `笔记 ${notes} 条`,
    ]
      .filter(Boolean)
      .join(' · ')
    return {
      ...entry,
      title,
      summary: book.summary,
      timestamp: `${start.date}T23:00:00+08:00`,
      tags: ['阅读'],
      links: { ...entry.links, weread: book?.wereadUrl, douban: book?.doubanUrl },
      __coverPromise: book?.cover ? cachedCover(book.cover, source.id, book.id) : undefined,
      __dedupeKey: `${book.id}|${start.date}`,
      metrics: {
        ...(durationSeconds > 0 ? { 阅读时长: durationSeconds } : {}),
        BookPageId: book.id,
      },
      card: {
        title,
        category: '读书',
        url: page.url,
        status: book.status,
        description: book.summary,
        subtitle: durationSeconds > 0 ? `阅读 ${formatDuration(durationSeconds)}` : undefined,
        extra,
      },
    }
  }
  const title = String(firstValue(properties, propertyAliases.title) ?? '').trim()
  const note = String(firstValue(properties, ['备注']) ?? '').trim()
  if (durationSeconds <= 0 || [title, note].includes('自动同步')) return
  const [projects, clients, labels] = await Promise.all(
    [propertyAliases.project, propertyAliases.client, propertyAliases.togglTags].map(related),
  )
  const subtitle = [...projects, ...clients].map((item) => item.name).join(' · ')
  const tags = [...new Set(['时间', ...[...projects, ...labels].map((item) => item.name)])]
  const displayTitle = title || subtitle || '时间记录'
  return {
    ...entry,
    title: displayTitle,
    tags,
    endTimestamp: range.end ?? undefined,
    card: {
      title: displayTitle,
      category: '时间',
      url: page.url,
      subtitle: displayTitle === subtitle ? undefined : subtitle,
      extra: [
        formatTimeRange(range.start, range.end, timezone),
        formatDuration(durationSeconds),
      ].join(' · '),
      description: labels.map((item) => item.name).join(' · '),
    },
  }
}

async function toEntry(page, source, database, timezone, cachedCover, token) {
  const properties = page.properties ?? {}
  const title = String(firstValue(properties, propertyAliases.title) ?? page.id ?? database.id)
  const start = fieldDate(properties, propertyAliases.date, page.created_time, timezone)
  const endValue =
    findProperty(properties, propertyAliases.endDate)?.date?.start ??
    firstValue(properties, propertyAliases.endDate)
  const end = endValue ? dateParts(endValue, timezone).timestamp : undefined
  const category = database.category ?? source.category
  const isPodcast = source.id === 'podcast'
  const propertyTags = valuesForAliases(properties, propertyAliases.tags)
  const mediaTypeValues = valuesForAliases(properties, propertyAliases.mediaType)
  const rawSummary = String(firstValue(properties, propertyAliases.summary) ?? '').trim()
  const summaryCharacters = Array.from(rawSummary)
  const summary =
    isPodcast && summaryCharacters.length > 600
      ? `${summaryCharacters.slice(0, 600).join('').trimEnd()}…`
      : rawSummary
  const propertyUrl = firstUrl(properties, propertyAliases.url)
  const doubanUrl =
    firstUrl(properties, propertyAliases.doubanUrl) ??
    (source.id === 'douban' ? propertyUrl : undefined)
  const wereadUrl =
    firstUrl(properties, propertyAliases.wereadUrl) ??
    (source.id === 'weread' ? firstUrl(properties, ['链接']) : undefined)
  const notionUrl = String(page.url ?? '').trim() || undefined
  const sourceUrl =
    source.id === 'weread'
      ? (wereadUrl ?? doubanUrl ?? notionUrl)
      : source.id === 'douban'
        ? (doubanUrl ?? propertyUrl ?? notionUrl)
        : isPodcast
          ? (propertyUrl ?? doubanUrl ?? notionUrl)
          : (propertyUrl ?? notionUrl)
  const coverUrl = pageCover(page, properties)
  const cover = coverUrl ? cachedCover(coverUrl, source.id, page.id) : undefined
  const audioUrl = stableAudioUrl(firstValue(properties, propertyAliases.audio))
  const lyricsUrl =
    String(
      firstValue(properties, isPodcast ? propertyAliases.transcript : propertyAliases.lyrics) ?? '',
    ).trim() || undefined
  const artistProperty = findProperty(properties, propertyAliases.artist)
  const artistValues = propertyValues(artistProperty)
  const artists =
    artistProperty?.type === 'relation'
      ? (await relationRecords(token, artistProperty)).map(({ name, appleUrl, neteaseUrl }) => ({
          name,
          appleUrl,
          neteaseUrl,
        }))
      : artistValues.map((name) => ({ name: String(name).trim() })).filter(({ name }) => name)
  const artist = artists.map(({ name }) => name).join('、')
  const podcastProperty = findProperty(properties, propertyAliases.podcast)
  const podcastRecords =
    isPodcast && podcastProperty?.type === 'relation'
      ? await relationRecords(token, podcastProperty)
      : []
  const podcastRecord = podcastRecords[0]
  const podcastName = podcastRecord?.name
  const podcastUrl = isPodcast
    ? (firstUrl(properties, ['链接', 'url', 'link']) ?? podcastRecord?.url)
    : undefined
  const audioArtist = isPodcast ? podcastName || '播客' : artist || '未知歌手'
  const latitude = propertyNumber(findProperty(properties, propertyAliases.latitude))
  const longitude = propertyNumber(findProperty(properties, propertyAliases.longitude))
  const gpxUrl = String(firstValue(properties, propertyAliases.gpx) ?? '').trim() || undefined
  const status = String(firstValue(properties, propertyAliases.status) ?? '').trim() || undefined
  const rating =
    source.id === 'douban'
      ? propertyNumber(findProperty(properties, propertyAliases.rating))
      : undefined
  const year = String(firstValue(properties, propertyAliases.year) ?? '').trim()
  const country = values(properties, propertyAliases.country).join(' / ')
  const isDoubanMedia = source.id === 'douban' && database.type === 'media'
  const isDoubanReading = source.id === 'douban' && database.type === 'reading'
  const mediaCategory = isDoubanMedia
    ? doubanMediaCategory(database, mediaTypeValues, propertyTags)
    : undefined
  const primaryCategory = mediaCategory ?? category
  const secondaryTags =
    source.id === 'douban'
      ? propertyTags.filter((tag) => !mediaTypeValues.includes(tag))
      : propertyTags
  const tags = [...new Set([primaryCategory, ...secondaryTags].filter(Boolean))]
  const card =
    isDoubanMedia || isDoubanReading || isPodcast || cover
      ? {
          title,
          ...(isPodcast && podcastName ? { subtitle: podcastName } : {}),
          ...(summary ? { description: summary } : {}),
          ...(cover ? { cover } : {}),
          ...(status ? { status } : {}),
          ...(isDoubanMedia ? { category: mediaCategory } : category ? { category } : {}),
          ...(rating !== undefined ? { rating } : {}),
          ...(year || country ? { extra: [year, country].filter(Boolean).join(' · ') } : {}),
          ...(sourceUrl ? { url: sourceUrl } : {}),
        }
      : undefined
  const metrics = Object.fromEntries(
    Object.entries(properties)
      .map(([name, property]) => [name, propertyNumber(property)])
      .filter(([, value]) => value !== undefined),
  )

  return {
    id: `${source.id}:${page.id}`,
    source: source.id,
    type: typeFor(database, source),
    notionPageId: page.id,
    ...(database.dataSourceId ? { notionDataSourceId: database.dataSourceId } : {}),
    date: start.date,
    timestamp: start.timestamp,
    ...(end ? { endTimestamp: end } : {}),
    title,
    ...(summary ? { summary } : {}),
    tags,
    ...(sourceUrl ? { url: sourceUrl } : {}),
    ...(doubanUrl || wereadUrl || notionUrl || podcastUrl
      ? {
          links: {
            ...(doubanUrl ? { douban: doubanUrl } : {}),
            ...(wereadUrl ? { weread: wereadUrl } : {}),
            ...(podcastUrl ? { podcast: podcastUrl } : {}),
            ...(notionUrl ? { notion: notionUrl } : {}),
          },
        }
      : {}),
    ...(Object.keys(metrics).length > 0 ? { metrics } : {}),
    ...(isPodcast && typeof metrics['时长'] === 'number'
      ? { durationSeconds: metrics['时长'] }
      : {}),
    ...(latitude !== undefined && longitude !== undefined
      ? { location: { lat: latitude, lng: longitude, ...(gpxUrl ? { gpxUrl } : {}) } }
      : gpxUrl
        ? { location: { gpxUrl } }
        : {}),
    ...(card ? { card } : {}),
    ...(audioUrl
      ? {
          audio: {
            mode: 'direct',
            tracks: [
              {
                name: title,
                artist: audioArtist,
                url: audioUrl,
                ...(artists.length ? { artists } : {}),
                ...(lyricsUrl ? { lrc: lyricsUrl } : {}),
                notionPageId: page.id,
              },
            ],
          },
        }
      : {}),
  }
}

async function queryDatabase(token, database, limit = 0) {
  const request = async (path, version) => {
    const pages = []
    let cursor
    do {
      let response
      let lastError
      for (let attempt = 1; attempt <= 6; attempt += 1) {
        try {
          response = await fetch(`${notionApi}${path}`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
              'Notion-Version': version,
            },
            body: JSON.stringify({
              page_size:
                limit > 0 ? Math.min(notionPageSize, limit - pages.length) : notionPageSize,
              ...(cursor ? { start_cursor: cursor } : {}),
            }),
            signal: AbortSignal.timeout(60_000),
          })
          if (response.ok) break
          const status = response.status
          const message = await response.text()
          const retryable = status === 429 || status >= 500
          if (!retryable) {
            const error = new Error(`Notion API ${status}: ${message}`)
            error.status = status
            throw error
          }
          const retryAfterSeconds = Number(response.headers.get('retry-after'))
          lastError = new Error(`Notion API ${status}: ${message}`)
          lastError.status = status
          if (attempt < 6) {
            await sleep(
              Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
                ? retryAfterSeconds * 1_000
                : attempt * 1_000,
            )
          }
        } catch (error) {
          if (error.status && error.status !== 429 && error.status < 500) throw error
          lastError = error
          if (attempt === 6) throw error
          await sleep(attempt * 1_000)
        }
      }
      if (!response?.ok) throw lastError ?? new Error('Notion API request failed')
      const payload = await response.json()
      pages.push(...(payload.results ?? []))
      if (limit > 0 && pages.length >= limit) return pages.slice(0, limit)
      cursor = payload.has_more ? payload.next_cursor : undefined
    } while (cursor)
    return pages
  }

  if (database.dataSourceId) {
    try {
      return await request(`/v1/data_sources/${database.dataSourceId}/query`, '2025-09-03')
    } catch (error) {
      if (error.status !== 404 || !database.databaseId) throw error
      console.warn(`[notion] ${database.id} data source 不可用，回退 database API。`)
    }
  }
  if (!database.databaseId) throw new Error(`缺少 ${database.id} 的 dataSourceId/databaseId`)
  return request(`/v1/databases/${database.databaseId}/query`, '2022-06-28')
}

function doubanDedupeRecord(page, source, database, timezone) {
  const properties = page.properties ?? {}
  const title = String(firstValue(properties, propertyAliases.title) ?? '').trim()
  const start = fieldDate(properties, propertyAliases.date, page.created_time, timezone)
  const propertyTags = valuesForAliases(properties, propertyAliases.tags)
  const mediaTypeValues = valuesForAliases(properties, propertyAliases.mediaType)
  const category =
    database.type === 'media'
      ? doubanMediaCategory(database, mediaTypeValues, propertyTags)
      : (database.category ?? source.category)
  const propertyUrl = firstUrl(properties, propertyAliases.url)
  const doubanUrl = firstUrl(properties, propertyAliases.doubanUrl) ?? propertyUrl
  const ratingProperty = findProperty(properties, propertyAliases.rating)
  const rating = propertyNumber(ratingProperty) ?? firstValue(properties, propertyAliases.rating)

  return {
    page,
    category,
    title,
    date: start.date,
    status: String(firstValue(properties, propertyAliases.status) ?? '').trim(),
    subjectId: doubanSubjectId(doubanUrl),
    isbn: String(firstValue(properties, propertyAliases.isbn) ?? '').trim(),
    hasCover: Boolean(pageCover(page, properties)),
    rating,
    shortReview: String(firstValue(properties, ['短评', '短评/评论', 'review']) ?? '').trim(),
    description: String(
      firstValue(properties, ['简介', '剧情简介', '描述', '内容', '正文', 'description']) ?? '',
    ).trim(),
    hasRelations: Object.values(properties).some(
      (property) => property?.type === 'relation' && (property.relation?.length ?? 0) > 0,
    ),
  }
}

function dedupeDoubanPages(pages, source, database) {
  return selectCanonicalDoubanPages(
    pages.map((page) => doubanDedupeRecord(page, source, database, config.timezone)),
  )
}

async function preloadRelatedRecords(token, source) {
  const relatedDatabases = source.relatedDatabases ?? []
  const loadedCounts = await mapWithConcurrency(
    relatedDatabases,
    relatedDatabases.length,
    async (database) => {
      const pages = await queryDatabase(token, database)
      for (const page of pages) {
        const record = relationRecord(page)
        if (record && !relationRecordPromises.has(page.id)) {
          relationRecordPromises.set(page.id, Promise.resolve(record))
        }
      }
      return pages.length
    },
  )
  return loadedCounts.reduce((total, count) => total + count, 0)
}

async function cachedAsset(url, sourceId, options = {}) {
  const {
    directory = config.assetDirectory,
    fallbackExtension = '.jpg',
    label = '封面',
    pageId,
    extension: extensionOverride,
  } = options
  const parsed = new URL(url)
  const isCover = label === '封面'
  const extension = isCover
    ? '.webp'
    : (extensionOverride ??
      (extname(parsed.pathname)
        .toLowerCase()
        .replace(/[^.a-z0-9]/g, '') ||
        fallbackExtension))
  const stableUrl = `${parsed.origin}${parsed.pathname}`
  const hash = createHash('sha256').update(`${sourceId}:${stableUrl}`).digest('hex').slice(0, 24)
  const filename = `${hash}${extension}`
  const absolutePath = join(root, directory, filename)
  const publicDirectory = directory
    .replace(/^apps\/web\/public\//, '')
    .replace(/^public\//, '')
    .replaceAll('\\', '/')
  const publicAssetPath = `/${publicDirectory}/${filename}`
  try {
    await readFile(absolutePath)
    return publicAssetPath
  } catch {
    // The cache miss is downloaded below.
  }

  const headers = sourceId === 'douban' ? { Referer: 'https://movie.douban.com/' } : undefined
  const notionImageUrl =
    pageId &&
    label === '封面' &&
    sourceId !== 'podcast' &&
    url.startsWith('https://prod-files-secure.s3.us-west-2.amazonaws.com/')
      ? `https://www.notion.com/image/${encodeURIComponent(url)}?table=block&id=${encodeURIComponent(pageId)}&cache=v2&width=400`
      : undefined
  let body = await assetLimiter(async () => {
    if (notionImageUrl) {
      try {
        return await downloadAsset(notionImageUrl, undefined, label)
      } catch {
        // Fall back to the original file URL if Notion's image proxy is unavailable.
      }
    }
    return downloadAsset(url, headers, label)
  })
  if (isCover) {
    body = await sharp(body)
      .rotate()
      .resize({ width: 240, withoutEnlargement: true })
      .webp({ quality: 75, effort: 4 })
      .toBuffer()
  }
  await mkdir(dirname(absolutePath), { recursive: true })
  await writeFile(absolutePath, body)
  return publicAssetPath
}

async function downloadAsset(url, headers, label) {
  let lastError
  for (let attempt = 1; attempt <= assetRetries; attempt += 1) {
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(assetTimeoutMs) })
      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500
        await response.body?.cancel().catch(() => {})
        const error = new Error(`${label}下载失败 ${response.status}`)
        error.retryable = retryable
        throw error
      }
      const contentType = response.headers.get('content-type') ?? ''
      if (label === '封面' && !contentType.startsWith('image/')) {
        await response.body?.cancel().catch(() => {})
        const error = new Error(`${label}响应不是图片`)
        error.retryable = false
        throw error
      }
      const contentLength = Number(response.headers.get('content-length') ?? 0)
      if (contentLength > maxAssetBytes) {
        await response.body?.cancel().catch(() => {})
        const error = new Error(`${label}超过 ${maxAssetBytes / 1024 / 1024}MB`)
        error.retryable = false
        throw error
      }
      const body = Buffer.from(await response.arrayBuffer())
      if (body.byteLength > maxAssetBytes) {
        const error = new Error(`${label}超过 ${maxAssetBytes / 1024 / 1024}MB`)
        error.retryable = false
        throw error
      }
      return body
    } catch (error) {
      lastError = error
      if (error.retryable === false || attempt === assetRetries) break
      await sleep(attempt * 500)
    }
  }
  throw lastError
}

async function fetchMetingSong(songId) {
  const response = await fetch(
    `https://meting-api.malinkang.com/api?server=netease&type=song&id=${songId}`,
    { signal: AbortSignal.timeout(30_000) },
  )
  if (!response.ok) throw new Error(`Meting 歌曲接口失败 ${response.status}`)
  const songs = await response.json()
  const song = Array.isArray(songs) ? songs[0] : undefined
  if (!song?.url || !song?.lrc) throw new Error('Meting 返回缺少音频或歌词地址')
  return song
}

async function cachedMetingCover(songId) {
  const directory = join(root, 'apps/web/public/notion-diary/music-covers')
  const filename = `${songId}.jpg`
  const absolutePath = join(directory, filename)
  const publicPath = `/notion-diary/music-covers/${filename}`
  try {
    await readFile(absolutePath)
    return publicPath
  } catch {
    // Download below on a cache miss.
  }

  const response = await fetch(
    `https://meting-api.malinkang.com/api?server=netease&type=pic&id=${songId}&size=500`,
    { signal: AbortSignal.timeout(30_000) },
  )
  if (!response.ok) throw new Error(`Meting 封面接口失败 ${response.status}`)
  const body = await sharp(Buffer.from(await response.arrayBuffer()))
    .resize(240, 240, { fit: 'cover' })
    .jpeg({ quality: 78, mozjpeg: true })
    .toBuffer()
  await mkdir(directory, { recursive: true })
  await writeFile(absolutePath, body)
  return publicPath
}

async function enrichMusicEntry(entry) {
  const songId = extractNeteaseId(entry.url)
  if (!songId) return entry

  const originalTrack = entry.audio?.tracks?.[0]
  const hasFullAudio = Boolean(originalTrack?.url && !isMetingUrl(originalTrack.url))

  if (hasFullAudio && originalTrack?.lrc && !isMetingUrl(originalTrack.lrc)) {
    const title = entry.title
    const artist = originalTrack.artist || '未知歌手'
    return {
      ...entry,
      card: { ...entry.card, title, category: '音乐' },
      audio: {
        mode: 'direct',
        tracks: [
          {
            ...originalTrack,
            name: title,
            artist,
            notionPageId: entry.notionPageId,
          },
        ],
      },
    }
  }

  let song
  try {
    song = await fetchMetingSong(songId)
  } catch (error) {
    if (!hasFullAudio) {
      console.warn(`[notion] 音乐 ${songId} 元数据补全失败：${error.message}`)
      return entry
    }
    console.warn(`[notion] 音乐 ${songId} 网易云元数据不可用，保留 Notion 音频：${error.message}`)
  }

  let cover
  try {
    cover = await cachedMetingCover(songId)
  } catch (error) {
    console.warn(`[notion] 音乐 ${songId} 封面缓存失败：${error.message}`)
    cover = entry.card?.cover
  }

  const title = song?.title || entry.title
  const notionArtists = Array.isArray(originalTrack?.artists) ? originalTrack.artists : []
  const artist =
    notionArtists.map(({ name }) => name).join('、') ||
    (originalTrack?.artist &&
    originalTrack.artist !== 'music' &&
    originalTrack.artist !== '未知歌手'
      ? originalTrack.artist
      : song?.author || '未知歌手')
  const audioUrl = hasFullAudio ? originalTrack.url : song?.url
  const lyricsUrl =
    originalTrack?.lrc && !isMetingUrl(originalTrack.lrc) ? originalTrack.lrc : song?.lrc
  if (!audioUrl || !lyricsUrl) {
    console.warn(`[notion] 音乐 ${songId} 缺少可用音频或歌词，跳过增强。`)
    return entry
  }

  return {
    ...entry,
    title,
    card: { title, ...(cover ? { cover } : {}), category: '音乐' },
    audio: {
      mode: 'direct',
      tracks: [
        {
          name: title,
          artist,
          url: audioUrl,
          ...(cover ? { cover } : {}),
          ...(notionArtists.length ? { artists: notionArtists } : {}),
          lrc: lyricsUrl,
          notionPageId: entry.notionPageId,
        },
      ],
    },
  }
}

function outputPath() {
  return join(root, config.output)
}

async function readExistingEntries() {
  try {
    const value = JSON.parse(await readFile(outputPath(), 'utf8'))
    return Array.isArray(value) ? value : []
  } catch {
    return []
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

const entries = []
const existingEntries = await readExistingEntries()
const successfulSources = []
const successfulSourceIds = new Set()
const failures = []
const coverPromises = new Map()
const textAssetPromises = new Map()
const cachedCover = (url, sourceId, pageId) => {
  const key = `${sourceId}:${url}`
  if (!coverPromises.has(key)) {
    coverPromises.set(
      key,
      cachedAsset(url, sourceId, { pageId }).catch((error) => {
        console.warn(`[notion] ${sourceId} 封面缓存失败：${error.message}`)
        return url
      }),
    )
  }
  return coverPromises.get(key)
}
const cachedTextAsset = (url, sourceId, directory, label) => {
  const key = `${sourceId}:${url}`
  if (!textAssetPromises.has(key)) {
    textAssetPromises.set(
      key,
      cachedAsset(url, sourceId, {
        directory,
        fallbackExtension: '.lrc',
        extension: '.lrc',
        label,
      }).catch((error) => {
        console.warn(`[notion] ${label}缓存失败：${error.message}`)
        return url
      }),
    )
  }
  return textAssetPromises.get(key)
}
const cachedMusicLyrics = (url) =>
  cachedTextAsset(url, 'music-lyrics', 'apps/web/public/notion-diary/music-lyrics', '歌词')
const cachedPodcastTranscript = (url) =>
  cachedTextAsset(
    url,
    'podcast-transcripts',
    'apps/web/public/notion-diary/podcast-transcripts',
    '逐字稿',
  )
const readingLogKeys = new Set()
for (const source of config.sources) {
  if (!source.enabled || !isSelected(source)) continue
  const token = tokenFor(source.id)
  if (!token) {
    console.warn(`[notion] 跳过 ${source.id}：未配置 Token。`)
    failures.push(source.id)
    continue
  }
  let sourceCount = 0
  try {
    const selectedDatabases = source.databases.filter(
      (database) =>
        isDatabaseSelected(database) && !(source.id === 'music' && database.id !== 'music'),
    )
    const relatedPreloadPromise =
      source.relatedDatabases?.length && selectedDatabases.length > 0
        ? preloadRelatedRecords(token, source).catch((error) => {
            console.warn(`[notion] ${source.id} 关联标题预加载失败，回退逐条读取：${error.message}`)
            return 0
          })
        : Promise.resolve(0)
    const loadDatabase = async (database, remaining) => {
      const fetchedPages = await queryDatabase(token, database, remaining)
      if (database.id === 'bookshelf') {
        for (const page of fetchedPages)
          relationRecordPromises.set(page.id, Promise.resolve(relationRecord(page)))
      }
      await relatedPreloadPromise
      const pages =
        source.id === 'douban' ? dedupeDoubanPages(fetchedPages, source, database) : fetchedPages
      if (pages.length !== fetchedPages.length) {
        console.log(
          `[notion] ${source.id}/${database.id} 过滤重复条目 ${fetchedPages.length - pages.length} 条。`,
        )
      }
      const pageEntries = await mapWithConcurrency(pages, pageConcurrency, async (page) => {
        if (source.id === 'music' && !hasMusicAssets(page)) return undefined
        if (database.type === 'reading-log' || source.id === 'toggl') {
          return activityEntry(page, source, database, config.timezone, token)
        }
        const rawEntry = await toEntry(
          page,
          source,
          database,
          config.timezone,
          (url, sourceId) => {
            const promise = cachedCover(url, sourceId, page.id)
            return promise
          },
          token,
        )
        const rawTrack = rawEntry.audio?.tracks?.[0]
        const lyricsUrl = rawTrack?.lrc
        let lyricsPromise
        if (source.id === 'music' && lyricsUrl && !isMetingUrl(lyricsUrl)) {
          lyricsPromise = cachedMusicLyrics(lyricsUrl)
        } else if (source.id === 'podcast' && lyricsUrl) {
          lyricsPromise = cachedPodcastTranscript(lyricsUrl)
        }
        return {
          ...rawEntry,
          __coverPromise: pageCover(page, page.properties ?? {})
            ? cachedCover(pageCover(page, page.properties ?? {}), source.id, page.id)
            : undefined,
          __lyricsPromise: lyricsPromise,
        }
      })
      const filteredEntries = pageEntries.filter(Boolean)
      if (database.type !== 'reading-log') return filteredEntries
      return filteredEntries.filter((entry) => {
        if (!entry.__dedupeKey) return true
        if (readingLogKeys.has(entry.__dedupeKey)) return false
        readingLogKeys.add(entry.__dedupeKey)
        return true
      })
    }

    let sourceEntries = []
    if (entryLimit > 0) {
      for (const database of selectedDatabases) {
        const remaining = Math.max(entryLimit - sourceEntries.length, 0)
        if (remaining === 0) break
        sourceEntries.push(...(await loadDatabase(database, remaining)))
      }
    } else if (selectedDatabases.length > 0) {
      const databaseEntries = await mapWithConcurrency(
        selectedDatabases,
        source.id === 'weread' ? 1 : selectedDatabases.length,
        (database) => loadDatabase(database, 0),
      )
      sourceEntries = databaseEntries.flat()
    }
    sourceCount = sourceEntries.length
    if (sourceCount === 0 && existingEntries.some((entry) => entry.source === source.id)) {
      throw new Error('Notion 返回 0 条记录，已保留现有数据')
    }
    entries.push(...sourceEntries)
    successfulSources.push(`${source.id}:${sourceCount}`)
    successfulSourceIds.add(source.id)
  } catch (error) {
    const status = error.status ? ` (${error.status})` : ''
    console.warn(`[notion] 跳过 ${source.id}${status}：${error.message}`)
    failures.push(source.id)
  }
}

const musicLimit = Number.parseInt(process.env.NOTION_MUSIC_LIMIT ?? '0', 10)
const shouldLimitMusic =
  musicLimit > 0 && (selectedServices.size === 0 || selectedServices.has('music'))
const entriesToResolve = shouldLimitMusic
  ? entries
      .filter((entry) => entry.source !== 'music')
      .concat(entries.filter((entry) => entry.source === 'music').slice(0, musicLimit))
  : entries
const limitedEntriesToResolve =
  entryLimit > 0 ? entriesToResolve.slice(0, entryLimit) : entriesToResolve

const resolved = await mapWithConcurrency(
  limitedEntriesToResolve,
  resolveConcurrency,
  async ({ __coverPromise, __lyricsPromise, __dedupeKey, ...entry }) => {
    const originalTrack = entry.audio?.tracks?.[0]
    const cachedLyrics = await __lyricsPromise
    const resolvedEntry = {
      ...entry,
      ...((await __coverPromise) ? { card: { ...entry.card, cover: await __coverPromise } } : {}),
      ...(originalTrack && cachedLyrics
        ? {
            audio: {
              ...entry.audio,
              tracks: [{ ...originalTrack, lrc: cachedLyrics }],
            },
          }
        : {}),
    }
    return resolvedEntry.source === 'music' ? enrichMusicEntry(resolvedEntry) : resolvedEntry
  },
)

const limitedResolved = shouldLimitMusic
  ? resolved
      .filter((entry) => entry.source !== 'music')
      .concat(resolved.filter((entry) => entry.source === 'music').slice(0, musicLimit))
  : resolved

const selectedSync = selectedServices.size > 0 || selectedDatabases.size > 0
const preservedEntries = selectedSync
  ? existingEntries.filter((entry) => {
      if (!selectedServices.has(entry.source)) return true
      if (selectedDatabases.size > 0) return true
      return !successfulSourceIds.has(entry.source)
    })
  : []
const finalEntries =
  limitedResolved.length > 0 || successfulSources.length > 0
    ? [
        ...new Map(
          [...preservedEntries, ...limitedResolved].map((entry) => [entry.id, entry]),
        ).values(),
      ]
    : existingEntries

finalEntries.sort(
  (first, second) =>
    second.timestamp.localeCompare(first.timestamp) || first.id.localeCompare(second.id),
)
const changed = await writeJsonIfChanged(outputPath(), finalEntries)
console.log(
  `[notion] ${changed ? '写入' : '未改变'} ${config.output}：${finalEntries.length} 条记录。`,
)
console.log(`[notion] 成功源：${successfulSources.join(', ') || '无'}。`)
if (failures.length > 0) {
  console.warn(`[notion] 失败源：${failures.join(', ')}。`)
  process.exitCode = 1
}
