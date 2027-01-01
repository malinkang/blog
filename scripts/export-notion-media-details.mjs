#!/usr/bin/env node
import fs from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const snapshotPath = process.env.NOTION_SNAPSHOT_PATH || '/tmp/notion-media-snapshot.json'
const diaryPath = path.join(root, 'data/notion-diary.json')
const outputDir = path.join(root, 'apps/web/public/notion-diary')
const detailDir = path.join(outputDir, 'podcast-details')
const nl = String.fromCharCode(10)

const wereadNotesPath = process.env.NOTION_WEREAD_NOTES_PATH
const [diary, snapshot, wereadSource] = await Promise.all([
  JSON.parse(await fs.readFile(diaryPath, 'utf8')),
  JSON.parse(await fs.readFile(snapshotPath, 'utf8')),
  wereadNotesPath
    ? JSON.parse(await fs.readFile(wereadNotesPath, 'utf8'))
    : Promise.resolve(undefined),
])

const parseLrc = (value) =>
  String(value || '')
    .split(/\r?\n/)
    .flatMap((line) => {
      const match = line.match(/^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/)
      if (!match) return []
      const fraction = Number((match[3] || '').padEnd(3, '0')) / 1000
      return [
        {
          time: `${match[1]}:${match[2]}`,
          seconds: Number(match[1]) * 60 + Number(match[2]) + fraction,
          text: match[4] || '',
        },
      ]
    })

const timestamp = (text) => {
  const match = String(text || '').match(/^\s*[*-]?\s*([0-9]{1,2}:[0-9]{2}(?::[0-9]{2})?)\s+(.+)$/)
  if (!match) return undefined
  const parts = match[1].split(':').map(Number)
  const seconds =
    parts.length === 3 ? parts[0] * 3600 + parts[1] * 60 + parts[2] : parts[0] * 60 + parts[1]
  return { time: match[1], seconds, text: match[2] }
}
const summaryRows = (summary) =>
  String(summary || '')
    .split(/\r?\n/)
    .map(timestamp)
    .filter(Boolean)
const compact = (value, limit = 140) => {
  const text = String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
  return text.length > limit ? `${text.slice(0, limit - 1)}…` : text
}
const mindmapSource = (title, summary) => {
  const rows = summaryRows(summary)
  const lines = [`# ${compact(title || '播客', 80)}`]
  if (rows.length) {
    lines.push('## 收听指南')
    rows.slice(0, 32).forEach((row) => lines.push(`### ${row.time} ${compact(row.text)}`))
  } else {
    lines.push('## 内容摘要')
    String(summary || '')
      .split(/\r?\n+/)
      .map((line) => compact(line))
      .filter(Boolean)
      .slice(0, 10)
      .forEach((line) => lines.push(`### ${line}`))
  }
  return lines.join('\n')
}
const podcastEntries = diary.filter((entry) => entry.source === 'podcast')
const safePart = (value, fallback) => String(value || fallback).replace(/[^a-zA-Z0-9_-]+/g, '_')

await fs.rm(detailDir, { recursive: true, force: true })
await fs.mkdir(detailDir, { recursive: true })
const podcastIndex = []
for (const [index, entry] of podcastEntries.entries()) {
  const fileName = `${safePart(entry.notionPageId || entry.id, `podcast-${index}`)}.json`
  const track = entry.audio?.tracks?.[0] || {}
  const transcriptPath =
    track.lrc && !String(track.lrc).startsWith('http')
      ? path.join(root, 'apps/web/public', String(track.lrc).replace(/^\//, ''))
      : undefined
  let transcript = []
  if (transcriptPath) {
    try {
      transcript = parseLrc(await fs.readFile(transcriptPath, 'utf8'))
    } catch {}
  }
  const detail = {
    id: entry.id,
    title: entry.title,
    creator: entry.card?.subtitle || '',
    date: entry.date,
    duration: entry.durationSeconds || entry.metrics?.['时长'] || 0,
    cover: entry.card?.cover || '',
    audio: track.url || '',
    sourceUrl: entry.links?.podcast || entry.url || '',
    notionPageId: entry.notionPageId || '',
    summary: entry.summary || entry.card?.description || '',
    shownotes: summaryRows(entry.summary || entry.card?.description),
    mindmap: mindmapSource(
      entry.title || entry.card?.title,
      entry.summary || entry.card?.description,
    ),
    transcript,
    transcriptUrl: track.lrc || '',
  }
  await fs.writeFile(path.join(detailDir, fileName), JSON.stringify(detail) + nl)
  podcastIndex.push({
    id: detail.id,
    title: detail.title,
    creator: detail.creator,
    date: detail.date,
    duration: detail.duration,
    cover: detail.cover,
    sourceUrl: detail.sourceUrl,
    detail: `/notion-diary/podcast-details/${fileName}`,
  })
}
await fs.writeFile(
  path.join(outputDir, 'podcast-details-index.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), items: podcastIndex }) + nl,
)

const wereadPayload = {
  generatedAt: new Date().toISOString(),
  source: 'Notion 微信读书',
  books: wereadSource?.books || snapshot.media.filter((item) => item.source === '微信读书'),
  reading: wereadSource?.reading || snapshot.readingRecords || [],
  notes: wereadSource?.notes || [],
}
await fs.writeFile(path.join(outputDir, 'weread-notes.json'), JSON.stringify(wereadPayload) + nl)
console.log(
  `播客详情 ${podcastIndex.length} 条，微信读书笔记 ${wereadPayload.notes.length} 条，阅读记录 ${wereadPayload.reading.length} 条`,
)
