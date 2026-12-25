# Deployment

## Cloudflare Worker

The site is an Astro build in `apps/web`, served by the Cloudflare Worker
`malinkang-blog` from `apps/web/dist`. `apps/web/wrangler.jsonc` defines the Worker,
static-assets binding and public variables.

- Custom domain: `https://malinkang.com` (zone route `malinkang.com/*`).
- Worker preview: `https://malinkang-blog.linkang-ma4769.workers.dev`.
- Worker variables: `NOTION_DATA_SOURCE_MUSIC`.
- Worker secrets: `NOTION_TOKEN_MUSIC`.

The Worker serves `/api/notion/music/:pageId`, which fetches fresh audio and lyrics URLs
from Notion at playback time. Cover images, lyrics files and the diary snapshot are
checked in under `apps/web/public/notion-diary/` and `data/notion-diary.json`.

## GitHub Actions

| Workflow                | When                        | Does                                                       |
| ----------------------- | --------------------------- | ---------------------------------------------------------- |
| `deploy-cloudflare.yml` | push to `main`, manual      | installs, builds the site and runs `wrangler deploy`       |
| `sync-notion-diary.yml` | daily 03:00 Asia/Shanghai   | syncs Douban, WeRead and music, commits changes, redeploys |
| `verify.yml`            | push to `main`, PRs, manual | verifies the Astro build from the checked-in data          |

GitHub repository configuration:

- Variables: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_CLIENT_ID`
- Secrets: `CLOUDFLARE_OAUTH_REFRESH_TOKEN` (or a scoped `CLOUDFLARE_API_TOKEN`),
  `NOTION_TOKEN_DOUBAN`, `NOTION_TOKEN_MUSIC`, `NOTION_TOKEN_WEREAD`

`scripts/cloudflare-token.mjs` prefers `CLOUDFLARE_API_TOKEN` when present and otherwise
exchanges the Wrangler OAuth refresh token for a short-lived access token for that run.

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
```
