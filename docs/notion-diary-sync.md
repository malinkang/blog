# Notion diary sync

The workflows sync Douban, WeRead, Music and Podcast Notion sources from
`config/notion-sources.json` into `data/notion-diary.json`. The media page shows 电影、音乐、读书 and
播客. The same records also appear in the diary feed, where Douban entries use the media card and
music/podcast entries use the shared global APlayer.

Run locally with:

```sh
pnpm notion:sync
```

The script always performs a full sync. It skips a source when its token is absent, keeps the
previous snapshot when no source could be queried, and caches Notion-hosted cover files under
`apps/web/public/notion-diary/covers/`. Cover, lyric and transcript downloads use a bounded
concurrency queue, retry transient failures, and fall back to the remote URL instead of blocking
the snapshot. Music pages are imported only when both an audio file and a lyric file are present;
lyrics stay in `apps/web/public/notion-diary/music-lyrics/` as `.lrc`, while audio stays remote.
Podcast episodes keep their audio URL and cache the Notion `逐字稿` transcript as `.lrc` under
`apps/web/public/notion-diary/podcast-transcripts/`; the shared APlayer displays it in the lyric
area. The snapshot keeps the Notion page ID so the site worker can use `NOTION_TOKEN_MUSIC` or
`NOTION_TOKEN_PODCAST` to refresh the current audio URL when playback starts or a resource returns
an error. Meting remains a fallback only when a music page has no usable Notion audio or lyrics.
Douban records use their explicit media type/category property to separate 电视剧 and 电影,
with the configured database category as a fallback. Television entries stay out of the media
page while remaining available in the diary snapshot. Reading entries keep their Douban,
WeRead and Notion links separately so both platform icons can link to the matching source.

## Local notes and podcast detail pages

After a diary sync, export the checked-in records and the Notion media snapshot into local,
browser-readable files:

```sh
NOTION_SNAPSHOT_PATH=/tmp/notion-media-snapshot.json \
NOTION_WEREAD_NOTES_PATH=/path/to/weread-notes.json \
node scripts/export-notion-media-details.mjs
```

The exporter writes podcast detail files under
`apps/web/public/notion-diary/podcast-details/`, the index at
`apps/web/public/notion-diary/podcast-details-index.json`, and the WeRead export at
`apps/web/public/notion-diary/weread-notes.json`. The site exposes the searchable notes page at
`/notion-diary/weread-notes/` and local podcast detail pages at
`/notion-diary/podcast/<notion-page-id>/`. Audio remains remote, while covers, transcripts,
shownotes, generated Markmap outlines and note text stay in the repository snapshot.

## GitHub Actions secrets

Use one of these token layouts:

- `NOTION_SERVICE_TOKENS_JSON` as a JSON object keyed by source ID, such as `{"toggl":"secret_..."}`.
- `NOTION_TOKEN_MAIN` for all main-workspace sources and `NOTION_TOKEN_WEREAD` for WeRead.
- Per-source overrides such as `NOTION_TOKEN_DOUBAN`, `NOTION_TOKEN_KEEP`, or `NOTION_TOKEN_SPOTIFY`.

The sync is split into four independently triggerable workflows:

- `.github/workflows/sync-notion-douban.yml`
- `.github/workflows/sync-notion-weread.yml`
- `.github/workflows/sync-notion-music.yml`
- `.github/workflows/sync-notion-podcast.yml`

Each runs daily at 03:00 China Standard Time and can be dispatched manually. They call the shared
`.github/workflows/sync-notion-source.yml` workflow with their own token secret. Because the four
workflows can finish concurrently, `scripts/commit-notion-sync.sh` always merges the freshly
generated source entries into the latest `origin/main` snapshot, commits, and retries the push on
a race instead of overwriting another source's changes.

Music and podcast records share the same global APlayer UI but load independent playlists, so
starting a song never mixes podcast episodes into the music queue and vice versa. Each music
record keeps its cover and synced LRC lyrics, each podcast keeps its episode cover, audio, and
cached transcript, and playback advances to the next item in the active playlist.
