import type { IncomingMessage, ServerResponse } from 'node:http'
import { beforeAll, describe, expect, it } from 'vitest'
import { themeDefaultsFor } from '../../shared/theme/defaults'
import { makeProductPoints } from '../fixtures/loyalty'
import { makeProduct, makeProductCard } from '../fixtures/product'
import { makeCategory, makeProductSearchResponse } from '../fixtures/productFilters'
import { makePublicValues } from '../fixtures/publicValues'
import { validTenantConfig } from '../fixtures/tenantConfig'
import { zCheckoutLegalDocumentEnum } from '../../shared/openapi/zod.gen'
import { BROWSER_ACCEPT, markupWithoutScriptsAndStyles, requestWithHost, sendJson, waitUntilServing } from '../helpers/e2e'
import { Window } from 'happy-dom'
import { postDetail } from './blogComments'

/**
 * Does a PAGE still render?
 *
 * Nothing in CI answered that before this file. The unit and nuxt
 * projects mock `useFetch` and assert composables in isolation; the
 * only e2e spec drives one internal API route. Both were green for
 * storefront v3.170.1, which returned **500 on every page route for
 * every tenant** in production: `usePageConfig` (now `useBuilderPage`) and `useNavigation`
 * read the locale through `useNuxtApp().$i18n`, which is `undefined`
 * outside @nuxtjs/i18n's own setup plugin, so destructuring it threw
 * during SSR. Server routes and `/robots.txt` kept working, which is
 * why every existing test passed.
 *
 * So this asserts the one thing they could not: a real Nitro server,
 * a real SSR render, a 200 and HTML that proves the locale resolved.
 * It is a smoke test on purpose — it says nothing about how a page
 * LOOKS, only that rendering it does not throw — plus the statuses a
 * crawler sees, which only a real render produces: the SSR 404/503 a
 * page body throws, the login redirect, the unserved-locale 404.
 *
 * Registered by test/e2e/storefront.spec.ts, which boots the one dev
 * server every e2e suite shares; the harness (fake Django, dev server,
 * `Host`-preserving requests) is test/helpers/e2e.ts.
 */

const TENANT_HOST = 'render-smoke.localhost'

/**
 * A second host resolving to the `ekfyseosfyteias` schema, so the SAME
 * server can be asked whether the per-tenant chrome seam still fires.
 * The tenant's navbar and footer are lazy components looked up by
 * schema in `chromeRegistry`; if the key drifts or `schemaName` is not
 * populated during SSR, they silently never render and the tenant is
 * served the platform's chrome instead — a failure that looks like a
 * design regression, not an error, and that no other test would catch.
 */
const VARIANT_HOST = 'fyteia-smoke.localhost'
const VARIANT_SCHEMA = 'ekfyseosfyteias'
// From the variant footer's <i18n> block (Chrome/variants/ekfyseosfyteias/Footer.vue).
const FOOTER_INVITATION = 'Ελάτε να μας βρείτε στη Φυτειά.'
// Resolves to the `webside` schema, whose whole storefront is a webside
// variant tree (app/components/variants/webside/).
const WEBSIDE_HOST = 'webside-smoke.localhost'
// A store that serves Greek only (`availableLocales: ['el']`), for the
// `locale-available` gate: every platform locale exists as a ROUTE on
// every store, so only that middleware keeps `/en/**` off this one.
const GREEK_ONLY_HOST = 'el-only-smoke.localhost'
// The platform's own storefront (`isPlatformStorefront`), the one store
// that serves nuxt-ai-ready's `/llms.txt` and `.md` mirrors.
const PLATFORM_STORE_HOST = 'platform-smoke.localhost'

// A merchant's custom page: the one page the stub publishes, served by
// the catch-all `[slug]` page.
const CUSTOM_PAGE_SLUG = 'our-story'

// Content that fails upstream, for the 5xx → 503 mapping.
const OUTAGE_CONTENT_SLUG = 'outage'
/** The one product the stub serves by id, and the slug it answers to. */
const FAQ_CATEGORY_ID = 77
const FAQ_CATEGORY_SLUG = 'chargers'
const SLUG_PRODUCT_ID = 321
const SIBLING_PRODUCT_ID = 322
// The editor's accordion: one question, one collapsed section that is not.
const SLUG_PRODUCT_DESCRIPTION = '<details class="mce-accordion"><summary>Πόσο κρατάει;</summary><p>Δύο μέρες.</p></details>'
  + '<details class="mce-accordion"><summary>Σημειώσεις</summary><p>Κάτι.</p></details>'
const SLUG_PRODUCT_SLUG = 'bluetooth-speaker'
const OUTAGE_LAYOUT_SLUG = 'outage-page'

function request(path: string, host = TENANT_HOST, headers: Record<string, string> = {}) {
  return requestWithHost(path, host, headers)
}

/**
 * `X-Forwarded-Host` of every allauth-config request, by arrival.
 * Every render that runs the session bootstrap (app/plugins/setup.ts)
 * loads the allauth config, and the proxy forwards the tenant host,
 * so a host absent here is a render that skipped the bootstrap.
 */
const configRequestHosts: string[] = []

const TEXTS_DOWN_HOST_PREFIX = 'texts-down'
/** One host per request the upstream got for the texts of a store whose texts are down. */
const textsDownRequests: string[] = []

const THEME_DOWN_HOST_PREFIX = 'theme-down'
/** The store whose texts fail slowly: visitors who ask for a page together then share one render. */
const TEXTS_DOWN_JOINED_HOST = 'texts-down-joined.localhost'
const THEME_PUBLISHED_HOST_PREFIX = 'theme-published'
/** One host per request the upstream got for the release of a store whose release cannot be read. */
const themeDownRequests: string[] = []
/** The theme document the store `theme-published*` has released: Volt's own with a rounder corner. */
const PUBLISHED_THEME = { ...themeDefaultsFor('volt'), radius: '0.5rem' }

const SECTIONS_DOWN_HOST_PREFIX = 'sections-down'
/** The stores whose failing reads work again. */
const sectionsUp = new Set<string>()
const STORE_SECTION = 'Ενότητα του καταστήματος'
const SECTIONS_POST_ID = 77
const SECTIONS_POST_PATH = `/blog/post/${SECTIONS_POST_ID}/arthro`
/** A store whose contact page lists products, which cannot be read at first. */
const PRODUCTS_DOWN_HOST = 'products-down.localhost'

