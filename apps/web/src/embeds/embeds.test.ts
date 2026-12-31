import { describe, expect, it } from 'vite-plus/test'
import {
  buildChartSeries,
  buildHeatmapGrid,
  normalizeHeatmapSource,
  renderMediaCollectionHtml,
  resolveDateRange,
  resolveMediaEmbedItems,
  type ActivityEmbedPayload,
  type ChartsEmbedPayload,
  type EmbedMediaItem,
} from './embed-core.ts'
import { remarkEmbeds } from './remark-embeds.ts'

const fixtureActivity: ActivityEmbedPayload = {
  schemaVersion: 1,
  generatedAt: '2026-12-31T00:00:00.000Z',
  timezone: 'Asia/Shanghai',
  dateRange: { min: '2025-01-01', max: '2026-12-31' },
  years: [2026, 2025],
  metrics: {
    reading: { label: '阅读时长', unit: '分钟', decimals: 0 },
    all: { label: '综合活跃', unit: '次', decimals: 0 },
  },
  days: {
    '2025-12-31': { all: 2, reading: 30 },
    '2026-01-01': { all: 3, reading: 45, notes: ['阅读：示例书 A'] },
    '2026-01-02': { all: 2, reading: 20 },
    '2026-01-03': { all: 5, reading: 90 },
    '2026-06-15': { all: 4, reading: 60 },
  },
}

const fixtureCharts: ChartsEmbedPayload = {
  schemaVersion: 1,
  generatedAt: '2026-12-31T00:00:00.000Z',
  timezone: 'Asia/Shanghai',
  years: [2026, 2025],
  datasets: {
    reading: [
      { date: '2025-12-20', minutes: 100, count: 1 },
      { date: '2026-01-10', minutes: 40, count: 1 },
      { date: '2026-01-20', minutes: 60, count: 1 },
      { date: '2026-03-05', minutes: 80, count: 1 },
    ],
    workout: [
      { date: '2026-01-05', kind: 'running', minutes: 40, km: 7.5, calories: 420, count: 1 },
      { date: '2026-01-12', kind: 'walking', minutes: 30, km: 3.0, calories: 150, count: 1 },
      { date: '2026-02-02', kind: 'running', minutes: 50, km: 10.0, calories: 550, count: 1 },
    ],
    sleep: [
      { date: '2026-01-02', hours: 7.0, efficiency: 88 },
      { date: '2026-01-03', hours: 8.0, efficiency: 92 },
    ],
    weight: [
      { date: '2026-01-01', value: 75.0 },
      { date: '2026-06-01', value: 72.5 },
    ],
    toggl: [
      { date: '2026-01-02', category: '编程', hours: 4.5, count: 2 },
      { date: '2026-01-03', category: '编程', hours: 2.5, count: 1 },
      { date: '2026-01-03', category: '英语', hours: 1.5, count: 1 },
    ],
    media: [
      { date: '2026-01-04', movie: 2, tv: 1, book: 3, music: 5, podcast: 4, total: 15 },
      { date: '2026-02-10', movie: 1, tv: 0, book: 2, music: 3, podcast: 2, total: 8 },
    ],
  },
}

const fixtureCatalog: EmbedMediaItem[] = [
  {
    id: 'music:sample-1',
    category: 'music',
    source: 'music',
    title: 'Sample Song',
    subtitle: 'Sample Artist',
    date: '2026-05-01',
    playable: true,
    url: 'https://music.apple.com/example',
  },
  {
    id: 'weread:sample-book',
    category: 'book',
    source: 'weread',
    title: 'Sample Book',
    status: '在读',
    date: '2026-06-10',
    readingMinutes: 180,
    progress: 0.45,
    rating: 8.8,
  },
  {
    id: 'podcast:sample-ep',
    category: 'podcast',
    source: 'podcast',
    title: 'Sample Episode',
    subtitle: 'Sample Show',
    date: '2026-07-01',
    playable: true,
  },
  {
    id: 'douban:sample-movie',
    category: 'movie',
    source: 'douban',
    title: 'Sample Movie',
    date: '2026-08-15',
    rating: 9.1,
    extra: '2026 · 示例地区',
    status: '看过',
    links: {
      douban: 'https://movie.douban.com/subject/example',
      notion: 'https://www.notion.so/example',
    },
  },
]

