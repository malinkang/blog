# Deployment

## Cloudflare Worker

The site is an Astro build in `apps/web`, served by the Cloudflare Worker
`malinkang-blog` from `apps/web/dist`. `apps/web/wrangler.jsonc` defines the Worker,
static-assets binding and public variables.

- Custom domain: `https://malinkang.com` (zone route `malinkang.com/*`).
- Worker preview: `https://malinkang-blog.linkang-ma4769.workers.dev`.
- Worker variables: `NOTION_DATA_SOURCE_MUSIC`.
- Worker secrets: `NOTION_TOKEN_MUSIC`, `NOTION_TOKEN_PODCAST`.

The Worker serves `/api/notion/media/:pageId?source=music|podcast` (and keeps
`/api/notion/music/:pageId` for compatibility), which fetches fresh audio, lyrics or transcript
URLs from Notion at playback time. Cover images, lyrics/transcript files and the diary snapshot
are checked in under `apps/web/public/notion-diary/` and `data/notion-diary.json`.

## GitHub Actions

| Workflow                | When                        | Does                                                       |
| ----------------------- | --------------------------- | ---------------------------------------------------------- |
| `deploy-cloudflare.yml` | push to `main`, manual      | installs, builds the site and runs `wrangler deploy`       |
| `sync-notion-douban.yml` | daily 03:00 Asia/Shanghai  | syncs Douban, commits changes, redeploys                  |
| `sync-notion-weread.yml` | daily 03:00 Asia/Shanghai  | syncs WeRead, commits changes, redeploys                  |
| `sync-notion-music.yml` | daily 03:00 Asia/Shanghai   | syncs Music, commits changes, redeploys                   |
| `sync-notion-podcast.yml` | daily 03:00 Asia/Shanghai | syncs Podcast, commits changes, redeploys                 |
| `verify.yml`            | push to `main`, PRs, manual | verifies the Astro build from the checked-in data          |

GitHub repository configuration:

- Variables: `CLOUDFLARE_ACCOUNT_ID`
- Secrets: `CLOUDFLARE_API_TOKEN`, `NOTION_TOKEN_DOUBAN`, `NOTION_TOKEN_MUSIC`,
  `NOTION_TOKEN_WEREAD`, `NOTION_TOKEN_PODCAST`

`CLOUDFLARE_API_TOKEN` is a long-lived API Token with Workers Scripts Write permission. It is
passed directly to `wrangler deploy` and `wrangler secret put` by the workflow. The Worker already
exists and its custom-domain route is configured in Cloudflare, so route and account-settings
permissions are not required.

The build uses `HYOBAN_DATA_ROOT=$GITHUB_WORKSPACE/data` and
`SKIP_PAGE_OG_IMAGES=1` so it reads the checked-in records without the upstream API.

## Manual commands

```bash
pnpm run build
cd apps/web && pnpm exec wrangler deploy
```

To sync one source locally:

```bash
pnpm notion:sync -- --services=douban
pnpm notion:sync -- --services=weread
pnpm notion:sync -- --services=music
pnpm notion:sync -- --services=podcast
```
