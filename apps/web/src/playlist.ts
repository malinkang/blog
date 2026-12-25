import { readNotionDiary } from '@/data/notion-diary'
import { notionPlaybackUrl } from '@/notion-playback'

export type GlobalPlaylistSource = 'music' | 'podcast'

export type GlobalPlaylistTrack = {
  index: number
  id: string
  source: 'music' | 'podcast'
  name: string
  artist: string
  url: string
  cover: string
  lrc: string
  notionPageId: string
}

export function getGlobalPlaylistTracks(source: GlobalPlaylistSource = 'music'): GlobalPlaylistTrack[] {
  const allEntries = readNotionDiary()
  const byDate = (first: (typeof allEntries)[number], second: (typeof allEntries)[number]) => {
    const dateOrder = second.date.localeCompare(first.date)
    return dateOrder || second.timestamp.localeCompare(first.timestamp)
  }
  const sourceEntries = allEntries
    .filter((entry) =>
      source === 'podcast'
        ? entry.source === 'podcast' || entry.type === 'podcast'
        : entry.source === 'music' || entry.type === 'music',
    )
    .sort(byDate)

  return sourceEntries.flatMap((entry, index) => {
    const track = entry.audio?.tracks?.[0]
    if (!track?.url) return []
    const isPodcast = source === 'podcast'
    const notionPageId =
      track.notionPageId || entry.notionPageId || entry.id.split(':').slice(1).join(':')
    return [{
      index,
      id: entry.id,
      source: isPodcast ? 'podcast' : 'music',
      name: track.name || entry.title,
      artist: track.artist || (isPodcast ? '播客' : '未知艺术家'),
      url: notionPlaybackUrl(track.url, notionPageId),
      cover: track.cover || entry.card?.cover || (isPodcast ? '/site/podcast-cover.svg' : ''),
      lrc: track.lrc || '',
      notionPageId,
    }]
  })
}
