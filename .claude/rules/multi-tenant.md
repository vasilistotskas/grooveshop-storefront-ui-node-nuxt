---
paths:
  - "server/**"
  - "app/stores/**"
  - "app/composables/**"
  - "nuxt.config.ts"
  - "app/plugins/tenant.ts"
---

# Multi-tenant architecture

Tenant resolution, the event.context.tenant contract, cache keying and hydration order.

## Multi-Tenant Architecture

## Tenant Resolution Flow

1. `server/middleware/0.tenant.ts` runs before every middleware that reads the tenant. Nitro runs `server/middleware/` in file-name order, so only `0.anonymous-session.ts`, `0.markdown-negotiation.ts`, `0.redirects.ts` and `0.request-id.ts` precede it, and none of them reads the tenant. It reads `requestTenantHost(event)` and calls `getTenantConfig(host)`.
2. `getTenantConfig` (in `server/utils/tenant.ts`) checks a 5-minute in-memory cache (while Django fails, or answers what this build cannot read, the copy it had goes on standing in, however old, asked again every 30 s; a 404 or a purge ends it, and so does the 1000-store cap for the store asked for longest ago), then joins the lookup of that store already in flight, if any, then proxies `GET /api/v1/tenant/resolve?domain=<host>` to Django. The response is validated with `parseDataAs(response, zTenantConfig)`.

