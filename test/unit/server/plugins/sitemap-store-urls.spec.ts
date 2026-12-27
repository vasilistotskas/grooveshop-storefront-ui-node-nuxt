/**
 * The store's own sitemap URLs, added as an in-process source by the
 * `sitemap:sources` hook. What it must keep true:
 *
 * - a gated surface is left out — blog URLs when the tenant has
 *   no `blog` feature, catalogue URLs when its `catalogue` preference
 *   is off — so the sitemap never advertises a URL its own route
 *   middleware answers with a 404;
 * - it resolves the tenant ITSELF when the request has none bound, and
 *   every backend read names the request's store;
 * - a read that failed leaves the response at 503 with a Retry-After, so
 *   no cache keeps a sitemap missing the store's pages;
 * - URLs and images point at the tenant's own domains.
 */
import { describe, expect, it } from 'vitest'
import plugin from '~~/server/plugins/sitemap-store-urls'
import { SITEMAP_RETRY_AFTER_SECONDS } from '~~/server/utils/sitemapIncomplete'
import { makeBlogCategory, makeBlogPost, makeBlogPostDetail } from '~~/test/fixtures/blog'
import { makeProductCard, makeProductCategory } from '~~/test/fixtures/product'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, createRequestEvent, jsonResponse, log, runNitroPlugin } from '~~/test/helpers/nitro'
import type { BackendRequest } from '~~/test/helpers/nitro'

const HOST = 'acme.test'
const UPDATED = '2026-01-01T00:00:00Z'

interface Catalogue {
  tenant?: Record<string, unknown> | null
  posts?: BlogPost[] | 'down'
  /** The body of a post by id and language, which only its own read has; `'down'` for reads of it that fail. */
  bodies?: Record<number, Partial<Record<'el' | 'en', string>>> | 'down'
  blogCategories?: unknown[]
  /** `'endless'` for a list whose every page has another. */
  products?: unknown[] | 'endless'
  productCategories?: unknown[]
  contentPages?: unknown[]
  /** What a list read answers, or `'down'` for a failed read. */
  layouts?: string[] | 'down'
}

const page = (results: unknown[] = []) => ({ count: results.length, links: { next: null, previous: null }, results })

/** Answer every backend read the route makes, by path. */
function serve(catalogue: Catalogue = {}) {
  const {
    tenant = null,
    posts = [makeBlogPost({ id: 1, slug: 'my-post', updatedAt: UPDATED })],
    bodies = {},
    blogCategories = [makeBlogCategory({ id: 10, slug: 'tech', updatedAt: UPDATED })],
    products = [makeProductCard({ id: 100, slug: 'my-product' })],
    productCategories = [makeProductCategory({ id: 200, slug: 'electronics', updatedAt: UPDATED })],
    contentPages = [],
    layouts = [],
  } = catalogue
  backend.reply(({ url }: BackendRequest) => {
    const path = url.pathname.replace('/api/v1', '')
    const post = posts !== 'down' && posts.find(({ id }) => path === `/blog/post/${id}`)
    if (post) {
      if (bodies === 'down') return jsonResponse({ detail: 'upstream down' }, 500)
      const { id, slug, updatedAt } = post
      const translations = Object.fromEntries((['el', 'en'] as const).map(locale => [locale, { ...post.translations[locale], body: bodies[id]?.[locale] ?? '' }]))
      return makeBlogPostDetail({ id, slug, updatedAt, translations })
    }
    switch (path) {
      case '/tenant/resolve':
        return tenant ?? jsonResponse({ detail: 'Not found.' }, 404)
      case '/blog/post': return posts === 'down' ? jsonResponse({ detail: 'upstream down' }, 500) : page(posts)
      case '/blog/category': return page(blogCategories)
      case '/product': return products === 'endless' ? { results: [makeProductCard({ id: 100, slug: 'my-product' })], links: { next: url.href } } : page(products)
      case '/product/category': return page(productCategories)
      case '/content-page': return page(contentPages)
      case '/builder/published':
        return layouts === 'down'
          ? jsonResponse({ detail: 'upstream down' }, 500)
          : { release: 1, embeddedVideos: [], locale: 'el', theme: null, groups: {}, pages: layouts.map(key => ({ key, kind: 'page', updatedAt: UPDATED })) }
      default: return jsonResponse({ detail: 'Not found.' }, 404)
    }
  })
}

