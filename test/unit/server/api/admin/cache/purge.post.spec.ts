/**
 * The purge endpoint against the real production key shapes.
 *
 * Django scopes every merchant purge to the store's host. Until
 * 2026-09-18 the endpoint recognised the host in only one of Nitro's
 * three key shapes, so a tenant purge of the `page_config` surface
 * cleared the handler JSON but left every rendered page, and a
 * `sitemap_seo` purge matched nothing at all — each reporting success.
 * These seed a storage with keys copied from the live keyspace (minus
 * the `cache:<buildId>:` mount prefix the storage hides) and pin what a
 * scoped purge must and must not touch.
 */
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import handler, { PURGE_REPEAT_LIMIT_MS } from '~~/server/api/admin/cache/purge.post'
import { builderEpochKey, readBuilderEpoch } from '~~/server/utils/builderDocumentPurge'
import { hashedCacheKey, tenantCacheKey } from '~~/server/utils/cacheKey'
import { CACHE_REPEAT_PAUSE_MS } from '~~/server/utils/cacheStorage'
import { redirectEpochKey } from '~~/server/utils/redirects'
import { clearTenantCache, getTenantConfig, tenantConfigEpoch } from '~~/server/utils/tenant'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, callRoute, createTestEvent, log, setRuntimeConfig, useStorage } from '~~/test/helpers/nitro'

const TOKEN = 'purge-token-for-tests'
const route = '/api/admin/cache/purge'

/** A handler key exactly as Nitro stores a `tenantCacheKey` result. */
function handlerKey(name: string, host: string, inner: string): string {
  return `nitro:handlers:${name}:${tenantCacheKey(createTestEvent({ host }), inner).replace(/\W/g, '')}.json`
}

const WEBSIDE = 'webside.gr'
const DEMO = 'demo.grooveshop.space'

// Route and function keys verbatim from production (2026-09-18); the
// `host.<hash>` tokens are Nitro's vary hashes of each tenant host.
const WEBSIDE_KEYS = () => [
  handlerKey('pageConfig', WEBSIDE, 'page-config:products:el'),
  handlerKey('pageConfigNavigation', WEBSIDE, 'page-config:navigation:el'),
  handlerKey('ContentPageDetailViewSet', WEBSIDE, 'content-page:privacy'),
  'nitro:routes:_:index.il7asoJjJE:host.L7PoZKHFRT:xdeviceclass.aGk9AqtPuy.json',
  'nitro:routes:_:index.Bbx5eOpPsy:host.L7PoZKHFRT:xdeviceclass.aGk9AqtPuy.json',
  'nitro:routes:_:about.l5vdxKjKr9:host.L7PoZKHFRT:xdeviceclass.aGk9AqtPuy.json',
  'nitro:functions:sitemap:products:webside.gr:http:backend-service:80:api:v1:product',
  'nitro:functions:sitemap:blog-posts:webside.gr:http:backend-service:80:api:v1:blog:post',
]
const DEMO_KEYS = () => [
  handlerKey('pageConfig', DEMO, 'page-config:products:el'),
  handlerKey('ContentPageDetailViewSet', DEMO, 'content-page:terms'),
  'nitro:routes:_:index.il7asoJjJE:host.uGk9nD1HSf:xdeviceclass.aGk9AqtPuy.json',
  'nitro:routes:_:products20demosc.EnOHlnel5C:host.uGk9nD1HSf:xdeviceclass.aGk9AqtPuy.json',
  'nitro:functions:sitemap:products:demo.grooveshop.space:http:backend-service:80:api:v1:product',
]
const PLATFORM_KEYS = [
  'nitro:functions:i18n:messages-internal:el-054c0cf1.json',
  'nitro:handlers:health:default.json',
]

// The `page_config` and `sitemap_seo` surfaces as Django sent them on
// 2026-09-18 (now `src/page_config/cache_surfaces.py` and
// `src/core/cache/surfaces.py`), with the keys above.
const PAGE_CONFIG_PATTERNS = [
  'cache:nitro:handlers:pageConfig*',
  'cache:nitro:handlers:pageConfigNavigation*',
  'cache:nitro:handlers:ContentPageViewSet*',
  'cache:nitro:handlers:ContentPageDetailViewSet*',
  'cache:nitro:routes:_:*index*',
  'cache:nitro:routes:_:*about*',
]
const SITEMAP_PATTERNS = [
  'cache:nitro:functions:sitemap*',
  'cache:nitro:functions:rss*',
  'cache:nitro:functions:RssFeed*',
  'cache:nitro:handlers:nuxt-ai-ready*',
]

async function purge(body: Record<string, unknown>, token: string | undefined = TOKEN) {
  return callRoute(handler, {
    route,
    method: 'POST',
    body,
    headers: token === undefined ? {} : { 'x-cache-purge-token': token },
  })
}

