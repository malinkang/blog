import { notionPlaybackUrl } from './notion-playback'

interface AssetsFetcher {
  fetch(request: Request): Promise<Response>
}

interface Env {
  ASSETS: AssetsFetcher
  NOTION_TOKEN_MUSIC?: string
  NOTION_TOKEN_PODCAST?: string
  NOTION_DATA_SOURCE_MUSIC?: string
}

type NotionFile = {
  type?: 'external' | 'file'
  external?: { url?: string }
  file?: { url?: string }
}

type NotionProperty = {
  type?: string
  title?: Array<{ plain_text?: string; text?: { content?: string } }>
  rich_text?: Array<{ plain_text?: string; text?: { content?: string } }>
  files?: NotionFile[]
  select?: { name?: string } | null
  status?: { name?: string } | null
  multi_select?: Array<{ name?: string }>
  relation?: Array<{ id?: string }>
  number?: number | null
  url?: string | null
  formula?: {
    type?: string
    string?: string | null
    number?: number | null
  }
}

type NotionPage = {
  id: string
  url?: string
  cover?: NotionFile | null
  properties?: Record<string, NotionProperty>
}

const NOTION_VERSION = '2025-09-03'
const notionApi = 'https://api.notion.com'
const aliases = {
  title: ['标题', '名称', '歌名', '歌曲', 'title', 'name'],
  artist: ['歌手', '艺术家', 'artist', 'author'],
  audio: ['音频', '音频文件', 'audio', 'audio file'],
  lyrics: ['歌词', 'lrc', 'lyrics'],
  transcript: ['逐字稿', 'transcript', 'lrc', 'lyrics'],
  cover: ['封面', '海报', '图片', '相册', 'cover', 'poster', 'image'],
}

function normalizeName(value: string) {
  return value.trim().toLowerCase().replace(/[\s_\-./]+/g, '')
}

function findProperty(properties: Record<string, NotionProperty>, names: string[]) {
  const normalized = names.map(normalizeName)
  return Object.entries(properties).find(([name]) => normalized.includes(normalizeName(name)))?.[1]
}

function textFromProperty(property?: NotionProperty) {
  if (!property) return ''
  const fragments = property.title ?? property.rich_text
  if (fragments?.length) {
    return fragments.map((fragment) => fragment.plain_text ?? fragment.text?.content ?? '').join('').trim()
  }
  if (property.select?.name) return property.select.name
  if (property.status?.name) return property.status.name
  if (property.multi_select?.length) return property.multi_select.map((item) => item.name ?? '').filter(Boolean).join('、')
  if (property.url) return property.url
  if (typeof property.number === 'number') return String(property.number)
  if (property.formula?.type === 'string') return property.formula.string ?? ''
  if (property.formula?.type === 'number' && typeof property.formula.number === 'number') return String(property.formula.number)
  return ''
}

function fileUrl(file?: NotionFile) {
  if (!file) return ''
  if (file.type === 'external') return file.external?.url ?? ''
  if (file.type === 'file') return file.file?.url ?? ''
  return file.external?.url ?? file.file?.url ?? ''
}

function firstFileUrl(property?: NotionProperty) {
  const file = fileUrl(property?.files?.[0])
  if (file) return file
  const text = textFromProperty(property)
  return text.match(/https?:\/\/\S+/i)?.[0] || ''
}

function firstTitle(properties: Record<string, NotionProperty>) {
  for (const property of Object.values(properties)) {
    if (property.type === 'title') {
      const title = textFromProperty(property)
      if (title) return title
    }
  }
  return ''
}

function pageCover(page: NotionPage, properties: Record<string, NotionProperty>) {
  return firstFileUrl(findProperty(properties, aliases.cover)) || fileUrl(page.cover ?? undefined)
}

async function fetchPage(token: string, pageId: string) {
  const response = await fetch(`${notionApi}/v1/pages/${pageId}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'Notion-Version': NOTION_VERSION,
    },
  })
  if (!response.ok) return undefined
  return (await response.json()) as NotionPage
}

async function readMediaTrack(token: string, pageId: string, source: 'music' | 'podcast') {
  const page = await fetchPage(token, pageId)
  if (!page) return undefined
  const properties = page.properties ?? {}
  const audio = firstFileUrl(findProperty(properties, aliases.audio))
  const lyrics = firstFileUrl(findProperty(properties, source === 'podcast' ? aliases.transcript : aliases.lyrics))
  if (!audio) return undefined
  const title = textFromProperty(findProperty(properties, aliases.title)) || firstTitle(properties) || '未命名音频'
  const playbackUrl = notionPlaybackUrl(audio, page.id)
  return {
    id: page.id,
    name: title,
    url: playbackUrl,
    fallbackUrl: playbackUrl === audio ? undefined : audio,
    cover: pageCover(page, properties) || undefined,
    lrc: lyrics || '',
    notionUrl: page.url ?? `https://www.notion.so/${page.id.replaceAll('-', '')}`,
  }
}

function withCors(response: Response, request: Request, cacheControl = 'no-store') {
  const headers = new Headers(response.headers)
  const origin = request.headers.get('Origin')
  if (origin) headers.set('Access-Control-Allow-Origin', origin)
  headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS')
  headers.set('Access-Control-Allow-Headers', 'Content-Type')
  headers.set('Cache-Control', cacheControl)
  headers.append('Vary', 'Origin')
  return new Response(response.body, { status: response.status, headers })
}

async function handleNotionMedia(request: Request, env: Env, defaultSource: 'music' | 'podcast') {
  if (request.method === 'OPTIONS') return withCors(new Response(null, { status: 204 }), request)
  if (request.method !== 'GET') return withCors(Response.json({ error: 'Method not allowed' }, { status: 405 }), request)

  const url = new URL(request.url)
  const requestedSource = url.searchParams.get('source')
  const source =
    requestedSource === 'podcast' || requestedSource === 'music' ? requestedSource : defaultSource
  const token = source === 'podcast' ? env.NOTION_TOKEN_PODCAST : env.NOTION_TOKEN_MUSIC
  if (!token) {
    return withCors(
      Response.json({ error: `${source === 'podcast' ? 'Podcast' : 'Music'} source is not configured` }, { status: 503 }),
      request,
    )
  }

  const pageId = url.pathname.split('/').filter(Boolean).at(-1) ?? ''
  if (!/^[a-f\d]{32}$|^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(pageId)) {
    return withCors(Response.json({ error: 'Invalid Notion page ID' }, { status: 400 }), request)
  }

  try {
    const track = await readMediaTrack(token, pageId, source)
    if (!track) return withCors(Response.json({ error: `Notion ${source} page has no audio` }, { status: 404 }), request)
    return withCors(Response.json(track), request, 'private, max-age=1800')
  } catch (error) {
    console.error(`[notion-${source}]`, error)
    return withCors(Response.json({ error: `Unable to read Notion ${source} page` }, { status: 502 }), request)
  }
}

export default {
  async fetch(request: Request, env: Env) {
    const pathname = new URL(request.url).pathname
    if (pathname.startsWith('/api/notion/media/')) return handleNotionMedia(request, env, 'music')
    if (pathname.startsWith('/api/notion/music/')) return handleNotionMedia(request, env, 'music')
    return env.ASSETS.fetch(request)
  },
}
