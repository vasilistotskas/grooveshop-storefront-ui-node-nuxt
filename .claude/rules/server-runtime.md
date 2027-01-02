---
paths:
  - "server/**"
---

# Server runtime: middleware and plugins

Loads when you touch `server/**`. It lists what runs around every request and the contracts those files share.
Logging is in `.claude/rules/logging.md`, calls to Django in `.claude/rules/server-routes.md`, and tenant
resolution in `.claude/rules/multi-tenant.md`.

## Middleware, in run order

Nitro runs `server/middleware/` in file-name order, so the numeric prefix sets the order.

| File | What it does |
|---|---|
| `0.anonymous-session.ts` | Answers nuxt-auth-utils' `/api/_auth/session`: `GET` without a session is `{}` with no cookie, `DELETE` ends the session. Notes when the request began (`.claude/rules/auth.md`) |
| `0.markdown-negotiation.ts` | Serves a page's `.md` variant to a client that sends `Accept: text/markdown` |
| `0.redirects.ts` | 301 from `www.` to the bare host |
| `0.request-id.ts` | Sets `x-request-id` on `/api` responses (`.claude/rules/logging.md`) |
| `0.tenant.ts` | Resolves `event.context.tenant` (`.claude/rules/multi-tenant.md`) |
| `1.ai-ready-gate.ts` | 404 for a direct `/llms.txt` or `.md` request on every store but the platform's. Markdown negotiation still works everywhere |
| `1.customer-accounts.ts` | On a store with accounts off: 404 for account paths, and ends a session on the next page load |
| `1.device-class.ts` | Sets the `x-device-class` request header (`mobile`, `tablet`, `desktop`) from the User-Agent |
| `1.locale.ts` | Sets `event.context.locale` |
| `1.tenant-epoch.ts` | Sets the `x-tenant-epoch` request header |
| `2.evlog-auth.ts` | Adds the signed-in user's id to the request's log event |
| `2.evlog-client.ts` | Adds `client` facts to the log event, nothing without a User-Agent |
| `2.evlog-ingest-rate-limit.ts` | Rate limits browser logs (`POST /api/_evlog/ingest`) per client IP and store |
| `3.csp.ts` | Content-Security-Policy per store, and who may frame a page |
| `4.private-preview-address.ts` | Redirects an encoded spelling of a private page's preview address to the plain one (`.claude/rules/private-pages.md`) |
| `5.tenant-canonical.ts` | 301 of a `GET` or `HEAD` on another domain of the store to its primary one, except under `/api/` |
| `6.indexnow-key.ts` | Serves `/<key>.txt` while `TenantConfig.indexnowKey` is set |
| `6.tenant-favicon.ts` | Serves the store's favicon |
| `7.referral.ts` | Moves `?ref=<code>` into the `referral-code` cookie |

- The headers `x-device-class` and `x-tenant-epoch` are what the cached page rules vary on. Both middleware
  overwrite any value the client sent, so it cannot poison the cache.
- `event.context.locale` is the path prefix of a page request, or the `X-Language` of an `/api` request,
  clamped by `servedLocale` (`shared/i18n/tenantLocales.ts`). It never comes from a cookie, `Accept-Language`
  or `?locale=`. It goes to Django as `X-Language` and into every `tenantCacheKey`.
- Referral: only on a store that rewards an invited friend (`referralTerms`). The first invitation wins, a
  signed-in shopper's is not kept, and a sign-in drops it (`processAllAuthSession`).
- It runs before the page cache and `ref` is in `TRACKING_PARAMS`, so no cached page holds a code.
- Requests that can create an account or prove its address send the code as `X-Referral-Code`
  (`referralHeaders`).
- A refusal of marketing email made during a provider sign-up travels the same way
  (`marketingOptOutHeaders`), on account-creating requests only.

## Plugins

Each file in `server/plugins/` documents itself. These carry contracts that other code relies on.

### Store redirects (`store-redirects.ts`)

A store's redirects (Django's `redirects` app) apply only where the answer would be 404.

- Only `GET` and `HEAD`, and never the app's own paths (`/api/`, `/_nuxt/`, `/_ipx/`, `/__*`).
- A page's 404 is caught in `beforeResponse` and a thrown one in `onError`.
- The map is the cached function `redirectMap`, which Django purges by that name. Renaming it stops edits
  reaching visitors until the TTL runs out.
- The map's key holds the store's redirect epoch, which the purge moves. A read begun before an edit cannot
  store the old map after it.
