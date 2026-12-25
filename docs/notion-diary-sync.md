# Notion diary sync

The workflow syncs Douban, WeRead and the separate Music Notion sources from
`config/notion-sources.json` into `data/notion-diary.json`. The media page shows 电影、音乐 and
读书. The same records also appear in the diary feed, where Douban entries use the media card
and music entries use the inline APlayer.

Run locally with:

```sh
pnpm notion:sync
```

The script skips a source when its token is absent, keeps the previous snapshot when no source
could be queried, and caches Notion-hosted cover files under `apps/web/public/notion-diary/covers/`.
Cover and lyric downloads use a bounded concurrency queue, retry transient failures, and fall
back to the remote URL instead of blocking the snapshot. Music pages are imported only when both
an audio file and a lyric file are present; the lyric file stays in
`apps/web/public/notion-diary/music-lyrics/` as `.lrc`, while audio stays remote. The snapshot keeps the
Notion page ID so the site worker can use its `NOTION_TOKEN_MUSIC` secret to refresh the current
audio URL when playback starts or a resource returns an error. Meting remains a fallback only
when a page has no usable Notion audio or lyrics.
Douban records use their explicit media type/category property to separate 电视剧 and 电影,
with the configured database category as a fallback. Television entries stay out of the media
page while remaining available in the diary snapshot. Reading entries keep their Douban,
WeRead and Notion links separately so both platform icons can link to the matching source.

## GitHub Actions secrets

Use one of these token layouts:

- `NOTION_SERVICE_TOKENS_JSON` as a JSON object keyed by source ID, such as `{"toggl":"secret_..."}`.
- `NOTION_TOKEN_MAIN` for all main-workspace sources and `NOTION_TOKEN_WEREAD` for WeRead.
- Per-source overrides such as `NOTION_TOKEN_DOUBAN`, `NOTION_TOKEN_KEEP`, or `NOTION_TOKEN_SPOTIFY`.

The workflow is `.github/workflows/sync-notion-diary.yml`. It runs daily at 03:00 China Standard
Time for `douban`, `weread` and `music`, and can also be started manually with an optional
comma-separated `services` list.

Music records stay in the same diary stream as other synced records. Each record keeps its
cover and synchronized LRC lyrics, uses an inline APlayer instance, and advances to the next
music record when playback ends.
