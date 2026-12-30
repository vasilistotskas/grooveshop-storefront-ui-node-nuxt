---
paths:
  - ".env.example"
  - "nuxt.config.ts"
---

# Environment variables

Loads when working on `.env.example` or `nuxt.config.ts`. The code wins over this page.
The rules that hold for every variable (none names a store, no `NUXT_PUBLIC_*` value
carries a store's data, analytics and pixel ids are each store's own) are in `AGENTS.md`,
"Environment".

Copy `.env.example` to `.env`. Key variables:
- `NUXT_API_BASE_URL` — Django API URL (`.env.example`: `http://localhost:8000/api/v1`). Required: the server refuses to boot without an absolute http(s) URL (`server/plugins/startup-validation.ts`)
- `NUXT_DJANGO_URL` — Django base URL. Required, as `NUXT_API_BASE_URL`
- `NUXT_PUBLIC_BASE_URL` — Platform-neutral storefront URL used only when no tenant is resolved (`.env.example`: `http://localhost:3000`).
- `NUXT_PUBLIC_DJANGO_HOST_NAME` — Platform Django hostname (production: the public-schema host `platform.grooveshop.space`); the WebSocket host when the tenant has no `apiDomain` (`app/plugins/websocket.client.ts`), and the CSP `connect-src` API host when no tenant is resolved (`server/middleware/3.csp.ts`). It is never an `X-Forwarded-Host`: every Django call names its store with `requestTenantHost(event)`, or the `tenantHost` a cached function passes to `backendFetchFor`. With a tenant resolved, every browser-facing use (WebSocket, social-login redirect, CSP, CMS image allowlist) takes `TenantConfig.apiDomain` instead; the social-login redirect and the CMS image allowlist fall back to `NUXT_PUBLIC_DJANGO_URL`, not this.
- `NUXT_PUBLIC_MEDIA_STREAM_ORIGIN` / `NUXT_PUBLIC_MEDIA_STREAM_PATH` — Media processing service
- `NUXT_PUBLIC_STATIC_ORIGIN` — Static file origin (Django)
- `NUXT_PUBLIC_MAPS_TILE_JSON_URL` — TileJSON of the basemap on the platform maps host (`maps.grooveshop.space`, a regional Protomaps extract served by `pmtiles serve`; `grooveshop-infrastructure/docs/maps.md`). Every map reads it (checkout locker map, store-location section: `app/utils/basemap.ts`, `app/composables/useMapLibre.ts`), and the CSP puts its origin in `connect-src`. Public, keyless, CORS `*`, never per-tenant. Empty means no map renders and an error is logged. The glyphs are same-origin (`public/maps/fonts`).
- `NUXT_AGENT_GATEWAY_URL` — the agent gateway's in-cluster base URL (`runtimeConfig.agentGatewayUrl`, server only): the page editor's AI assistant route (`server/api/builder/assistant.post.ts`) and the one that reads a design into a plan (`assistant/plan.post.ts`) call its `POST /builder/assistant` and `/builder/assistant/plan` there with the store's own `Host`; the dev proxy for `/chat` reads the same variable. Required: the server refuses to boot without an absolute http(s) URL
- `NUXT_CACHE_PURGE_TOKEN` — shared secret for the `/api/admin/cache/purge` route (`runtimeConfig.cachePurgeToken`); Django's Cache Management admin sends it to invalidate the Nitro SSR cache. The storefront sends it back as `X-Internal-Token` on every call to Django (`storefrontProofHeaders`), which is how Django tells this server's calls from any other (its Meta events and its feature-gate log); unset, no call proves itself and no server-side Meta event is reported
- `NUXT_CACHE_BASE` — `redis` or `memory`
- `NUXT_REDIS_HOST` / `NUXT_REDIS_PORT` / `NUXT_REDIS_TTL` / `NUXT_REDIS_PASSWORD` / `NUXT_REDIS_DB` — Redis config (`NUXT_REDIS_TTL` defaults to `CACHE_STORAGE_TTL_SECONDS` (24 h) in `shared/constants/prerender.ts`, which is also the storage lifetime of every `swr` route rule)
- `NUXT_APP_SECRET` — Nuxt's root secret (`runtimeConfig.appSecret`, at least 32 characters): the shopper session (nuxt-auth-utils, cookie `nuxt-auth-session`; `server/utils/userSession.ts`) and the builder's staff session are sealed with keys `nuxt/server` derives from it
- `NUXT_OAUTH_GOOGLE_*` / `NUXT_OAUTH_FACEBOOK_*` — the two providers the storefront signs in itself (`server/routes/auth/`), read from `process.env` at request time so no build bakes them into `.output`. They are the only providers a shopper can use: allauth takes a provider's token only for one with the `provider_token` flow, and GitHub and Discord offer only the redirect flow, which Django serves no browser client for (`usableSocialProviders`, `shared/utils/socialProviders.ts`)
- `NUXT_SITE_URL` / `NUXT_SITE_NAME` / `NUXT_SITE_DESCRIPTION` / `NUXT_SITE_DEFAULT_LOCALE` — SEO site config
