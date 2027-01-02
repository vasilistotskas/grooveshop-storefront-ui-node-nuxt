---
paths:
  - ".env.example"
  - "nuxt.config.ts"
---

# Environment variables

Loads when you touch `.env.example` or `nuxt.config.ts`. It says what reads each main variable. The rules for all
variables are in `AGENTS.md`, "Environment": none names a store, and no `NUXT_PUBLIC_*` value carries a store's
data.

Copy `.env.example` to `.env`.

## Required

The server refuses to start without these (`server/plugins/startup-validation.ts`). The URLs must be absolute
http(s).

| Variable | What it is |
|---|---|
| `NUXT_API_BASE_URL` | Django's API (`.env.example`: `http://localhost:8000/api/v1`) |
| `NUXT_DJANGO_URL` | Django's base URL |
| `NUXT_AGENT_GATEWAY_URL` | The agent gateway's in-cluster URL, server only. The page editor's assistant routes (`server/api/builder/assistant.post.ts`, `assistant/plan.post.ts`) call it with the store's own `Host`, and the dev proxy for `/chat` uses it |
| `NUXT_APP_SECRET` | Nuxt's root secret, 32 characters or more. The shopper session (cookie `nuxt-auth-session`) and the builder's staff session are sealed with keys derived from it |

## Caching and Redis

| Variable | What it is |
|---|---|
| `NUXT_CACHE_BASE` | `redis` or `memory` |
| `NUXT_CACHE_MEMORY_MAX_MB` | The memory cache's budget, in memory mode or while a pod waits for Redis. Default 128 |
| `NUXT_REDIS_HOST`, `_PORT`, `_PASSWORD`, `_DB` | Redis. The database defaults to 3 |
| `NUXT_REDIS_TTL` | Storage lifetime in seconds. Default `CACHE_STORAGE_TTL_SECONDS` (24 h, `shared/constants/prerender.ts`), also the lifetime of every `swr` route rule |
| `NUXT_CACHE_PURGE_TOKEN` | Shared secret with Django. See below |

`NUXT_CACHE_PURGE_TOKEN` does two things:

- `/api/admin/cache/purge` accepts only calls that carry it. Django's cache admin sends it. Left empty, the route
  refuses every request.
- The storefront sends it to Django as `X-Internal-Token` on every call (`storefrontProofHeaders`), so Django
  can tell this server's calls. Unset, no call proves itself and no server-side Meta event is reported.

## Public variables

| Variable | What it is |
|---|---|
| `NUXT_PUBLIC_BASE_URL` | Platform-neutral storefront URL, used only when no store is resolved |
| `NUXT_PUBLIC_DJANGO_HOST_NAME` | Platform Django host (production `platform.grooveshop.space`). The WebSocket and CSP `connect-src` host when no `apiDomain` is known |
| `NUXT_PUBLIC_DJANGO_URL` | Fallback for the CMS image allowlist and the `.well-known` OAuth metadata when there is no `apiDomain` |
| `NUXT_PUBLIC_MEDIA_STREAM_ORIGIN`, `_PATH` | The media service |
| `NUXT_PUBLIC_STATIC_ORIGIN` | Static files, served by Django |
| `NUXT_PUBLIC_MAPS_TILE_JSON_URL` | TileJSON of the basemap. See below |
| `NUXT_PUBLIC_GOOGLE_GSI_ENABLE` | `true` turns on Google One Tap |

- With a store resolved, browser-facing uses take `TenantConfig.apiDomain` instead of the platform values.
- `NUXT_PUBLIC_DJANGO_HOST_NAME` is never an `X-Forwarded-Host`. Every Django call names its store.
- The basemap is a public, keyless Protomaps extract on `maps.grooveshop.space`
  (`grooveshop-infrastructure/docs/maps.md`), shared by every store. The checkout locker map and the
  store-location section read it (`app/utils/basemap.ts`, `app/composables/useMapLibre.ts`), and CSP
  `connect-src` allows its origin. The glyphs are served from `public/maps/fonts`. Left empty, no map renders
  and an error is logged.

## Sign-in and SEO

- `NUXT_OAUTH_GOOGLE_*` and `NUXT_OAUTH_FACEBOOK_*` are the two providers the storefront signs in itself
  (`server/routes/auth/`). They are read from `process.env` at request time, so no build holds them.
- Only these two can be used: allauth takes a provider's token only with the `provider_token` flow, and GitHub
  and Discord offer only the redirect flow (`usableSocialProviders`, `shared/utils/socialProviders.ts`).
- `NUXT_SITE_URL`, `_NAME`, `_DESCRIPTION`, `_DEFAULT_LOCALE`: the SEO site config.