// The default design's store, and webside's, for the search count below.
const SEARCH_COUNT_HOST = 'search-count.localhost'
/** The query of every products search the upstream got for those stores. */
const searchRequests: URLSearchParams[] = []

/**
 * The fake Django for these pages. Permissive by design: the point is
 * to exercise the RENDER, so it answers whatever shape each route needs
 * and nothing here depends on the data. The builder's published read 404s
 * deliberately (`page_not_published`): that is the normal state of a page
 * the store has not built, so the pages render their own content and the
 * test does not need a document fixture to stay in step with the seeders.
 */
export function pageRenderUpstream(req: IncomingMessage, res: ServerResponse, reqUrl: URL): void {
  if (reqUrl.pathname.endsWith('/tenant/resolve')) {
    const domain = reqUrl.searchParams.get('domain') ?? ''
    sendJson(res, validTenantConfig(domain, {
      // The whole point of the /en assertions below.
      availableLocales: domain.startsWith('el-only') ? ['el'] : ['el', 'en'],
      isPlatformStorefront: domain === PLATFORM_STORE_HOST,
      socialsYoutube: domain === PLATFORM_STORE_HOST ? 'https://www.youtube.com/@store' : '',
      socialsDiscord: domain === PLATFORM_STORE_HOST ? 'https://discord.gg/invite' : '',
      blogEnabled: true,
      features: { ...validTenantConfig(domain).features, blog: true },
      // ...and of the chrome-variant assertions at the end.
      schemaName: domain.startsWith('fyteia-smoke') || domain === `${SECTIONS_DOWN_HOST_PREFIX}-fyteia.localhost`
        ? VARIANT_SCHEMA
        : domain.startsWith('webside-smoke') || domain === `${SECTIONS_DOWN_HOST_PREFIX}-webside.localhost`
          ? 'webside'
          : 'test',
    }))
    return
  }

  if (reqUrl.pathname.endsWith('/_allauth/app/v1/config')) {
    configRequestHosts.push(String(req.headers['x-forwarded-host']))
  }

  // The release's own read: its groups and the list of its pages.
  if (reqUrl.pathname.endsWith('/builder/published')) {
    const host = String(req.headers['x-forwarded-host'])
    if (host.startsWith(THEME_DOWN_HOST_PREFIX)) {
      themeDownRequests.push(host)
      sendJson(res, { detail: 'Service unavailable.' }, 503)
      return
    }
    sendJson(res, {
      release: 1,
      locale: 'el',
      embeddedVideos: [],
      theme: host.startsWith(THEME_PUBLISHED_HOST_PREFIX)
        ? { key: 'theme', version: 1, sections: {}, order: [], settings: PUBLISHED_THEME }
        : null,
      groups: {},
      pages: [{ key: CUSTOM_PAGE_SLUG, kind: 'page', updatedAt: '2026-11-01T10:00:00+00:00' }],
    })
    return
  }

  const upstreamHost = String(req.headers['x-forwarded-host'])
  const pageKey = reqUrl.pathname.match(/\/builder\/published\/(.+)$/)?.[1]
  if (upstreamHost === PRODUCTS_DOWN_HOST && reqUrl.pathname.endsWith('/product') && !sectionsUp.has(upstreamHost)) {
    sendJson(res, { detail: 'Service unavailable.' }, 503)
    return
  }
  if (upstreamHost.startsWith(SECTIONS_DOWN_HOST_PREFIX) && reqUrl.pathname.endsWith(`/blog/post/${SECTIONS_POST_ID}`)) {
    sendJson(res, postDetail(SECTIONS_POST_ID, 'arthro', 0))
    return
  }
  // Stores that put a section on every page: one's documents cannot be read at first.
  if (pageKey && (upstreamHost.startsWith(SECTIONS_DOWN_HOST_PREFIX) || upstreamHost === PRODUCTS_DOWN_HOST)) {
    if (upstreamHost !== PRODUCTS_DOWN_HOST && !sectionsUp.has(upstreamHost)) {
      sendJson(res, { detail: 'Service unavailable.' }, 503)
      return
    }
    sendJson(res, {
      release: 1,
      locale: 'el',
      embeddedVideos: [],
      theme: null,
      groups: {},
      page: {
        key: `template:${pageKey}`,
        version: 1,
        settings: {},
        sections: {
          own: upstreamHost === PRODUCTS_DOWN_HOST
            ? { type: 'products_grid@5', settings: { heading: STORE_SECTION, products: { mode: 'filter', ordering: 'newest', limit: 4 } } }
            : { type: 'rich_text@1', settings: { content: `<p>${STORE_SECTION}</p>` } },
        },
        order: ['own'],
      },
    })
    return
  }

  if (reqUrl.pathname.endsWith(`/builder/published/${OUTAGE_LAYOUT_SLUG}`)) {
    sendJson(res, { detail: 'Internal server error.' }, 500)
    return
  }

  if (reqUrl.pathname.endsWith(`/builder/published/${CUSTOM_PAGE_SLUG}`)) {
    sendJson(res, {
      release: 1,
      locale: 'el',
      embeddedVideos: [],
      theme: null,
      groups: {},
      page: {
        key: `page:${CUSTOM_PAGE_SLUG}`,
        version: 1,
        settings: { seoTitle: 'Η ιστορία μας' },
        sections: {},
        order: [],
      },
    })
    return
  }

  // The store's edited texts: none, except for the host whose texts are down.
  if (reqUrl.pathname.endsWith('/texts/overrides')) {
    const host = String(req.headers['x-forwarded-host'])
    if (host.startsWith(TEXTS_DOWN_HOST_PREFIX)) textsDownRequests.push(host)
    const down = () => sendJson(res, { detail: 'Service unavailable.' }, 503)
    if (host === TEXTS_DOWN_JOINED_HOST) setTimeout(down, 500)
    else if (host.startsWith(TEXTS_DOWN_HOST_PREFIX)) down()
    else sendJson(res, {})
    return
  }

  // The products search answers the listing's page of products AND the
  // filter column's counts and ranges (`sidebar_facets`).
  if (reqUrl.pathname.endsWith('/search/product')) {
    if ([SEARCH_COUNT_HOST, WEBSIDE_HOST].includes(String(req.headers['x-forwarded-host']))) searchRequests.push(reqUrl.searchParams)
    sendJson(res, makeProductSearchResponse({
      facetDistribution: { category: { 1: 1 }, brand: { 1: 1 }, attributeValues: { 1: 1 } },
      facetStats: {
        effectivePrice: { min: 1, max: 100 },
        likesCount: { min: 0, max: 10 },
        viewCount: { min: 0, max: 100 },
      },
    }))
    return
  }

  // The product list answers its slim card rows: what the home rails, the
  // sitemap and the RSS feed read.
  // A signed-in cart's points, every product at once.
  if (reqUrl.pathname.endsWith('/loyalty/product/points')) {
    const ids = (reqUrl.searchParams.get('productIds') ?? '').split(',').filter(Boolean).map(Number)
    sendJson(res, ids.map(productId => makeProductPoints({ productId })))
    return
  }

  // The product's variant group: it and a sibling, differing by colour.
  if (reqUrl.pathname.endsWith(`/product/${SLUG_PRODUCT_ID}/variants`)) {
    const variant = (id: number, slug: string, valueId: number) => ({
      ...makeProduct({ id }),
      discountPercent: 0,
      slug,
      attributeValues: [{ id, attributeId: 5, attributeName: 'Χρώμα', isVariant: true, schemaProperty: 'color', attributeValueId: valueId, value: 'Χρώμα', createdAt: '2026-01-01T00:00:00Z' }],
    })
    sendJson(res, {
      axes: [{ id: 5, name: 'Χρώμα', schemaProperty: 'color', values: [{ id: 1, value: 'Μαύρο' }, { id: 2, value: 'Άσπρο' }] }],
      variants: [variant(SLUG_PRODUCT_ID, SLUG_PRODUCT_SLUG, 1), variant(SIBLING_PRODUCT_ID, 'white', 2)],
    })
    return
  }

  // One category, whose description answers a question.
  if (reqUrl.pathname.endsWith(`/product/category/${FAQ_CATEGORY_ID}`)) {
    sendJson(res, {
      ...makeCategory({ id: FAQ_CATEGORY_ID, name: { el: 'Φορτιστές', en: 'Chargers' } }),
      slug: FAQ_CATEGORY_SLUG,
      children: [],
      translations: { el: { name: 'Φορτιστές', description: SLUG_PRODUCT_DESCRIPTION, seoTitle: '', seoDescription: '', seoKeywords: '' } },
    })
    return
  }

  // One product, by id: the page behind the stale-slug redirects below.
  if (reqUrl.pathname.endsWith(`/product/${SLUG_PRODUCT_ID}`)) {
    sendJson(res, {
      ...makeProduct({
        id: SLUG_PRODUCT_ID,
        translations: { el: { name: 'Προϊόν', description: SLUG_PRODUCT_DESCRIPTION, seoTitle: '', seoDescription: '', seoKeywords: '' } },
      }),
      slug: SLUG_PRODUCT_SLUG,
      weight: { unit: 'g', value: 105 },
      variantGroup: 9,
      variantGroupTitle: 'Ομάδα',
      attributes: [
        { id: 1, attributeId: 1, attributeName: 'Χωρητικότητα', isVariant: false, schemaProperty: '', attributeValueId: 1, value: '5000 mAh', createdAt: '2026-01-01T00:00:00Z' },
        { id: 2, attributeId: 5, attributeName: 'Χρώμα', isVariant: true, schemaProperty: 'color', attributeValueId: 1, value: 'Μαύρο', createdAt: '2026-01-01T00:00:00Z' },
      ],
      priceDropAlertsEnabled: false,
      ratingDistribution: [],
      productSafety: null,
    })
    return
  }

  // Before the lists: a page is named by its type, and `product` is one.
  if (reqUrl.pathname.includes('/builder/published/')) {
    sendJson(res, { detail: 'Not found.', code: 'page_not_published' }, 404)
    return
  }

  // Filtered by `id_In` (the hero's chips), the cards of those ids.
  if (reqUrl.pathname.endsWith('/product')) {
    const ids = reqUrl.searchParams.get('id_In')?.split(',').map(Number)
    const results = ids ? ids.map(id => makeProductCard({ id })) : [makeProductCard()]
    sendJson(res, { count: results.length, links: {}, results })
    return
  }

  if (reqUrl.pathname.endsWith(`/content-page/${OUTAGE_CONTENT_SLUG}`)) {
    sendJson(res, { detail: 'Internal server error.' }, 500)
    return
  }

  // The legal routes render the tenant's own ContentPage and 404
  // when there is none — an absent legal document is a real 404, not
  // a cue to render an empty page. Every tenant is seeded these at
  // provisioning, so the upstream always has one and the stub
  // mirrors that. The body is sectioned because the page derives its
  // table of contents from the document's own headings.
  if (reqUrl.pathname.includes('/content-page/')) {
    const slug = reqUrl.pathname.split('/').filter(Boolean).pop() ?? ''
    const translation = {
      title: 'Νομικό έγγραφο',
      body: '<section id="scope"><h2>Πεδίο εφαρμογής</h2><p>Κείμενο.</p></section>',
    }
    // `privacy` exists in Greek only — the state of a store whose
    // merchant has not translated a document, and what the
    // fallback assertions below render through. Everything else
    // carries both, so the plain route table stays unaffected.
    const translations = slug === 'privacy'
      ? { el: translation }
      : { el: translation, en: translation }
    sendJson(res, {
      id: 1,
      uuid: '00000000-0000-4000-8000-000000000000',
      slug,
      translations,
      embeddedVideos: [],
      // Django names the languages whose body shows something: the
      // storefront's contract (`ContentPage.translatedLocales`).
      translatedLocales: Object.keys(translations),
      isPublished: true,
      publishedAt: '2026-01-01T00:00:00Z',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      // The version of each language's text, for a page an order records
      // the acceptance of (the terms and the privacy policy), else null.
      contentHashes: zCheckoutLegalDocumentEnum.safeParse(slug).success
        ? Object.fromEntries(Object.keys(translations).map(locale => [locale, '0'.repeat(64)]))
        : null,
    })
    return
  }

  if (reqUrl.pathname.endsWith('/settings/public')) {
    // Every flag resolves to its caller's fallback, none of the structured
    // settings is configured, and the scalars are the platform's declared ones.
    sendJson(res, {
      settings: {},
      announcementBar: null,
      authPanel: null,
      fundingBanner: { enabled: false },
      storeOffices: [],
      businessHours: null,
      contactAttachmentsTypes: [],
      values: makePublicValues(),
      withdrawalPeriodDays: 14,
      withdrawalTakesGiftCards: false,
    })
    return
  }

  sendJson(res, { count: 0, results: [], links: {} })
}