function remainingKeys() {
  return useStorage('cache').getKeys()
}

/** The answer of a purge whose refusals outlast its repeats. */
async function outlasted<T>(answer: Promise<T>): Promise<T> {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  const settled = answer.finally(() => vi.useRealTimers())
  await vi.advanceTimersByTimeAsync(PURGE_REPEAT_LIMIT_MS)
  return settled
}

describe('POST /api/admin/cache/purge', () => {
  let webside: string[]
  let demo: string[]
  let total: number

  beforeEach(async () => {
    setRuntimeConfig({ cachePurgeToken: TOKEN })
    webside = WEBSIDE_KEYS()
    demo = DEMO_KEYS()
    const seed = [...webside, ...demo, ...PLATFORM_KEYS]
    total = seed.length
    const cache = useStorage('cache')
    for (const key of seed) await cache.setItem(key, { value: 1 })
  })

  it('rejects a wrong token before touching storage', async () => {
    const getKeys = vi.spyOn(useStorage(), 'getKeys')

    const response = await purge({ patterns: ['cache:nitro:routes:_:*'] }, 'nope')

    expect(response.status).toBe(401)
    expect(getKeys).not.toHaveBeenCalled()
    expect(log.warn).toHaveBeenCalledWith(expect.objectContaining({ message: 'Rejected: invalid token' }))
  })

  it.each([
    ['an empty header', ''],
    ['no header', undefined],
    ['any header', 'anything'],
  ])('rejects every caller while no token is configured (%s)', async (_label, token) => {
    // An unset secret must never mean "no auth": '' === '' would pass a
    // naive compare.
    setRuntimeConfig({ cachePurgeToken: '' })

    const response = await purge({ patterns: ['cache:nitro:routes:_:*'] }, token)

    expect(response.status).toBe(401)
    expect(await remainingKeys()).toHaveLength(total)
  })

  it.each([
    ['no patterns', { patterns: [] }],
    ['more than 64 patterns', { patterns: Array.from({ length: 65 }, (_, i) => `cache:nitro:handlers:x${i}*`) }],
    ['an empty pattern', { patterns: [''] }],
  ])('rejects a body with %s', async (_label, body) => {
    const response = await purge(body)

    expect(response.status).toBe(400)
    expect(await remainingKeys()).toHaveLength(total)
  })

  /**
   * Moving a store's epoch orphans everything cached for it, so only a purge
   * that follows a change to its tenant config (`tenantConfig: true`) may do
   * it. Django's ordinary purges (a product edit, a nightly task) must not.
   */
  describe('the tenant configs (TenantConfig.features)', () => {
    const epochKey = (host?: string) => `tenant-config-epoch:${host ?? '*'}`
    const storedEpoch = (host?: string) => useStorage('cache').getItem(epochKey(host))

    beforeEach(() => {
      clearTenantCache()
      backend.reply(({ query }) => validTenantConfig(query.domain!))
    })

    it('are resolved again after a purge that follows a tenant config change, so a re-rendered page sees the new features', async () => {
      await getTenantConfig(WEBSIDE)

      await purge({ patterns: PAGE_CONFIG_PATTERNS, host: WEBSIDE, tenantConfig: true })
      await getTenantConfig(WEBSIDE)

      expect(backend.requests).toHaveLength(2)
    })

    it('move to a new epoch for the purged store only, and for every store on a platform-wide purge', async () => {
      await getTenantConfig(WEBSIDE)
      await getTenantConfig(DEMO)
      const before = { website: tenantConfigEpoch(WEBSIDE), demo: tenantConfigEpoch(DEMO) }

      await purge({ patterns: PAGE_CONFIG_PATTERNS, host: WEBSIDE, tenantConfig: true })
      await getTenantConfig(WEBSIDE)
      await getTenantConfig(DEMO)
      expect(tenantConfigEpoch(WEBSIDE)).not.toBe(before.website)
      expect(tenantConfigEpoch(DEMO)).toBe(before.demo)
      expect(backend.requests.map(request => request.query.domain)).toEqual([WEBSIDE, DEMO, WEBSIDE])

      await purge({ patterns: PAGE_CONFIG_PATTERNS, tenantConfig: true })
      await getTenantConfig(DEMO)
      expect(backend.requests).toHaveLength(4)
    })

    it.each([
      ['a purge of one store', { host: WEBSIDE }],
      ['a platform-wide purge', {}],
    ])('are left alone by %s that does not follow a tenant config change', async (_label, scope) => {
      await getTenantConfig(WEBSIDE)
      await getTenantConfig(DEMO)
      const before = { website: tenantConfigEpoch(WEBSIDE), demo: tenantConfigEpoch(DEMO) }

      await purge({ patterns: PAGE_CONFIG_PATTERNS, ...scope })
      await getTenantConfig(WEBSIDE)
      await getTenantConfig(DEMO)

      expect(tenantConfigEpoch(WEBSIDE)).toBe(before.website)
      expect(tenantConfigEpoch(DEMO)).toBe(before.demo)
      expect(await storedEpoch(WEBSIDE)).toBeNull()
      expect(await storedEpoch()).toBeNull()
      // Still the in-memory copies: Django was not asked again.
      expect(backend.requests).toHaveLength(2)
    })

    it('write the epoch for the store, or the platform-wide one, only on a purge that follows a change', async () => {
      await purge({ patterns: PAGE_CONFIG_PATTERNS, host: WEBSIDE, tenantConfig: true })
      expect(await storedEpoch(WEBSIDE)).not.toBeNull()
      expect(await storedEpoch(DEMO)).toBeNull()
      expect(await storedEpoch()).toBeNull()

      await purge({ patterns: PAGE_CONFIG_PATTERNS, tenantConfig: true })
      expect(await storedEpoch()).not.toBeNull()
    })

    it('move the store\'s redirect epoch with a purge of its redirect map, and with no other', async () => {
      const redirectEpoch = (host: string) => useStorage('cache').getItem(redirectEpochKey(host))

      await purge({ patterns: PAGE_CONFIG_PATTERNS, host: WEBSIDE })
      await purge({ patterns: ['cache:nitro:functions:redirectMap*'], host: WEBSIDE, dryRun: true })
      expect(await redirectEpoch(WEBSIDE)).toBeNull()

      await purge({ patterns: ['cache:nitro:functions:redirectMap*'], host: WEBSIDE })

      expect(await redirectEpoch(WEBSIDE)).not.toBeNull()
      expect(await redirectEpoch(DEMO)).toBeNull()
    })

    it('are kept by a dry run, even one that follows a change', async () => {
      await getTenantConfig(WEBSIDE)

      await purge({ patterns: PAGE_CONFIG_PATTERNS, host: WEBSIDE, tenantConfig: true, dryRun: true })
      await getTenantConfig(WEBSIDE)

      expect(backend.requests).toHaveLength(1)
      expect(await storedEpoch(WEBSIDE)).toBeNull()
    })

    it('are kept by a rejected caller', async () => {
      await getTenantConfig(WEBSIDE)

      await purge({ patterns: PAGE_CONFIG_PATTERNS, tenantConfig: true }, 'nope')
      await getTenantConfig(WEBSIDE)

      expect(backend.requests).toHaveLength(1)
    })
  })

  describe('scoped to one tenant host', () => {
    it('purges the store handlers AND its rendered pages, nothing of another store', async () => {
      const response = await purge({ patterns: PAGE_CONFIG_PATTERNS, host: WEBSIDE })

      // 3 handler entries + 3 route renders (two homepage variants, /about).
      expect(response.body).toEqual({ matched: 6, deleted: 6, blocked: 0, dryRun: false })
      const remaining = await remainingKeys()
      expect(remaining).toEqual(expect.arrayContaining(demo))
      expect(remaining).toEqual(expect.arrayContaining(PLATFORM_KEYS))
      expect(remaining.filter(key => key.includes('host.L7PoZKHFRT'))).toEqual([])
      expect(remaining.filter(key => key.includes('websidegr__'))).toEqual([])
    })

    it('names the store as its keys do, whatever case the host is sent in', async () => {
      const response = await purge({ patterns: PAGE_CONFIG_PATTERNS, host: WEBSIDE.toUpperCase() })

      expect(response.body).toEqual({ matched: 6, deleted: 6, blocked: 0, dryRun: false })
    })

    it('purges the store sitemap feeds and leaves the other stores feeds', async () => {
      const response = await purge({ patterns: SITEMAP_PATTERNS, host: WEBSIDE })

      expect(response.body).toMatchObject({ matched: 2, deleted: 2 })
      const remaining = await remainingKeys()
      expect(remaining).toContain('nitro:functions:sitemap:products:demo.grooveshop.space:http:backend-service:80:api:v1:product')
      expect(remaining.filter(key => key.startsWith('nitro:functions:sitemap:') && key.includes(':webside.gr:'))).toEqual([])
    })

    it('never claims platform-wide entries for a tenant', async () => {
      const response = await purge({ patterns: ['cache:nitro:functions:i18n*', 'cache:nitro:handlers:health*'], host: WEBSIDE })

      expect(response.body).toMatchObject({ matched: 0, deleted: 0 })
      expect(await remainingKeys()).toEqual(expect.arrayContaining(PLATFORM_KEYS))
    })

    it('dry run counts the same keys and deletes none', async () => {
      const response = await purge({ patterns: PAGE_CONFIG_PATTERNS, host: WEBSIDE, dryRun: true })

      expect(response.body).toEqual({ matched: 6, deleted: 0, blocked: 0, dryRun: true })
      expect(await remainingKeys()).toHaveLength(total)
    })
  })

  describe('without a host (platform-wide)', () => {
    it('purges every tenant matching keys', async () => {
      const response = await purge({ patterns: PAGE_CONFIG_PATTERNS })

      // webside 6 + demo 3 (handlers x2, homepage) — the demo /products
      // render is outside the surface's route list.
      expect(response.body).toMatchObject({ matched: 9, deleted: 9 })
      expect(await remainingKeys()).toEqual(expect.arrayContaining(PLATFORM_KEYS))
    })
  })

  it('counts and keeps keys holding a protected fragment', async () => {
    const cache = useStorage('cache')
    await cache.setItem('nitro:handlers:session:abc.json', { value: 1 })
    await cache.setItem('nitro:handlers:throttle:abc.json', { value: 1 })

    const response = await purge({ patterns: ['cache:nitro:handlers:*'] })

    // The seeded health probe entry is a protected key too.
    expect(response.body.blocked).toBe(3)
    expect(await remainingKeys()).toEqual(expect.arrayContaining([
      'nitro:handlers:session:abc.json',
      'nitro:handlers:throttle:abc.json',
      'nitro:handlers:health:default.json',
    ]))
  })

  it('matches a mid-pattern glob against the whole key', async () => {
    const response = await purge({ patterns: ['cache:nitro:routes:_:*about*'] })

    expect(response.body).toMatchObject({ matched: 1, deleted: 1 })
    const remaining = await remainingKeys()
    expect(remaining.some(key => key.includes(':about.'))).toBe(false)
    expect(remaining.some(key => key.includes(':index.'))).toBe(true)
  })

  it('fails the purge when the cache cannot be listed, removing nothing', async () => {
    const before = await remainingKeys()
    const getKeys = vi.spyOn(useStorage(), 'getKeys').mockRejectedValue(new Error('redis down'))

    const response = await outlasted(purge({ patterns: ['cache:nitro:handlers:pageConfig*', 'cache:nitro:routes:_:*about*'] }))

    expect(response.status).toBe(503)
    getKeys.mockRestore()
    expect(await remainingKeys()).toEqual(before)
  })

  it('lists the cache once for all of a phase\'s patterns', async () => {
    const getKeys = vi.spyOn(useStorage(), 'getKeys')

    const response = await purge({ patterns: [...PAGE_CONFIG_PATTERNS, ...SITEMAP_PATTERNS], host: WEBSIDE })

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ matched: webside.length, deleted: webside.length })
    expect(getKeys).toHaveBeenCalledTimes(1)
  })

  // While it reconnects the Redis client fails every command at once.
  describe('a command Redis did not take', () => {
    const lost = () => new Error('Stream isn\'t writeable')
    const refused = () => Object.assign(new Error('OOM command not allowed'), { name: 'ReplyError' })
    const about = { patterns: ['cache:nitro:routes:_:*about*'] }
    const aboutKept = async () => (await remainingKeys()).some(key => key.includes(':about.'))

    afterEach(() => {
      vi.useRealTimers()
    })

    it('sends a removal again until it is taken', async () => {
      vi.spyOn(useStorage(), 'removeItem').mockRejectedValueOnce(lost()).mockRejectedValueOnce(lost())

      const response = await purge(about)

      expect(response.status).toBe(200)
      expect(response.body).toEqual({ matched: 1, deleted: 1, blocked: 0, dryRun: false })
      expect(await aboutKept()).toBe(false)
    })

    it('lists again until the cache can be listed', async () => {
      vi.spyOn(useStorage(), 'getKeys').mockRejectedValueOnce(lost())

      const response = await purge(about)

      expect(response.body).toMatchObject({ matched: 1, deleted: 1 })
    })

    it('answers 503 with what is left, and no sooner than its repeats are over', async () => {
      const removeItem = vi.spyOn(useStorage(), 'removeItem').mockRejectedValue(lost())
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
      let status: number | undefined
      const answer = purge(about).then((response) => {
        status = response.status
        return response
      })

      await vi.advanceTimersByTimeAsync(PURGE_REPEAT_LIMIT_MS - CACHE_REPEAT_PAUSE_MS)
      expect(status).toBeUndefined()
      await vi.advanceTimersByTimeAsync(CACHE_REPEAT_PAUSE_MS)

      expect(status).toBe(503)
      expect((await answer).body).toMatchObject({ data: { matched: 1, deleted: 0, blocked: 0, keysLeft: 1, epochsLeft: [] } })
      expect(removeItem).toHaveBeenCalledTimes(PURGE_REPEAT_LIMIT_MS / CACHE_REPEAT_PAUSE_MS + 1)
      expect(log.warn).toHaveBeenCalledWith(expect.objectContaining({ message: 'Incomplete', keysLeft: 1 }))
    })

    it('does not send again what Redis itself refused', async () => {
      const removeItem = vi.spyOn(useStorage(), 'removeItem').mockRejectedValue(refused())

      const response = await purge(about)

      expect(response.status).toBe(503)
      expect(removeItem).toHaveBeenCalledOnce()
    })

    it.each([
      ['tenantConfig', { patterns: ['cache:nitro:routes:_:*about*'], host: WEBSIDE, tenantConfig: true }],
      ['redirect', { patterns: ['cache:nitro:functions:redirectMap*'], host: WEBSIDE }],
      ['builder', { builderDocuments: ['theme'], host: WEBSIDE }],
    ])('sends the %s epoch write again until it is taken', async (_epoch, body) => {
      const setItem = vi.spyOn(useStorage(), 'setItem').mockRejectedValueOnce(lost())

      const response = await purge(body)

      expect(response.status).toBe(200)
      expect(setItem).toHaveBeenCalledTimes(2)
    })

    it.each([
      ['tenantConfig', { patterns: ['cache:nitro:routes:_:*about*'], host: WEBSIDE, tenantConfig: true }],
      ['redirect', { patterns: ['cache:nitro:functions:redirectMap*', 'cache:nitro:routes:_:*about*'], host: WEBSIDE }],
      ['builder', { patterns: ['cache:nitro:routes:_:*about*'], builderDocuments: ['theme'], host: WEBSIDE }],
    ])('removes the keys and answers 503 when the %s epoch cannot be written', async (epoch, body) => {
      vi.spyOn(useStorage(), 'setItem').mockRejectedValue(refused())

      const response = await purge(body)

      expect(response.status).toBe(503)
      expect(response.body).toMatchObject({ data: { keysLeft: 0, epochsLeft: [epoch] } })
      expect(await aboutKept()).toBe(false)
    })
  })

  it('counts a key once when two patterns both claim it', async () => {
    const response = await purge({
      patterns: ['cache:nitro:routes:_:*about*', 'cache:nitro:routes:_:*about*'],
      dryRun: true,
    })

    expect(response.body).toMatchObject({ matched: 1, deleted: 0 })
  })

  it('lets a later pattern claim a key an earlier same-prefix pattern rejected', async () => {
    // Every `nuxt_routes()` pattern lists the whole `nitro:routes:_:`
    // family and post-filters by regex. Marking a key as visited before
    // the regex ran meant `*index*` swallowed `/about`, `/contact`, … and
    // only the first route of a surface was ever purged.
    const response = await purge({
      patterns: ['cache:nitro:routes:_:*index*', 'cache:nitro:routes:_:*about*'],
      host: WEBSIDE,
    })

    expect(response.body).toMatchObject({ matched: 3 })
    expect((await remainingKeys()).some(key => key.includes(':about.'))).toBe(false)
  })

  it('respects unstorage segment boundaries for a trailing-star pattern', async () => {
    // `pageConfig*` lists the `pageConfig:` segment only; the navigation
    // handler is a sibling segment and needs its own pattern.
    const response = await purge({ patterns: ['cache:nitro:handlers:pageConfig*'], host: WEBSIDE })

    expect(response.body).toMatchObject({ matched: 1 })
    expect((await remainingKeys()).some(key => key.startsWith('nitro:handlers:pageConfigNavigation:'))).toBe(true)
  })
})

