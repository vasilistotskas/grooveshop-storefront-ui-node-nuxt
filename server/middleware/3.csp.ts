import { defineEventHandler, getRequestHost, useRuntimeConfig } from 'nuxt/server'

/**
 * Content Security Policy middleware.
 *
 * Sets a restrictive CSP header on HTML responses to mitigate XSS. The
 * directives themselves live in ``shared/utils/csp.ts`` (single source of
 * truth).
 *
 * In production SSR the policy carries a per-request nonce +
 * 'strict-dynamic'; ``server/plugins/csp-nonce.ts`` stamps the matching
 * attribute onto the SSR-emitted markup. The nonce is skipped in three
 * cases (policy then matches the pre-nonce behavior):
 *   - dev: Vite's HMR client injects scripts outside the SSR pipeline.
 *   - build-time prerender passes (`x-nitro-prerender` header): a baked
 *     nonce attribute would be stale on every real request.
 *   - serving a prerendered static page path via SSR fallback: its inline
 *     scripts carry no usable nonce, so 'unsafe-inline' must stay
 *     effective — the policy must not mention nonces at all or browsers
 *     disable 'unsafe-inline'.
 *
 * Framing: decided per request by `builderFraming` (`server/utils/builderSession.ts`),
 * outside Nitro's page cache so a cached entry never carries one request's framing:
 *   - a token-gated share-preview page (`isBuilderSharePath`): `frame-ancestors https:`
 *     and no `X-Frame-Options` header (`X-Frame-Options` cannot express "any HTTPS site",
 *     and `DENY`/`SAMEORIGIN` would make browsers refuse the frame).
 *   - a page the editor shows as its preview (`hasBuilderCanvasMarker`), to a live staff
 *     session: `frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`.
 *   - every other response (API routes included): `frame-ancestors 'none'` and
 *     `X-Frame-Options: DENY`, so the store keeps it without the ingress adding one.
 *
 * The CSP itself is skipped for API routes (JSON responses) and static assets.
 */
export default defineEventHandler(async (event) => {
  const path = event.url.pathname

  const frameAncestors = await builderFraming(event)
  if (frameAncestors !== 'https') {
    event.res.headers.set('X-Frame-Options', frameAncestors === 'self' ? 'SAMEORIGIN' : 'DENY')
  }

  // Skip CSP for API routes, static assets, and internal Nuxt routes
  if (path.startsWith('/api/') || path.startsWith('/_nuxt/') || path.startsWith('/_ipx/')) {
    return
  }

  const config = useRuntimeConfig()
  const publicConfig = config.public as {
    mediaStreamOrigin?: string
    static?: { origin?: string }
    mapsTileJsonUrl?: string
    djangoHostName?: string
    googleGsiEnable?: boolean
  }

  const cleanPath = (path.split('?')[0] ?? '').replace(/\/+$/, '') || '/'
  // import.meta.prerender rather than the x-nitro-prerender header: the
  // header is client-supplied, so a visitor could suppress the nonce on
  // any route and get the weaker baked policy instead.
  // isCachedSsrRoute covers every response replayed from Nitro's cache
  // (static brand pages, the homepage, and the blog + catalogue route
  // families): a per-request nonce would be reused for the whole cache
  // lifetime. It is a function, not the exact-path Set, because the
  // content routes are globs.
  const useNonce = !import.meta.dev
    && !isCachedSsrRoute(cleanPath)
    && !import.meta.prerender
  let nonce: string | undefined
  if (useNonce) {
    nonce = generateCspNonce()
    event.context.cspNonce = nonce
  }

  // Per-tenant CSP inputs. The tenant arrives on event.context from
  // ``server/middleware/0.tenant.ts``; pixel ids are TENANT-ONLY — no
  // platform/env fallback (every tenant provisions its own Pixel; a
  // shared id would mix ad accounts across merchants) — and
  // ``allowedCspSources`` expands the four browser-facing directives
  // (the builder re-filters the schemes defensively).
  //
  // connect-src carries ONE API host: the tenant's own
  // (``TenantConfig.apiDomain``) when resolved — the WebSocket plugin and
  // the allauth social-login redirect dial that host — and the platform
  // ``djangoHostName`` only for a request with no tenant (dev, probes).
  // The two were once listed side by side, which let every tenant's
  // pages open connections to the first store's API.
  const tenant = event.context.tenant
  const requestHost = getRequestHost(event, { xForwardedHost: false })
  const directives = buildCspDirectives({
    dev: import.meta.dev,
    mediaStreamOrigin: publicConfig.mediaStreamOrigin,
    staticOrigin: publicConfig.static?.origin,
    mapsTileJsonUrl: publicConfig.mapsTileJsonUrl,
    djangoHostName: publicConfig.djangoHostName || requestHost || 'localhost',
    metaPixelId: tenant?.metaPixelId,
    tiktokPixelId: tenant?.tiktokPixelId,
    openaiPixelId: tenant?.openaiPixelId,
    clarityProjectId: tenant?.clarityProjectId,
    // Platform-level, not per-tenant: the GSI script is gated on the
    // same runtime flag in ``setupSocialLogin``, so the policy widens
    // only when the script can actually load.
    googleGsiEnabled: publicConfig.googleGsiEnable === true,
    tenantSources: tenant?.allowedCspSources ?? [],
    tenantApiDomain: tenant?.apiDomain,
    tenantAssetsDomain: tenant?.assetsDomain,
    tenantStaticDomain: tenant?.staticDomain,
    nonce,
    frameAncestors,
  })

  event.res.headers.set('Content-Security-Policy', directives.join('; '))
})
