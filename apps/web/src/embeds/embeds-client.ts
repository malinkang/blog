import {
  buildChartSeries,
  buildHeatmapGrid,
  escapeHtml,
  formatNumber,
  isIsoDate,
  normalizeHeatmapSource,
  parseIsoDateUtc,
  renderMediaCollectionHtml,
  resolveDateRange,
  resolveMediaEmbedItems,
  type ChartConfig,
  type ChartSeriesResult,
  type EmbedMediaItem,
  type HeatmapConfig,
  type InlineAPlayerTrack,
  type MediaEmbedConfig,
  type ResolvedDateRange,
} from '@/embeds/embed-core'
import { isNotionPlaybackUrl } from '@/notion-playback'
import { bindAudioTimestampSeeking } from '@/audio-timestamps'

const jsonCache = new Map<string, Promise<unknown>>()

function fetchJsonCached(url: string): Promise<unknown> {
  let pending = jsonCache.get(url)
  if (!pending) {
    pending = fetch(url).then((response) => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} (${url})`)
      }
      return response.json() as Promise<unknown>
    })
    jsonCache.set(url, pending)
    pending.catch(() => {
      jsonCache.delete(url)
    })
  }
  return pending
}

const COLOR_MAP: Record<string, { stroke: string; fill: string; muted: string }> = {
  shire: { stroke: '#625D99', fill: '#8B85C4', muted: '#ECEAF4' },
  github: { stroke: '#2DA44E', fill: '#40C463', muted: '#E6F6EA' },
  spring: { stroke: '#3F7F68', fill: '#8DC3AC', muted: '#E8F3EE' },
  summer: { stroke: '#A15467', fill: '#DDA3AE', muted: '#F8EAED' },
  autumn: { stroke: '#9B6B24', fill: '#D4AE72', muted: '#F6EFE1' },
  winter: { stroke: '#5D5A8C', fill: '#A9A6CF', muted: '#ECEAF4' },
  amber: { stroke: '#B4690E', fill: '#E5A84B', muted: '#F9F0DF' },
  blue: { stroke: '#2F6FB6', fill: '#6FA3DC', muted: '#E8F1FA' },
}

const DONUT_PALETTE = [
  '#625D99',
  '#3F7F68',
  '#C98A3A',
  '#B96578',
  '#4E7FB8',
  '#8B85C4',
  '#68A691',
  '#D4AE72',
]

const WEEKDAY_CN = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function formatWeekday(isoDate: string): string {
  const date = parseIsoDateUtc(isoDate)
  if (!date) return ''
  return WEEKDAY_CN[date.getUTCDay()] ?? ''
}

function resolveChartColors(color?: string) {
  if (!color) return COLOR_MAP.shire!
  if (COLOR_MAP[color]) return COLOR_MAP[color]!
  if (/^#[0-9a-fA-F]{3,8}$/.test(color)) {
    return { stroke: color, fill: color, muted: '#ECEAF4' }
  }
  return COLOR_MAP.shire!
}

function getTooltipElement(): HTMLDivElement {
  let el = document.querySelector<HTMLDivElement>('.sb-embed-tooltip')
  if (!el) {
    el = document.createElement('div')
    el.className = 'sb-embed-tooltip'
    el.setAttribute('role', 'tooltip')
    el.hidden = true
    document.body.append(el)
  }
  return el
}

function showTooltip(html: string, anchorRect: DOMRect) {
  const tip = getTooltipElement()
  tip.innerHTML = html
  tip.hidden = false
  tip.style.left = '0px'
  tip.style.top = '0px'
  const tipRect = tip.getBoundingClientRect()
  const margin = 10
  let left = anchorRect.left + anchorRect.width / 2 - tipRect.width / 2
  left = Math.max(margin, Math.min(window.innerWidth - tipRect.width - margin, left))
  let top = anchorRect.top - tipRect.height - 10
  if (top < margin) {
    top = anchorRect.bottom + 10
  }
  tip.style.left = `${Math.round(left)}px`
  tip.style.top = `${Math.round(top)}px`
}

function hideTooltip() {
  const tip = document.querySelector<HTMLDivElement>('.sb-embed-tooltip')
  if (tip) tip.hidden = true
}

function readConfig<T>(root: HTMLElement): T {
  const script = root.querySelector<HTMLScriptElement>('script.sb-embed__config')
  if (!script?.textContent) return {} as T
  try {
    return JSON.parse(script.textContent) as T
  } catch {
    return {} as T
  }
}

function buildRangeToolbarHtml(
  years: number[],
  activeRange: ResolvedDateRange,
  initialRange: ResolvedDateRange,
): string {
  const topYears = years.slice(0, 4)
  const presets: Array<{ key: string; label: string; from?: string; to?: string; range?: string }> =
    [
      ...topYears.map((year) => ({
        key: String(year),
        label: `${year}`,
        from: `${year}-01-01`,
        to: `${year}-12-31`,
      })),
      { key: '365d', label: '近一年', range: '365d' },
      { key: '90d', label: '近90天', range: '90d' },
      { key: '30d', label: '近30天', range: '30d' },
    ]

  const presetButtons = presets
    .map((preset) => {
      const isActive = activeRange.presetKey === preset.key
      const attrs = preset.range
        ? `data-preset-range="${escapeHtml(preset.range)}"`
        : `data-preset-from="${escapeHtml(preset.from ?? '')}" data-preset-to="${escapeHtml(preset.to ?? '')}" data-preset-key="${escapeHtml(preset.key)}"`
      return `<button type="button" class="sb-embed__pill${isActive ? ' is-active' : ''}" ${attrs}>${escapeHtml(preset.label)}</button>`
    })
    .join('')

  const isModified = activeRange.from !== initialRange.from || activeRange.to !== initialRange.to

  return `<div class="sb-embed__toolbar">
    <div class="sb-embed__presets" role="group" aria-label="快捷时间范围">${presetButtons}</div>
    <div class="sb-embed__date-picker">
      <label class="sb-embed__date-field">
        <span class="sr-only">开始日期</span>
        <input type="date" class="sb-embed__date-input" data-range-from value="${escapeHtml(activeRange.from)}" />
      </label>
      <span class="sb-embed__date-sep">至</span>
      <label class="sb-embed__date-field">
        <span class="sr-only">结束日期</span>
        <input type="date" class="sb-embed__date-input" data-range-to value="${escapeHtml(activeRange.to)}" />
      </label>
      ${isModified ? `<button type="button" class="sb-embed__reset" data-range-reset>重置</button>` : ''}
    </div>
  </div>`
}

function bindRangeToolbar(
  container: HTMLElement,
  bounds: { min?: string | undefined; max?: string | undefined },
  initialRange: ResolvedDateRange,
  onRangeChange: (nextRange: ResolvedDateRange) => void,
) {
  container
    .querySelectorAll<HTMLButtonElement>('[data-preset-range], [data-preset-from]')
    .forEach((button) => {
      button.addEventListener('click', () => {
        const presetRange = button.dataset.presetRange
        if (presetRange) {
          onRangeChange(resolveDateRange({ range: presetRange }, bounds))
          return
        }
        const from = button.dataset.presetFrom
        const to = button.dataset.presetTo
        const key = button.dataset.presetKey
        if (from && to) {
          const yearMatch = /^\d{4}$/.exec(key ?? '')
          onRangeChange(
            yearMatch
              ? resolveDateRange({ year: key }, bounds)
              : resolveDateRange({ from, to }, bounds),
          )
        }
      })
    })

  const fromInput = container.querySelector<HTMLInputElement>('[data-range-from]')
  const toInput = container.querySelector<HTMLInputElement>('[data-range-to]')
  const applyInputs = () => {
    const from = fromInput?.value
    const to = toInput?.value
    if (isIsoDate(from) && isIsoDate(to)) {
      onRangeChange(resolveDateRange({ from, to }, bounds))
    }
  }
  fromInput?.addEventListener('change', applyInputs)
  toInput?.addEventListener('change', applyInputs)

  const resetBtn = container.querySelector<HTMLButtonElement>('[data-range-reset]')
  resetBtn?.addEventListener('click', () => {
    onRangeChange(initialRange)
  })
}

async function mountHeatmap(root: HTMLElement, signal: AbortSignal) {
  const config = readConfig<HeatmapConfig>(root)
  const mount = root.querySelector<HTMLElement>('[data-embed-mount]')
  if (!mount) return

  const src = config.src || '/embeds/activity.json'
  let raw: unknown
  try {
    raw = await fetchJsonCached(src)
  } catch (error) {
    mount.innerHTML = `<div class="sb-embed__empty">热力图数据加载失败：${escapeHtml(error instanceof Error ? error.message : String(error))}</div>`
    return
  }
  if (signal.aborted) return

  const normalized = normalizeHeatmapSource(raw, config)
  const bounds = { min: normalized.minDate, max: normalized.maxDate }
  const initialRange = resolveDateRange(config, bounds)
  let currentRange = initialRange

  const render = () => {
    const grid = buildHeatmapGrid(normalized.values, currentRange, config.weekStart ?? 'sun')
    const { metricMeta } = normalized
    const title = config.title || `${metricMeta.label}热力图`
    const subtitle = config.subtitle || metricMeta.description || ''

    const cellSize = 11
    const cellGap = 3
    const step = cellSize + cellGap
    const leftPad = 28
    const topPad = 20
    const rightPad = 14
    const bottomPad = 4
    const svgWidth = Math.max(220, leftPad + grid.weekCount * step + rightPad)
    const svgHeight = topPad + 7 * step + bottomPad

    const weekdayLabels =
      grid.weekStart === 'mon'
        ? [
            { row: 0, text: '一' },
            { row: 2, text: '三' },
            { row: 4, text: '五' },
          ]
        : [
            { row: 1, text: '一' },
            { row: 3, text: '三' },
            { row: 5, text: '五' },
          ]

    const monthsSvg = grid.months
      .map(
        (month) =>
          `<text class="sb-hm__month" x="${leftPad + month.weekIndex * step}" y="12">${escapeHtml(month.label)}</text>`,
      )
      .join('')

    const weekdaysSvg = weekdayLabels
      .map(
        (item) =>
          `<text class="sb-hm__weekday" x="${leftPad - 7}" y="${topPad + item.row * step + 9}" text-anchor="end">${item.text}</text>`,
      )
      .join('')

    const cellsSvg = grid.cells
      .map((cell) => {
        const x = leftPad + cell.weekIndex * step
        const y = topPad + cell.dayOfWeek * step
        const formattedVal =
          cell.value > 0
            ? `${formatNumber(cell.value, metricMeta.decimals)} ${metricMeta.unit}`
            : '无记录'
        const cls = cell.inRange ? `sb-hm__cell is-l${cell.level}` : 'sb-hm__cell is-outside'
        const aria = `${cell.date} ${formatWeekday(cell.date)}：${formattedVal}`
        return `<rect class="${cls}" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="2.5" ry="2.5" data-date="${cell.date}" data-value="${cell.value}" data-in-range="${cell.inRange ? '1' : '0'}" tabindex="${cell.inRange ? '0' : '-1'}" role="gridcell" aria-label="${escapeHtml(aria)}" />`
      })
      .join('')

    const minimal = Boolean(config.minimal)
    const showHeader = config.showHeader ?? true
    const showRange = config.showRange ?? true
    const showStats = config.showStats ?? !minimal
    const showFooter = config.showFooter ?? !minimal
    const showLegend = config.showLegend ?? true
    const showControls = Boolean(config.controls)
    const statsHtml = showStats
      ? `<div class="sb-embed__stats">
          <div class="sb-embed__stat">
            <span class="sb-embed__stat-label">区间总计</span>
            <strong class="sb-embed__stat-value">${escapeHtml(formatNumber(grid.stats.total, metricMeta.decimals))} <small>${escapeHtml(metricMeta.unit)}</small></strong>
          </div>
          <div class="sb-embed__stat">
            <span class="sb-embed__stat-label">活跃天数</span>
            <strong class="sb-embed__stat-value">${grid.stats.activeDays} <small>/ ${grid.stats.totalDays} 天</small></strong>
          </div>
          <div class="sb-embed__stat">
            <span class="sb-embed__stat-label">最长连续</span>
            <strong class="sb-embed__stat-value">${grid.stats.maxStreak} <small>天</small></strong>
          </div>
          <div class="sb-embed__stat">
            <span class="sb-embed__stat-label">单日峰值</span>
            <strong class="sb-embed__stat-value">${escapeHtml(formatNumber(grid.stats.maxValue, metricMeta.decimals))} <small>${escapeHtml(metricMeta.unit)}</small></strong>
          </div>
        </div>`
      : ''

    const toolbarHtml = showControls
      ? buildRangeToolbarHtml(normalized.years, currentRange, initialRange)
      : ''

    const legendHtml = showLegend
      ? `<div class="sb-hm__legend" aria-label="图例：颜色越深数值越高">
          <span>少</span>
          <i class="sb-hm__swatch is-l0"></i>
          <i class="sb-hm__swatch is-l1"></i>
          <i class="sb-hm__swatch is-l2"></i>
          <i class="sb-hm__swatch is-l3"></i>
          <i class="sb-hm__swatch is-l4"></i>
          <span>多</span>
        </div>`
      : ''

    const headHtml = showHeader
      ? `<div class="sb-embed__head">
        <div class="sb-embed__title-group">
          <span class="sb-embed__title">${escapeHtml(title)}</span>
          ${subtitle ? `<span class="sb-embed__subtitle">${escapeHtml(subtitle)}</span>` : ''}
        </div>
        ${showRange ? `<span class="sb-embed__range-pill">${escapeHtml(currentRange.label)}</span>` : ''}
      </div>`
      : ''

    const footRangeHtml = showRange
      ? `<span class="sb-embed__foot-range">${escapeHtml(grid.from)} — ${escapeHtml(grid.to)}${showControls ? ' · 可拖拽格子划选子区间' : ''}</span>`
      : ''

    const footHtml =
      showFooter && (footRangeHtml || legendHtml)
        ? `<div class="sb-embed__foot">
        ${footRangeHtml}
        ${legendHtml}
      </div>`
        : ''

    mount.innerHTML = `
      ${headHtml}
      ${toolbarHtml}
      ${statsHtml}
      <div class="sb-hm__brush-bar" data-brush-bar hidden></div>
      <div class="sb-hm__scroll">
        <svg class="sb-hm__svg${grid.weekCount <= 54 ? ' is-fit' : ''}" viewBox="0 0 ${svgWidth} ${svgHeight}" width="${svgWidth}" height="${svgHeight}" role="grid" aria-label="${escapeHtml(title)}">
          ${monthsSvg}
          ${weekdaysSvg}
          <g class="sb-hm__cells">${cellsSvg}</g>
        </svg>
      </div>
      ${footHtml}
    `

    if (showControls) {
      bindRangeToolbar(mount, bounds, initialRange, (next) => {
        currentRange = next
        hideTooltip()
        render()
      })
    }

    const svg = mount.querySelector<SVGSVGElement>('.sb-hm__svg')
    if (!svg) return

    const showCellTip = (rect: SVGRectElement) => {
      if (rect.dataset.inRange !== '1') return
      const date = rect.dataset.date ?? ''
      const val = Number(rect.dataset.value ?? 0)
      const entry = normalized.values.get(date)
      const valueText =
        val > 0
          ? `<strong>${escapeHtml(formatNumber(val, metricMeta.decimals))} ${escapeHtml(metricMeta.unit)}</strong>`
          : `<span class="is-muted">无记录</span>`
      const notesHtml = entry?.notes?.length
        ? `<ul class="sb-embed-tooltip__notes">${entry.notes
            .slice(0, 3)
            .map((note) => `<li>${escapeHtml(note)}</li>`)
            .join('')}</ul>`
        : ''
      showTooltip(
        `<div class="sb-embed-tooltip__date">${escapeHtml(date)} ${escapeHtml(formatWeekday(date))}</div>
         <div class="sb-embed-tooltip__value">${escapeHtml(metricMeta.label)} · ${valueText}</div>
         ${notesHtml}`,
        rect.getBoundingClientRect(),
      )
    }

    svg.addEventListener('pointerover', (event) => {
      const cell = (event.target as Element).closest<SVGRectElement>(
        '.sb-hm__cell[data-in-range="1"]',
      )
      if (cell) showCellTip(cell)
    })
    svg.addEventListener('focusin', (event) => {
      const cell = (event.target as Element).closest<SVGRectElement>(
        '.sb-hm__cell[data-in-range="1"]',
      )
      if (cell) showCellTip(cell)
    })
    svg.addEventListener('pointerleave', hideTooltip)
    svg.addEventListener('focusout', hideTooltip)

    if (config.controls) {
      const brushBar = mount.querySelector<HTMLElement>('[data-brush-bar]')
      let dragStart: string | null = null
      let dragEnd: string | null = null
      let isDragging = false

      const updateBrushHighlight = () => {
        const rects = svg.querySelectorAll<SVGRectElement>('.sb-hm__cell[data-in-range="1"]')
        if (!dragStart || !dragEnd) {
          rects.forEach((rect) => rect.classList.remove('is-selected'))
          if (brushBar) brushBar.hidden = true
          return
        }
        const [start, end] = dragStart <= dragEnd ? [dragStart, dragEnd] : [dragEnd, dragStart]
        let sum = 0
        let active = 0
        let totalCount = 0
        rects.forEach((rect) => {
          const d = rect.dataset.date ?? ''
          const inside = d >= start && d <= end
          rect.classList.toggle('is-selected', inside)
          if (inside) {
            totalCount += 1
            const v = Number(rect.dataset.value ?? 0)
            if (v > 0) {
              sum += v
              active += 1
            }
          }
        })
        if (brushBar) {
          brushBar.hidden = false
          brushBar.innerHTML = `
            <span>已划区间 <strong>${escapeHtml(start)} 至 ${escapeHtml(end)}</strong>（${totalCount} 天）· 累计 <strong>${escapeHtml(formatNumber(sum, metricMeta.decimals))} ${escapeHtml(metricMeta.unit)}</strong> · 活跃 ${active} 天</span>
            <span class="sb-hm__brush-actions">
              <button type="button" class="sb-embed__pill is-active" data-brush-zoom>仅看此区间</button>
              <button type="button" class="sb-embed__reset" data-brush-clear>清除</button>
            </span>
          `
          brushBar.querySelector('[data-brush-zoom]')?.addEventListener('click', () => {
            currentRange = resolveDateRange({ from: start, to: end }, bounds)
            hideTooltip()
            render()
          })
          brushBar.querySelector('[data-brush-clear]')?.addEventListener('click', () => {
            dragStart = null
            dragEnd = null
            updateBrushHighlight()
          })
        }
      }

      svg.addEventListener('pointerdown', (event) => {
        const cell = (event.target as Element).closest<SVGRectElement>(
          '.sb-hm__cell[data-in-range="1"]',
        )
        if (!cell?.dataset.date) return
        isDragging = true
        dragStart = cell.dataset.date
        dragEnd = cell.dataset.date
        updateBrushHighlight()
      })
      svg.addEventListener('pointermove', (event) => {
        if (!isDragging) return
        const cell = (event.target as Element).closest<SVGRectElement>(
          '.sb-hm__cell[data-in-range="1"]',
        )
        if (cell?.dataset.date && cell.dataset.date !== dragEnd) {
          dragEnd = cell.dataset.date
          updateBrushHighlight()
        }
      })
      const finishDrag = () => {
        isDragging = false
      }
      window.addEventListener('pointerup', finishDrag, { signal })
    }
  }

  render()
  root.classList.add('is-ready')
}

function computeNiceTicks(minVal: number, maxVal: number, count = 4): number[] {
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return [0, 1]
  if (minVal === maxVal) {
    if (maxVal === 0) return [0, 1, 2]
    return [0, maxVal]
  }
  const span = maxVal - minVal
  const roughStep = span / count
  const magnitude = 10 ** Math.floor(Math.log10(roughStep))
  const residual = roughStep / magnitude
  const niceFactor = residual <= 1.5 ? 1 : residual <= 3 ? 2 : residual <= 7 ? 5 : 10
  const step = niceFactor * magnitude
  const niceMin = Math.floor(minVal / step) * step
  const niceMax = Math.ceil(maxVal / step) * step
  const ticks: number[] = []
  for (let current = niceMin; current <= niceMax + step * 0.1; current += step) {
    ticks.push(Math.round(current * 1000) / 1000)
  }
  return ticks
}

function renderCartesianSvg(
  series: ChartSeriesResult,
  config: ChartConfig,
  uniqueId: string,
): string {
  const width = 640
  const height = Math.max(180, Math.min(360, config.height ?? 230))
  const padLeft = 44
  const padRight = 16
  const padTop = 18
  const padBottom = 30
  const plotW = width - padLeft - padRight
  const plotH = height - padTop - padBottom
  const colors = resolveChartColors(config.color)
  const points = series.points

  if (points.length === 0) {
    return `<div class="sb-embed__empty">该时间区间暂无数据。</div>`
  }

  const values = points.map((point) => point.value)
  const rawMax = Math.max(...values, 0)
  const rawMin =
    series.type === 'line' || series.type === 'area'
      ? Math.min(...values) > 0 && Math.min(...values) > rawMax * 0.55
        ? Math.floor(Math.min(...values) * 0.96)
        : 0
      : 0
  const ticks = computeNiceTicks(rawMin, rawMax === rawMin ? rawMax + 1 : rawMax, 4)
  const yMin = ticks[0] ?? 0
  const yMax = ticks[ticks.length - 1] ?? 1
  const ySpan = Math.max(0.0001, yMax - yMin)
  const yOf = (val: number) => padTop + plotH - ((val - yMin) / ySpan) * plotH

  const gridSvg = ticks
    .map((tick) => {
      const y = yOf(tick)
      return `<g class="sb-chart__grid">
        <line x1="${padLeft}" y1="${y.toFixed(1)}" x2="${width - padRight}" y2="${y.toFixed(1)}" />
        <text x="${padLeft - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">${escapeHtml(formatNumber(tick, series.decimals))}</text>
      </g>`
    })
    .join('')

  const maxLabels = 8
  const labelStride = Math.max(1, Math.ceil(points.length / maxLabels))
  const shouldShowXLabel = (index: number) => {
    if (index === 0 || index === points.length - 1) return true
    if (index % labelStride !== 0) return false
    return points.length - 1 - index >= Math.ceil(labelStride * 0.6)
  }

  let marksSvg = ''
  let xLabelsSvg = ''

  if (series.type === 'bar') {
    const slotW = plotW / points.length
    const barW = Math.max(4, Math.min(34, slotW * 0.62))
    const baseY = yOf(yMin)
    marksSvg = points
      .map((point, index) => {
        const cx = padLeft + slotW * index + slotW / 2
        const x = cx - barW / 2
        const y = yOf(point.value)
        const barH = Math.max(point.value > 0 ? 2 : 0, baseY - y)
        return `<rect class="sb-chart__bar" x="${x.toFixed(1)}" y="${(baseY - barH).toFixed(1)}" width="${barW.toFixed(1)}" height="${barH.toFixed(1)}" rx="3" fill="${colors.fill}" data-chart-idx="${index}" tabindex="0" />`
      })
      .join('')
    xLabelsSvg = points
      .map((point, index) => {
        if (!shouldShowXLabel(index)) return ''
        const cx = padLeft + slotW * index + slotW / 2
        return `<text class="sb-chart__xlabel" x="${cx.toFixed(1)}" y="${height - 8}" text-anchor="middle">${escapeHtml(point.shortLabel)}</text>`
      })
      .join('')
  } else {
    const stepX = points.length > 1 ? plotW / (points.length - 1) : 0
    const coords = points.map((point, index) => ({
      x: points.length > 1 ? padLeft + stepX * index : padLeft + plotW / 2,
      y: yOf(point.value),
      point,
      index,
    }))
    const linePath = coords
      .map((coord, idx) => `${idx === 0 ? 'M' : 'L'}${coord.x.toFixed(1)},${coord.y.toFixed(1)}`)
      .join(' ')
    const areaPath =
      series.type === 'area' && coords.length > 1
        ? `${linePath} L${coords[coords.length - 1]!.x.toFixed(1)},${yOf(yMin).toFixed(1)} L${coords[0]!.x.toFixed(1)},${yOf(yMin).toFixed(1)} Z`
        : ''
    const gradId = `sb-chart-grad-${uniqueId}`
    const defs =
      series.type === 'area'
        ? `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${colors.fill}" stop-opacity="0.34" /><stop offset="100%" stop-color="${colors.fill}" stop-opacity="0.02" /></linearGradient></defs>`
        : ''
    const dotsSvg = coords
      .map(
        (coord) =>
          `<g class="sb-chart__hit" data-chart-idx="${coord.index}" tabindex="0">
            <circle class="sb-chart__dot" cx="${coord.x.toFixed(1)}" cy="${coord.y.toFixed(1)}" r="${coords.length > 24 ? 3 : 4}" fill="${colors.stroke}" />
            <circle class="sb-chart__dot-hit" cx="${coord.x.toFixed(1)}" cy="${coord.y.toFixed(1)}" r="12" fill="transparent" />
          </g>`,
      )
      .join('')
    marksSvg = `${defs}${areaPath ? `<path class="sb-chart__area" d="${areaPath}" fill="url(#${gradId})" />` : ''}<path class="sb-chart__line" d="${linePath}" fill="none" stroke="${colors.stroke}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />${dotsSvg}`
    xLabelsSvg = coords
      .map((coord) => {
        if (!shouldShowXLabel(coord.index)) return ''
        return `<text class="sb-chart__xlabel" x="${coord.x.toFixed(1)}" y="${height - 8}" text-anchor="middle">${escapeHtml(coord.point.shortLabel)}</text>`
      })
      .join('')
  }

  return `<svg class="sb-chart__svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(series.title)}">
    ${gridSvg}
    ${marksSvg}
    ${xLabelsSvg}
  </svg>`
}