type SitemapUrl = {
  loc: string
  lastmod?: string | Date
  _i18nTransform?: boolean
  alternatives?: Array<{ hreflang: string, href: string }>
  images?: Array<{ loc: string, title?: string, caption?: string }>
}

/** The store's source as the hook adds it to a `/sitemap.xml` request, and that response. */
async function build(context: Record<string, unknown> = {}) {
  const nitroApp = await runNitroPlugin(plugin)
  const event = createRequestEvent({ url: '/sitemap.xml', host: HOST, headers: { 'x-forwarded-host': 'evil.example' }, context })
  const ctx = { event, sitemapName: 'sitemap', sources: [] as Array<{ context: { name: string }, urls: SitemapUrl[] }> }
  await nitroApp.hooks.callHook('sitemap:sources', ctx)
  expect(ctx.sources).toHaveLength(1)
  return { urls: ctx.sources[0]!.urls, response: event.res }
}

async function sitemap(context: Record<string, unknown> = {}): Promise<SitemapUrl[]> {
  const { urls, response } = await build(context)
  expect(response.status).toBe(200)
  return urls
}

const locs = (urls: SitemapUrl[]) => urls.map(url => url.loc)

const withBlog = (on: boolean) => ({ features: { ...validTenantConfig(HOST).features, blog: on } })
const tenantContext = (overrides: Record<string, unknown> = {}) => ({ tenant: validTenantConfig(HOST, { ...withBlog(true), ...overrides }) })

describe('server/plugins/sitemap-store-urls — blog feature gating', () => {
  it('includes blog and catalogue URLs when both are on', async () => {
    serve()

    const urls = locs(await sitemap(tenantContext()))

    expect(urls).toEqual(expect.arrayContaining([
      'https://acme.test/blog/post/1/my-post',
      'https://acme.test/blog/category/10/tech',
      'https://acme.test/products/100/my-product',
      'https://acme.test/products/category/200/electronics',
    ]))
  })

  it('excludes all blog URLs, and never fetches them, when the blog feature is off, plan flag on', async () => {
    serve()

    const urls = locs(await sitemap(tenantContext({ ...withBlog(false), blogEnabled: true })))

    expect(urls.some(loc => loc.includes('/blog/'))).toBe(false)
    expect(urls).toContain('https://acme.test/products/100/my-product')
    expect(backend.requests.some(request => request.url.pathname.includes('/blog/'))).toBe(false)
  })
})

describe('server/plugins/sitemap-store-urls — catalogue gating', () => {
  const withCatalogue = (catalogue: boolean) => ({
    features: { ...validTenantConfig(HOST).features, blog: true, catalogue },
  })

  it('lists product and category URLs while the catalogue feature is on', async () => {
    serve()

    const urls = locs(await sitemap(tenantContext(withCatalogue(true))))

    expect(urls).toContain('https://acme.test/products/100/my-product')
  })

  it('excludes product and category URLs when the catalogue feature is off', async () => {
    serve()

    const urls = locs(await sitemap(tenantContext(withCatalogue(false))))

    expect(urls.some(loc => loc.includes('/products/'))).toBe(false)
    // The two surfaces are gated independently.
    expect(urls).toContain('https://acme.test/blog/post/1/my-post')
    expect(backend.requests.some(request => request.url.pathname.endsWith('/product'))).toBe(false)
  })

  it('decides from the tenant payload, asking the settings endpoint for nothing', async () => {
    serve()

    await sitemap(tenantContext())

    expect(backend.requests.some(request => request.url.pathname.endsWith('/settings/public'))).toBe(false)
  })
})

