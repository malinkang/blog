# Malinkang

The source of [malinkang.com](https://malinkang.com): a personal site built with Astro
and plain CSS, with posts, a diary, a calendar and map of trips, media from Notion, and
search over them. Health has separate yearly views at `/health/sleep/`,
`/health/workout/` and `/health/weight/`, populated by `pnpm notion:health`.

```
.
├─ apps/web/               the Astro site (@hyoban/web; its DESIGN.md describes how it looks)
├─ data/                   the car's records, and a local copy of the API's (docs/data.md)
├─ apps/api/               Cloudflare Worker serving the records from D1 (@hyoban/api)
├─ apps/android/           Here, the Android app that reads and writes Moments, and its start on the Mac (Gradle)
├─ apps/apple/             Here on the Mac in SwiftUI, and HereKit for iPhone and iPad to come (Swift)
├─ packages/data-spec/     the Zod schemas every side shares (@hyoban/data-spec)
├─ packages/trip-map/      the map page and trip player (@hyoban/trip-map)
├─ packages/drawer/        the calendar's and map's drawers (@hyoban/drawer)
├─ packages/design-tokens/ the app's design tokens, springs and icons
├─ scripts/                data, asset and media scripts, run as `vp run <name>`
└─ docs/                   data.md, assets.md and deploy.md
```

## How it fits together

```
Android app ──POST /v2/changes──▶ API Worker (D1 + R2) ──deploy hook──▶ site build
                                       │   ▲                                 │
                         data:export   │   │ data:push / data:import         ▼
                                       ▼   │                          hyoban.cc (static)
                                     data/ (local copy, out of git)
```

- The **API** (`apps/api`) keeps records (entries and collections), places, routes and the
  car's statistics in D1. Photos and videos are in the `blog-images` R2 bucket, served from
  `https://image.hyoban.cc`. Every request needs a token.
- The **site** is static and builds from the checked-in data in `data/` plus the Notion
  diary snapshot in `data/notion-diary.json`.
- **`data/`** keeps the trip, entry and Notion diary data needed by the static build.

## Forking

See [FORKING.md](FORKING.md). Everything about who owns the site and where it lives is in
`site.config.json`.

## Development

A pnpm workspace driven by [Vite+](https://viteplus.dev) (`vp`); see AGENTS.md.

```sh
vp install
vp run dev          # the site, from the API with MOMENTS_API_TOKEN in .env, else made-up records
vp check            # format, lint and type check, packages and API included
vp test
vp run build        # the static site into apps/web/dist/
```

`.env` (see `.env.example`) may hold:

| Variable              | Used for                                                              |
| --------------------- | --------------------------------------------------------------------- |
| `VITE_MAPBOX_TOKEN`   | the map page's Mapbox tiles                                           |
| `MAPBOX_STATIC_TOKEN` | the map pages' placeholders, if `VITE_MAPBOX_TOKEN` is URL-restricted |
| `MOMENTS_API_TOKEN`   | building the site from the API, `data:export` and `data:push`         |
| `CI`                  | if set, the build draws every Moment's share card (slow)              |

Scripts that upload to R2 use Wrangler's login or `CLOUDFLARE_API_TOKEN`.
`media:generate` needs `TMDB_API_TOKEN` or `TMDB_API_KEY`.

`notion:sync` can import selected Notion databases into `data/notion-diary.json`.
For a small Douban movie preview, use `NOTION_TOKEN_DOUBAN=... pnpm notion:sync -- --services=douban --database=movie --limit=5`.
Movie records render as timeline cards with cached covers, status badges and ratings.

Other parts have their own guides:

- API, run locally: [apps/api](apps/api/README.md).
- Android app, built with its own `./gradlew`: [apps/android](apps/android/README.md).
- Native Mac app and HereKit: [apps/apple](apps/apple/README.md), built with
  `apps/apple/scripts/mac-app.sh` and checked with `swift test`.

## Deployment

GitHub Actions builds the site from `main` and deploys it to the Cloudflare Worker
`malinkang-blog`; the custom domain is `https://malinkang.com`. A scheduled workflow syncs
Douban, WeRead and music data from Notion and triggers a fresh deployment when data
changes. See [docs/deploy.md](docs/deploy.md).

## Thanks

The 3D car's speed mode (`apps/web/src/car-model-speed.ts`) follows
[GameMCU](https://gamemcu.com)'s [Xiaomi SU7 showroom](https://gamemcu.com/su7/): its
tunnel of streaks, reflections, glossy floor and camera. It appears in the year review and
the 20,000 km post, where a line credits it.
