import type { NuxtModule } from 'nuxt/schema'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { DEFAULT_LOCALE, LOCALE_FILES, LOCALE_PROPERTIES, SUPPORTED_LOCALES } from './i18n/locales.ts'
import packageJson from './package.json' with { type: 'json' }
import { CLIENT_CHUNK_BUDGET_BYTES, ROUTE_BOOT_CHUNK_NAME, SHARED_CHUNK_MAX_MODULE_BYTES, SHARED_CHUNK_MIN_ENTRIES, SHARED_CHUNK_NAME, isRouteBootModule, isStyleModuleId } from './shared/constants/clientChunks.ts'
import nuxtUiElements from './shared/builder/nuxt-ui/elements.json' with { type: 'json' }
import { BUILDER_ICONS, builderIconBundleName } from './shared/builder/icons.ts'
import { NEWS_SITEMAP_CACHE_SECONDS, NEWS_SITEMAP_PATH, RSS_FEED_PATHS } from './shared/constants/feeds.ts'
import { ORIGIN_ONLY_CACHE_HEADERS } from './shared/constants/cacheHeaders.ts'
import { CART_NOTICE_COOKIE } from './shared/constants/cartNotice.ts'
import { MARKETING_OPT_OUT_COOKIE } from './shared/constants/marketingOptOut.ts'
import { PAYMENT_LANGUAGE_COOKIE } from './shared/constants/paymentLanguage.ts'
import { REFERRAL_COOKIE } from './shared/constants/referral.ts'
import { PUSH_WORKER_PATH } from './shared/constants/webPush.ts'
import { CACHE_STORAGE_TTL_SECONDS, CACHED_PAGE_VARIES, CUSTOM_PAGE_ROUTES, PRERENDERED_ROUTES, PRERENDERED_SWR_TTL, SITEMAP_SWR_TTL, SWR_ROUTE_PATTERN_RULES, SWR_ROUTE_RULES, withLocalePrefixes } from './shared/constants/prerender.ts'
import { FONT_FAMILY_NAMES, FONT_STYLES, FONT_WEIGHTS } from './shared/theme/constants.ts'
import { STATIC_LAYOUT_ROUTES, staticLayoutAddress } from './shared/utils/staticLayoutRoutes.ts'
import type { StaticLayoutPageType } from './shared/utils/staticLayoutRoutes.ts'

/**
 * One tag per build, in every client JS file name.
 *
 * Nuxt names a chunk `_nuxt/[hash].js`, and the hash is decided BEFORE
 * Vite writes the chunk's `__vite__mapDeps` preload list. Under
 * `entryImportMap` a lazy chunk imports the entry as `#entry`, so the
 * entry's hash never reaches its name, yet its preload list still spells
 * out the entry JS and `entry.<hash>.css` by their real names. Change the
 * global stylesheet — most deploys, with Tailwind — and the next build
 * emits the SAME file name with DIFFERENT bytes. `/_nuxt/**` is served
 * `immutable`, so Cloudflare kept the old bytes: on v3.205.2 the edge
 * answered ten chunks from builds 34 minutes and 12 hours old, each one
 * pulling its own build's 380KB stylesheet into the page, and the older
 * stylesheet's base utilities overrode the new `lg:` ones.
 *
 * nuxt/nuxt#36136, still open. The released half of its fix (#36198) drops
 * only the entry JS from the list; the stylesheet name stays, which the
 * issue measures up to Nuxt 4.7.1. A per-build tag makes a reused name impossible, at the
 * cost of cross-deploy caching for JS (CSS keeps its content hash). The
 * entry is tagged too: its own preload list names the other chunks.
 * Drop this once Nuxt keeps preload lists out of hashed chunks.
 */
const CLIENT_BUILD_TAG = randomUUID().slice(0, 8)
const clientJsFileNames = `_nuxt/[hash]-${CLIENT_BUILD_TAG}.js`

const modules: (string | NuxtModule)[] = [
  'evlog/nuxt',
  '@comark/vue',
  '@nuxt/image',
  '@nuxt/ui',
  '@nuxt/eslint',
  '@nuxt/scripts',
  '@nuxt/fonts',
  '@nuxt/icon',
  '@nuxtjs/i18n',
  '@nuxtjs/seo',
  '@pinia/nuxt',
  '@vueuse/nuxt',
  'nuxt-auth-utils',
]

if (process.env.NODE_ENV === 'test') {
  modules.push('@nuxt/test-utils/module')
}

if (process.env.NODE_ENV === 'development') {
  modules.push('@nuxt/a11y')
}

