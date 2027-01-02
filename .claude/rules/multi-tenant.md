---
paths:
  - "server/**"
  - "app/stores/**"
  - "app/composables/**"
  - "nuxt.config.ts"
  - "app/plugins/tenant.ts"
---

# Multi-tenant requests

Loads when you touch server code, stores, composables, `nuxt.config.ts` or the tenant plugin. It says how a request
finds its store, how to cache per store, how to call Django and how to read the store's config.

## Source files

| File | What it does |
|---|---|
| `server/middleware/0.tenant.ts` | Resolves the store of every request |
| `server/utils/tenant.ts` | Store lookup, in-memory copy, config epochs, `isPlatformTenantConfig` |
| `server/utils/tenantHost.ts` | The store's host: `requestTenantHost` |
| `server/utils/tenantBypass.ts` | Paths that skip resolution |
| `server/utils/cacheKey.ts` | `tenantCacheKey`, `hashedCacheKey`, purge matching |
| `server/utils/backendFetch.ts` | Every call to Django |
| `app/plugins/tenant.ts`, `app/stores/tenant.ts` | The store's config in the app |

## Rules

- Prefix the cache key of every `defineCachedRoute` (`server/utils/cachedRoute.ts`) with
  `tenantCacheKey(event, ...)`. Without it one store's data is served to another from the cache.
- If a cached route is not store-scoped (the same public data for every store), say why in a comment.
- Name the store with `requestTenantHost(event)` wherever the store is identified: resolution, cache keys,
  rate limits, `X-Forwarded-Host`. Never read it from a header yourself.
- Call Django with `useBackendFetch(event)`. There is no global `$fetch` on the server.
- Put no store's hostname, title, logo or token in `runtimeConfig.public`. Every public key is serialized into
  every store's HTML.

```ts
getKey: (event) => tenantCacheKey(event, `my-route:${param}`)
```

## The store's host

`requestTenantHost(event)` returns the request's `Host` header, lower-cased and without a port
(`tenantHostOf`).

- It is never `X-Forwarded-Host`, which the client controls.
- Django matches `TenantDomain` exactly and stores bare hostnames. A raw `Host` with a capital or a port would
  miss the store or its caches and rate-limit buckets.
- Read the raw `getRequestHost` only to build a URL or to forward a request as received.
- `0.tenant.ts` resolves the host once into `event.context.tenantHost`.

## How a request finds its store

1. `server/middleware/0.tenant.ts` runs before every middleware that reads the store. Nitro runs
   `server/middleware/` in file-name order, and the `0.*` files that run before it do not read the store.
2. It calls `requestTenantResult(event)` (`server/utils/requestTenant.ts`), which calls `getTenantConfig(host)`.
3. `getTenantConfig` answers from its 5-minute copy, or joins the lookup of that store already in flight, or
   calls `GET /api/v1/tenant/resolve?domain=<host>` on Django.
4. The answer is validated with `parseDataAs(response, zTenantConfig)` and set on `event.context.tenant`.