function renderHorizontalBarsHtml(series: ChartSeriesResult, config: ChartConfig): string {
  if (series.points.length === 0) {
    return `<div class="sb-embed__empty">该时间区间暂无分类数据。</div>`
  }
  const colors = resolveChartColors(config.color)
  const maxVal = Math.max(...series.points.map((point) => point.value), 0.0001)
  const total = Math.max(series.stats.total, 0.0001)

  return `<div class="sb-hbar">
    ${series.points
      .map((point, index) => {
        const widthPct = Math.max(3, Math.round((point.value / maxVal) * 1000) / 10)
        const sharePct = Math.round((point.value / total) * 1000) / 10
        return `<div class="sb-hbar__row" data-chart-idx="${index}" tabindex="0">
          <div class="sb-hbar__meta">
            <span class="sb-hbar__label">${escapeHtml(point.label)}</span>
            <span class="sb-hbar__value"><strong>${escapeHtml(formatNumber(point.value, series.decimals))}</strong> ${escapeHtml(series.unit)} <small>${sharePct}%</small></span>
          </div>
          <div class="sb-hbar__track">
            <div class="sb-hbar__fill" style="width:${widthPct}%;background:${colors.fill}"></div>
          </div>
        </div>`
      })
      .join('')}
  </div>`
}