export default defineNuxtConfig({

  modules,
  $production: {
    evlog: {
      // Explicit, not left to evlog's `import.meta.dev` default: the module
      // copies an unset `pretty` into the public runtime config as `''`
      // (production served `"pretty":""`), and the browser logger treats
      // any non-boolean as `true`. Its console then got the event as a live
      // object after a `%c` format string, which every console capture
      // (Lighthouse, Playwright, a bug-report tool) prints as
      // `[object Object]`. `false` prints the serialized event as one JSON
      // line: the same payload the transport sends (`serializeClientError`).
      pretty: false,
      sampling: {
        // Every warning: an alert may live on one line a day (`sitemap-near-limit`).
        rates: { info: 10, warn: 100, debug: 0, error: 100 },
        keep: [
          { status: 400 },
          { duration: 1000 },
          // evlog turns `**` into `.*` after the slash, so `/api/cart/**`
          // never matched `/api/cart` itself: the cart load and the orders
          // list were head-sampled at 10% while their sub-routes were kept.
          { path: '/api/cart' },
          { path: '/api/cart/**' },
          { path: '/api/_allauth/**' },
          { path: '/api/orders' },
          { path: '/api/orders/**' },
          { path: '/api/analytics/**' },
        ],
      },
    },
  },
  ssr: true,
  // Tenant design trees register with their own prefix so a design's own
  // copy of a component (`variants/webside/Product/Card.vue` →
  // `WebsideProductCard`) never collides with, or shadows, the platform
  // default (`Product/Card.vue` → `ProductCard`). Nested directories
  // come FIRST: the scanner skips a file an earlier entry already
  // claimed, so the webside files are not registered a second time under
  // a `VariantsWebside…` name by the parent entry.
  components: [
    { path: '~/components/variants/webside', prefix: 'Webside' },
    '~/components',
  ],
  imports: {
    autoImport: true,
    dirs: [
      '../shared/**',
    ],
  },
  app: {
    head: {
      viewport: 'width=device-width,initial-scale=1,viewport-fit=cover',
      // Whoever a page asks for something, or sends its visitor to, learns the store and never the page: an address
      // may hold a key (`isPrivateUrl`). On every page, since one reached inside the store keeps the document's rule.
      // Not `no-referrer`, which makes the `Origin` of the page's own requests `null`.
      // Right after the charset and the viewport (0: unhead's server weights), before all that loads.
      meta: [{ name: 'referrer', content: 'strict-origin', tagPriority: 0 }],
      link: [
        // Icon links are PER-TENANT and rendered by ``setupPageHeader``
        // (platform tenant → the platform set; branded tenant → its
        // faviconUrl; unbranded tenant → none). Nothing brand-bearing
        // may live in this build-time head — it renders identically on
        // every tenant's domain. Direct requests to the static icon
        // files are tenant-gated by server/middleware/6.tenant-favicon.ts.
        { rel: 'manifest', href: '/manifest.webmanifest' },
        // Asset-origin hints (media-stream, static) are PER-TENANT and
        // rendered at runtime by ``setupPageHeader``: a tenant with its
        // own white-label origins gets those, everyone else the platform
        // origins from runtimeConfig. They cannot live here — this head
        // is baked at build time, where the NUXT_PUBLIC_* env is absent,
        // so production shipped ``http://localhost:*`` hints on every
        // page (found 2026-09-10).
        // No Google hints here either: a hint opens a connection to
        // Google on every store's every page, before any consent and
        // with no Google service configured. The tag loads (and needs
        // no hint) only where a store has provisioned one.
      ],
    },
    pageTransition: false,
    layoutTransition: false,
  },
  css: [
    '~/assets/css/main.css',
  ],
  site: {
    url: process.env.NUXT_SITE_URL,
    name: process.env.NUXT_SITE_NAME,
    description: process.env.NUXT_SITE_DESCRIPTION,
    defaultLocale: process.env.NUXT_SITE_DEFAULT_LOCALE || 'el',
  },
  colorMode: {
    preference: 'system',
    fallback: 'light',
    storage: 'cookie',
    // Added to the module's own defaults, a year and the whole site.
    cookieAttrs: { sameSite: 'lax', secure: true },
  },
  ui: {
    // UContentToc on the blog post; the content set only registers with @nuxt/content otherwise.
    content: true,
    experimental: {
      // Beside what the templates name: the elements a store adds in the page builder, which are loaded by name.
      componentDetection: Object.values(nuxtUiElements.elements).map(({ component }) => component),
    },
  },
  runtimeConfig: {
    apiBaseUrl: process.env.NUXT_API_BASE_URL,
    mediaStreamPath: process.env.NUXT_MEDIA_STREAM_PATH,
    cacheBase: process.env.NUXT_CACHE_BASE,
    // The budget of the `cache` mount while it is not on Redis (memory mode,
    // or a pod waiting for Redis): least recently used entries go past it
    // (`createMemoryDriver` in `server/plugins/storage.ts`). A cached page is
    // about 100 KB, so the default holds over a thousand, well inside the
    // frontend pod's memory limit.
    cacheMemoryMaxMb: Number(process.env.NUXT_CACHE_MEMORY_MAX_MB || 128),
    djangoUrl: process.env.NUXT_DJANGO_URL,
    // The agent gateway's in-cluster base URL, server only: the editor's AI
    // assistant (`server/api/builder/assistant.post.ts`) is called there with
    // the store's own `Host`. The dev proxy for `/chat` reads the same variable.
    agentGatewayUrl: process.env.NUXT_AGENT_GATEWAY_URL,
    cachePurgeToken: process.env.NUXT_CACHE_PURGE_TOKEN,
    // A shopper stays signed in for a month from their last visit; without
    // a max-age the browser drops the cookie as it closes. The rest of
    // nuxt-auth-utils' session settings are its defaults.
    session: { cookie: { maxAge: 60 * 60 * 24 * 30 } },
    // Upper bound on ONE contact-attachment upload streamed through
    // `server/api/contact/attachment.post.ts`. It bounds the SSR hop,
    // not merchant policy: Django caps every store's own
    // `CONTACT_ATTACHMENTS_MAX_MB` at the same 25 MB
    // (`contact.attachments.AttachmentPolicy.MAX_BYTES_CEILING`) and
    // re-derives the true size from the bytes it writes, so this only
    // refuses an obviously-oversized body before it crosses the
    // cluster. An operator who raises one raises the other.
    contactAttachmentMaxBytes: Number(
      process.env.NUXT_CONTACT_ATTACHMENT_MAX_BYTES || 25 * 1024 * 1024,
    ),
    redis: {
      host: process.env.NUXT_REDIS_HOST,
      port: Number(process.env.NUXT_REDIS_PORT || 6379),
      ttl: Number(process.env.NUXT_REDIS_TTL || CACHE_STORAGE_TTL_SECONDS),
      password: process.env.NUXT_REDIS_PASSWORD,
      // DB 0 = Django, DB 2 = media-stream, DB 3 = Nuxt (default)
      db: parseInt(process.env.NUXT_REDIS_DB ?? '3', 10),
    },
    // Every key below is serialized into every tenant's HTML. Keep each
    // one PLATFORM-neutral: these are fallbacks for a request with no
    // resolved tenant (dev, probes, prerender) — never a store's data.
    // Which store is the platform's own storefront, and its SEO
    // attribution, are Tenant ROW DATA (``isPlatformStorefront``,
    // ``seoAuthor``, ``googleSiteVerification``, ``pinterestDomainVerify``
    // on the resolve payload) — no env value names a store.
    public: {
      appTitle: process.env.NUXT_PUBLIC_APP_TITLE,
      baseUrl: process.env.NUXT_PUBLIC_BASE_URL,
      djangoHostName: process.env.NUXT_PUBLIC_DJANGO_HOST_NAME,
      djangoUrl: process.env.NUXT_PUBLIC_DJANGO_URL,
      // Driven by NUXT_PUBLIC_GOOGLE_GSI_ENABLE (the infra ConfigMap
      // already sets it) — was hardcoded false, which silently ignored
      // the env var and made flipping it in ops a no-op.
      googleGsiEnable: process.env.NUXT_PUBLIC_GOOGLE_GSI_ENABLE === 'true',
      // TileJSON of the basemap archive on the PLATFORM maps host
      // (`maps.grooveshop.space`), shared by every store and belonging to
      // none — every map reads it (`app/utils/basemap.ts`), and the CSP
      // puts its origin in connect-src. Empty means no map renders and an
      // error is logged: there is no other tile source to fall back to.
      mapsTileJsonUrl: process.env.NUXT_PUBLIC_MAPS_TILE_JSON_URL || '',
      mediaStreamOrigin: process.env.NUXT_PUBLIC_MEDIA_STREAM_ORIGIN,
      mediaStreamPath: process.env.NUXT_PUBLIC_MEDIA_STREAM_PATH,
      // NOTE: no manually-set ``public.scripts.googleAnalytics`` entry —
      // the @nuxt/scripts module itself populates
      // ``runtimeConfig.public.scripts.<registryKey>`` from the top-level
      // ``scripts.registry`` config below (``defu``-merged in the
      // module's own setup step), so no plumbing is lost by omitting it
      // here. GA/Meta/TikTok pixel ids are TENANT-ONLY (``useTenantStore``)
      // — no platform/env fallback; see ``setupGoogleAnalyticsConsent``,
      // ``useMetaPixel``, ``useTikTokPixel``.
      titleSeparator: process.env.NUXT_PUBLIC_TITLE_SEPARATOR,
      static: {
        origin: process.env.NUXT_PUBLIC_STATIC_ORIGIN,
      },
      version: packageJson.version,
    },
  },
  routeRules: {
    // Sitemap layout before ``sitemaps: false`` (see the sitemap block
    // below). Both URLs are still in crawlers' link graphs and answered
    // 404, which Ahrefs reports as an ERROR; a 301 to the real sitemap
    // is the documented way to move one, and downgrades the finding to
    // an informational redirect. Exact paths, not a `/__sitemap__/**`
    // glob — that namespace still belongs to the module.
    '/sitemap_index.xml': { redirect: { to: '/sitemap.xml', statusCode: 301 } },
    // One sitemap per store, shared by every pod and purgeable per store:
    // see `sitemap.cacheMaxAgeSeconds` below for why the module's own
    // cache is off. Fresh for `SITEMAP_SWR_TTL` (12 h), shorter than the
    // storage TTL (`CACHE_STORAGE_TTL_SECONDS`, 24 h), so the last good
    // sitemap stays in Redis to be served stale if a rebuild fails.
    '/sitemap.xml': { swr: SITEMAP_SWR_TTL, cache: { varies: ['host', 'x-tenant-epoch'] } },
    // The news sitemap, kept the same way but never served stale: an article
    // leaves it two days after it was published, with no purge to say so.
    [NEWS_SITEMAP_PATH]: { cache: { maxAge: NEWS_SITEMAP_CACHE_SECONDS, swr: false, varies: ['host', 'x-tenant-epoch'] } },
    // The blog feed sits under the `/blog/**` page-cache rule below, which
    // would wrap its handler in a second, stale-serving cache. Nitro takes
    // the most specific rule first (`getRouteRulesForPath`: defu over
    // `matchAll().reverse()`), so this keeps the feed on its own bounded
    // caches (`server/utils/rssFeed.ts`).
    ...Object.fromEntries(withLocalePrefixes(RSS_FEED_PATHS.blog).map(route => [route, { cache: false }])),
    '/__sitemap__/el-GR.xml': { redirect: { to: '/sitemap.xml', statusCode: 301 } },
    // A page type a static route renders, asked for at its own name. The
    // catch-all used to render the home layout at `/home` as well, a
    // second homepage with its own canonical on every store; links to it
    // may exist, so it moves to where a link to it leads
    // (`staticLayoutAddress`), in every locale, rather than becoming a 404.
    ...Object.fromEntries(
      (Object.keys(STATIC_LAYOUT_ROUTES) as StaticLayoutPageType[])
        .flatMap((pageType) => {
          const path = staticLayoutAddress(pageType)
          if (path === undefined || path === `/${pageType}`) return []
          const targets = withLocalePrefixes(path)
          return withLocalePrefixes(`/${pageType}`).map((route, i) =>
            [route, { redirect: { to: targets[i], statusCode: 301 } }] as const)
        }),
    ),
    // Access-Control-Allow-Origin: the build links its stylesheet, scripts
    // and fonts with `crossorigin`, which makes every fetch a CORS request.
    // Same-origin they load either way; served into another origin they
    // need the header, or the browser drops them — WAVE's report renders
    // the store from wave.webaim.org and showed it unstyled, 146 "contrast
    // errors" on default link colours (2026-10-14). Public, immutable,
    // credential-free files, so any origin may read them.
    '/_nuxt/**': {
      headers: {
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Access-Control-Allow-Origin': '*',
      },
    },
    '/_nuxt/builds/**': {
      headers: {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=3600',
      },
    },
    '/**/*.{png,jpg,jpeg,gif,avif,webp,svg,ico}': {
      headers: {
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    },
    '/**/*.{css,js}': {
      headers: {
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    },
    // The push worker: a browser that asks for it again must get the
    // release that is live, so neither it nor Cloudflare (which keeps a
    // `.js` file by default) may reuse a copy. Wins over the rule above:
    // Nitro merges the most specific rule first.
    [PUSH_WORKER_PATH]: { headers: ORIGIN_ONLY_CACHE_HEADERS },
    // The basemap's glyphs (`public/maps/fonts`, Protomaps' Noto Sans
    // ranges): content that never changes at its URL, read by every map.
    '/maps/fonts/**': {
      headers: {
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    },
    '/manifest.webmanifest': {
      headers: {
        'Cache-Control': 'public, max-age=0, must-revalidate',
      },
    },
    // NOTE: the legacy brand paths (/favicon.ico, /favicon.png,
    // /logo.svg, /favicon/**) are deliberately rule-FREE: they are
    // answered per-tenant by server/middleware/6.tenant-favicon.ts
    // (302/404 + its own short Cache-Control). A `cache:` rule here
    // would cache one tenant's answer under a host-agnostic key and
    // serve it to every other tenant. The real platform bytes live
    // under /platform-favicon/** below.
    '/platform-favicon/**': {
      cache: {
        maxAge: 60 * 60 * 24 * 365,
      },
      headers: {
        'Cache-Control': 'public, max-age=31536000',
      },
    },
    '/img/**': {
      cache: {
        maxAge: 60 * 60 * 24 * 365,
      },
      headers: {
        'Cache-Control': 'public, max-age=31536000',
      },
    },
    '/screenshots/**': {
      cache: {
        maxAge: 60 * 60 * 24 * 365,
      },
      headers: {
        'Cache-Control': 'public, max-age=31536000',
      },
    },
    // NOTE: /_ipx/** carries no headers route rule — the IPX handler
    // sets its own Cache-Control AFTER route-rule headers are applied,
    // so a rule here is silently dead. server/plugins/ipx-immutable.ts
    // owns that header instead.
    // Brand-bearing static pages — SSR once per tenant, then served from
    // Nitro's cache (stale-while-revalidate). These pages read the
    // tenant store (storeName, logos, primaryDomain), so build-time
    // prerendering would bake ONE tenant's branding + a tenant-less CSP
    // into the HTML every tenant receives. `varies: ['host']` keys each
    // cache entry by tenant host; the CSP middleware runs on the first
    // request per host and its (tenant-aware, nonce-free) header is
    // cached alongside the body — self-consistent per entry. The list
    // stays in shared/constants/prerender.ts because the CSP middleware
    // still serves these routes the nonce-free 'unsafe-inline' policy:
    // one cached nonce would be reused for the whole cache lifetime,
    // pinning trust to a stale value.
    // ``x-device-class`` is stamped by server/middleware/1.device-class.ts
    // from the SAME UA classifier that seeds the SSR viewport width: the
    // markup varies by device class (hero art, mobile nav, device-aware
    // footer), so a host-only key replays one class's HTML to the others
    // (hydration mismatches; desktop hero served to phones — found live
    // 2026-08-28).
    ...Object.fromEntries(
      PRERENDERED_ROUTES.flatMap(withLocalePrefixes).map(route => [route, {
        swr: PRERENDERED_SWR_TTL,
        cache: { varies: CACHED_PAGE_VARIES },
      }]),
    ),
    // Runtime-SWR routes (homepage): same anonymous-render + nonce-free
    // CSP contract as above, shorter TTLs — see SWR_ROUTE_RULES in
    // shared/constants/prerender.ts for the rationale and the contract
    // that keeps user data out of the shared cache.
    ...Object.fromEntries(
      Object.entries(SWR_ROUTE_RULES).flatMap(([route, ttl]) =>
        withLocalePrefixes(route).map(localized => [localized, ttl] as const),
      ).map(([route, ttl]) => [route, {
        swr: ttl,
        cache: { varies: CACHED_PAGE_VARIES },
      }]),
    ),
    // Blog + catalogue route families (globs). Same contract and the
    // same vary set — these pages render device-specific components
    // (BlogPostCardMobile vs Desktop), so x-device-class is load-bearing,
    // not decoration.
    ...Object.fromEntries(
      Object.entries(SWR_ROUTE_PATTERN_RULES).flatMap(([route, ttl]) =>
        withLocalePrefixes(route).map(localized => [localized, ttl] as const),
      ).map(([route, ttl]) => [route, {
        swr: ttl,
        cache: { varies: CACHED_PAGE_VARIES },
      }]),
    ),
  },
  // No maps at all: nothing consumes them (no uploader, no symbolication; the
  // browser logger reports the minified stack). `'hidden'` still wrote
  // `*.js.map` into `public/_nuxt`, where Nitro served 5 MB per chunk with a
  // 200 and so published the source.
  sourcemap: false,
  future: {
    compatibilityVersion: 5,
  },
  experimental: {
    asyncContext: true,
    typedPages: true,
    inlineRouteRules: true,
    // Kept on although the server imports every h3 and Nitro helper
    // explicitly (test/unit/source-rules/server-imports-are-explicit.spec.ts):
    // on Nuxt 4.6, turning it off still declares those names but drops
    // evlog's `log`, which server code uses as an auto-import. Remove it
    // with the Nuxt 5 upgrade, once evlog provides `log` without it.
    nitroAutoImports: true,
    // The event alone: `app/plugins/chunk-reload.client.ts` reloads on it.
    emitRouteChunkError: 'manual',
  },
  compatibilityDate: 'latest',
  nitro: {
    // Plugins listed here run BEFORE every module's server plugin (modules
    // append to this list, scanned server/plugins/ come after both). Only
    // what must see a request first belongs here; see the file.
    plugins: ['~~/server/early-plugins/runtime-config', '~~/server/early-plugins/client-abort-status'],
    // The renderer, cached for a merchant's custom pages
    // (`CUSTOM_PAGE_ROUTES` in shared/constants/prerender.ts says why no
    // route rule can do it). Not scanned: it answers exactly these routes.
    // The RSS feeds and the checkout reminder's link in every language of the
    // build, each under its own prefix: a `[locale]` param route loses to the
    // `/en/blog/**` page rule, whose static `en` segment the router prefers
    // (`shared/constants/feeds.ts`).
    handlers: [
      ...CUSTOM_PAGE_ROUTES.map(route => ({
        route,
        lazy: true,
        handler: '~~/server/handlers/custom-page',
      })),
      ...Object.values(RSS_FEED_PATHS).flatMap(withLocalePrefixes).map(route => ({
        route,
        method: 'get' as const,
        lazy: true,
        handler: '~~/server/handlers/rss-feed',
      })),
      ...withLocalePrefixes('/cart/restore/:uuid').map(route => ({
        route,
        method: 'get' as const,
        lazy: true,
        handler: '~~/server/handlers/cart-restore',
      })),
    ],
    // Dev only (ignored in production builds): same-origin `/chat` is
    // served by the agent gateway — Traefik path-routes it on the
    // storefront host in production — so proxy it to a locally running
    // gateway for `pnpm dev`.
    devProxy: {
      '/chat': {
        target: `${process.env.NUXT_AGENT_GATEWAY_URL}/chat`,
      },
    },
    imports: {
      dirs: [
        'shared/**',
      ],
    },
    compressPublicAssets: {
      gzip: true,
      brotli: true,
    },
    minify: true,
    timing: false,
    experimental: {
      asyncContext: true,
    },
    // Expose the generated OpenAPI artefacts under ``/openapi/*`` so the
    // RFC 9727 API catalog at ``/.well-known/api-catalog`` has something
    // real to link to. ``schema.yml`` is the source of truth (Django
    // exports it via drf-spectacular and ``pnpm generate:schema``
    // updates it locally); ``schema.json`` is generated alongside.
    // Path is resolved from ``rootDir`` (Nuxt 4 default = repo root).
    publicAssets: [
      {
        dir: '../openapi',
        baseURL: '/openapi',
        maxAge: 3600,
      },
    ],
  },
  vite: {
    // shared/ is external to the server build, by its absolute path. By
    // default rolldown writes such a file relative when the first import it
    // reaches is relative, and that path points outside the project, so
    // Nitro failed the build whenever the load order fell that way
    // (app/providers/mediaStream.ts imports it relatively; storefront #377).
    $server: {
      build: { rolldownOptions: { makeAbsoluteExternalsRelative: false } },
    },
    plugins: [
      // Browser bundles only: route every `import ... from 'zod'` through
      // the jitless wrapper so its `z.config({ jitless: true })` becomes a
      // module dependency of each schema module — the only ordering that
      // survives Rollup's cross-chunk import hoisting (a Nuxt plugin runs
      // too late; see app/vendor/zodJitless.ts). A resolveId plugin is
      // used because Vite's per-environment config ($client) cannot carry
      // `resolve.alias`, and an exact-match redirect must not catch the
      // wrapper's own `zod/v4` import. SSR keeps Zod's JIT fast path.
      {
        name: 'zod-jitless-client-alias',
        enforce: 'pre',
        resolveId(id, _importer, options) {
          if (id === 'zod' && !options?.ssr) {
            return fileURLToPath(new URL('./app/vendor/zodJitless.ts', import.meta.url))
          }
          return null
        },
      },
      // See CLIENT_CHUNK_BUDGET_BYTES. Fails the build, so a heavy import
      // never reaches every visitor unnoticed.
      {
        name: 'client-chunk-budgets',
        apply: 'build',
        generateBundle(_options, bundle) {
          for (const output of Object.values(bundle)) {
            if (output.type !== 'chunk') continue
            const budget = CLIENT_CHUNK_BUDGET_BYTES[output.name]
            const size = Buffer.byteLength(output.code)
            if (budget !== undefined && size > budget) {
              this.error(`client chunk "${output.name}" is ${size} bytes, over its ${budget} byte budget: see shared/constants/clientChunks.ts`)
            }
          }
        },
      },
    ],
    vue: {
      features: {
        optionsAPI: false,
      },
    },
    optimizeDeps: {
      include: [
        '@internationalized/date',
        'zod',
        'isomorphic-dompurify',
      ],
    },
    // Worker bundles (MapLibre's, `?worker&url` in useMapLibre) are named
    // like every other client JS file: see CLIENT_BUILD_TAG.
    worker: {
      rolldownOptions: {
        output: {
          entryFileNames: clientJsFileNames,
          chunkFileNames: clientJsFileNames,
        },
      },
    },
    // Client-only chunk-graph consolidation. Lives under ``$client``
    // (deep-merged into the client vite config) so the SSR build keeps
    // its default chunking. NOTE: rolldown IGNORES ``manualChunks``
    // entirely once ``codeSplitting`` is present — do not re-add a
    // manualChunks alongside this.
    $client: {
      build: {
        rolldownOptions: {
          output: {
            // See CLIENT_BUILD_TAG. Nuxt fills these in only when unset.
            chunkFileNames: clientJsFileNames,
            entryFileNames: clientJsFileNames,
            codeSplitting: {
              groups: [
                // Merge the ENTRY's static-import closure into the entry
                // chunk. Lighthouse's lantern simulation charges every
                // pre-LCP request against a 1.6Mbps link, and the
                // homepage was shipping its eager graph as ~85 separate
                // modulepreloads (2026-08-29 audit; simulated LCP ~5s vs
                // 1.3s observed). ``tags: ['$initial']`` is rolldown's
                // built-in marker for "statically imported by an entry
                // or its dependency chain" — it is what keeps LAZY
                // modules out of this chunk: dynamic-only modules
                // (route chunks, page sections, the zod chunk shared by
                // 27 account/checkout chunks) never carry the tag. Styles
                // are excluded (``isStyleModuleId``): folding CSS module
                // ids into a named JS group breaks vite's CSS extraction
                // ordering.
                {
                  name: 'eager',
                  tags: ['$initial'],
                  test: (id: string) => !isStyleModuleId(id),
                  priority: 3,
                },
                // The lazy graph, see shared/constants/clientChunks.ts.
                // Never ``entriesAware``: its merge picks the closest
                // neighbour whatever that neighbour weighs, and put the
                // Zod chunk on every page (2026-11-04). Nor
                // ``experimentalInlineCommonChunks``: no faster than
                // these groups, with 4-8% more JS per page, and it
                // requires strict execution order, which wraps every
                // module of the app.
                {
                  name: SHARED_CHUNK_NAME,
                  minShareCount: SHARED_CHUNK_MIN_ENTRIES,
                  maxModuleSize: SHARED_CHUNK_MAX_MODULE_BYTES,
                  test: (id: string) => !isStyleModuleId(id),
                  priority: 2,
                },
                {
                  name: ROUTE_BOOT_CHUNK_NAME,
                  test: isRouteBootModule,
                  priority: 1,
                },
              ],
            },
          },
        },
      },
    },
  },
  typescript: {
    strict: true,
    // At build time only. `true` also runs vue-tsc over the whole project
    // in a vite-plugin-checker worker thread during `nuxt dev`; this
    // project's check needs an ~8 GB heap, a worker does not inherit
    // NODE_OPTIONS, and the worker ran out of memory and restarted the dev
    // server minutes after it started (2026-10-28, reproduced on devtools
    // 3 and 4, gone with the dev check off). The gate is `pnpm typecheck`
    // (CI, the Stop hook); the editor's language server shows type errors
    // while you work.
    typeCheck: 'build',
    // The root tsconfig references every Nuxt type context, so
    // `pnpm typecheck` checks each spec in the context of the code it
    // tests: these join `test/nuxt` in the app context, and the server
    // specs and their harness join the server context.
    appTsConfig: { include: ['../test/unit/app/**/*', '../test/unit/shared/**/*', '../test/unit/openapi/**/*', '../test/unit/fixtures/**/*', '../test/unit/source-rules/**/*', '../test/unit/scripts/**/*', '../test/unit/modules/**/*', '../test/e2e/**/*', '../test/browser/**/*'] },
    serverTsConfig: { include: ['../test/unit/server/**/*', '../test/helpers/nitro/**/*'] },
    nodeTsConfig: { include: ['../test/helpers/shardedCoverage.ts'] },
  },
  debug: false,
  hooks: {
    // Generated OpenAPI Zod schemas (`shared/openapi/zod.gen.ts` and
    // `shared/openapi-allauth/zod.gen.ts`, ~1,930 exports) are server-side
    // validators; auto-importing them in the app injects each one into
    // `ComponentCustomProperties` via `UnwrapRef<typeof import(...)>`, adding
    // ~3.4 GB and ~6.7M symbols to `nuxt typecheck` (#987). Server code still
    // auto-imports them via `nitro.imports.dirs`; the few app/test files that
    // use a generated schema import it explicitly from `~~/shared/openapi/zod.gen`.
    'imports:extend'(imports) {
      for (let i = imports.length - 1; i >= 0; i--) {
        if (imports[i]?.from.endsWith('/zod.gen.ts')) {
          imports.splice(i, 1)
        }
      }
    },
    // Trim the resource hints the SSR renderer emits (was 157
    // modulepreload + 82 prefetch links on the homepage):
    // - dynamicImports feed ONLY the rel=prefetch hint computation in
    //   vue-bundle-renderer (runtime dynamic imports resolve through the
    //   import graph, not this manifest), so emptying them drops every
    //   speculative prefetch link. Pure win.
    // - PageSection chunks are lazy-hydrated (componentRegistry.ts), so
    //   their scripts are not needed until hydrateOnVisible/Idle fires:
    //   preload:false drops their modulepreload; their CSS keeps
    //   rendering via the unconditional deps.styles set.
    // MEASURED AND REJECTED (2026-08-29, v3.164.17 on prod): dropping
    // ALL modulepreloads (nuxt-vitalizer's disablePreloadLinks). PSI
    // mobile FCP improved 4.4s -> 3.2s and LCP 6.3 -> 5.2s, but the
    // parse-discovery waterfall bunched JS execution into long tasks:
    // TBT 140-390ms -> 450-620ms, Speed Index 4.4 -> 5.8s — net score
    // NEUTRAL-to-worse. The hint knob only redistributes the cost of
    // executing the eager graph; shrinking that graph is the only real
    // lever (see the mobile-perf memory for the decomposition).
    // MEASURED AND REJECTED (2026-11-04, throttled phone, both designs):
    // adding hints for only the route-boot and shared chunks. Hydration
    // finished 2-5% sooner, but they compete with the first paint's own
    // downloads: FCP +13-22% on every page.
    'build:manifest': (manifest) => {
      // Emit modulepreload hints ONLY for the entry and its
      // static-import closure (the consolidated eager chunk +
      // runtime). The SSR renderer otherwise preloads every rendered
      // component's chunk too (~66 extra links after consolidation) —
      // and Lighthouse's lantern charges every request that starts
      // before the observed LCP timestamp against its simulated
      // 1.6Mbps link, so those hints alone pinned simulated LCP at
      // ~5.2s while observed LCP is ~0.3s (2026-08-29 audit). Without
      // the hints those chunks start at hydration, which on the
      // throttled profile lands after LCP. The 2026-08-29 v3.164.17
      // experiment dropped ALL preloads and regressed TBT (waterfall
      // bunching at 450-620ms) — that was before the JS diet; TBT now
      // has 130-160ms of headroom, and the entry closure (the bulk of
      // the eval weight) keeps its hints. Rendered-component CSS is
      // unaffected: stylesheet links are emitted from the styles set,
      // not gated by ``preload``.
      const eagerKeys = new Set<string>()
      const walkImports = (key: string) => {
        if (eagerKeys.has(key)) return
        eagerKeys.add(key)
        for (const imported of manifest[key]?.imports ?? []) {
          walkImports(imported)
        }
      }
      for (const key in manifest) {
        if (manifest[key]?.isEntry) walkImports(key)
      }
      for (const key in manifest) {
        const entry = manifest[key]
        if (!entry) continue
        entry.dynamicImports = []
        if (!eagerKeys.has(key)) {
          entry.preload = false
        }
      }
    },
    // The renderer the custom-page handler (`nitro.handlers` above) wraps:
    // the one Nuxt has configured by now, re-exported from a virtual
    // module so its own path goes through Nitro's externals rules.
    'nitro:config': (nitroConfig) => {
      if (!nitroConfig.renderer) throw new Error('Nuxt configured no page renderer for the custom-page handler')
      nitroConfig.virtual = {
        ...nitroConfig.virtual,
        '#page-renderer': `export { default } from ${JSON.stringify(nitroConfig.renderer)}`,
      }
    },
  },
  // ``nuxt-ai-ready`` exposes site content to AI agents and crawlers via:
  //   /llms.txt                    — site overview + per-page markdown
  //   /<route>.md                  — on-demand markdown of any HTML page
  //   /__ai-ready/*                — optional MCP/runtime sync endpoints
  //
  // Production deployment notes (webside.gr, K8s, 2 SSR replicas):
  //   - Prerendered routes (about, contact, policy pages, …) get full
  //     metadata indexed at build time and baked into the image dump.
  //   - SSR-rendered pages (products, blog, category pages) index on first
  //     visit per pod. Sitemap-driven URL discovery still works via
  //     the sitemap (``server/plugins/sitemap-store-urls.ts``).
  //   - ``runtimeSync`` + ``cron`` are intentionally **disabled**: with two
  //     replicas each holding an ephemeral SQLite at ``.data/ai-ready``,
  //     scheduled background indexing would race and double-submit to
  //     IndexNow. Enable only when scaled to 1 replica or when migrating to
  //     shared storage (D1 / LibSQL / Turso).
  aiReady: {
    // Keep DISABLED — but not for the reasons this comment used to give,
    // both of which are now void (re-verified against the installed
    // 2.0.1, 2026-09-07):
    //
    //   * The v1.3 relative-href bug IS fixed. ``link-header.js`` now
    //     routes every href through ``resolveHeaderUrl`` -> ``resolveUrl``,
    //     which joins with site.url; live confirmation on the platform
    //     host is ``link: <https://webside.gr/>; rel="alternate"``.
    //   * A second locale HAS shipped (``en``, see i18n/locales.ts).
    //
    // The blocker is now multi-tenancy. ``detectI18n`` (dist/shared/
    // nuxt-ai-ready.*.mjs) resolves locales from the BUILD-TIME
    // @nuxtjs/i18n config, which is platform-wide, whereas locale
    // availability is PER-TENANT (``Tenant.available_locales``). Enabling
    // this would emit ``hreflang`` alternates pointing at ``/en/**`` on
    // Greek-only tenants — exactly the URLs
    // ``app/middleware/locale-available.global.ts`` 404s, so we would be
    // advertising dead links to crawlers.
    //
    // Same shape as the gate in server/middleware/1.ai-ready-gate.ts:
    // re-enable once the module can take a per-REQUEST locale set rather
    // than a build-time one.
    autoI18n: false,
    // No ``Content-Signal:`` line in robots.txt (Cloudflare's Content
    // Signals Policy, CC0, not RFC 9309). Since 3.1.0 the module writes
    // ``Content-Signal: search=yes, ai-input=yes`` when this is unset.
    // Google added it to its unsupported-directives list in April 2026,
    // and PageSpeed/Lighthouse flags every occurrence as "Unknown
    // directive". The 25-bot user-agent groups in ``robots.groups`` below
    // already gate AI access via standards-compliant Allow/Disallow.
    contentSignal: false,
    // Accept negotiation is done by server/middleware/0.markdown-negotiation.ts
    // (one hop, 200 + text/markdown, before the module's middleware). The
    // module's own negotiation cannot run on our cached routes anyway: v3
    // turns it off for any response cache without ``accept`` in
    // ``cache.varies`` and warned about each of ~30 routes per build. We
    // keep the cache key host + device class rather than fragmenting every
    // page by Accept. Explicit ``.md`` URLs, the Link headers and
    // ``llms.txt`` stay.
    contentNegotiation: false,
    // No page database. In v3 an explicit ``database`` option turns the
    // database on, and the database needs ``drizzle-orm`` (a release
    // candidate only). Nothing here needs stored pages: ``runtimeSync`` and
    // ``cron`` are off, we use none of the module's MCP/WebMCP page tools
    // (``app/plugins/webmcp.client.ts`` is our own), and the v2 database
    // under ``/tmp/ai-ready`` stayed at zero rows after visiting pages
    // (2026-10-13, node:sqlite). ``/llms.txt`` and the ``.md`` twins are
    // generated without it.
    database: false,
    // Agent Skills discovery (new in 2.3.0) is ON unless switched off:
    // ``module.ts`` resolves ``config.agentSkills === false ? false :
    // (config.agentSkills ?? {})``, so an absent key still scans
    // ``<layer rootDir>/skills/<name>/SKILL.md`` (2.3.2 sources,
    // ``src/utils/agent-skills.ts``). Each hit is published three ways —
    // ``/.well-known/agent-skills/<name>/SKILL.md``, a
    // ``/skills/<name>/SKILL.md`` mirror, and ``/SKILL.md`` when exactly one
    // local skill exists — plus a fixed index at
    // ``/.well-known/agent-skills/index.json``, served with
    // ``Access-Control-Allow-Origin: *`` and a one-hour shared-cache TTL.
    //
    // Inert today: our skills sit in ``.claude/skills`` / ``.agents/skills``
    // / ``.kiro/skills``, and a dot-prefixed parent is not ``<rootDir>/skills``,
    // so discovery finds nothing and ``resolveAgentSkillsConfig`` returns
    // ``Disabled`` on an empty list, registering no routes at all.
    //
    // Off explicitly anyway, for two reasons the default gets wrong here:
    //   * ``server/middleware/1.ai-ready-gate.ts`` gates ``/llms*.txt`` and
    //     every ``*.md``, which covers all three SKILL.md addresses — but NOT
    //     a ``.json`` index, which renders from the tenant-less site config
    //     exactly like ``/llms.txt`` does. CORS ``*`` and s-maxage make that
    //     the worst shape for a shared surface on a multi-tenant host.
    //   * Invalid frontmatter under the scanned dir is a hard build failure
    //     (``agentSkillsError`` throws), so an unrelated stray file breaks CI.
    // ``skilld`` already runs from ``prepare``; the day anything lands in a
    // root ``skills/`` both apply with no further change. Flip this on
    // together with the gate, not before.
    agentSkills: false,
    // No ``/llms-full.txt`` and no ``/sitemap.md``: both are built from
    // prerendered pages or the page database, and we have neither (above),
    // so every store served an empty file that ``/llms.txt`` and each
    // ``.md`` page linked to. The database cannot be a store's: its page
    // table keys on the route alone, with no host. ``/llms.txt`` and the
    // per-page ``.md`` twins stay.
    llmsFullTxt: false,
    sitemapMd: false,
    // The module's default (``minimal`` + ``clean``) without the Tailwind
    // conversion ``minimal`` turns on: it reads utility classes as
    // Markdown, so a ``font-bold`` h1 became ``# **title**`` and every
    // ``font-semibold`` label turned bold.
    mdreamOptions: { minimal: true, clean: true, tailwind: false },
  },
  cookieControl: {
    cookies: {
      necessary: [
        {
          id: 'n',
          name: 'cookies.necessary',
          description: 'cookies.necessary_description',
          // `REFERRAL_COOKIE`: the invitation a visitor brought to get a
          // reward they asked for, kept until they sign up, and set only
          // while the store rewards the invited friend.
          // `MARKETING_OPT_OUT_COOKIE`: the visitor's own legal refusal of
          // marketing email, kept while they sign up through a provider. It
          // tracks nothing.
          // `PAYMENT_LANGUAGE_COOKIE`: the language a shopper left for Viva's
          // payment page in, so the page they come back to is in it. It holds
          // nothing else, for a day at most.
          // `CART_NOTICE_COOKIE`: that products did not fit in the shopper's
          // cart, on its way to the page that says it and drops the cookie.
          targetCookieIds: ['i18n_redirected', 'ncc_c', 'ncc_e', 'ncc_s', REFERRAL_COOKIE, MARKETING_OPT_OUT_COOKIE, PAYMENT_LANGUAGE_COOKIE, CART_NOTICE_COOKIE],
        },
        {
          id: 'functionality_storage',
          name: 'cookies.functionality_storage',
          description: 'cookies.functionality_storage_description',
          targetCookieIds: [],
        },
      ],
      optional: [
        {
          id: 'ad_storage',
          name: 'cookies.ad_storage',
          description: 'cookies.ad_storage_description',
          targetCookieIds: [],
        },
        {
          id: 'ad_user_data',
          name: 'cookies.ad_user_data',
          description: 'cookies.ad_user_data_description',
          targetCookieIds: [],
        },
        {
          id: 'ad_personalization',
          name: 'cookies.ad_personalization',
          description: 'cookies.ad_personalization_description',
          targetCookieIds: [],
        },
        {
          id: 'analytics_storage',
          name: 'cookies.analytics_storage',
          description: 'cookies.analytics_storage_description',
          targetCookieIds: [],
        },
        {
          id: 'personalization_storage',
          name: 'cookies.personalization_storage',
          description: 'cookies.personalization_storage_description',
          targetCookieIds: [],
        },
      ],
    },
  },
  eslint: {
    checker: {
      eslintPath: 'eslint',
      lintOnStart: process.env.NODE_ENV !== 'production',
    },
    config: {
      stylistic: true,
    },
  },
  // Known, upstream-owned behaviour: ``evlog/nuxt`` prepends its own
  // Nitro error handler in front of Nuxt's (``nuxt/module.ts``,
  // ``prependNitroErrorHandler`` — no option to opt out) and answers
  // a page error itself as JSON whenever the request carries no HTML
  // signal: no ``sec-fetch-mode: navigate`` / ``sec-fetch-dest:
  // document`` and no ``text/html`` in ``Accept``
  // (``shouldSerializeNitroErrorAsJson`` in packages/evlog/src/nitro.ts,
  // "fetch/curl without HTML signals — preserve standalone Nitro JSON
  // behavior"; the HTML branch came with evloghq/evlog#391). Browsers
  // and Googlebot send ``text/html`` and get error.vue; a crawler or
  // tool sending ``Accept: */*`` gets a JSON 404 body for a page URL.
  // Nuxt's own rule is the opposite default (HTML unless JSON is asked
  // for). Not worked around here — a fix belongs upstream.
  evlog: {
    env: { service: 'grooveshop-storefront' },
    // Every request is a wide event, page renders included: a slow page
    // used to leave no trace but the internal /api calls it made, and the
    // duration keep rule (see $production) now catches the render itself.
    // Excluded: build assets, images, fonts and icons the browser pulls
    // per page view (the prefixes the rendered HTML and CSS reference, and
    // the locale messages the client loads, seen in production logs),
    // the probes, and Nuxt's internal `/__nuxt_error` re-render, which
    // would log every error page twice. Exclusions win over `include`.
    exclude: [
      '/_nuxt/**',
      '/_ipx/**',
      '/_i18n/**',
      '/img/**',
      '/platform-favicon/**',
      '/__nuxt_error**',
      '/api/_nuxt_icon/**',
      '/api/_alive',
    ],
    transport: { enabled: true },
  },
  fonts: {
    // Pre-bundled per-tenant font allowlist (shared/theme/constants.ts).
    // ``global: true`` forces @font-face emission for every family even
    // though no build-time CSS references them — @font-face is lazy, so
    // each tenant's visitors download only the family their --font-sans
    // token resolves to. Files are self-hosted under /_nuxt/fonts/** (no
    // runtime Google requests, no CSP widening).
    //
    // The declarations are NOT free though: the unconstrained cross
    // product (4 weights x 2 styles x up to 7 unicode-range subsets x
    // 12 families) emitted 472 @font-face rules = 169KB of the
    // render-blocking entry.css (36%, found 2026-08-29). Constrain to
    // what the platform can actually render: normal style only (italic
    // was 224 of the 472 faces; the rare .italic usage synthesizes
    // fine) and the subsets our locales (el/en) can produce —
    // cyrillic/vietnamese/greek-ext were dead weight on every page.
    // @nuxt/fonts 1.x hoists the global faces out of entry.css into an
    // inline <style> in every HTML response (nuxt/fonts#875: no stylesheet
    // waterfall, less layout shift), so that same cost would be paid per
    // document: server/plugins/tenant-fonts.ts keeps only the faces of the
    // families the store's tokens set. Each family's fallback metric faces
    // come from modules/font-stacks.ts.
    defaults: {
      weights: [400, 500, 600, 700],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext', 'greek'],
    },
    families: Object.entries(FONT_FAMILY_NAMES).map(([key, name]) => ({
      name,
      provider: 'google',
      global: true,
      // Families listed in FONT_WEIGHTS declare fewer faces than the
      // global default — see the byte-cost note above.
      ...(FONT_WEIGHTS[key] ? { weights: FONT_WEIGHTS[key] } : {}),
      // Only Vollkorn declares an italic; everyone else stays upright.
      ...(FONT_STYLES[key] ? { styles: FONT_STYLES[key] } : {}),
    })),
    // Every family is a Google font. @nuxt/fonts 1.x fails the build when
    // ANY enabled provider cannot initialise, and each remote provider
    // fetches its catalogue at build time: a timeout on the unused
    // googleicons provider broke main's build on 2026-10-13. Only the
    // providers the families above use stay on (local/npm are offline).
    providers: {
      googleicons: false,
      bunny: false,
      fontshare: false,
      fontsource: false,
      adobe: false,
    },
    // Resolved metadata and the downloaded files, kept between builds. CI
    // restores this directory (ci.yml, docker.yml) so a build asks Google
    // for nothing: fetching from GitHub's runners timed out on JetBrains
    // Mono in 4 of 6 builds on 2026-10-14. It sits at the project root,
    // not under node_modules, so the Docker build context carries it
    // (.dockerignore drops node_modules).
    cache: '.cache/nuxt-fonts',
  },
  i18n: {
    defaultLocale: DEFAULT_LOCALE,
    debug: false,
    // NOTE on multi-tenant SEO: i18n's ``baseUrl`` (env
    // NUXT_PUBLIC_I18N_BASE_URL) is PLATFORM-static at build time — a
    // function here does not survive the module's runtimeConfig JSON
    // serialization (verified against @nuxtjs/i18n 10.6 module.mjs:
    // options.baseUrl is defu'd into runtimeConfig.public.i18n), and
    // an empty value degrades useLocaleHead to relative links plus a
    // per-request warning. The ``tenant`` plugin therefore rewrites
    // ``public.i18n.baseUrl`` per request on the request's own copy of
    // ``public.i18n`` (server/early-plugins/runtime-config.ts; see
    // app/plugins/tenant.ts) so SSR, the
    // serialized client payload, and nuxt-site-config's baseUrl/site
    // url comparison all see the tenant origin. The localeHead
    // rebasing in ``setupPageHeader`` (app/utils/seoHead.ts) stays as
    // defense in depth.
    restructureDir: 'i18n',
    // No automatic language detection, for any tenant.
    //
    // The module can only act on `navigator.languages` in the BROWSER,
    // and `/` is SWR-cached for every visitor, so the redirect could
    // never happen server-side — it fired during hydration, patching an
    // English tree over Greek-rendered markup. Vue logged "Hydration
    // completed but contains mismatches" and then died in `insertBefore`,
    // and the visitor got an error page instead of the homepage.
    // Reproduced on the demo store 2026-09-19, three loads out of three;
    // `/` and `/en` each hydrate cleanly on their own.
    //
    // Before that it was worse in a quieter way: detection matches
    // against the BUILD-TIME locale list, which is platform-wide and
    // cannot see `Tenant.available_locales`, so on a store that serves
    // one language it resolved a locale the store does not have and
    // redirected `/` onto a prefix `locale-available.global.ts` 404s.
    //
    // So `/` always serves the tenant's own default locale — one
    // cacheable answer for everybody, and the auto-redirect on `/` that
    // Google discourages is gone with it. A visitor changes language
    // with the switcher in the header, and every `/<locale>/**` URL
    // remains directly linkable, bookmarkable and crawlable.
    detectBrowserLanguage: false,
    locales: SUPPORTED_LOCALES.map(code => ({
      code,
      ...LOCALE_PROPERTIES[code],
      files: [...LOCALE_FILES[code]],
    })),
    compilation: {
      strictMessage: false,
    },
    // `runtimeOnly` only points the `vue-i18n` alias at its runtime build
    // (@nuxtjs/i18n `module.mjs`). It does NOT drop the message compiler:
    // `@intlify/core` stays aliased to its full build, and
    // `__INTLIFY_DROP_MESSAGE_COMPILER__` follows `bundle.dropMessageCompiler`,
    // false by default. The compiler is needed: the lazy locale files
    // arrive from `/_i18n/<hash>/<locale>/messages.json` as raw strings and
    // are compiled in the browser, so `dropMessageCompiler: true` would
    // break every lazy-loaded message (verified on 10.6.0, 2026-10-27).
    bundle: {
      runtimeOnly: true,
    },
    experimental: {
      httpCacheDuration: 86400,
      typedPages: true,
      preload: true,
      stripMessagesPayload: true,
    },
  },
  icon: {
    // Brand marks no installed collection ships in its current official
    // form, as local SVG files: `i-brand-<file name>`. Google's "G" is the
    // artwork from Google's sign-in assets, unmodified (`socialProviders.ts`).
    customCollections: [
      { prefix: 'brand', dir: './app/assets/icons/brand' },
    ],
    // Resolve icons against the locally-installed @iconify-json/*
    // packages (see dependencies in package.json) instead of hitting
    // a public CDN. Each set is a chunk of the server's own, read at the
    // first icon asked of it. `externalizeIconsJson` stays off: it is
    // experimental, says so in every build, and once answered 500 for every
    // icon after a Node update; measured on 26 December 2026 it gave the same size,
    // start and memory, and 20 ms on the first icon of the largest set (#914).
    serverBundle: {
      collections: ['ant-design', 'circle-flags', 'fa-solid', 'fa6-solid', 'heroicons', 'lucide', 'heroicons-solid', 'heroicons-outline', 'mdi', 'unjs'],
    },
    // Force the CDN fallback (for icons outside the installed packs) to
    // go through the Nuxt server, not the browser. Browsers talking
    // directly to api.iconify.design tripped the site's strict
    // `connect-src` CSP; with `server-only` the fallback is a
    // same-origin request to /api/_nuxt_icon/... and the server
    // proxies upstream if needed.
    fallbackToApi: 'server-only',
    // Icon mode is `css` (app.config.ts): an icon paints once its mask is in
    // the page. The server puts the mask of every icon it draws in the HTML:
    // one of the client bundle from there, any other of `serverBundle` through
    // the module's own route (`/api/_nuxt_icon`), which it answers itself. In
    // the browser an icon outside the client bundle is asked for only when it
    // is drawn there first, so it paints late.
    //
    // So the bundle holds what the app itself draws (`scan`). Until @nuxt/icon
    // could ask its route during SSR it was also the only thing the server
    // could draw: on 2026-09-08 every icon outside it was an empty box on
    // pages that never hydrate. What a store picks in the page builder comes
    // with its page instead (`server/utils/builderIcons.ts`).
    //
    // `ts` joins the module's default globInclude (vue/jsx/tsx/md/yml)
    // because icon names live in composables — useFooterLinks,
    // useNotificationPresentation, useAccountMenus — as much as in
    // templates. The scan is scoped to the two directories that author
    // icons so `nuxt.config.ts` is not read back into itself, and the
    // generated OpenAPI client is skipped: it names no icon and is ~2MB.
    clientBundle: {
      // Both sides use `provider: 'server'`, which leaves custom collections
      // out of the bundle by default, and the app's own marks belong in it.
      includeCustomCollections: true,
      scan: {
        globInclude: ['app/**/*.{vue,ts}', 'shared/**/*.{vue,ts}'],
        globExclude: ['shared/openapi/**', 'shared/openapi-allauth/**'],
      },
      // Only names a source scan provably cannot see. Everything an
      // `.vue` or `.ts` file spells out is picked up by `scan` above —
      // listing it here too would just be a second copy to keep in sync.
      icons: [
        // @nuxt/ui's own defaults (`appConfig.ui.icons`): rendered by
        // toasts, inputs, pagination, accordions and the colour-mode
        // button, and spelled out inside node_modules, never here.
        'i-lucide:arrow-down',
        'i-lucide:arrow-up',
        'i-lucide:arrow-up-right',
        'i-lucide:chevron-down',
        'i-lucide:chevron-left',
        'i-lucide:chevron-up',
        'i-lucide:chevrons-left',
        'i-lucide:chevrons-right',
        'i-lucide:circle-x',
        'i-lucide:copy',
        'i-lucide:copy-check',
        'i-lucide:ellipsis',
        'i-lucide:eye',
        'i-lucide:eye-off',
        'i-lucide:grip-vertical',
        'i-lucide:lightbulb',
        'i-lucide:loader-circle',
        'i-lucide:minus',
        'i-lucide:monitor',
        'i-lucide:moon',
        'i-lucide:plus',
        'i-lucide:sun',
        'i-lucide:upload',
        // Chosen in the page builder, so in the DATABASE, where no scan
        // sees them: the ones stores use most (`BUILDER_ICONS`), also what
        // a blog category's icon is. Any other icon of the set brings its
        // drawing with the page that uses it (`resolveIcons`).
        ...BUILDER_ICONS.map(builderIconBundleName),
        // The phone field's country badge (`Form/CountryFlag.vue`) names a
        // flag from DATA — `i-circle-flags:<alpha2>` — so no scan sees it, and
        // the whole collection (~250 country flags) is far over the size
        // limit below. `circle-flags` is in `serverBundle` above, so any
        // flag the shopper's number resolves to loads in the browser
        // (the badge shows the ISO code until it does). Only the two
        // countries this platform ships to are inlined, so a saved Greek or
        // Cypriot number paints its flag in the server-rendered HTML.
        'i-circle-flags:cy',
        'i-circle-flags:gr',
      ],
      // Hard build failure, not a silent truncation, if the bundle grows
      // past this. Sized just above the measured scan output so an
      // accidental collection-wide import is caught in CI.
      sizeLimitKb: 256,
    },
  },
  image: {
    provider: 'ipx',
    format: ['avif', 'webp'],
    ipx: {
      maxAge: 60 * 60 * 24 * 365,
    },
    providers: {
      mediaStream: {
        name: 'mediaStream',
        provider: '~/providers/mediaStream',
        options: {
          baseURL: process.env.NUXT_PUBLIC_MEDIA_STREAM_PATH,
          width: 100,
          height: 100,
          fit: 'contain',
          position: 'entropy',
          background: 'transparent',
          trimThreshold: 0,
        },
      },
      // Pass-through provider: returns the URL untouched (no IPX/sharp
      // rasterization). Used via ``provider="none"`` for vector SVG logos
      // so they stay crisp instead of being rasterized to a tiny bitmap.
      none: {
        name: 'none',
        provider: 'none',
      },
    },
    screens: {
      xs: 320,
      sm: 640,
      md: 768,
      lg: 1024,
      xl: 1280,
      xxl: 1536,
    },
  },
  linkChecker: {
    report: {
      html: true,
      markdown: true,
    },
    debug: false,
    enabled: process.env.NODE_ENV !== 'production',
    failOnError: false,
  },
  ogImage: {
    enabled: false,
  },
  prerender: {
    crawlLinks: false,
    ignore: ['/_ipx/'],
  },
  // ``@nuxtjs/robots`` (shipped via @nuxtjs/seo). Defines explicit
  // User-agent groups so RFC 9309-aware crawlers (and isitagentready.com
  // checkers) see per-bot rules in addition to the wildcard. The
  // wildcard allows all paths and Content-Signal directives, controlled
  // separately by ``aiReady.contentSignal``, opt the site into AI
  // training/search/RAG. Account/cart/checkout/api are off-limits to
  // every crawler — they're behind auth and have no value to indexers.
  //
  // ``/api/`` is disallowed on purpose (storefront #700). Every public page
  // is server-rendered at its own address, and the store's sitemap lists its
  // posts, categories and products, so a rendering crawler needs none of the
  // Nuxt server's JSON routes. What a page asks `/api` for after hydration is
  // either the visitor's own (session, cart, consent, analytics) or more of
  // what those pages already serve (a blog band's next posts, each on its own
  // post page). A crawler that fetched them would start cart sessions and
  // spend crawl budget on copies of content it can read elsewhere.
  // @nuxtjs/robots warns about an `/api` or `/api/` disallow and has no
  // option to turn the check off; it compares the two literal strings. The
  // wildcard form below is the same rule (RFC 9309 matches by prefix, so
  // `/api/` and `/api/*` select the same URLs) and states the decision.
  robots: {
    // Nothing here reads `useBotDetection`, and it runs `useStorage` when
    // its module loads, which put a second VueUse in the client entry and
    // a localStorage watcher on every page. `clientFacts.ts` is what flags
    // a bot, and `nuxt-ai-ready` calls the package's own `getBotInfo`.
    botDetection: false,
    disallow: ['/account/', '/cart', '/checkout', '/api/*'],
    groups: [
      {
        userAgent: [
          'GPTBot',
          'OAI-SearchBot',
          'ChatGPT-User',
          'ClaudeBot',
          'Claude-Web',
          'anthropic-ai',
          'Google-Extended',
          'PerplexityBot',
          'Perplexity-User',
          'Applebot-Extended',
          'Bytespider',
          'Amazonbot',
          'Meta-ExternalAgent',
          'Meta-ExternalFetcher',
          'CCBot',
          'cohere-ai',
          'Diffbot',
          'DuckAssistBot',
          'PetalBot',
          'YouBot',
          'Timpibot',
          'ImagesiftBot',
          'omgili',
          'omgilibot',
          'FriendlyCrawler',
        ],
        allow: ['/'],
        disallow: ['/account/', '/cart', '/checkout', '/api/*'],
      },
    ],
  },
  schemaOrg: {
    enabled: true,
    minify: true,
    // No default WebSite/WebPage nodes: with @nuxtjs/i18n installed they
    // take their languages from the platform's locale list, which every
    // store shares, so a Greek-only store declared `en-US` and a
    // translation at `/en` (a 404). app.vue defines both from the
    // languages the store serves.
    defaults: false,
  },
  scripts: {
    assets: {
      integrity: 'sha384',
    },
    // Registry entries are infrastructure-only (types, env-var runtime
    // config, bundling). ``trigger: false`` is the documented v1 form
    // for composable-driven scripts: a bare ``{}`` makes the registry
    // plugin initialize the script instance at boot and every later
    // ``useScript*`` call reuses that instance IGNORING its own
    // options — which silently dropped the consumers' id/trigger/
    // defaultConsent and killed GA page tracking (2026-07-12).
    // ``proxy: false`` on EVERY entry keeps the module's first-party
    // proxy infrastructure fully disabled (``anyNeedsProxy`` in the
    // module is computed ONLY from these registry entries). With the
    // proxy on, the bundler AST-rewrites vendor URLs inside bundled
    // scripts to ``/_scripts/p/<domain>`` — but the runtime allowlist
    // only covers registry-registered domains, so non-registry bundled
    // scripts (Meta/TikTok pixels) chain-loaded resources that 403'd
    // ("Domain not allowed") and were refused by strict MIME checking
    // (prod 2026-07-12). Composable-level opt-outs CANNOT fix this:
    // ``isProxyDisabled`` reads exclusively from these config entries.
    registry: {
      // bundle:false — registry bundling fetches gtag at IMAGE BUILD
      // time with whatever id the build env carries, baking one
      // tenant's GA container config into the shared image. Analytics
      // are per-tenant: load from the vendor at runtime instead.
      googleAnalytics: { trigger: false, proxy: false, bundle: false },
      stripe: { trigger: false, proxy: false },
    },
  },
  seo: {
    // The module's canonical redirect runs as MODULE middleware —
    // written when the per-tenant URL was pushed by a later route
    // middleware (server/plugins/tenant-site-config.ts now) — so it
    // compared every host against the env-frozen platform site URL
    // and 301'd every other tenant's storefront onto tenant #1's
    // domain. server/middleware/5.tenant-canonical.ts is the
    // tenant-aware replacement.
    redirectToCanonicalSiteUrl: false,
  },
  sitemap: {
    // Single-sitemap mode (a plain <urlset> at /sitemap.xml). ``true``
    // produced a /sitemap_index.xml + per-locale /__sitemap__/el-GR.xml
    // split, for every store at once (a build-time setting) and to no
    // purpose below 50,000 addresses or 50 MB, which
    // ``server/plugins/sitemap-limits.ts`` tells of in time (splitting a
    // larger store's: #967), and it broke nuxt-ai-ready's
    // sitemap discovery: @nuxtjs/sitemap v8 moved the ``sitemaps`` map
    // out of runtimeConfig into a virtual module, so nuxt-ai-ready
    // falls back to probing /sitemap.xml, which in index mode is a 307
    // redirect it can't parse → /llms.txt shipped with NO pages list.
    // Must stay explicitly ``false``: the i18n auto-mapping only backs
    // off when ``sitemaps !== false`` fails, an absent key re-enables
    // the per-locale split. robots.txt Sitemap: line updates itself.
    sitemaps: false,
    // No XSLT stylesheet. nuxt-sitemap defaults ``xsl`` to
    // ``/__sitemap__/style.xsl`` and injects a
    // ``<?xml-stylesheet type="text/xsl"?>`` PI into /sitemap.xml so a
    // human sees a styled table. But Chrome is REMOVING XSLT: the
    // kill-switch already ships to Stable via field trials (seen live on
    // Chrome 151) ahead of the hard removal in Chrome 158 (2026-11-17),
    // and Firefox/WebKit have announced the same. With XSLT disabled the
    // browser refuses the transform AND its own native XML pretty-viewer
    // (itself XSLT-based) dies too — so the PI leaves a BLANK white page.
    // Dropping the PI lets the browser fall back to raw-XML rendering
    // (visible, if unstyled). Crawlers never used the stylesheet, so SEO
    // is unaffected. The styling was cosmetic; a dead-on-arrival
    // dependency is not worth keeping.
    xsl: false,
    exclude: [
      '/account',
      '/account/2fa',
      '/account/2fa/**',
      '/account/addresses',
      '/account/addresses/**',
      '/account/email',
      '/account/favourites/**',
      '/account/help',
      '/account/orders',
      '/account/orders/**',
      '/account/password/change',
      '/account/provider/**',
      '/account/providers',
      '/account/reviews',
      '/account/security',
      '/account/sessions',
      '/account/settings',
      '/account/reauthenticate',
      '/account/reauthenticate/**',
      // The page builder's staff shell: `robots: false` on the page too.
      '/_builder',
      '/_builder/preview/**',
      '/_builder/template/**',
      '/cart',
      '/checkout',
      '/feedback',
      // The withdrawal form: `robots: false` on the page too.
      '/withdrawal',
      // Confirmation links from emails; `robots: false` on the page too.
      '/newsletter/**',
      '/alerts/**',
      '/email/**',
      // The legal routes are deliberately NOT listed here. `exclude` is
      // applied to the FINAL url set — sources included
      // (`resolveSitemapEntries` filters `sources.flatMap(s => s.urls)`)
      // — so excluding them would drop them for every tenant, including
      // the ones that have the document. They are gated per tenant in
      // `server/plugins/sitemap-tenant-gate.ts` instead.
    ],
    // No `sources`: the store's own URLs are added in-process by
    // `server/plugins/sitemap-store-urls.ts` (`sitemap:sources`), so a
    // failed read keeps the sitemap out of every cache.
    // The module's own cache is off: it keeps the sitemap under a
    // `sitemap` storage base that nothing mounts, i.e. in each pod's
    // memory, keyed by a hash of the host and its other parts. Every pod
    // then served its own copy for 24 hours and no purge could reach it:
    // fyteia's sitemap kept listing `/products` after the store switched
    // its catalogue off (2026-10-15). The `/sitemap.xml` route rule
    // caches the response instead, in the Redis `cache` mount, per host
    // (`sitemap_seo` purges it per store).
    cacheMaxAgeSeconds: false,
  },
  // @nuxtjs/seo 6 installs nuxt-skew-protection, which keeps the assets of
  // earlier builds after a deploy. It stores them under
  // ``node_modules/.cache/nuxt-seo/skew-protection`` and our image build
  // starts from a clean checkout, so nothing would survive from one image
  // to the next; and it warns on the one-year immutable ``Cache-Control``
  // of the ``/img/**``, ``/screenshots/**``, favicon and asset-extension
  // route rules (its retention window is 30 days). Off until deploys keep
  // old builds somewhere (``skewProtection.storage``).
  skewProtection: false,
})