**The store's host is `requestTenantHost(event)`, everywhere it identifies the store** — resolution, `tenantCacheKey`, cached-fetcher keys, rate-limit keys, and the `X-Forwarded-Host` sent to Django. It is the Host header (never X-Forwarded-Host, which the client controls) lower-cased and without a port (`tenantHostOf`): Django matches `TenantDomain` exactly and stores bare hostnames, so a raw `Webside.GR` was "Store not found" and a raw `webside.gr:443` resolved the store but missed every cache and rate-limit bucket keyed on it. Read the raw `getRequestHost` only to BUILD a URL or forward a request as received.
   The 5-minute copy is per pod, and `features` lives in it, so a feature flip must not wait it out: `/api/admin/cache/purge`, when Django sends `tenantConfig: true` (a purge that follows a change to the store's settings or feature switches, never an ordinary one: moving the epoch orphans everything cached for the store), first calls `invalidateTenantConfigs(host)`, writing an EPOCH for the store (or a platform-wide one) to the shared cache storage; every pod re-reads a store's epochs at most every 5 seconds and drops that store's copy when they moved (`server/utils/tenant.ts`). The epoch a pod holds (`tenantConfigEpoch(host)`, from memory) is part of every cache key built from the tenant config: `tenantCacheKey` ends with it, and `1.tenant-epoch.ts` stamps it as `x-tenant-epoch`, which every cached page rule and `/sitemap.xml` vary on (`CACHED_PAGE_VARIES` in `shared/constants/prerender.ts`). A pod that has not yet seen a purge fills the OLD epoch, which no updated pod reads; old epochs' entries leave on their TTL.
3. On success, `event.context.tenant` is set to the validated `TenantConfig` object.
4. On a failed lookup with no copy to stand on (Django 5xx, not reached, or an answer that fails the schema): respond 503 (transient, not cached). On 404: respond 404 "Store not found" (not cached).
5. Certain paths bypass tenant resolution entirely. The list is `server/utils/tenantBypass.ts`, each entry commented with why, in two kinds: tenant-free paths (probes, assets, server-to-server endpoints; `isTenantFreePath`), for which NOBODY looks a store up, plugins included, and self-resolving ones (favicon, robots, manifest, `/llms*.txt`, `.md` mirrors on GET), whose own handler needs the store.

**A request looks its store up once.** Every caller (middleware, Nitro plugin, route) goes through `requestTenantResult(event)` (`server/utils/requestTenant.ts`), which memoises the lookup on `event.context.tenantResult`, a not-found and a 5xx included; calling `getTenantConfig` directly is for code with no request. Not-found results stay uncached across requests. A Host that is an IP literal is never a store: `getTenantConfig` answers not-found without asking Django (the kubelet's probes send the pod IP).

## The platform tenant

One store is the platform's own storefront: it renders the brand assets bundled under `public/` (`img/logo*.png`, `platform-favicon/**`) and the platform-only surfaces (`/llms.txt`). It is designated by the `TenantConfig.isPlatformStorefront` row flag on the resolve payload (`Tenant.is_platform_storefront` in Django, DB-constrained to one row) — never by a hostname comparison and never by an env value: the old `NUXT_PUBLIC_BASE_URL` match put tenant #1's hostname into every tenant's serialized runtime config. Read it through `useTenantStore().isPlatform` / `useIsPlatformTenant()` (app) or `isPlatformTenantConfig(tenant)` (server); an absent tenant counts as platform (probes, prerender). The author and site-verification meta (`seoAuthor`, `googleSiteVerification`, `pinterestDomainVerify`) are per-store fields emitted only where set. Never put a store's hostname, title, logo or tokens in `runtimeConfig.public` — every public key is serialized into every tenant's HTML.

## `event.context.tenant` contract

Every non-bypassed route handler can rely on `event.context.tenant` being a fully-validated `TenantConfig` object (from `shared/openapi/types.gen.ts`). Guaranteed fields include:

- `schemaName` — the Django DB schema identifier (used to namespace media URLs)
- `storeName` — human-readable store name for the PWA manifest
- `primaryDomain` — the tenant's storefront hostname
- `apiDomain` — the tenant's own API hostname (e.g. `api.tenant.com`); used instead of the platform `NUXT_PUBLIC_DJANGO_HOST_NAME` wherever a browser-facing request must hit the tenant's OWN Django schema (WebSocket, social-login redirect, CSP connect-src — which lists this host ONLY, never the platform one beside it — CMS image allowlist, `.well-known` OAuth metadata)
- `assetsDomain` — the tenant's own media/image-processing hostname (e.g. `assets.tenant.com`); consumed by `useMediaStreamBaseUrl`/`useMediaStreamImage` (see Image Handling) and additively expands CSP img-src/connect-src alongside the platform `mediaStreamOrigin`
- `staticDomain` — the tenant's own static-file hostname (e.g. `static.tenant.com`); additively expands CSP img-src/connect-src alongside the platform `staticOrigin`
- `defaultLocale` — the store's configured language. NOT what `/` renders: the unprefixed routes render the build-time `DEFAULT_LOCALE` on every tenant, and `1.locale.ts` follows what renders (`servedLocale`)
- `defaultCurrency` — ISO 4217 code (e.g. `'EUR'`), used in RSS and checkout
- `faviconUrl` — absolute URL for the tenant favicon (used in PWA manifest icons)
- `features` — Django's effective state of each store feature (`useStoreFeature`, `eventStoreFeature`; see `.claude/rules/ui-and-pages.md`, "Store features"). `loyaltyEnabled`, `blogEnabled` and the other plan flags still arrive but nothing in the storefront reads them
- `preferences` — each store preference's state, the presentation switches the API does not refuse on (`useStorePreference`, `storePreferenceOn`; same section). `cart` and `catalogue` are in `features`, not here
- `metaPixelId`, `tiktokPixelId`, `gaTrackingId` — tenant-only analytics/pixel ids, no platform/env fallback (see Environment)

## `tenantCacheKey` requirement

Every `defineCachedRoute` (Nitro's cached handler, `server/utils/cachedRoute.ts`) whose data is tenant-specific MUST prefix its cache key with `tenantCacheKey(event, ...)`. Without it, Tenant A's data can be returned to Tenant B from cache (P0 data leak). It also carries the request locale (`host__locale__key`): Django answers in the `X-Language` it is sent, so an English entry must never serve a Greek page. `defineCachedFunction`s have no event, so callers pass the host AND `requestLocale(event)` and the function sends `X-Language` itself (`createCachedFetcher`). Usage:

```ts
getKey: (event) => tenantCacheKey(event, `my-route:${param}`)
```

`tenantCacheKey` is defined in `server/utils/cacheKey.ts` and auto-imported.

Routes that are **not** tenant-scoped (e.g. raw public data identical across all tenants) may omit it, but this must be an explicit decision — add a comment explaining why.

## Calling Django

- Every call goes through `useBackendFetch(event)`, which names the request's store (`X-Forwarded-Host` from `requestTenantHost`), its language and the visitor; a cached function, which has no request, uses `backendFetchFor({ tenantHost, locale })` with the store and language it is keyed by. There is no global `$fetch` on the server.
- Routes that forward credentials pass `createHeaders(event, sessionToken, accessToken)` (or `getAllAuthHeaders(event)`) as the call's headers; a header the call sets wins over the fetcher's defaults.
- The store's host is resolved once, by `server/middleware/0.tenant.ts`, into `event.context.tenantHost`; read it with `requestTenantHost(event)`, never from a header.

## `useTenantStore` Pinia hydration sequence

The `tenant` plugin runs with `enforce: 'pre'` and sets `useState('tenant')` from `event.context.tenant` on the server. In the `app:created` hook (after Pinia is installed) it hydrates the store via `useTenantStore().setConfig(tenant.value)`. Never call `useTenantStore()` inside an `enforce: 'pre'` plugin body — Pinia is not yet installed at that point.

Client-side composables can read `useTenantStore()` or `useTenant()` (`useState('tenant')`) interchangeably; the store exposes convenience computed refs (`schemaName`, `defaultCurrency`, `faviconUrl`, etc.).

## Per-tenant runtime config

Both `stripePublishableKey` and `allowedCspSources` are part of `TenantConfig`. `useGiftCardPurchase` reads `useTenantStore().stripePublishableKey` — tenant-only, no platform-key fallback; `server/middleware/3.csp.ts` extends `script-src`, `img-src`, `connect-src`, `frame-src` with the validated origins from `event.context.tenant?.allowedCspSources`.