function renderDonutHtml(series: ChartSeriesResult): string {
  if (series.points.length === 0) {
    return `<div class="sb-embed__empty">该时间区间暂无分类数据。</div>`
  }
  const total = Math.max(series.stats.total, 0.0001)
  const size = 188
  const cx = size / 2
  const cy = size / 2
  const radius = 66
  const circumference = 2 * Math.PI * radius
  let accumulated = 0

  const arcs = series.points
    .map((point, index) => {
      const fraction = point.value / total
      const dash = fraction * circumference
      const offset = -accumulated * circumference
      accumulated += fraction
      const color = DONUT_PALETTE[index % DONUT_PALETTE.length]!
      return `<circle class="sb-donut__arc" cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${color}" stroke-width="22" stroke-dasharray="${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" data-chart-idx="${index}" tabindex="0" />`
    })
    .join('')

  const legend = series.points
    .map((point, index) => {
      const color = DONUT_PALETTE[index % DONUT_PALETTE.length]!
      const pct = Math.round((point.value / total) * 1000) / 10
      return `<div class="sb-donut__legend-row" data-chart-idx="${index}" tabindex="0">
        <span class="sb-donut__swatch" style="background:${color}"></span>
        <span class="sb-donut__name">${escapeHtml(point.label)}</span>
        <span class="sb-donut__val">${escapeHtml(formatNumber(point.value, series.decimals))} ${escapeHtml(series.unit)}</span>
        <span class="sb-donut__pct">${pct}%</span>
      </div>`
    })
    .join('')

  return `<div class="sb-donut">
    <div class="sb-donut__ring">
      <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${escapeHtml(series.title)}">
        <g transform="rotate(-90 ${cx} ${cy})">${arcs}</g>
      </svg>
      <div class="sb-donut__center">
        <strong>${escapeHtml(formatNumber(series.stats.total, series.decimals))}</strong>
        <span>${escapeHtml(series.unit || '总计')}</span>
      </div>
    </div>
    <div class="sb-donut__legend">${legend}</div>
  </div>`
}

