import type { NotionDiaryEntry } from '@/data/notion-diary'

/** The page's tabs and their URL values. */
export const mediaCategories = [
  { label: '电影', value: 'movie' },
  { label: '电视剧', value: 'tv' },
  { label: '音乐', value: 'music' },
  { label: '读书', value: 'reading' },
  { label: '播客', value: 'podcast' },
] as const

export type MediaCategory = (typeof mediaCategories)[number]['value']

export const DEFAULT_MEDIA_CATEGORY: MediaCategory = 'movie'

/** /media/ or /media/<category>/. */
export function getMediaCategoryPath(category: MediaCategory) {
  return category === DEFAULT_MEDIA_CATEGORY ? '/media/' : `/media/${category}/`
}

/** Maps a synchronized Notion entry to one of the media page categories. */
export function getNotionMediaCategory(entry: NotionDiaryEntry): MediaCategory | undefined {
  if (entry.type === 'reading-log' || entry.source === 'toggl' || entry.source === 'health')
    return undefined
  if (entry.source === 'podcast' || entry.type === 'podcast' || entry.card?.category === '播客') {
    return 'podcast'
  }

  if (entry.source === 'music' || entry.type === 'music' || entry.card?.category === '音乐') {
    return 'music'
  }

  if (
    entry.type === 'reading' ||
    entry.card?.category === '读书' ||
    entry.card?.category === '阅读'
  ) {
    return 'reading'
  }

  const labels = [entry.card?.category, ...entry.tags]
    .filter(Boolean)
    .map((label) => label!.toLowerCase())
  if (
    labels.some(
      (label) =>
        label.includes('电视剧') || label.includes('剧集') || label === 'tv' || label === 'series',
    )
  )
    return 'tv'
  if (entry.card?.category === '电影') return 'movie'

  return undefined
}