describe('server/plugins/sitemap-store-urls — tenant resolution', () => {
  it('resolves the tenant for the request host when the context has none, honouring its features', async () => {
    serve({ tenant: validTenantConfig(HOST, withBlog(false)) })

    const urls = locs(await sitemap())

    const resolve = backend.requests.find(request => request.url.pathname.endsWith('/tenant/resolve'))
    // The Host, never the caller-supplied X-Forwarded-Host.
    expect(resolve?.query).toEqual({ domain: HOST })
    expect(urls.some(loc => loc.includes('/blog/'))).toBe(false)
    expect(urls).toContain('https://acme.test/products/100/my-product')
  })

  it('uses the resolved tenant\'s primary domain for every URL', async () => {
    serve({ tenant: validTenantConfig('www.acme.gr', withBlog(true)) })

    const urls = locs(await sitemap())

    expect(urls).toContain('https://www.acme.gr/products/100/my-product')
    expect(urls.every(loc => loc.startsWith('https://www.acme.gr/'))).toBe(true)
  })

  it('lists no blog and no catalogue when resolution fails: no store, no features', async () => {
    serve({ tenant: null })

    const urls = locs(await sitemap())

    expect(urls.some(loc => loc.includes('/blog/'))).toBe(false)
    expect(urls.some(loc => loc.includes('/products/'))).toBe(false)
  })

  it('sends the request host and locale on every catalogue read, header and query alike', async () => {
    serve()

    await sitemap({ ...tenantContext(), locale: 'en' })

    // The store's pages are not per language.
    const reads = backend.requests.filter(request =>
      !request.url.pathname.endsWith('/builder/published'))
    expect(reads).toHaveLength(5)
    for (const read of reads) {
      expect(read.headers.get('x-forwarded-host')).toBe(HOST)
      expect(read.headers.get('x-language')).toBe('en')
      // The entries are cached under the request locale, so they must be
      // read in it: a hardcoded `el` query put Greek data under `en` keys.
      expect(read.query.languageCode).toBe('en')
    }
  })
})

describe('server/plugins/sitemap-store-urls — content pages', () => {
  it('lists published content pages under /info/, minus the ones a legal route already serves', async () => {
    // `/info/terms` 301s to `/terms-of-use`; listing it would put a
    // redirect in the sitemap and advertise two addresses for one page.
    serve({
      contentPages: [
        { slug: 'shipping', updatedAt: UPDATED, translatedLocales: ['el'] },
        { slug: 'terms', updatedAt: UPDATED, translatedLocales: ['el'] },
        { slug: 'privacy', updatedAt: UPDATED, translatedLocales: ['el'] },
      ],
    })

    const urls = locs(await sitemap(tenantContext()))

    expect(urls).toContain('https://acme.test/info/shipping')
    expect(urls.some(loc => loc.endsWith('/info/terms') || loc.endsWith('/info/privacy'))).toBe(false)
    const contentRead = backend.requests.find(request => request.url.pathname.endsWith('/content-page'))
    // The endpoint's default page is 12; a store with more would list a subset.
    expect(contentRead?.query.pageSize).toBe('100')
  })
})