let chartCounter = 0

async function mountChart(root: HTMLElement, signal: AbortSignal) {
  const config = readConfig<ChartConfig>(root)
  const mount = root.querySelector<HTMLElement>('[data-embed-mount]')
  if (!mount) return

  const src = config.src || '/embeds/charts.json'
  let raw: unknown
  try {
    raw = await fetchJsonCached(src)
  } catch (error) {
    mount.innerHTML = `<div class="sb-embed__empty">图表数据加载失败：${escapeHtml(error instanceof Error ? error.message : String(error))}</div>`
    return
  }
  if (signal.aborted) return

  const yearsFromRaw =
    raw && typeof raw === 'object' && Array.isArray((raw as { years?: unknown[] }).years)
      ? (raw as { years: unknown[] }).years.filter((y): y is number => Number.isInteger(y))
      : [2026, 2025, 2024]

  const initialSeries = buildChartSeries(raw, config)
  const initialRange: ResolvedDateRange = {
    from: initialSeries.from,
    to: initialSeries.to,
    label: initialSeries.rangeLabel,
    presetKey: config.year ? String(config.year) : (config.range ?? initialSeries.from.slice(0, 4)),
  }
  const bounds = { min: `${Math.min(...yearsFromRaw, 2020)}-01-01`, max: initialSeries.to }
  let activeRange = initialRange
  const uniqueId = String(++chartCounter)

  const render = () => {
    const effectiveConfig: ChartConfig =
      activeRange === initialRange
        ? config
        : {
            ...config,
            year: undefined,
            range: undefined,
            from: activeRange.from,
            to: activeRange.to,
          }
    const series = buildChartSeries(raw, effectiveConfig)
    const isAvgMode = series.aggregate === 'avg' || series.type === 'line' || series.type === 'area'

    const primaryStatLabel = isAvgMode ? '区间均值' : '区间总计'
    const primaryStatVal = isAvgMode ? series.stats.average : series.stats.total
    const deltaText =
      series.stats.delta !== null
        ? `${series.stats.delta >= 0 ? '+' : ''}${formatNumber(series.stats.delta, series.decimals)}`
        : '—'

    const minimal = Boolean(config.minimal)
    const showHeader = config.showHeader ?? true
    const showRange = config.showRange ?? true
    const showStats = config.showStats ?? !minimal
    const showFooter = config.showFooter ?? !minimal
    const showControls = Boolean(config.controls)

    const statsHtml = showStats
      ? `<div class="sb-embed__stats">
          <div class="sb-embed__stat">
            <span class="sb-embed__stat-label">${primaryStatLabel}</span>
            <strong class="sb-embed__stat-value">${escapeHtml(formatNumber(primaryStatVal, series.decimals))} <small>${escapeHtml(series.unit)}</small></strong>
          </div>
          <div class="sb-embed__stat">
            <span class="sb-embed__stat-label">区间峰值</span>
            <strong class="sb-embed__stat-value">${escapeHtml(formatNumber(series.stats.max, series.decimals))} <small>${escapeHtml(series.unit)}</small></strong>
          </div>
          <div class="sb-embed__stat">
            <span class="sb-embed__stat-label">${series.stats.peakLabel ? '最高节点' : '区间变化'}</span>
            <strong class="sb-embed__stat-value">${escapeHtml(series.stats.peakLabel ?? deltaText)}</strong>
          </div>
        </div>`
      : ''

    const toolbarHtml = showControls
      ? buildRangeToolbarHtml(yearsFromRaw, activeRange, initialRange)
      : ''

    const bodyHtml =
      series.type === 'hbar'
        ? renderHorizontalBarsHtml(series, config)
        : series.type === 'donut'
          ? renderDonutHtml(series)
          : renderCartesianSvg(series, config, uniqueId)

    const headHtml = showHeader
      ? `<div class="sb-embed__head">
        <div class="sb-embed__title-group">
          <span class="sb-embed__title">${escapeHtml(series.title)}</span>
          ${config.subtitle ? `<span class="sb-embed__subtitle">${escapeHtml(config.subtitle)}</span>` : ''}
        </div>
        ${showRange ? `<span class="sb-embed__range-pill">${escapeHtml(activeRange.label)}</span>` : ''}
      </div>`
      : ''

    const footHtml = showFooter
      ? `<div class="sb-embed__foot">
        ${showRange ? `<span class="sb-embed__foot-range">${escapeHtml(series.from)} — ${escapeHtml(series.to)}</span>` : '<span></span>'}
        <span class="sb-embed__foot-meta">数据源：JSON</span>
      </div>`
      : ''

    mount.innerHTML = `
      ${headHtml}
      ${toolbarHtml}
      ${statsHtml}
      <div class="sb-chart__canvas">${bodyHtml}</div>
      ${footHtml}
    `

    if (showControls) {
      bindRangeToolbar(mount, bounds, initialRange, (next) => {
        activeRange = next
        hideTooltip()
        render()
      })
    }

    const showPointTip = (target: Element) => {
      const idxAttr = target.getAttribute('data-chart-idx')
      if (idxAttr === null) return
      const point = series.points[Number(idxAttr)]
      if (!point) return
      const share =
        (series.type === 'donut' || series.type === 'hbar') && series.stats.total > 0
          ? ` · 占比 ${Math.round((point.value / series.stats.total) * 1000) / 10}%`
          : ''
      showTooltip(
        `<div class="sb-embed-tooltip__date">${escapeHtml(point.label)}</div>
         <div class="sb-embed-tooltip__value"><strong>${escapeHtml(formatNumber(point.value, series.decimals))} ${escapeHtml(series.unit)}</strong>${escapeHtml(share)}</div>`,
        target.getBoundingClientRect(),
      )
    }

    const canvas = mount.querySelector<HTMLElement>('.sb-chart__canvas')
    if (canvas) {
      canvas.addEventListener('pointerover', (event) => {
        const el = (event.target as Element).closest('[data-chart-idx]')
        if (el) showPointTip(el)
      })
      canvas.addEventListener('focusin', (event) => {
        const el = (event.target as Element).closest('[data-chart-idx]')
        if (el) showPointTip(el)
      })
      canvas.addEventListener('pointerleave', hideTooltip)
      canvas.addEventListener('focusout', hideTooltip)
    }
  }

  render()
  root.classList.add('is-ready')
}