/**
 * A change to builder documents purges the pages that draw them. Django
 * names the documents; the storefront turns them into keys, because it owns
 * the routes (`builderDocumentMatchers`). The keys are the production shapes.
 */
describe('POST /api/admin/cache/purge, builderDocuments', () => {
  const VARIES = 'host.L7PoZKHFRT:xdeviceclass.aGk9AqtPuy.json'
  const pageKey = (segment: string) => `nitro:routes:_:${segment}.l5vdxKjKr9:${VARIES}`
  const HOME = pageKey('index')
  const HOME_EN = pageKey('en')
  const ABOUT = pageKey('about')
  const SUMMER_SALE = pageKey('summersale')
  const SUMMER_SALE_EN = pageKey('ensummersale')
  const BLOG = pageKey('blog')
  // `/blog/post/12/my-slug` and `/en/blog/post/12/my-slug`, cut to Nitro's 16 characters.
  const POST = pageKey('blogpost12myslug')
  const POST_EN = pageKey('enblogpost12mysl')
  // `/blog/category/3/news`, `/en/blog/category/3/news`, `/blog/author/7` and `/blog/categories`.
  const BLOG_CATEGORY = pageKey('blogcategory3new')
  const BLOG_CATEGORY_EN = pageKey('enblogcategory3n')
  const BLOG_AUTHOR = pageKey('blogauthor7')
  const BLOG_CATEGORIES = pageKey('blogcategories')
  // `/products/7/power-bank`, `/en/products/7/power-bank`, and the lists under the same route.
  const PRODUCT = pageKey('products7powerba')
  const PRODUCT_EN = pageKey('enproducts7power')
  const PRODUCTS = pageKey('products')
  const CATEGORY = pageKey('productscategory')
  const DEMO_HOME = 'nitro:routes:_:index.il7asoJjJE:host.uGk9nD1HSf:xdeviceclass.aGk9AqtPuy.json'
  const CHROME = () => handlerKey('builderChrome', WEBSIDE, 'builder:chrome')
  const DEMO_CHROME = () => handlerKey('builderChrome', DEMO, 'builder:chrome')

  let chrome: string

  beforeEach(async () => {
    setRuntimeConfig({ cachePurgeToken: TOKEN })
    chrome = CHROME()
    const cache = useStorage('cache')
    for (const key of [HOME, HOME_EN, ABOUT, SUMMER_SALE, SUMMER_SALE_EN, BLOG, BLOG_CATEGORY, BLOG_CATEGORY_EN, BLOG_AUTHOR, BLOG_CATEGORIES, POST, POST_EN, PRODUCT, PRODUCT_EN, PRODUCTS, CATEGORY, DEMO_HOME, chrome, DEMO_CHROME()]) {
      await cache.setItem(key, { value: 1 })
    }
  })

  const purgedBy = async (builderDocuments: string[]) => {
    const before = new Set(await remainingKeys())
    const response = await purge({ builderDocuments, host: WEBSIDE })
    const after = new Set(await remainingKeys())
    return { response, purged: [...before].filter(key => !after.has(key)).sort() }
  }

  it('purges the page of a template in every language, and no other page', async () => {
    const { response, purged } = await purgedBy(['template:home'])

    expect(response.status).toBe(200)
    expect(purged).toEqual([HOME, HOME_EN].sort())
  })

  it('purges a page the store made at its own address, in every language', async () => {
    const { purged } = await purgedBy(['page:summer-sale'])

    expect(purged).toEqual([SUMMER_SALE, SUMMER_SALE_EN].sort())
  })

  it('purges the pages of several documents at once', async () => {
    const { purged } = await purgedBy(['template:about', 'page:summer-sale'])

    expect(purged).toEqual([ABOUT, SUMMER_SALE, SUMMER_SALE_EN].sort())
  })

  it('purges every page, and the menus, for a section group: every page draws the chrome', async () => {
    const { purged } = await purgedBy(['group:header'])

    expect(purged).toEqual([HOME, HOME_EN, ABOUT, SUMMER_SALE, SUMMER_SALE_EN, BLOG, BLOG_CATEGORY, BLOG_CATEGORY_EN, BLOG_AUTHOR, BLOG_CATEGORIES, POST, POST_EN, PRODUCT, PRODUCT_EN, PRODUCTS, CATEGORY, chrome].sort())
  })

  it('purges every page, but not the menus, for the theme', async () => {
    const { purged } = await purgedBy(['theme'])

    expect(purged).toEqual([HOME, HOME_EN, ABOUT, SUMMER_SALE, SUMMER_SALE_EN, BLOG, BLOG_CATEGORY, BLOG_CATEGORY_EN, BLOG_AUTHOR, BLOG_CATEGORIES, POST, POST_EN, PRODUCT, PRODUCT_EN, PRODUCTS, CATEGORY].sort())
  })

  it.each(['template:blog-post', 'template:blog-post-middle'])('purges every blog post page for %s, which every post draws, and not the blog', async (document) => {
    const { purged } = await purgedBy([document])

    expect(purged).toEqual([POST, POST_EN].sort())
  })

  it('purges every product page, and the lists under the same route, for the template every product draws', async () => {
    const { purged } = await purgedBy(['template:product'])

    expect(purged).toEqual([PRODUCT, PRODUCT_EN, PRODUCTS, CATEGORY].sort())
  })

  it('purges every category page, and neither the list nor a product, for the template every category draws', async () => {
    const { purged } = await purgedBy(['template:products-category'])

    expect(purged).toEqual([CATEGORY])
  })

  it('purges each of the blog\'s other pages for its own template, in every language', async () => {
    expect((await purgedBy(['template:blog-category'])).purged).toEqual([BLOG_CATEGORY, BLOG_CATEGORY_EN].sort())
    expect((await purgedBy(['template:blog-author'])).purged).toEqual([BLOG_AUTHOR])
    expect((await purgedBy(['template:blog-categories'])).purged).toEqual([BLOG_CATEGORIES])
  })

  it('purges the texts of the store, its legal pages among them, for the template every one draws', async () => {
    // `/info/faq`, `/en/info/faq`, `/terms-of-use`, `/en/privacy-policy`.
    const texts = ['infofaq', 'eninfofaq', 'termsofuse', 'enprivacypolicy'].map(pageKey)
    for (const key of texts) await useStorage('cache').setItem(key, { value: 1 })

    expect((await purgedBy(['template:content-page'])).purged).toEqual(texts.sort())
  })

  it.each(['template:cart', 'template:account', 'template:account-page'])('purges the preview of a private page, in every language, for %s: the page itself is in no cache', async (template) => {
    // `/_builder/template/cart`, `/en/_builder/template/cart`.
    const previews = ['_buildertemplate', 'en_buildertempla'].map(pageKey)
    for (const key of previews) await useStorage('cache').setItem(key, { value: 1 })

    expect((await purgedBy([template])).purged).toEqual(previews.sort())
  })

  it.each(['template:message', 'template:not-found'])('purges no page for %s, which no cache holds', async (document) => {
    expect((await purgedBy([document])).purged).toEqual([])
  })

  it('purges the blog, and no post, for the blog index template', async () => {
    const { purged } = await purgedBy(['template:blog'])

    expect(purged).toEqual([BLOG])
  })

  it('purges every page for a template no route draws, instead of none', async () => {
    const { purged } = await purgedBy(['template:no-such-page-type'])

    expect(purged).toEqual([HOME, HOME_EN, ABOUT, SUMMER_SALE, SUMMER_SALE_EN, BLOG, BLOG_CATEGORY, BLOG_CATEGORY_EN, BLOG_AUTHOR, BLOG_CATEGORIES, POST, POST_EN, PRODUCT, PRODUCT_EN, PRODUCTS, CATEGORY].sort())
  })

  it('never reaches another store', async () => {
    await purgedBy(['group:header'])

    const left = await remainingKeys()
    expect(left).toContain(DEMO_HOME)
    expect(left).toContain(DEMO_CHROME())
  })

  it('refuses documents without the store they belong to, and purges nothing', async () => {
    const before = await remainingKeys()
    const response = await purge({ builderDocuments: ['template:home'] })

    expect(response.status).toBe(400)
    expect(await remainingKeys()).toEqual(before)
  })

  it('takes patterns and documents together', async () => {
    const response = await purge({ patterns: ['cache:nitro:routes:_:*about*'], builderDocuments: ['page:summer-sale'], host: WEBSIDE })

    expect(response.body).toMatchObject({ matched: 3 })
  })

  it('rejects a body that names neither', async () => {
    expect((await purge({ host: WEBSIDE })).status).toBe(400)
  })
})