describe('embed-core date ranges', () => {
  it('resolves year, half-year, quarter, and explicit custom date ranges', () => {
    expect(resolveDateRange({ year: 2026 })).toMatchObject({
      from: '2026-01-01',
      to: '2026-12-31',
      label: '2026 年',
    })
    expect(resolveDateRange({ year: 2026, range: 'h2' })).toMatchObject({
      from: '2026-07-01',
      to: '2026-12-31',
      label: '2026 年下半年',
    })
    expect(resolveDateRange({ range: '2026-q1' })).toMatchObject({
      from: '2026-01-01',
      to: '2026-03-31',
      label: '2026 年 Q1',
    })
    expect(resolveDateRange({ from: '2026-03-01', to: '2026-05-31' })).toMatchObject({
      from: '2026-03-01',
      to: '2026-05-31',
      presetKey: 'custom',
    })
  })
})

describe('embed-core heatmap', () => {
  it('normalizes activity payload and builds 2026 GitHub-style grid with streaks', () => {
    const normalized = normalizeHeatmapSource(fixtureActivity, { metric: 'reading' })
    const range = resolveDateRange(
      { year: 2026 },
      { min: normalized.minDate, max: normalized.maxDate },
    )
    const grid = buildHeatmapGrid(normalized.values, range, 'sun')

    expect(grid.stats.total).toBe(215)
    expect(grid.stats.activeDays).toBe(4)
    expect(grid.stats.totalDays).toBe(365)
    expect(grid.stats.maxStreak).toBe(3)
    expect(grid.stats.maxValue).toBe(90)
    expect(grid.stats.maxDate).toBe('2026-01-03')
    expect(grid.weekCount).toBeGreaterThanOrEqual(52)
  })

  it('accepts plain date-to-number map and array JSON formats', () => {
    const fromMap = normalizeHeatmapSource({ '2026-02-01': 4, '2026-02-02': 8 }, {})
    expect(fromMap.values.get('2026-02-02')?.value).toBe(8)

    const fromArray = normalizeHeatmapSource(
      [
        { date: '2026-02-01', value: 3, label: 'Task A' },
        { date: '2026-02-01', value: 2, label: 'Task B' },
      ],
      {},
    )
    expect(fromArray.values.get('2026-02-01')).toEqual({ value: 5, notes: ['Task A', 'Task B'] })
  })
})

describe('embed-core charts', () => {
  it('filters workout running by year and aggregates monthly', () => {
    const series = buildChartSeries(fixtureCharts, {
      type: 'bar',
      dataset: 'workout',
      metric: 'km',
      kind: 'running',
      year: 2026,
      groupBy: 'month',
    })
    expect(series.points).toHaveLength(12)
    expect(series.points[0]?.value).toBe(7.5)
    expect(series.points[1]?.value).toBe(10)
    expect(series.stats.total).toBe(17.5)
  })

  it('aggregates toggl categories and media donut for a date interval', () => {
    const toggl = buildChartSeries(fixtureCharts, {
      type: 'hbar',
      dataset: 'toggl',
      from: '2026-01-01',
      to: '2026-01-31',
    })
    expect(toggl.points[0]?.label).toBe('编程')
    expect(toggl.points[0]?.value).toBe(7)

    const media = buildChartSeries(fixtureCharts, {
      type: 'donut',
      dataset: 'media',
      year: 2026,
    })
    expect(media.stats.total).toBe(23)
    expect(media.points[0]?.label).toBe('音乐')
  })
})