type APlayerInstance = {
  container?: HTMLElement
  play: () => void
  pause: () => void
  destroy: () => void
  audio?: HTMLAudioElement
  on: (event: string, callback: (...args: unknown[]) => void) => void
  list: {
    switch: (index: number) => void
    index?: number
    audios?: Array<Record<string, unknown>>
  }
  options?: { audio?: Array<Record<string, unknown>> }
  events?: { trigger?: (event: string, payload?: unknown) => void }
}

type APlayerConstructor = new (options: Record<string, unknown>) => APlayerInstance

type RuntimeTrack = InlineAPlayerTrack & {
  fallbackUrl?: string
  resolvedAt?: number
  fallbackAttempted?: boolean
  refreshAttempted?: boolean
}

const APLAYER_CSS = 'https://cdn.jsdelivr.net/npm/aplayer@1.10.1/dist/APlayer.min.css'
const APLAYER_SCRIPT = 'https://cdn.jsdelivr.net/npm/aplayer@1.10.1/dist/APlayer.min.js'
const TRACK_RESOLUTION_TTL = 45 * 60 * 1000
const activeInlineAPlayers = new Set<APlayerInstance>()

function ensureAPlayerStyles() {
  if (document.querySelector(`link[href="${APLAYER_CSS}"]`)) return
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = APLAYER_CSS
  document.head.appendChild(link)
}