/**
 * A page purged because a record it shows changed (`builderDocuments`) is
 * rebuilt from fresh records: the store's cached record data goes first, in
 * the same request, then the page. Purging only the page let the next render
 * read the old list from the 60s data cache and store it for the page's 5
 * minutes (a product that sold out stayed first on the home).
 */
describe('POST /api/admin/cache/purge, the record data of purged pages', () => {
  const RECORD_DATA = ['builderDataProduct', 'builderDataCategory', 'builderDataBlogPost', 'builderDataBlogCategory', 'builderDataPromotion', 'builderDataSlug']
  const OTHER_DATA = ['builderDataMedia', 'builderDataTargets']
  /** A data key as Nitro stores a cached read: the function's name, then `dataCacheKey` (store, language, epoch, the question). */
  const dataKey = (name: string, host: string) => `nitro:functions:${name}:${hashedCacheKey(`${host}:el:e0:{"pageSize":8}`)}.json`
  const HOME = 'nitro:routes:_:index.l5vdxKjKr9:host.L7PoZKHFRT:xdeviceclass.aGk9AqtPuy.json'

  beforeEach(async () => {
    setRuntimeConfig({ cachePurgeToken: TOKEN })
    const cache = useStorage('cache')
    for (const name of [...RECORD_DATA, ...OTHER_DATA]) {
      await cache.setItem(dataKey(name, WEBSIDE), { value: 1 })
      await cache.setItem(dataKey(name, DEMO), { value: 1 })
    }
    await cache.setItem(HOME, { value: 1 })
  })

  it('drops the store\'s record data with the pages of a page or template, and keeps its media and published pages', async () => {
    const response = await purge({ builderDocuments: ['template:home'], host: WEBSIDE })
    const left = await remainingKeys()

    expect(response.status).toBe(200)
    expect(RECORD_DATA.map(name => dataKey(name, WEBSIDE)).filter(key => left.includes(key))).toEqual([])
    expect(OTHER_DATA.map(name => dataKey(name, WEBSIDE)).filter(key => left.includes(key))).toHaveLength(OTHER_DATA.length)
    expect(left).not.toContain(HOME)
  })

  // Completion, not the order of the calls: while one record-data removal is
  // still running, the page is still cached and the purge has not answered.
  it('drops the record data BEFORE the pages, so a render after the purge cannot store old data again', async () => {
    const held = dataKey(RECORD_DATA.at(-1)!, WEBSIDE)
    let release!: () => void
    const pending = new Promise<void>((resolve) => {
      release = resolve
    })
    let reached = false
    // Every mount's removal reaches the root storage, with its mount prefix.
    const root = useStorage()
    const removeItem = root.removeItem.bind(root)
    vi.spyOn(root, 'removeItem').mockImplementation(async (key, ...rest) => {
      if (String(key) === `cache:${held}`) {
        reached = true
        await pending
      }
      return removeItem(key, ...rest)
    })
    let answered = false

    const response = purge({ builderDocuments: ['template:home'], host: WEBSIDE }).finally(() => {
      answered = true
    })
    await vi.waitFor(() => expect(reached).toBe(true))
    expect(await useStorage('cache').hasItem(HOME)).toBe(true)
    expect(answered).toBe(false)

    release()
    expect((await response).status).toBe(200)
    expect(await remainingKeys()).not.toContain(HOME)
  })

  // A render in flight read the data just dropped: the epoch it reads again as
  // it answers has moved, so it does not store its page (`builder-render-epoch`).
  // Written after the data goes, so a render that starts after it reads Django,
  // and before the pages go, so no page a stale render stores outlives the purge.
  it('moves the store\'s builder epoch after the record data goes and before the pages do', async () => {
    const epochKey = `cache:${builderEpochKey(WEBSIDE)}`
    const before = await readBuilderEpoch(WEBSIDE)
    const root = useStorage()
    const setItem = root.setItem.bind(root)
    let seen: { data: string[], homeCached: boolean } | undefined
    vi.spyOn(root, 'setItem').mockImplementation(async (key, ...rest) => {
      if (String(key) === epochKey) {
        const left = await remainingKeys()
        seen = {
          data: RECORD_DATA.map(name => dataKey(name, WEBSIDE)).filter(key => left.includes(key)),
          homeCached: left.includes(HOME),
        }
      }
      return setItem(key, ...rest)
    })

    await purge({ builderDocuments: ['template:home'], host: WEBSIDE })

    expect(seen).toEqual({ data: [], homeCached: true })
    expect(await readBuilderEpoch(WEBSIDE)).not.toBe(before)
    expect(await remainingKeys()).not.toContain(HOME)
  })

  it('moves only the purged store\'s builder epoch, and none on a dry run', async () => {
    const demo = await readBuilderEpoch(DEMO)
    const webside = await readBuilderEpoch(WEBSIDE)

    await purge({ builderDocuments: ['template:home'], host: WEBSIDE, dryRun: true })
    expect(await readBuilderEpoch(WEBSIDE)).toBe(webside)

    await purge({ builderDocuments: ['theme'], host: WEBSIDE })
    expect(await readBuilderEpoch(WEBSIDE)).not.toBe(webside)
    expect(await readBuilderEpoch(DEMO)).toBe(demo)
  })

  it('never drops another store\'s record data', async () => {
    await purge({ builderDocuments: ['template:home'], host: WEBSIDE })
    const left = await remainingKeys()

    expect(RECORD_DATA.map(name => dataKey(name, DEMO)).filter(key => left.includes(key))).toHaveLength(RECORD_DATA.length)
  })

  it.each([
    ['patterns alone (a text or theme surface)', { patterns: ['cache:nitro:handlers:textOverrides*'] }],
    ['the theme document', { builderDocuments: ['theme'] }],
  ])('leaves the record data alone for %s, which reads no record', async (_, body) => {
    await purge({ ...body, host: WEBSIDE })
    const left = await remainingKeys()

    expect(RECORD_DATA.map(name => dataKey(name, WEBSIDE)).filter(key => left.includes(key))).toHaveLength(RECORD_DATA.length)
  })

  // A menu link names records (`/to`), and `builderNavigationOf` answers their
  // slugs from the same caches: left cached, a render after the purge would
  // store a renamed product's old slug in the menus again.
  it('drops the store\'s record data with the menus of a section group, whose links name records', async () => {
    await purge({ builderDocuments: ['group:header'], host: WEBSIDE })
    const left = await remainingKeys()

    expect(RECORD_DATA.map(name => dataKey(name, WEBSIDE)).filter(key => left.includes(key))).toEqual([])
    expect(RECORD_DATA.map(name => dataKey(name, DEMO)).filter(key => left.includes(key))).toHaveLength(RECORD_DATA.length)
  })

  // The names are a contract with the cached reads: a read renamed without
  // this list would leave its data cached through every purge.
  it('names the cached reads of the page data as they are named', () => {
    const sources = ['server/utils/builderData/loaders.ts', 'server/utils/builderLinks.ts'].map(path => readFileSync(new URL(`../../../../../../${path}`, import.meta.url), 'utf8')).join('\n')

    for (const name of [...RECORD_DATA, ...OTHER_DATA]) expect(sources).toContain(`'${name}'`)
  })
})