- A page that could not be read answers 503, never 404, or a redirect would answer for it.
- The answer is `Cache-Control: private, max-age=3600`, without the 404's `etag` and `last-modified`.
- The address is read raw in the `request` hook, because h3 decodes `event.path` and a cached route drops the ad
  tags from it.
- A `.md` address or an old favicon skips the tenant middleware, so the plugin looks its store up. A
  tenant-free path is never redirected.
- A client-side navigation to a 404 asks the server with a `HEAD` (`app/error.vue`) and follows a redirect.
- Tests: `test/e2e/redirects.ts`, `test/browser/goneLinks.spec.ts`. The cases in
  `test/fixtures/redirects/redirect-cases.json` also run in Django.

### Outgoing connections (`http-agent.ts`, `server/utils/djangoAgent.ts`)

| Agent | Used for | Time limit |
|---|---|---|
| Global (`http-agent.ts`) | Calls to other hosts | 15 s to headers, 30 s for the body |
| `pageReadAgent` | `backendFetchFor` reads within `READ_LIMIT_MS` | The fetcher's, per call |
| `djangoAgent` | Its other calls | The fetcher's, per call |
| `uploadAgent` | An upload piped to Django | `WRITE_LIMIT_MS` |

Each pool allows 100 connections with no pipelining and a 30 s keep-alive (`CONNECTION_POOL`). Page reads have
their own pool, so writes that hang hold no connection a page needs.

### Cache failures (`cache-failures.ts`)

A failing cache never decides a request's outcome. Without this plugin, evlog ends the request's event at the
first captured error, so a page that answered 200 during a Redis outage was logged as a 500.

- A storage failure on an entry of any Nitro cache is answered as a miss, or an entry not kept or removed. It
  is a warning (`tag: 'cache'`, with cache and store) once a minute per store and fault. Every other storage
  key still throws to its caller.
- What still reaches `captureError` with the `cache` tag, mostly a stale entry whose refresh threw, is its
  own log line (4xx `warn`, else `error`), kept off the request's event. It names the cache for a cached route
  only.
- Log a line that an outage would repeat with `warnRepeating` or `errorRepeating`
  (`server/utils/repeatedLog.ts`).
- Test: `test/browser/cacheFailure.spec.ts`.

### Render budget (`render-budget.ts`)

A page has `RENDER_BUDGET_MS` from the arrival of its request for all it reads. An `AsyncLocalStorage`
(`server/utils/renderBudget.ts`) carries it to the page's in-process `/api` calls and cached functions.

- After that, an in-process read (`isRead`: a `GET`, or the checkout quote's `POST`) answers 504, and the
  page starts no new Django read. A cached answer still has `CACHED_ANSWER_MS`.
- The page stops waiting, but the read goes on, because visitors share a cached function's call.
- Only a render has a budget. A write is never given up on, and the dev server has no budget.
- The store lookup runs outside it (`outsideRenderBudget`), because every visitor shares it.
- A server read a page awaits without going through `/api` (`requestStoreTheme`) must wrap itself in
  `withinRenderBudget`.
- Test: `test/browser/hangingDjango.spec.ts`, on the production build.

### Edge caching (`edge-cache.ts`, rules in `server/utils/edgeCache.ts`)

Of the pages, Cloudflare may keep only those Nitro served from its page cache. The RSS feeds set the same headers
themselves (`edgeCacheHeaders`).

| Response | Headers |
|---|---|
| A page from Nitro's page cache | `Cloudflare-CDN-Cache-Control`, `Cache-Control: no-cache`, `Cache-Tag: storefront-html,storefront-html-<schema>` |
| Any other HTML or `_payload.json`, an error on `GET` or `HEAD`, the page editor's preview | `private, no-store` |
| An `/api` `GET` or `HEAD` that errs or states no caching of its own | `private, no-store` |
| `/news-sitemap.xml` | Nitro only: `no-cache` for readers, `no-store` for Cloudflare |
| Redirects | Their own |

- The edge needs no cookie rule: it stores only what Nitro already replays to every visitor.
- The edge directive is never `s-maxage`, which turns off Cloudflare's stale-while-revalidate.
- A response with `Set-Cookie` is not cacheable at the edge.
- The tag names are a contract with Django (`src/core/cache/edge.py`), which purges them.
- A private `Cache-Control` on errors matters: without one a browser may keep a 404 or 410 and replay it.
- The headers are set as the response ends, because h3 sends a 304 from inside Nitro's cached handler.

### Degraded renders

A render that fell back to defaults must not be cached.

- `markDegradedRender` sets `event.context.degradedRender`. The triggers are a failed read of the store's
  texts, theme, sections or their data, and a 5xx from any `/api` call (`onFailedCall`, `app/utils/api.ts`).
- The response is `private, no-store`.
- A successful render in the page cache also answers 503 while inside it (`vetoDegradedRender`), so Nitro
  keeps the entry it had. The plugin then restores the status (`DEGRADED_STATUS_HEADER`), also for requests
  that shared the render.
- An error page keeps its own status (`shared/constants/degradedRender.ts`).

### Builder purges during a render (`builder-render-epoch.ts`)

A page-cache render reads its store's builder epoch at start and at the end. It answers
`Cache-Control: no-store`, which Nitro does not store, when the epoch moved or could be read only once. A
purge may have dropped records the render already read. While the storage cannot be read at all, the answer is
left as it is: nothing can store it, and a `no-store` one would be rendered again for each request sharing it.

### Theme and fonts (`tenant-theme.ts`, `tenant-fonts.ts`)

Both come from the theme of the store's current builder release (`requestStoreTheme`,
`server/utils/storeTheme.ts`).