function loadAPlayerConstructor(): Promise<APlayerConstructor> {
  const win = window as unknown as {
    APlayer?: APlayerConstructor
    __shirebookMusicPlayerPromise?: Promise<APlayerConstructor>
  }
  if (win.APlayer) return Promise.resolve(win.APlayer)
  if (win.__shirebookMusicPlayerPromise) return win.__shirebookMusicPlayerPromise

  win.__shirebookMusicPlayerPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = APLAYER_SCRIPT
    script.async = true
    script.onload = () => {
      if (win.APlayer) resolve(win.APlayer)
      else reject(new Error('APlayer 加载后未找到构造函数'))
    }
    script.onerror = () => reject(new Error('APlayer 脚本加载失败'))
    document.head.appendChild(script)
  })
  return win.__shirebookMusicPlayerPromise
}

function pauseOtherPlayers(current: APlayerInstance) {
  for (const player of activeInlineAPlayers) {
    if (player !== current && player.audio && !player.audio.paused) {
      player.pause()
    }
  }
  const globalRoot = document.querySelector<
    HTMLElement & { __shirebookAPlayer?: { pause: () => void; audio?: HTMLAudioElement } }
  >('[data-global-music-player]')
  if (globalRoot?.__shirebookAPlayer?.audio && !globalRoot.__shirebookAPlayer.audio.paused) {
    globalRoot.__shirebookAPlayer.pause()
  }
  const fallback = globalRoot?.querySelector<HTMLAudioElement>('.global-music-player__fallback')
  if (fallback && !fallback.paused) fallback.pause()
}