describe('server/plugins/sitemap-store-urls — product images', () => {
  const productWithImage = (translations?: Record<string, unknown>) => makeProductCard({
    id: 100,
    slug: 'my-product',
    mainImagePath: 'media/acme/uploads/products/x.jpg',
    ...(translations ? { translations: translations as never } : {}),
  })

  function productImage(urls: SitemapUrl[]) {
    return urls.find(url => url.loc.includes('/products/100/'))?.images?.[0]
  }

  // The full media-stream route, in the catalogue feeds' variant: a URL
  // without the size and format segments is a 404 at the service.
  it('emits image:loc on the tenant\'s own assetsDomain when set', async () => {
    serve({ products: [productWithImage()] })

    const image = productImage(await sitemap(tenantContext({ assetsDomain: 'assets.acme.test' })))

    expect(image?.loc).toBe('https://assets.acme.test/media_stream-image/media/acme/uploads/products/x.jpg/1000/1000/contain/center/%23FFFFFF/5/85.jpeg')
  })

  it('falls back to the platform media path when the tenant has no assetsDomain', async () => {
    serve({ products: [productWithImage()] })

    const image = productImage(await sitemap(tenantContext({ assetsDomain: '' })))

    expect(image?.loc).toBe('/media_stream-image/media/acme/uploads/products/x.jpg/1000/1000/contain/center/%23FFFFFF/5/85.jpeg')
  })

  it('titles the image with the Greek name and captions it with the tag-free description, cut to 160 characters', async () => {
    serve({
      products: [productWithImage({
        el: { name: 'Καρέκλα', description: `<p>${'Λ'.repeat(200)}</p>`, seoTitle: '', seoDescription: '', seoKeywords: '' },
      })],
    })

    const image = productImage(await sitemap(tenantContext()))

    expect(image?.title).toBe('Καρέκλα')
    expect(image?.caption).toBe('Λ'.repeat(160))
  })

  it('titles and captions each locale entry\'s image in that entry\'s own language', async () => {
    serve({
      products: [productWithImage({
        el: { name: 'Καρέκλα', description: '<p>Ξύλινη</p>', seoTitle: '', seoDescription: '', seoKeywords: '' },
        en: { name: 'Chair', description: '<p>Wooden</p>', seoTitle: '', seoDescription: '', seoKeywords: '' },
      })],
    })

    const urls = await sitemap(tenantContext({ availableLocales: ['el', 'en'] }))
    const elImage = urls.find(url => url.loc === 'https://acme.test/products/100/my-product')?.images?.[0]
    const enImage = urls.find(url => url.loc === 'https://acme.test/en/products/100/my-product')?.images?.[0]

    expect(elImage?.title).toBe('Καρέκλα')
    expect(elImage?.caption).toBe('Ξύλινη')
    expect(enImage?.title).toBe('Chair')
    expect(enImage?.caption).toBe('Wooden')
  })

  it('captions with the description\'s readable text: tags gone, entities decoded, whitespace collapsed', async () => {
    serve({
      products: [productWithImage({
        el: { name: 'Καρέκλα', description: '<p>Δρυς &amp;\n  <b>καρυδιά</b></p>', seoTitle: '', seoDescription: '', seoKeywords: '' },
      })],
    })

    const image = productImage(await sitemap(tenantContext()))

    expect(image?.caption).toBe('Δρυς & καρυδιά')
  })

  it('omits an empty caption on a translated entry and never lists an unwritten locale', async () => {
    serve({
      products: [productWithImage({
        el: { name: '', description: '<p></p>', seoTitle: '', seoDescription: '', seoKeywords: '' },
        en: { name: 'Chair', description: '', seoTitle: '', seoDescription: '', seoKeywords: '' },
      })],
    })

    const urls = await sitemap(tenantContext({ availableLocales: ['el', 'en'] }))
    const productUrls = urls.filter(url => url.loc.includes('/products/100/'))

    expect(productUrls.map(url => url.loc)).toEqual(['https://acme.test/en/products/100/my-product'])
    expect(productUrls[0]?.images?.[0]?.title).toBe('Chair')
    expect(productUrls[0]?.images?.[0]?.caption).toBeUndefined()
  })

  it('emits no image for a product without one', async () => {
    serve()

    const urls = await sitemap(tenantContext())

    expect(urls.find(url => url.loc.includes('/products/100/'))?.images).toBeUndefined()
  })
})