describe('embed-core media resolution & rendering', () => {
  it('matches items by query, merges personal notes, and renders playable trigger', () => {
    const items = resolveMediaEmbedItems(
      { category: 'music', query: 'Sample Song', note: 'Great melody' },
      fixtureCatalog,
    )
    expect(items).toHaveLength(1)
    expect(items[0]?.note).toBe('Great melody')
    const html = renderMediaCollectionHtml(items, { category: 'music' })
    expect(html).toContain('data-music-play-id="music:sample-1"')
    expect(html).toContain('Great melody')
  })

  it('renders inline APlayer for playable music and podcast items with audioUrl', () => {
    const audioCatalog = [
      {
        ...fixtureCatalog[0]!,
        audioUrl: 'https://example.com/song.m4a',
        notionPageId: 'sample-1',
      },
      {
        id: 'podcast:ep-1',
        category: 'podcast' as const,
        source: 'podcast',
        title: 'Sample Episode',
        subtitle: 'Sample Show',
        date: '2026-06-01',
        playable: true,
        audioUrl: 'https://example.com/episode.m4a',
        notionPageId: 'ep-1',
      },
    ]
    const musicHtml = renderMediaCollectionHtml([audioCatalog[0]!], { category: 'music' })
    expect(musicHtml).toContain('data-sb-aplayer')
    expect(musicHtml).toContain('https://example.com/song.m4a')

    const podcastHtml = renderMediaCollectionHtml([audioCatalog[1]!], { category: 'podcast' })
    expect(podcastHtml).toContain('data-sb-aplayer')
    expect(podcastHtml).toContain('https://example.com/episode.m4a')

    const cardModeHtml = renderMediaCollectionHtml([audioCatalog[0]!], {
      category: 'music',
      player: 'card',
    })
    expect(cardModeHtml).not.toContain('data-sb-aplayer')
    expect(cardModeHtml).toContain('data-music-play-id="music:sample-1"')
  })

  it('places watched status on the cover and uses source icons for movies', () => {
    const html = renderMediaCollectionHtml([fixtureCatalog[3]!], { category: 'movie' })
    expect(html).toContain('sb-media-card__cover-status')
    expect(html).not.toContain('sb-media-card__badge--movie')
    expect(html).toContain('sb-media-card__link-icon i-simple-icons-douban')
    expect(html).toContain('sb-media-card__link-icon--notion')
  })

  it('transforms heatmap, chart, and media fences in remarkEmbeds', () => {
    const tree = {
      type: 'root',
      children: [
        { type: 'code', lang: 'heatmap', value: 'metric: reading\nyear: 2026\ncontrols: true' },
        {
          type: 'code',
          lang: 'chart',
          value:
            'type: area\ndataset: weight\nstart: 2026-01-01\nend: 2026-06-30\nstats: false\nfooter: false',
        },
        { type: 'code', lang: 'book', value: 'title: Manual Book\nauthor: Author Name' },
        {
          type: 'code',
          lang: 'podcast',
          value: 'title: Demo Cast\nshow: Demo Show\naudio: https://example.com/cast.mp3',
        },
      ],
    }
    remarkEmbeds()(tree)
    expect(tree.children[0]?.type).toBe('html')
    expect(tree.children[0]?.value).toContain('data-sb-embed="heatmap"')
    expect(tree.children[1]?.value).toContain('data-sb-embed="chart"')
    expect(tree.children[1]?.value).toContain('"from":"2026-01-01"')
    expect(tree.children[1]?.value).toContain('"to":"2026-06-30"')
    expect(tree.children[1]?.value).toContain('"showStats":false')
    expect(tree.children[1]?.value).toContain('"showFooter":false')
    expect(tree.children[2]?.value).toContain('Manual Book')
    expect(tree.children[3]?.value).toContain('data-sb-embed="aplayer"')
    expect(tree.children[3]?.value).toContain('data-sb-aplayer')
  })
})