/** The Schema.org nodes a page serves. */
function jsonLdGraph(body: string): Array<Record<string, unknown>> {
  const json = body.match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)?.[1]
  return (JSON.parse(json ?? '{}') as { '@graph'?: Array<Record<string, unknown>> })['@graph'] ?? []
}

export function describePageRenders(): void {
  describe('every public page renders', () => {
    beforeAll(async () => {
      await waitUntilServing('/robots.txt', TENANT_HOST, 90000)
    }, 120000)

    // `prefix_except_default`: Greek is unprefixed, English lives under
    // /en. Both halves are listed so a locale that renders only on one
    // side is a failure rather than a gap in the table.
    const ROUTES: ReadonlyArray<readonly [string, string]> = [
      ['/', 'el-GR'],
      ['/en', 'en-US'],
      ['/products', 'el-GR'],
      ['/en/products', 'en-US'],
      ['/blog', 'el-GR'],
      ['/en/blog', 'en-US'],
      ['/contact', 'el-GR'],
      ['/en/contact', 'en-US'],
      ['/withdrawal', 'el-GR'],
      ['/en/withdrawal', 'en-US'],
      ['/privacy-policy', 'el-GR'],
      ['/en/privacy-policy', 'en-US'],
      // The fourth legal route. It rendered an empty stub while sitting in
      // LEGAL_ROUTE_SLUGS, so the /info/<slug> redirect pointed a
      // published document at a blank page in production.
      ['/return-policy', 'el-GR'],
      // A guest auth page and the cart: neither is section-driven, so they
      // prove the plain page-body seam (app/utils/variantRegistry.ts)
      // renders, not just the layouts that happen to have a fallback.
      ['/account/login', 'el-GR'],
      ['/en/account/login', 'en-US'],
      ['/cart', 'el-GR'],
    ]

    // Every page file is a shell that mounts its body through
    // `resolvePage`; the body is where `createError(404)` is thrown. A
    // status thrown one component down must still become the RESPONSE
    // status — a 200 error page is a soft-404 on every unpublished layout
    // and every unknown product.
    it.each([
      // No published `about` layout on the stub backend.
      ['/about'],
      // The catch-all [slug] route with no layout behind it.
      ['/no-such-page'],
      // Refused by the catch-all's `validate` (shared/utils/customPageSlug.ts)
      // before any layout is asked for.
      ['/Our-Story'],
      ['/products/999999/unknown-product'],
    ])('answers 404 when the body of %s throws it', async (path) => {
      // A browser Accept: without it the error handler answers JSON on
      // purpose (API clients and crawlers of `.md` variants get data, not
      // a page), which is a separate contract from the one under test.
      const { statusCode, body } = await request(path, TENANT_HOST, BROWSER_ACCEPT)

      expect(statusCode, body.slice(0, 900)).toBe(404)
      // The error page is a real render in the visitor's locale, not a
      // bare Nitro JSON body.
      expect(body).toContain('lang="el-GR"')
    }, 60000)

    // An upstream outage is temporary: 503, so a crawler retries instead
    // of de-indexing the page, and error.vue's one-shot reload can heal it.
    it.each([
      [`/info/${OUTAGE_CONTENT_SLUG}`],
      [`/${OUTAGE_LAYOUT_SLUG}`],
    ])('answers 503 when the upstream fails behind %s', async (path) => {
      const { statusCode, body } = await request(path, TENANT_HOST, BROWSER_ACCEPT)

      expect(statusCode, body.slice(0, 900)).toBe(503)
    }, 60000)

    // A page type a static route renders, at its own name: `/` owns the
    // home layout, and the catch-all used to serve a second copy of it
    // at `/home` (STATIC_LAYOUT_ROUTES).
    it.each([
      ['/home', '/'],
      ['/en/home', '/en'],
    ])('moves %s to %s for good', async (path, target) => {
      const { statusCode, location } = await request(path, TENANT_HOST, BROWSER_ACCEPT)

      expect(statusCode).toBe(301)
      expect(location).toBe(target)
    }, 60000)

    // `[slug]` is decorative, so a stale one is a second address of the same
    // page: the response is a permanent redirect to the product's own path,
    // in the visitor's language, with the query kept.
    it.each([
      [`/products/${SLUG_PRODUCT_ID}/an-old-slug`, `/products/${SLUG_PRODUCT_ID}/${SLUG_PRODUCT_SLUG}`],
      [`/en/products/${SLUG_PRODUCT_ID}/an-old-slug`, `/en/products/${SLUG_PRODUCT_ID}/${SLUG_PRODUCT_SLUG}`],
      [`/products/${SLUG_PRODUCT_ID}/an-old-slug?page=2`, `/products/${SLUG_PRODUCT_ID}/${SLUG_PRODUCT_SLUG}?page=2`],
    ])('moves the stale %s to its own path for good', async (path, target) => {
      const { statusCode, location } = await request(path, TENANT_HOST, BROWSER_ACCEPT)

      expect(statusCode).toBe(301)
      expect(location).toBe(target)
    }, 60000)

    it('does not redirect a product asked for at its own slug', async () => {
      const { statusCode, location } = await request(`/products/${SLUG_PRODUCT_ID}/${SLUG_PRODUCT_SLUG}`, TENANT_HOST, BROWSER_ACCEPT)

      expect(statusCode).toBe(200)
      expect(location).toBeUndefined()
    }, 60000)

    // A guest sent to sign in comes back to the page (`returnTarget`): with
    // its query where the page's query is its view (the orders' page and
    // order, `signInReturn: 'path-and-query'`), and without it elsewhere,
    // where a query can hold a payment session or a token. The login page
    // keeps the visitor's locale prefix.
    it.each([
      ['/account/orders?page=2&ordering=-createdAt', '/account/login', '/account/orders?page=2&ordering=-createdAt'],
      ['/en/account/orders?page=2&ordering=-createdAt', '/en/account/login', '/en/account/orders?page=2&ordering=-createdAt'],
      ['/account?session_id=cs_live_secret', '/account/login', '/account'],
      ['/en/account/loyalty?session_id=cs_live_secret', '/en/account/login', '/en/account/loyalty'],
    ])('redirects a guest from %s to %s with %s as next', async (path, login, next) => {
      const { statusCode, location } = await request(path, TENANT_HOST, BROWSER_ACCEPT)

      expect(statusCode).toBe(302)
      const target = new URL(location ?? '', 'http://storefront.invalid')
      expect(target.pathname).toBe(login)
      expect(target.searchParams.get('next')).toBe(next)
    }, 60000)

    describe('on a store that serves one locale', () => {
      it.each([['/en'], ['/en/products']])('answers 404 for %s', async (path) => {
        const { statusCode, body } = await request(path, GREEK_ONLY_HOST, BROWSER_ACCEPT)

        expect(statusCode, body.slice(0, 900)).toBe(404)
      }, 60000)

      it('still serves its own locale', async () => {
        const { statusCode, body } = await request('/products', GREEK_ONLY_HOST)

        expect(statusCode, body.slice(0, 900)).toBe(200)
        expect(body).toContain('lang="el-GR"')
      }, 60000)
    })

    it.each(ROUTES)('renders %s', async (path, lang) => {
      const { statusCode, body } = await request(path)

      expect(statusCode, `${path} did not answer 200: ${body.slice(0, 900)}`).toBe(200)
      // The lang attribute is the assertion that matters. A 200 alone
      // would pass on an error page; `lang` proves i18n resolved for the
      // route, which is exactly what the $i18n regression broke.
      expect(body, `${path} did not render lang="${lang}"`).toContain(
        `lang="${lang}"`,
      )
      expect(body).not.toContain('"statusCode":500')
    }, 60000)

    // A page cached for everyone (Nitro swr route rules) is rendered ONCE
    // and replayed to every visitor, so its render must not bootstrap the
    // triggering visitor's session or cart (app/plugins/setup.ts returns
    // on `event.context.cache`; the 2026-08-28 SWR audit found the cart
    // baked into shared HTML). Each probe uses a host of its own, so the
    // config request its render made — or did not make — is attributable.
    it('renders a page cached for everyone without the visitor bootstrap', async () => {
      const cachedHost = 'cached-render-smoke.localhost'
      const freshHost = 'fresh-render-smoke.localhost'

      const cached = await request('/contact', cachedHost)
      const fresh = await request('/account/login', freshHost)

      expect(cached.statusCode, cached.body.slice(0, 900)).toBe(200)
      expect(fresh.statusCode, fresh.body.slice(0, 900)).toBe(200)
      // The control: an uncached render does bootstrap.
      expect(configRequestHosts).toContain(freshHost)
      expect(configRequestHosts).not.toContain(cachedHost)
    }, 60000)

    // A merchant's custom page (`/our-story`) has no route rule — its slug
    // is tenant data — yet it is as public as `/about`, so Nitro caches it
    // and the edge may keep it (server/handlers/custom-page.ts). The
    // one-segment pages that are personal answer on the same route
    // pattern and must stay out of both.
    it.each([
      [`/${CUSTOM_PAGE_SLUG}`, 'custom-page-el-smoke.localhost', 'el-GR'],
      [`/en/${CUSTOM_PAGE_SLUG}`, 'custom-page-en-smoke.localhost', 'en-US'],
    ])('caches the custom page %s for everyone, at the edge too', async (path, host, lang) => {
      const { statusCode, body, headers } = await request(path, host)

      expect(statusCode, body.slice(0, 900)).toBe(200)
      expect(body).toContain(`lang="${lang}"`)
      // Rendered for the cache, so without the visitor's bootstrap, and
      // stamped by it.
      expect(configRequestHosts).not.toContain(host)
      expect(headers.etag).toBeTruthy()
      expect(headers['cloudflare-cdn-cache-control']).toBeTruthy()
      expect(headers['cache-tag']).toContain('storefront-html')
      expect(headers['cache-control']).toBe('no-cache')
    }, 60000)

    // The store's texts could not be loaded: the page renders with the
    // defaults, and that render must reach no cache (a cached page would
    // keep the defaults over the store's wording after Django recovers).
    it('renders a page with the defaults, uncached, while the texts of the store are down', async () => {
      const host = 'texts-down-smoke.localhost'

      const first = await request('/contact', host)
      const second = await request('/contact', host)

      for (const { statusCode, body, headers } of [first, second]) {
        expect(statusCode, body.slice(0, 900)).toBe(200)
        expect(headers['cloudflare-cdn-cache-control']).toBeUndefined()
        expect(headers['cache-tag']).toBeUndefined()
        expect(headers['cache-control']).toBe('private, no-store')
      }
      // Not stored by Nitro either: the second visitor asked again.
      expect(textsDownRequests.length).toBeGreaterThanOrEqual(2)
    }, 60000)

    // The store's theme is its published theme document, drawn into the page
    // and kept by the page cache like the page.
    it('draws a page with the theme its release published, and caches it for everyone', async () => {
      const { statusCode, body, headers } = await request('/contact', 'theme-published-smoke.localhost')

      expect(statusCode, body.slice(0, 900)).toBe(200)
      expect(body).toContain(`<style id="tenant-theme"`)
      expect(body).toContain(`--ui-radius: ${PUBLISHED_THEME.radius}`)
      expect(headers['cloudflare-cdn-cache-control']).toBeTruthy()
      expect(headers['cache-control']).toBe('no-cache')
    }, 60000)

    // The release could not be read: the page renders with its design's own
    // theme, and that render must reach no cache (a cached page would keep
    // the design's colours over the store's after Django recovers).
    it('renders a page with the default theme of its design, uncached, while the release of the store cannot be read', async () => {
      const host = 'theme-down-smoke.localhost'

      const first = await request('/contact', host)
      const second = await request('/contact', host)

      for (const { statusCode, body, headers } of [first, second]) {
        expect(statusCode, body.slice(0, 900)).toBe(200)
        expect(body).toContain(`--ui-radius: ${themeDefaultsFor('volt').radius}`)
        expect(headers['cloudflare-cdn-cache-control']).toBeUndefined()
        expect(headers['cache-tag']).toBeUndefined()
        expect(headers['cache-control']).toBe('private, no-store')
      }
      expect(themeDownRequests.length).toBeGreaterThanOrEqual(2)
    }, 60000)

    // Nitro renders a page once for the visitors who ask for it together, and
    // only the first one's request knows it fell back.
    it.each([
      ['/contact', 200],
      [`/products/${SLUG_PRODUCT_ID}/old-slug`, 301],
    ])('answers every visitor who shares the render of %s with %i, uncached', async (path, status) => {
      const answers = await Promise.all(Array.from({ length: 4 }, () => request(path, TEXTS_DOWN_JOINED_HOST, BROWSER_ACCEPT)))

      // A redirect names where to; a page names nowhere.
      const target = status === 301 ? `/products/${SLUG_PRODUCT_ID}/${SLUG_PRODUCT_SLUG}` : undefined
      for (const { statusCode, body, headers, location } of answers) {
        expect(statusCode, body.slice(0, 900)).toBe(status)
        expect(headers['cache-control']).toBe('private, no-store')
        expect(headers['cloudflare-cdn-cache-control']).toBeUndefined()
        expect(headers['cache-tag']).toBeUndefined()
        expect(headers['x-degraded-render-status']).toBeUndefined()
        expect(location).toBe(target)
      }
    }, 60000)

    // ...and an error page stays an error: a 200 here is a soft 404, and an
    // outage that reads as healthy.
    it.each([
      ['theme-down-smoke.localhost', '/no-such-page', 404],
      ['theme-down-smoke.localhost', `/info/${OUTAGE_CONTENT_SLUG}`, 503],
      ['theme-down-smoke.localhost', `/${OUTAGE_LAYOUT_SLUG}`, 503],
      ['texts-down-smoke.localhost', '/no-such-page', 404],
    ])('answers %s%s with %i, uncached, while the page renders with a fallback', async (host, path, status) => {
      const { statusCode, body, headers } = await request(path, host, BROWSER_ACCEPT)

      expect(statusCode, body.slice(0, 900)).toBe(status)
      expect(headers['cloudflare-cdn-cache-control']).toBeUndefined()
      expect(headers['cache-tag']).toBeUndefined()
      expect(headers['cache-control']).toBe('private, no-store')
    }, 60000)

    // The filter column's counts and ranges ride on the listing's own
    // search: one products search per render, however many controls read it.
    it.each([
      ['default', SEARCH_COUNT_HOST],
      ['webside', WEBSIDE_HOST],
    ])('makes ONE products search to render a filtered listing and its whole filter column (%s design)', async (_design, host) => {
      searchRequests.length = 0

      const { statusCode, body } = await request('/products?attributeValue=23&attributeValue=6&attributeValue=72', host)

      expect(statusCode, body.slice(0, 900)).toBe(200)
      expect(searchRequests).toHaveLength(1)
      expect(searchRequests[0]!.get('sidebar_facets')).toBe('true')
      expect(searchRequests[0]!.get('facets')?.split(',')).toEqual(
        expect.arrayContaining(['category', 'brand', 'attribute_values', 'effective_price', 'likes_count', 'view_count']),
      )
    }, 60000)

    // One failed read of the store's own sections: the page is drawn without
    // them, and must reach no cache, or they stay off for as long as it does.
    it.each([
      ['default', ['/', '/products', '/blog', '/contact', SECTIONS_POST_PATH]],
      ['webside', ['/', '/products', '/blog', '/contact', SECTIONS_POST_PATH]],
      // Its blog list draws no sections of the store.
      ['fyteia', ['/', '/products', '/contact', SECTIONS_POST_PATH]],
    ])('shows the store\'s own sections on the next visit after they could not be read (%s design)', async (design, paths) => {
      const host = `${SECTIONS_DOWN_HOST_PREFIX}-${design}.localhost`
      for (const path of paths) {
        const { statusCode, body, headers } = await request(path, host)
        expect(statusCode, `${path} ${body.slice(0, 900)}`).toBe(200)
        expect(body, path).not.toContain(STORE_SECTION)
        expect(headers['cloudflare-cdn-cache-control'], path).toBeUndefined()
        expect(headers['cache-tag'], path).toBeUndefined()
        expect(headers['cache-control'], path).toBe('private, no-store')
      }
      // A page that is nothing but its sections has nothing to draw without them.
      expect((await request('/about', host)).statusCode).toBe(503)

      sectionsUp.add(host)

      for (const path of [...paths, '/about']) {
        const { statusCode, body, headers } = await request(path, host)
        expect(statusCode, `${path} ${body.slice(0, 900)}`).toBe(200)
        expect(body, path).toContain(STORE_SECTION)
        expect(headers['cloudflare-cdn-cache-control'], path).toBeTruthy()
      }
    }, 120000)

    it('shows a section\'s products on the next visit after they could not be read', async () => {
      const down = await request('/contact', PRODUCTS_DOWN_HOST)
      sectionsUp.add(PRODUCTS_DOWN_HOST)
      const up = await request('/contact', PRODUCTS_DOWN_HOST)

      expect(down.statusCode, down.body.slice(0, 900)).toBe(200)
      expect(down.headers['cache-control']).toBe('private, no-store')
      expect(up.body).toContain('/products/1/')
      expect(up.headers['cloudflare-cdn-cache-control']).toBeTruthy()
    }, 60000)

    it.each([['/cart'], ['/en/cart'], ['/search']])('keeps %s private on the custom-page route', async (path) => {
      const { statusCode, body, headers } = await request(path)

      expect(statusCode, body.slice(0, 900)).toBe(200)
      // Not a replay of Nitro's cache, which stamps an `etag` on every
      // entry it stores (nitropack `runtime/internal/cache`)...
      expect(headers.etag).toBeUndefined()
      // ...nor marked for the edge (server/utils/edgeCache.ts).
      expect(headers['cloudflare-cdn-cache-control']).toBeUndefined()
      expect(headers['cache-control']).toBe('private, no-store')
    }, 60000)

    // The consent banner is a per-visitor decision, and the cached routes
    // are rendered once for everyone: a server render that included it
    // was served to visitors who had already answered, who then watched
    // it flash on every reload until hydration read their cookie.
    it('never renders the cookie banner on the server', async () => {
      const BANNER = 'Τα απαραίτητα cookies κρατούν το κατάστημα σε λειτουργία'
      const anonymous = await request('/')
      expect(anonymous.statusCode, anonymous.body.slice(0, 900)).toBe(200)
      expect(anonymous.body).not.toContain(BANNER)

      const decided = await request('/', TENANT_HOST, {
        Cookie: 'ncc_c=necessary|functionality|ad|analytics|personalization|security; ncc_e=necessary',
      })
      expect(decided.statusCode, decided.body.slice(0, 900)).toBe(200)
      expect(decided.body).not.toContain(BANNER)
    })

    // What the structured data says, as the page serves it: the Vue specs
    // mock the schema module, which merges nodes only here.
    it.each([
      ['default', TENANT_HOST],
      ['webside', WEBSIDE_HOST],
    ])('states the specifications, the weight and the questions of a product (%s design)', async (_design, host) => {
      const { statusCode, body } = await request(`/products/${SLUG_PRODUCT_ID}/${SLUG_PRODUCT_SLUG}`, host, BROWSER_ACCEPT)
      expect(statusCode, body.slice(0, 900)).toBe(200)

      const graph = jsonLdGraph(body)
      const product = graph.find(node => node['@type'] === 'Product')
      expect(product?.additionalProperty).toEqual([{ '@type': 'PropertyValue', 'name': 'Χωρητικότητα', 'value': '5000 mAh' }])
      expect(product?.weight).toEqual({ '@type': 'QuantitativeValue', 'value': 105, 'unitCode': 'GRM' })
      expect(product?.color).toBe('Μαύρο')
      // The schema.org module fills an Offer's empty end date with the end
      // of next year; no store said its price holds until then (#682).
      expect(product?.offers).toMatchObject({ '@type': 'Offer', 'priceCurrency': 'EUR' })
      expect(body).not.toContain('priceValidUntil')
      expect(product?.isVariantOf).toMatchObject({
        '@type': 'ProductGroup',
        'name': 'Ομάδα',
        'productGroupID': '9',
        'variesBy': ['https://schema.org/color'],
        'hasVariant': [{ '@type': 'Product', 'url': expect.stringMatching(new RegExp(`^https://${host}/products/${SIBLING_PRODUCT_ID}/white$`)) }],
      })

      const questions = graph.filter(node => node['@type'] === 'Question')
      expect(questions.map(node => node.name)).toEqual(['Πόσο κρατάει;'])
      const page = graph.find(node => [node['@type']].flat().includes('FAQPage'))
      expect(page?.mainEntity).toEqual(questions.map(node => ({ '@id': node['@id'] })))
    }, 60000)

    // A listing stays a CollectionPage when its text also answers questions.
    it('keeps a category a collection when its text answers questions', async () => {
      const { statusCode, body } = await request(`/products/category/${FAQ_CATEGORY_ID}/${FAQ_CATEGORY_SLUG}`, TENANT_HOST, BROWSER_ACCEPT)
      expect(statusCode, body.slice(0, 900)).toBe(200)

      const graph = jsonLdGraph(body)
      const page = graph.find(node => [node['@type']].flat().includes('FAQPage'))
      expect([page?.['@type']].flat()).toEqual(expect.arrayContaining(['CollectionPage', 'FAQPage']))
      expect(graph.filter(node => node['@type'] === 'Question').map(node => node.name)).toEqual(['Πόσο κρατάει;'])
    }, 60000)

    // One store, one Organization: the identity (an OnlineStore) carries
    // its own logo. The schema module used to move the logo onto a second,
    // compact "#organization" node for any identity typed other than the
    // bare "Organization" (unjs/unhead#1034, shipped in nuxt-schema-org 7.1).
    it('describes the store as one Organization node that carries its logo', async () => {
      // The platform store always has a logo; without one nothing above runs.
      const { statusCode, body } = await request('/', PLATFORM_STORE_HOST)
      expect(statusCode, body.slice(0, 900)).toBe(200)

      const organizations = jsonLdGraph(body).filter(node => [node['@type']].flat().includes('Organization'))

      expect(organizations.map(node => node['@id'])).toEqual([`https://${PLATFORM_STORE_HOST}/#identity`])
      expect(organizations[0]?.logo).toEqual({ '@id': `https://${PLATFORM_STORE_HOST}/#logo` })
      // Every public profile the store filled in; an invite link is not one.
      expect(organizations[0]?.sameAs).toEqual(['https://www.youtube.com/@store'])
    }, 60000)

    // A legal document the merchant wrote in one language is still the
    // store's document in every language it serves. Before this it was a
    // 404 on the other locale — "your terms do not exist", which is false
    // and left an English-speaking customer no route to them at all.
    it('renders an untranslated legal document in the language it exists in, and says so', async () => {
      // With a query on purpose: the canonical must name the document's
      // URL, never the tracking params a visitor arrived with.
      const { statusCode, body } = await request('/en/privacy-policy?utm_source=proof')

      expect(statusCode, body.slice(0, 900)).toBe(200)
      // The UI is English; the DOCUMENT is marked Greek.
      expect(body).toContain('lang="en-US"')
      expect(body).toMatch(/<article[^>]*\slang="el"/)
      expect(body).toContain('This document is available in Greek only.')
      // The fallback render is not a second copy: canonical names the
      // locale the document is in, and no alternate claims an English one.
      const canonical = body.match(/<link[^>]*rel="canonical"[^>]*>/)?.[0] ?? ''
      expect(canonical).toMatch(/href="[^"]*\/privacy-policy"/)
      expect(canonical).not.toContain('/en/privacy-policy')
      expect(canonical).not.toContain('utm_source')
      expect(body).not.toMatch(/hreflang="en"[^>]*privacy-policy/)
    }, 60000)

    it('renders a translated legal document in the requested language, unmarked', async () => {
      const { body } = await request('/en/terms-of-use')

      expect(body).not.toContain('This document is available in')
      expect(body).toMatch(/<article[^>]*\slang="en"/)
    }, 60000)

    it('serves a tenant with a chrome variant its OWN navbar and footer', async () => {
      const { statusCode, body } = await request('/', VARIANT_HOST)

      expect(statusCode, body.slice(0, 900)).toBe(200)
      // The footer invitation is in the variant footer and nowhere in the
      // platform chrome, so its presence proves `resolveChromeComponent`
      // matched and the layout rendered what it returned.
      expect(body, 'the tenant footer did not render')
        .toContain(FOOTER_INVITATION)
    }, 60000)

    // webside keeps today's storefront as its own variant tree
    // (app/components/variants/webside/). Every route must still render
    // through it; what it renders is pinned by
    // test/nuxt/variants/webside/design-render.spec.ts.
    it.each([
      ['/', 'el-GR'],
      ['/products', 'el-GR'],
      ['/account/login', 'el-GR'],
      ['/privacy-policy', 'el-GR'],
    ])('renders %s for the webside variant host', async (path, lang) => {
      const { statusCode, body } = await request(path, WEBSIDE_HOST)

      expect(statusCode, `${path} on webside: ${body.slice(0, 900)}`).toBe(200)
      expect(body).toContain(`lang="${lang}"`)
      expect(body).not.toContain('"statusCode":500')
    }, 60000)

    it('leaves a tenant without one on the platform chrome', async () => {
      const { statusCode, body } = await request('/')

      expect(statusCode).toBe(200)
      expect(body).not.toContain(FOOTER_INVITATION)
    }, 60000)

    // The header's sign-in button is for a wide screen, in the page the
    // server sends too, not only once the account menu has mounted: a phone
    // drew it until the scripts ran, wider than a 320 px screen.
    it('hides the sign-in button below lg in the header the server sends', async () => {
      const { statusCode, body } = await request('/')
      expect(statusCode).toBe(200)

      const window = new Window()
      window.document.body.innerHTML = markupWithoutScriptsAndStyles(body)
      // By its label: the favourites link beside it goes to sign-in too.
      const signIn = [...window.document.querySelectorAll('header a[href^="/account/login"]')]
        .find(link => link.textContent.trim() === 'Σύνδεση')
      const classes: string[] = []
      for (let node = signIn ?? null; node && node.localName !== 'header'; node = node.parentElement) {
        classes.push(...node.classList)
      }

      expect(signIn, 'the header has no sign-in button').toBeDefined()
      expect(classes).toEqual(expect.arrayContaining(['hidden', 'lg:flex']))
      await window.happyDOM.close()
    }, 60000)

    // `Accept-Language`, which nothing here sent before — and that is
    // exactly why this shipped. While `detectBrowserLanguage` was on it
    // only ever acted when it DETECTED a locale, and with no header there
    // is nothing to detect, so every check answered 200 while a real
    // browser was being redirected. Detection is off now
    // (`detectBrowserLanguage: false`), but the header stays here: it is
    // the one input that told the two apart.
    const GREEK_BROWSER = { 'Accept-Language': 'el-GR,el;q=0.9,en;q=0.8' }

    it.each([
      ['/en'],
      ['/en/products'],
      ['/en/blog'],
    ])('serves %s to a browser that prefers Greek', async (path) => {
      const { statusCode, body, location } = await request(path, TENANT_HOST, GREEK_BROWSER)

      expect(
        statusCode,
        `${path} redirected to ${location ?? '(no location)'}`,
      ).toBe(200)
      expect(body).toContain('lang="en-US"')
    }, 60000)

    it('serves the ROOT in the tenant default, whatever the browser asks', async () => {
      // No auto-redirect, for anybody. It could only ever run in the
      // browser — `/` is SWR-cached, so a cache hit never reaches the
      // Nuxt app — and there it fired mid-hydration, patching an English
      // tree over Greek markup until Vue died in `insertBefore` and the
      // visitor got an error page. The language switcher is the way
      // across, and every `/<locale>/**` URL stays directly reachable.
      const { statusCode, location, body } = await request('/', TENANT_HOST, { 'Accept-Language': 'en-US,en;q=0.9' })

      expect(
        statusCode,
        `/ redirected to ${location ?? '(no location)'}`,
      ).toBe(200)
      expect(body).toContain('lang="el-GR"')
    }, 60000)
  })

  // nuxt-ai-ready builds the header in a handler ahead of every server
  // middleware, from the site config: before it was the store's from the
  // start of the request, every store advertised the platform's
  // `NUXT_SITE_URL` (here `.env`'s localhost:3000).
  describe('the Link header', () => {
    it('advertises nothing a store answers with 404', async () => {
      const { statusCode, headers } = await request('/', TENANT_HOST, BROWSER_ACCEPT)

      expect(statusCode).toBe(200)
      expect(headers.link).toBeUndefined()
    }, 60000)

    // nuxt-ai-ready builds a `.md` twin from the page's HTML; when the page
    // redirects (a stale slug), the twin is the same redirect, to the
    // canonical `.md`: a clean 301, not an error body.
    it.each([
      [`/products/${SLUG_PRODUCT_ID}/an-old-slug.md`, `/products/${SLUG_PRODUCT_ID}/${SLUG_PRODUCT_SLUG}.md`],
      [`/products/${SLUG_PRODUCT_ID}/an-old-slug.md?page=2`, `/products/${SLUG_PRODUCT_ID}/${SLUG_PRODUCT_SLUG}.md?page=2`],
      [`/en/products/${SLUG_PRODUCT_ID}/an-old-slug.md`, `/en/products/${SLUG_PRODUCT_ID}/${SLUG_PRODUCT_SLUG}.md`],
    ])('moves the .md twin of a stale slug, %s, to the canonical .md for good', async (path, target) => {
      const { statusCode, location, body } = await request(path, PLATFORM_STORE_HOST, BROWSER_ACCEPT)

      expect(statusCode, body.slice(0, 600)).toBe(301)
      expect(location).toBe(target)
      expect(body).not.toContain('Internal Server Error')
      expect(body).not.toContain('"error"')
    }, 60000)

    it('names the host of the platform storefront for its .md twin and llms.txt', async () => {
      const { headers } = await request('/products', PLATFORM_STORE_HOST, BROWSER_ACCEPT)

      expect(headers.link).toBe(
        `<https://${PLATFORM_STORE_HOST}/products.md>; rel="alternate"; type="text/markdown", <https://${PLATFORM_STORE_HOST}/llms.txt>; rel="describedby"`,
      )
    }, 60000)
  })
}