describe('server/plugins/sitemap-store-urls — custom pages', () => {
  it('lists every published layout no static route renders, at its own path, in every locale', async () => {
    serve({ layouts: ['kelari', 'poies-eimaste'] })

    const urls = await sitemap(tenantContext())

    const custom = urls.filter(url => ['/kelari', '/poies-eimaste'].includes(url.loc))
    expect(custom.map(url => url.loc)).toEqual(['/kelari', '/poies-eimaste'])
    for (const url of custom) {
      expect(url._i18nTransform).toBe(true)
      expect(new Date(url.lastmod!).toISOString()).toBe(new Date(UPDATED).toISOString())
    }
  })

  // Their static routes list them already, and the catch-all refuses
  // them: `/home` was a second homepage on every store.
  it('never lists a page type a static route renders, nor a reserved path', async () => {
    serve({ layouts: ['home', 'about', 'contact', 'offers', 'en', 'kelari'] })

    const urls = locs(await sitemap(tenantContext()))

    expect(urls.filter(loc => loc.startsWith('/'))).toEqual(['/kelari'])
  })

  it('reads the layouts as the requesting store', async () => {
    serve({ layouts: ['kelari'] })

    await sitemap(tenantContext())

    const layouts = backend.requests.find(request => request.url.pathname.endsWith('/builder/published'))
    expect(layouts?.headers.get('x-forwarded-host')).toBe(HOST)
  })

  it('reads no layouts without a store', async () => {
    serve({ layouts: ['kelari'] })

    const urls = locs(await sitemap())

    expect(urls).not.toContain('/kelari')
    expect(backend.requests.some(request => request.url.pathname.endsWith('/builder/published'))).toBe(false)
  })

  it('lists no custom page when the read fails, everything else still, and keeps it out of every cache', async () => {
    serve({ layouts: 'down' })

    const { urls, response } = await build(tenantContext())

    expect(locs(urls).some(loc => loc.startsWith('/'))).toBe(false)
    expect(locs(urls)).toContain('https://acme.test/blog/post/1/my-post')
    expect(response.status).toBe(503)
  })
})

describe('server/plugins/sitemap-store-urls — a read that fails', () => {
  it('leaves its URLs out and answers 503 with a Retry-After, so no cache keeps the sitemap', async () => {
    serve({ posts: 'down' })

    const { urls, response } = await build(tenantContext())

    expect(locs(urls).some(loc => loc.includes('/blog/post/'))).toBe(false)
    expect(locs(urls)).toContain('https://acme.test/products/100/my-product')
    expect(response.status).toBe(503)
    expect(response.headers.get('retry-after')).toBe(String(SITEMAP_RETRY_AFTER_SECONDS))
  })

  it('takes a list too long to read whole for one, and never lists the part it read', async () => {
    serve({ products: 'endless' })

    const { urls, response } = await build(tenantContext())

    expect(locs(urls).some(loc => loc.includes('/products/100/'))).toBe(false)
    expect(locs(urls)).toContain('https://acme.test/blog/post/1/my-post')
    expect(response.status).toBe(503)
    expect(log.error).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ tag: 'list-too-long', host: HOST }))
  })

  it('leaves the response alone when every read succeeds', async () => {
    serve()

    const { response } = await build(tenantContext())

    expect(response.status).toBe(200)
    expect(response.headers.get('retry-after')).toBeNull()
  })
})