| Lookup result | Response |
|---|---|
| Django 404 | 404 "Store not found", not cached |
| Django 5xx, not reached, or an answer that fails the schema, with an old copy | The old copy is served |
| The same failures with no copy | 503, not cached |
| The `Host` is an IP address | Not found, without asking Django (the kubelet's probes send the pod IP) |

The old copy stands in however old it is, and Django is asked again every 30 seconds. It ends at a 404 or a
purge. The cache holds 1000 stores, and the one asked for longest ago goes first.

- A request looks its store up once. Middleware, Nitro plugins and routes all use `requestTenantResult(event)`,
  which memoises the answer on `event.context.tenantResult`, failures included.
- Call `getTenantConfig` directly only in code that has no request.
- A not-found is never cached across requests, so a new store resolves on its next request.

## Paths that skip resolution

The list is `server/utils/tenantBypass.ts`, with a reason on each entry. Build-time prerendering skips
resolution too.

| Kind | Examples | Who looks the store up |
|---|---|---|
| Tenant-free (`isTenantFreePath`) | Probes, assets, server-to-server endpoints | Nobody, plugins included |
| Self-resolving | Favicon, robots, manifest, `/llms.txt`, `.md` mirrors on `GET` | The path's own handler |

## The config copy and its purge

Each pod keeps its own 5-minute copy, and `features` is part of it. A feature switch must not wait for the TTL.

1. Django calls `/api/admin/cache/purge` with `tenantConfig: true` after a change to the store's settings or
   feature switches. An ordinary purge never sends it, because it orphans everything cached for the store.
2. `invalidateTenantConfigs(host)` writes an epoch for the store (or a platform-wide one) to the shared cache.
3. Each pod re-reads a store's epochs at most every 5 seconds and drops its copy when they moved.

The epoch a pod holds (`tenantConfigEpoch(host)`) is part of every key built from the config:

- `tenantCacheKey` ends with it.
- `server/middleware/1.tenant-epoch.ts` sets it as the `x-tenant-epoch` request header. Every cached page rule
  and `/sitemap.xml` vary on it (`CACHED_PAGE_VARIES`, `shared/constants/prerender.ts`).

A pod that has not seen the purge yet writes under the old epoch, which no updated pod reads. Old entries
leave on their TTL.

## Cache keys

`tenantCacheKey(event, key)` builds the key from the host, the request locale, your key and the epoch. The
locale is there because Django answers in the `X-Language` it is sent, so an English entry must never serve a
Greek page. The key ends with a hash, because Nitro strips punctuation from keys.

A `defineCachedFunction` has no event. Pass it the host, and the locale (`requestLocale(event)`) when the
answer depends on language. Key on what you pass, and send both to Django with `backendFetchFor`.
`createCachedFetcher` (`server/utils/api.ts`) does this for paginated lists.

## Calling Django

- `useBackendFetch(event)` names the request's store, language and visitor on the call.
- A cached function has no request, so it uses `backendFetchFor({ tenantHost, locale })`.
- A route that forwards credentials passes `createHeaders(event, sessionToken, accessToken)` or
  `getAllAuthHeaders(event)` as the call's headers. A header the call sets wins over the fetcher's defaults.

## The platform store

One store is the platform's own storefront. It renders the brand assets bundled under `public/`
(`img/logo*.png`, `platform-favicon/**`) and the platform-only `/llms.txt`.

- It is marked by `TenantConfig.isPlatformStorefront` (Django `Tenant.is_platform_storefront`, limited to one
  row). Never compare hostnames and never read an env value.
- Read it with `useTenantStore().isPlatform` or `useIsPlatformTenant()` in the app, and
  `isPlatformTenantConfig(tenant)` on the server.
- No tenant counts as the platform (probes, prerender).
- The author and site-verification meta (`seoAuthor`, `googleSiteVerification`, `pinterestDomainVerify`) are
  per-store fields, emitted only where set.

## What `event.context.tenant` holds

Every route handler on a resolved path has a validated `TenantConfig` (`shared/openapi/types.gen.ts`).

| Field | What it is |
|---|---|
| `schemaName` | The Django schema, which also namespaces media URLs |
| `storeName` | The store's name |
| `primaryDomain` | The storefront hostname |
| `apiDomain` | The store's own API host |
| `assetsDomain` | The store's media and image host |
| `staticDomain` | The store's static-file host |
| `defaultLocale` | The store's configured language |
| `defaultCurrency` | ISO 4217 code, for example `EUR` |
| `faviconUrl` | Absolute favicon URL, used in the web manifest |
| `features` | Effective state of each store feature |
| `preferences` | Presentation switches the API does not refuse on |
| `metaPixelId`, `tiktokPixelId`, `gaTrackingId` | The store's own analytics ids, with no platform fallback |

- Use `apiDomain`, not `NUXT_PUBLIC_DJANGO_HOST_NAME`, wherever a browser request must reach the store's own
  schema: WebSocket, CSP `connect-src`, CMS images and the `.well-known` OAuth metadata.
- CSP `connect-src` lists one API host, the store's. The platform's is used only when no store is resolved.
- `assetsDomain` drives `useMediaStreamBaseUrl` and `useMediaStreamImage`. It and `staticDomain` are added to
  CSP `img-src` and `connect-src` beside the platform origins.
- `/` does not render `defaultLocale`. The unprefixed routes render the build-time `DEFAULT_LOCALE` on every
  store, and `server/middleware/1.locale.ts` follows what renders (`servedLocale`).
- Read `features` with `useStoreFeature` (server: `eventStoreFeature`) and `preferences` with
  `useStorePreference` (`storePreferenceOn`). See `.claude/rules/ui-and-pages.md`, "Store features and preferences".
  `cart` and `catalogue` are features, not preferences.
- The plan flags (`loyaltyEnabled`, `blogEnabled` and the like) still arrive, and nothing reads them. Use
  `features`.

## The store's config in the app

The `tenant` plugin runs with `enforce: 'pre'`. On the server it copies `event.context.tenant` into
`useState('tenant')`. Its `app:created` hook then calls `useTenantStore().setConfig()`.

- Never call `useTenantStore()` in the body of an `enforce: 'pre'` plugin: Pinia is not installed yet. Read
  `useTenant()` (the same state) there.
- Elsewhere, `useTenantStore()` and `useTenant()` are interchangeable. The store adds computed fields such as
  `schemaName`, `defaultCurrency` and `faviconUrl`.

## Per-store Stripe key and CSP sources

- `useGiftCardPurchase` reads `useTenantStore().stripePublishableKey`, with no platform key fallback. Its card
  form is the one place the key is read. A store without Stripe never reaches the payment UI elsewhere, because
  the pay-way gating hides it.
- `server/middleware/3.csp.ts` adds the store's `allowedCspSources` to `script-src`, `img-src`,
  `connect-src` and `frame-src`.