- `tenant-theme.ts` writes `<style id="tenant-theme">` from `themeCss` (`shared/theme/compile.ts`), which
  the editor preview also uses. It writes every token, Nuxt UI's `--ui-primary` and colour scales included,
  over `#nuxt-ui-colors`, which keeps the same platform palettes on server and client, so nothing flashes.
- It writes `theme-color` from `themeColorOf`, which the web manifest's `theme_color` also uses.
- `tenant-fonts.ts` keeps only the font faces of the theme's families.
- The read is `theme` of `GET builder/published`, validated with `zThemeSettings`. It is cached as
  `builderTheme` (5 minutes, no stale serving; keyed by store, language and epoch) and read once per request.
- A release moves the store's epoch, so the cache needs no purge of its own.
- A store with no theme gets `themeDefaultsFor(design)`. A failed read does too and marks the render degraded.
- The page editor (`isBuilderEditorPath`) gets no theme style and no store fonts. It, and a page with no store,
  get `PLATFORM_THEME_COLOR`.
- `render:html` does not run on a page-cache hit, and its hooks may await.
- `test/fixtures/builder/theme-published.json` holds real themes, and `theme-rendered.json` what those stores
  painted without one (`compile.spec.ts`).

### Cache storage (`storage.ts`)

- The cache starts on a bounded memory driver (`NUXT_CACHE_MEMORY_MAX_MB`). With `NUXT_CACHE_BASE=redis` it
  moves to Redis when a probe answers, and probes at most a minute apart until then. Otherwise it stays in memory.
- Redis keys carry the build id, and superseded builds are swept. A deploy cannot serve the last build's HTML.
- Values of 1 KiB or more are stored brotli-compressed with a `br:` marker, invisibly to callers. Shorter ones,
  such as rate-limit counters, are stored plain.
- A Redis that says nothing for `REDIS_SILENCE_LIMIT_MS` is dropped. Commands then fail at once until the
  client reconnects, and pages render uncached (`patches/ioredis*`). An idle connection is left alone.
- Send what must not be lost to a reconnect through `throughReconnect` (`server/utils/cacheStorage.ts`). Only
  send a command that may run twice.
- Tests: `test/unit/server/plugins/storage-silent-redis.spec.ts`.

### Site config (`tenant-site-config.ts`)

Sets the store's `@nuxtjs/seo` site config (url, name, description per locale) in the `site-config:init` hook.
A route middleware would be too late: `nuxt-ai-ready` reads the config before any middleware. On a store that
does not serve its surfaces (`servesAiSurfaces`), their links are removed from the `Link` header.

## Early plugins (`server/early-plugins/`)

They are listed in `nitro.plugins` in `nuxt.config.ts`, so they run before every module's plugin.

- `runtime-config.ts` seeds each request's runtime config from the copy resolved at boot, which saves a
  costly per-request rebuild. Keep it first.
- A request gets its own copy of `public.i18n` and the objects above it, because the `tenant` app plugin sets
  `baseUrl`. The rest is shared and deep-frozen. Before you write another config key per request, copy its path there.
- `client-abort-status.ts` answers 499 on every route for a request the client closed mid-body.

## Startup validation (`startup-validation.ts`)

The server refuses to start without `NUXT_APP_SECRET` (32 characters or more) and absolute http(s) URLs in
`NUXT_API_BASE_URL`, `NUXT_DJANGO_URL` and `NUXT_AGENT_GATEWAY_URL`.
