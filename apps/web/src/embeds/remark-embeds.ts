import { parse as parseYaml } from 'yaml'
import {
  escapeHtml,
  normalizeMediaCategoryInput,
  renderMediaCollectionHtml,
  resolveMediaEmbedItems,
  type ChartConfig,
  type HeatmapConfig,
  type MediaEmbedConfig,
} from './embed-core.ts'
import { buildMediaEmbedCatalog } from './embed-data.ts'

type MarkdownNode = {
  type: string
  value?: string
  children?: MarkdownNode[]
}

type CodeNode = MarkdownNode & {
  lang?: string | null
  meta?: string | null
}

const MEDIA_FENCE_LANGS = new Set(['music', 'book', 'podcast', 'movie', 'tv', 'video', 'media'])

function parseBlockConfig(raw: string): Record<string, unknown> {
  const trimmed = raw.trim()
  if (!trimmed) return {}
  try {
    const parsed: unknown = parseYaml(trimmed)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
    if (typeof parsed === 'string') {
      if (/^https?:\/\//i.test(parsed)) return { url: parsed }
      if (/^\d{4}$/.test(parsed)) return { year: parsed }
      return { query: parsed }
    }
    if (typeof parsed === 'number' && parsed >= 1900 && parsed <= 2100) {
      return { year: String(parsed) }
    }
  } catch {
    // Fall back to simple key: value parsing if YAML fails on unquoted colons.
    const fallback: Record<string, unknown> = {}
    for (const line of trimmed.split('\n')) {
      const idx = line.indexOf(':')
      if (idx <= 0) continue
      const key = line.slice(0, idx).trim()
      const val = line.slice(idx + 1).trim()
      if (key && val) fallback[key] = val
    }
    return fallback
  }
  return {}
}

function encodeConfigScript(config: Record<string, unknown>): string {
  const json = JSON.stringify(config).replaceAll('<', '\\u003c')
  return `<script type="application/json" class="sb-embed__config">${json}</script>`
}

function normalizeHeatmapConfig(raw: Record<string, unknown>, meta?: string | null): HeatmapConfig {
  const config: HeatmapConfig = {
    ...(typeof raw.src === 'string' ? { src: raw.src } : {}),
    ...(typeof raw.metric === 'string'
      ? { metric: raw.metric }
      : typeof raw.source === 'string'
        ? { metric: raw.source }
        : {}),
    ...(typeof raw.valueField === 'string' ? { valueField: raw.valueField } : {}),
    ...(typeof raw.title === 'string'
      ? { title: raw.title }
      : meta?.trim()
        ? { title: meta.trim() }
        : {}),
    ...(typeof raw.subtitle === 'string' ? { subtitle: raw.subtitle } : {}),
    ...(typeof raw.theme === 'string'
      ? { theme: raw.theme }
      : typeof raw.palette === 'string'
        ? { theme: raw.palette }
        : {}),
    ...(typeof raw.unit === 'string' ? { unit: raw.unit } : {}),
    ...(typeof raw.decimals === 'number' ? { decimals: raw.decimals } : {}),
    ...(raw.weekStart === 'mon' || raw.weekStart === 'sun' ? { weekStart: raw.weekStart } : {}),
    ...(typeof raw.controls === 'boolean' ? { controls: raw.controls } : {}),
    ...(typeof raw.showStats === 'boolean' ? { showStats: raw.showStats } : {}),
    ...(typeof raw.showLegend === 'boolean' ? { showLegend: raw.showLegend } : {}),
    ...(typeof raw.caption === 'string' ? { caption: raw.caption } : {}),
    ...(typeof raw.year === 'string' || typeof raw.year === 'number'
      ? { year: String(raw.year) }
      : {}),
    ...(typeof raw.from === 'string' ? { from: raw.from } : {}),
    ...(typeof raw.to === 'string' ? { to: raw.to } : {}),
    ...(typeof raw.range === 'string' ? { range: raw.range } : {}),
  }
  return config
}

function normalizeChartConfig(raw: Record<string, unknown>, meta?: string | null): ChartConfig {
  const chartTypes = new Set(['line', 'area', 'bar', 'hbar', 'donut'])
  const groupBys = new Set(['auto', 'day', 'week', 'month', 'quarter', 'category'])
  const aggregates = new Set(['sum', 'avg', 'max', 'min', 'last', 'count'])
  const config: ChartConfig = {
    ...(typeof raw.type === 'string' && chartTypes.has(raw.type)
      ? { type: raw.type as ChartConfig['type'] }
      : {}),
    ...(typeof raw.src === 'string' ? { src: raw.src } : {}),
    ...(typeof raw.dataset === 'string'
      ? { dataset: raw.dataset }
      : typeof raw.source === 'string'
        ? { dataset: raw.source }
        : {}),
    ...(typeof raw.metric === 'string'
      ? { metric: raw.metric }
      : typeof raw.field === 'string'
        ? { metric: raw.field }
        : {}),
    ...(typeof raw.kind === 'string' ? { kind: raw.kind } : {}),
    ...(typeof raw.category === 'string' ? { category: raw.category } : {}),
    ...(typeof raw.groupBy === 'string' && groupBys.has(raw.groupBy)
      ? { groupBy: raw.groupBy as ChartConfig['groupBy'] }
      : {}),
    ...(typeof raw.aggregate === 'string' && aggregates.has(raw.aggregate)
      ? { aggregate: raw.aggregate as ChartConfig['aggregate'] }
      : {}),
    ...(typeof raw.limit === 'number' ? { limit: raw.limit } : {}),
    ...(typeof raw.title === 'string'
      ? { title: raw.title }
      : meta?.trim()
        ? { title: meta.trim() }
        : {}),
    ...(typeof raw.subtitle === 'string' ? { subtitle: raw.subtitle } : {}),
    ...(typeof raw.color === 'string'
      ? { color: raw.color }
      : typeof raw.palette === 'string'
        ? { color: raw.palette }
        : {}),
    ...(typeof raw.unit === 'string' ? { unit: raw.unit } : {}),
    ...(typeof raw.decimals === 'number' ? { decimals: raw.decimals } : {}),
    ...(typeof raw.height === 'number' ? { height: raw.height } : {}),
    ...(typeof raw.controls === 'boolean' ? { controls: raw.controls } : {}),
    ...(typeof raw.caption === 'string' ? { caption: raw.caption } : {}),
    ...(typeof raw.dateField === 'string' ? { dateField: raw.dateField } : {}),
    ...(typeof raw.labelField === 'string' ? { labelField: raw.labelField } : {}),
    ...(typeof raw.valueField === 'string' ? { valueField: raw.valueField } : {}),
    ...(typeof raw.year === 'string' || typeof raw.year === 'number'
      ? { year: String(raw.year) }
      : {}),
    ...(typeof raw.from === 'string' ? { from: raw.from } : {}),
    ...(typeof raw.to === 'string' ? { to: raw.to } : {}),
    ...(typeof raw.range === 'string' ? { range: raw.range } : {}),
  }
  return config
}

function renderHeatmapFigure(config: HeatmapConfig): string {
  const theme = config.theme || 'github'
  const title = config.title || '活动热力图'
  const caption = config.caption
    ? `<figcaption class="sb-embed__caption">${escapeHtml(config.caption)}</figcaption>`
    : ''
  return `<figure class="sb-embed sb-embed--heatmap" data-sb-embed="heatmap" data-theme="${escapeHtml(theme)}">
    ${encodeConfigScript(config as Record<string, unknown>)}
    <div class="sb-embed__surface" data-embed-mount>
      <div class="sb-embed__head">
        <div class="sb-embed__title-group">
          <span class="sb-embed__title">${escapeHtml(title)}</span>
        </div>
        <span class="sb-embed__range-pill">加载 JSON 数据中…</span>
      </div>
      <div class="sb-embed__skeleton sb-embed__skeleton--heatmap" aria-hidden="true"></div>
      <noscript><p class="sb-embed__empty">请启用 JavaScript 以加载并渲染热力图数据。</p></noscript>
    </div>
    ${caption}
  </figure>`
}

function renderChartFigure(config: ChartConfig): string {
  const title = config.title || '数据图表'
  const caption = config.caption
    ? `<figcaption class="sb-embed__caption">${escapeHtml(config.caption)}</figcaption>`
    : ''
  return `<figure class="sb-embed sb-embed--chart" data-sb-embed="chart" data-chart-type="${escapeHtml(config.type ?? 'bar')}">
    ${encodeConfigScript(config as Record<string, unknown>)}
    <div class="sb-embed__surface" data-embed-mount>
      <div class="sb-embed__head">
        <div class="sb-embed__title-group">
          <span class="sb-embed__title">${escapeHtml(title)}</span>
        </div>
        <span class="sb-embed__range-pill">加载 JSON 数据中…</span>
      </div>
      <div class="sb-embed__skeleton sb-embed__skeleton--chart" aria-hidden="true"></div>
      <noscript><p class="sb-embed__empty">请启用 JavaScript 以加载并渲染图表数据。</p></noscript>
    </div>
    ${caption}
  </figure>`
}

function renderMediaFigure(
  lang: string,
  raw: Record<string, unknown>,
  meta?: string | null,
): string {
  const config: MediaEmbedConfig = {
    ...(raw as MediaEmbedConfig),
    category: typeof raw.category === 'string' ? raw.category : lang === 'media' ? undefined : lang,
    ...(meta?.trim() && !raw.heading && !raw.title ? { heading: meta.trim() } : {}),
  }
  if (
    typeof raw.title === 'string' &&
    !raw.query &&
    !raw.id &&
    (raw.year || raw.from || raw.to || raw.limit || raw.items || raw.ids)
  ) {
    config.heading = raw.title
    delete config.title
  }

  if (config.src || config.client) {
    const normalizedCategory = normalizeMediaCategoryInput(config.category)
    const defaultSrc =
      normalizedCategory === 'movie' ||
      normalizedCategory === 'tv' ||
      normalizedCategory === 'video'
        ? '/embeds/media/video.json'
        : normalizedCategory === 'all'
          ? '/embeds/media/all.json'
          : `/embeds/media/${normalizedCategory}.json`
    const clientConfig = { ...config, src: config.src ?? defaultSrc }
    return `<figure class="sb-embed sb-embed--media" data-sb-embed="media">
      ${encodeConfigScript(clientConfig as Record<string, unknown>)}
      <div class="sb-embed__surface sb-embed__surface--media" data-embed-mount>
        <div class="sb-embed__skeleton sb-embed__skeleton--media" aria-hidden="true"></div>
        <noscript><p class="sb-embed__empty">请启用 JavaScript 以加载媒体卡片。</p></noscript>
      </div>
    </figure>`
  }

  const catalog = buildMediaEmbedCatalog()
  const resolved = resolveMediaEmbedItems(config, catalog)
  const html = renderMediaCollectionHtml(resolved, config)
  return `<figure class="sb-embed sb-embed--media is-ready">
    <div class="sb-embed__surface sb-embed__surface--media">${html}</div>
  </figure>`
}

export function remarkEmbeds() {
  return (tree: MarkdownNode) => {
    const visit = (node: MarkdownNode) => {
      if (!Array.isArray(node.children)) return
      for (let index = 0; index < node.children.length; index += 1) {
        const child = node.children[index]
        if (!child) continue
        const code = child as CodeNode
        if (code.type === 'code' && typeof code.lang === 'string') {
          const lang = code.lang.trim().toLowerCase()
          if (lang === 'heatmap') {
            const raw = parseBlockConfig(code.value ?? '')
            node.children[index] = {
              type: 'html',
              value: renderHeatmapFigure(normalizeHeatmapConfig(raw, code.meta)),
            }
            continue
          }
          if (lang === 'chart') {
            const raw = parseBlockConfig(code.value ?? '')
            node.children[index] = {
              type: 'html',
              value: renderChartFigure(normalizeChartConfig(raw, code.meta)),
            }
            continue
          }
          if (MEDIA_FENCE_LANGS.has(lang)) {
            const raw = parseBlockConfig(code.value ?? '')
            node.children[index] = {
              type: 'html',
              value: renderMediaFigure(lang, raw, code.meta),
            }
            continue
          }
        }
        visit(child)
      }
    }
    visit(tree)
  }
}