async function refreshInlineTrack(track: RuntimeTrack, force = false): Promise<RuntimeTrack> {
  if (!track.notionPageId) return track
  if (!force) {
    if (isNotionPlaybackUrl(track.url)) return track
    if (track.resolvedAt && Date.now() - track.resolvedAt < TRACK_RESOLUTION_TTL) return track
    if (!track.url.startsWith('https://prod-files-secure.s3.us-west-2.amazonaws.com/')) return track
  }

  try {
    const response = await fetch(
      `/api/notion/media/${encodeURIComponent(track.notionPageId)}?source=${track.source}`,
      { cache: force ? 'reload' : 'default' },
    )
    if (!response.ok) return track
    const fresh = (await response.json()) as {
      url?: string
      fallbackUrl?: string
      cover?: string
      lrc?: string
    }
    if (!fresh.url) return track
    const nextCover = track.cover || fresh.cover
    const nextLrc = track.lrc || fresh.lrc
    return {
      ...track,
      url: fresh.url,
      ...(fresh.fallbackUrl ? { fallbackUrl: fresh.fallbackUrl } : {}),
      ...(nextCover ? { cover: nextCover } : {}),
      ...(nextLrc ? { lrc: nextLrc } : {}),
      resolvedAt: Date.now(),
      fallbackAttempted: false,
    }
  } catch {
    return track
  }
}

function updateInlineAPlayerAudio(player: APlayerInstance, index: number, track: RuntimeTrack) {
  const audio = {
    name: track.name,
    artist: track.artist,
    url: track.url,
    cover: track.cover || '',
    ...(track.lrc ? { lrc: track.lrc } : {}),
  }
  if (player.list.audios?.[index]) {
    player.list.audios[index] = { ...player.list.audios[index], ...audio }
  }
  if (player.options?.audio?.[index]) {
    player.options.audio[index] = { ...player.options.audio[index], ...audio }
  }
}