describe('server/plugins/sitemap-store-urls — a record in each language it is written in', () => {
  const BILINGUAL = { availableLocales: ['el', 'en'] }
  const seo = { seoTitle: '', seoDescription: '', seoKeywords: '' }
  const named = (names: Partial<Record<'el' | 'en', string>>) =>
    Object.fromEntries(Object.entries(names).map(([locale, name]) => [locale, { name, description: '', footerText: '', ...seo }]))
  const post = (titles: Partial<Record<'el' | 'en', string>>, id = 1) => makeBlogPost({
    id, slug: 'my-post', updatedAt: UPDATED, translations: Object.fromEntries(Object.entries(titles).map(([locale, title]) => [locale, { title, subtitle: '' }])),
  })
  /** One record of each kind, named and written as given. */
  const records = (names: Partial<Record<'el' | 'en', string>>) => ({
    posts: [post(names)],
    bodies: { 1: Object.fromEntries(Object.keys(names).filter(locale => names[locale as 'el' | 'en']?.trim()).map(locale => [locale, '<p>Κείμενο</p>'])) },
    blogCategories: [makeBlogCategory({ id: 10, slug: 'tech', updatedAt: UPDATED, translations: named(names) })],
    products: [makeProductCard({ id: 100, slug: 'my-product', updatedAt: UPDATED, mainImagePath: undefined, translations: named(names) })],
    productCategories: [makeProductCategory({ id: 200, slug: 'electronics', updatedAt: UPDATED, translations: named(names) })],
    contentPages: [{ slug: 'shipping', updatedAt: UPDATED, translatedLocales: Object.entries(names).filter(([, name]) => name.trim()).map(([locale]) => locale) }],
  })
  const PATHS = ['/blog/category/10/tech', '/blog/post/1/my-post', '/products/category/200/electronics', '/info/shipping', '/products/100/my-product']
  const postReads = () => backend.requests.filter(({ url }) => /\/blog\/post\/\d+$/.test(url.pathname)).length

  it('lists it in both on a store that serves both, each with the alternates of the static pages', async () => {
    serve(records({ el: 'Ένα', en: 'One' }))

    const urls = await sitemap(tenantContext({ availableLocales: ['en', 'el'] }))

    expect(urls.map(({ loc, alternatives, lastmod }) => ({ loc, alternatives, lastmod }))).toEqual(PATHS.flatMap((path) => {
      const [el, en] = [`https://acme.test${path}`, `https://acme.test/en${path}`]
      const alternatives = [{ hreflang: 'el-GR', href: el }, { hreflang: 'en-US', href: en }, { hreflang: 'x-default', href: el }]
      return [el, en].map(loc => ({ loc, alternatives, lastmod: new Date(UPDATED) }))
    }))
  })

  it.each([
    ['Greek', { el: 'Ένα', en: '  ' }, ''],
    ['English', { el: '', en: 'One' }, '/en'],
  ])('lists one written in %s alone there, with no alternates', async (_language, names, prefix) => {
    serve(records(names))

    const urls = await sitemap(tenantContext(BILINGUAL))

    expect(locs(urls)).toEqual(PATHS.map(path => `https://acme.test${prefix}${path}`))
    expect(urls.filter(url => 'alternatives' in url)).toEqual([])
    expect(postReads()).toBe(0)
  })

  it('leaves out the language a post has a title in and no text: its page names the other as its own', async () => {
    serve({ posts: [post({ el: 'Ένα', en: 'One' })], bodies: { 1: { el: '<p>Κείμενο</p>', en: '<p></p>' } } })

    const urls = await sitemap(tenantContext(BILINGUAL))

    expect(urls.filter(({ loc }) => loc.includes('/blog/post/')).map(({ loc, alternatives }) => [loc, alternatives])).toEqual([['https://acme.test/blog/post/1/my-post', undefined]])
  })

  it('makes the sitemap incomplete when the text of a post cannot be read', async () => {
    serve({ posts: [post({ el: 'Ένα', en: 'One' })], bodies: 'down' })

    const { urls, response } = await build(tenantContext(BILINGUAL))

    expect(response.status).toBe(503)
    expect(locs(urls).some(loc => loc.includes('/blog/post/'))).toBe(false)
  })

  it.each([
    ['both languages', { el: 'Ένα', en: 'One' }],
    ['its language', { el: 'Ένα' }],
    ['a language it does not serve', { en: 'One' }],
    ['none', {}],
  ])('is as it was on a store with one language, for a record written in %s', async (_language, names) => {
    serve(records(names))

    const urls = await sitemap(tenantContext({ availableLocales: [] }))

    const lastmod = new Date(UPDATED)
    expect(urls).toStrictEqual([
      { loc: `https://acme.test${PATHS[0]}`, changefreq: 'weekly', priority: 0.5, lastmod },
      { loc: `https://acme.test${PATHS[1]}`, changefreq: 'daily', priority: 0.8, lastmod },
      { loc: `https://acme.test${PATHS[2]}`, changefreq: 'weekly', priority: 0.6, lastmod },
      { loc: `https://acme.test${PATHS[3]}`, changefreq: 'monthly', priority: 0.4, lastmod },
      { loc: `https://acme.test${PATHS[4]}`, changefreq: 'daily', priority: 0.9, lastmod, images: undefined },
    ])
    expect(postReads()).toBe(0)
  })
})
