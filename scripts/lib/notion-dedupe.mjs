const normalizeText = (value) =>
  String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()

export function doubanSubjectId(url) {
  const match = String(url ?? '').match(
    /(?:book|movie)\.douban\.com\/subject\/(\d+)|douban\.com\/location\/drama\/(\d+)/i,
  )
  if (!match) return undefined
  return `douban:${match[1] ?? match[2]}`
}

export function classifyDoubanMedia({ databaseCategory, mediaTypeValues = [], tagValues = [] }) {
  const normalized = (values) => values.map((value) => normalizeText(value)).filter(Boolean)
  const isTv = (value) =>
    value === 'tv' || value === 'series' || value.includes('电视剧') || value.includes('剧集')
  const isMovie = (value) => value === 'movie' || value === 'film' || value.includes('电影')

  const explicitTypes = normalized(mediaTypeValues)
  if (explicitTypes.some(isTv)) return '电视剧'
  if (explicitTypes.some(isMovie)) return '电影'

  const tags = normalized(tagValues)
  if (tags.some(isTv)) return '电视剧'
  if (tags.some(isMovie)) return '电影'

  return databaseCategory === '电视剧' ? '电视剧' : '电影'
}

function quality(record) {
  return (
    (record.subjectId ? 100 : 0) +
    (record.hasCover ? 20 : 0) +
    (normalizeText(record.isbn) ? 10 : 0) +
    (record.rating !== undefined && record.rating !== null ? 5 : 0) +
    (record.hasRelations ? 3 : 0) +
    (normalizeText(record.shortReview) ? 2 : 0) +
    (normalizeText(record.description) ? 1 : 0)
  )
}

function compareQuality(first, second) {
  return (
    quality(second) - quality(first) ||
    String(first.page.created_time ?? '').localeCompare(String(second.page.created_time ?? '')) ||
    String(first.page.id ?? '').localeCompare(String(second.page.id ?? ''))
  )
}

function contextKey(record) {
  return [
    record.category,
    normalizeText(record.title),
    record.date,
    normalizeText(record.status),
  ].join('\u0000')
}

function contentKey(record) {
  return [normalizeText(record.shortReview), normalizeText(record.description)].join('\u0000')
}

function hasIdentity(record) {
  return Boolean(record.subjectId || normalizeText(record.isbn))
}

function identityKey(record) {
  if (record.subjectId) return record.subjectId
  return `isbn:${normalizeText(record.isbn)}`
}

export function selectCanonicalDoubanPages(records) {
  const keptPages = new Set()

  const subjectGroups = new Map()
  for (const record of records) {
    if (!record.subjectId) continue
    const key = [record.category, record.subjectId, record.date, normalizeText(record.status)].join(
      '\u0000',
    )
    const group = subjectGroups.get(key) ?? []
    group.push(record)
    subjectGroups.set(key, group)
  }
  for (const group of subjectGroups.values()) {
    const best = [...group].sort(compareQuality)[0]
    keptPages.add(best.page)
  }

  const contextGroups = new Map()
  for (const record of records) {
    if (record.subjectId && !keptPages.has(record.page)) continue
    const key = contextKey(record)
    const group = contextGroups.get(key) ?? []
    group.push(record)
    contextGroups.set(key, group)
  }

  for (const group of contextGroups.values()) {
    const strong = group.filter(hasIdentity)
    const weak = group.filter((record) => !hasIdentity(record))
    for (const record of strong) keptPages.add(record.page)
    if (weak.length === 0) continue

    if (strong.length === 0) {
      const fingerprints = new Map()
      for (const record of weak) {
        const key = contentKey(record)
        const existing = fingerprints.get(key)
        if (!existing || compareQuality(record, existing) < 0) {
          fingerprints.set(key, record)
        }
      }
      for (const record of fingerprints.values()) keptPages.add(record.page)
      continue
    }

    const identities = new Set(strong.map(identityKey))
    if (identities.size === 1) continue

    const strongContent = new Set(strong.map(contentKey))
    for (const record of weak) {
      const content = contentKey(record)
      if (!normalizeText(record.shortReview) && !normalizeText(record.description)) {
        continue
      }
      if (strongContent.has(content)) continue
      keptPages.add(record.page)
    }
  }

  return records.filter((record) => keptPages.has(record.page)).map((record) => record.page)
}