async function mountInlineAPlayers(
  container: HTMLElement,
  signal: AbortSignal,
  localInstances: APlayerInstance[],
) {
  const hosts = [...container.querySelectorAll<HTMLElement>('[data-sb-aplayer]:not(.is-mounted)')]
  if (!hosts.length) return

  ensureAPlayerStyles()
  let APlayerCtor: APlayerConstructor | undefined
  try {
    APlayerCtor = await loadAPlayerConstructor()
  } catch {
    APlayerCtor = undefined
  }
  if (signal.aborted) return

  for (const host of hosts) {
    host.classList.add('is-mounted')
    const script = host.querySelector<HTMLScriptElement>('script.sb-aplayer__tracks')
    const mount = host.querySelector<HTMLElement>('[data-aplayer-mount]')
    if (!script?.textContent || !mount) continue

    let tracks: RuntimeTrack[] = []
    try {
      const parsed: unknown = JSON.parse(script.textContent)
      if (Array.isArray(parsed)) tracks = parsed as RuntimeTrack[]
    } catch {
      continue
    }
    if (!tracks.length) continue

    if (!APlayerCtor) {
      const first = tracks[0]
      if (first) {
        mount.innerHTML = `<div class="sb-aplayer-fallback">
          <div class="sb-aplayer-fallback__meta"><strong>${escapeHtml(first.name)}</strong><span>${escapeHtml(first.artist)}</span></div>
          <audio controls preload="none" src="${escapeHtml(first.url)}"></audio>
        </div>`
      }
      continue
    }

    const isCompact = host.dataset.compact === '1'
    const hasLyrics = !isCompact && tracks.some((track) => Boolean(track.lrc))
    const audioList = tracks.map((track) => ({
      name: track.name,
      artist: track.artist,
      url: track.url,
      cover: track.cover || (track.source === 'podcast' ? '/site/podcast-cover.svg' : ''),
      ...(hasLyrics
        ? {
            lrc:
              track.lrc ||
              (track.source === 'podcast'
                ? '/notion-diary/empty-podcast.lrc'
                : '/notion-diary/empty.lrc'),
          }
        : {}),
    }))

    const player = new APlayerCtor({
      container: mount,
      fixed: false,
      mini: false,
      autoplay: false,
      theme: '#584e90',
      loop: 'none',
      order: 'list',
      preload: 'none',
      volume: 0.85,
      mutex: true,
      listFolded: tracks.length <= 1,
      listMaxHeight: '220px',
      lrcType: hasLyrics ? 3 : 0,
      audio: audioList,
    })
    bindAudioTimestampSeeking(player)

    activeInlineAPlayers.add(player)
    localInstances.push(player)

    player.on('play', () => {
      pauseOtherPlayers(player)
      const idx = Number(player.list.index ?? 0)
      const current = tracks[idx]
      if (
        current?.notionPageId &&
        !isNotionPlaybackUrl(current.url) &&
        current.url.startsWith('https://prod-files-secure.s3.us-west-2.amazonaws.com/') &&
        !current.resolvedAt
      ) {
        void refreshInlineTrack(current, false).then((updated) => {
          if (signal.aborted || updated.url === current.url) return
          tracks[idx] = updated
          updateInlineAPlayerAudio(player, idx, updated)
          if (Number(player.list.index ?? 0) === idx) {
            player.list.switch(idx)
            player.play()
          }
        })
      }
    })

    player.on('error', () => {
      const idx = Number(player.list.index ?? 0)
      const current = tracks[idx]
      if (!current) return
      if (
        current.fallbackUrl &&
        !current.fallbackAttempted &&
        current.fallbackUrl !== current.url
      ) {
        const fallbackTrack: RuntimeTrack = {
          ...current,
          url: current.fallbackUrl,
          fallbackAttempted: true,
        }
        tracks[idx] = fallbackTrack
        updateInlineAPlayerAudio(player, idx, fallbackTrack)
        player.events?.trigger?.('listswitch', { index: idx })
        player.list.switch(idx)
        player.play()
        return
      }
      if (!current.notionPageId || current.refreshAttempted) return
      current.refreshAttempted = true
      void refreshInlineTrack(current, true).then((updated) => {
        if (signal.aborted) return
        const nextTrack =
          updated.url !== current.url
            ? updated
            : updated.fallbackUrl && updated.fallbackUrl !== current.url
              ? { ...updated, url: updated.fallbackUrl, fallbackAttempted: true }
              : null
        if (!nextTrack) return
        tracks[idx] = nextTrack
        updateInlineAPlayerAudio(player, idx, nextTrack)
        if (Number(player.list.index ?? 0) === idx) {
          player.events?.trigger?.('listswitch', { index: idx })
          player.list.switch(idx)
          player.play()
        }
      })
    })
  }
}

async function mountDynamicMedia(
  root: HTMLElement,
  signal: AbortSignal,
  localInstances: APlayerInstance[],
) {
  const config = readConfig<MediaEmbedConfig>(root)
  const mount = root.querySelector<HTMLElement>('[data-embed-mount]')
  if (!mount) return

  const src = config.src || '/embeds/media/all.json'
  let raw: unknown
  try {
    raw = await fetchJsonCached(src)
  } catch (error) {
    mount.innerHTML = `<div class="sb-embed__empty">媒体 JSON 加载失败：${escapeHtml(error instanceof Error ? error.message : String(error))}</div>`
    return
  }
  if (signal.aborted) return

  const catalog: EmbedMediaItem[] = Array.isArray(raw)
    ? (raw as EmbedMediaItem[])
    : raw && typeof raw === 'object' && Array.isArray((raw as { items?: unknown[] }).items)
      ? (raw as { items: EmbedMediaItem[] }).items
      : []

  const resolved = resolveMediaEmbedItems(config, catalog)
  mount.innerHTML = renderMediaCollectionHtml(resolved, config)
  await mountInlineAPlayers(mount, signal, localInstances)
  root.classList.add('is-ready')
}

export function mountEmbeds(targets: NodeListOf<HTMLElement>): () => void {
  const controller = new AbortController()
  const localAPlayers: APlayerInstance[] = []
  for (const root of targets) {
    root.classList.add('is-mounted')
    const kind = root.dataset.sbEmbed
    if (kind === 'heatmap') {
      void mountHeatmap(root, controller.signal)
    } else if (kind === 'chart') {
      void mountChart(root, controller.signal)
    } else if (kind === 'media') {
      void mountDynamicMedia(root, controller.signal, localAPlayers)
    } else if (kind === 'aplayer') {
      void mountInlineAPlayers(root, controller.signal, localAPlayers).then(() => {
        if (!controller.signal.aborted) root.classList.add('is-ready')
      })
    }
  }
  return () => {
    controller.abort()
    hideTooltip()
    for (const player of localAPlayers) {
      activeInlineAPlayers.delete(player)
      try {
        player.destroy()
      } catch {
        // Ignore teardown errors when DOM nodes have already been swapped.
      }
    }
    localAPlayers.length = 0
  }
}
