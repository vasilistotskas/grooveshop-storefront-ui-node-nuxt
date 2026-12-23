import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, type Component } from 'vue'
import { mockComponent, mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { injectHead } from '#imports'
import BlogPost from '~/components/Storefront/BlogPost.vue'
import WebsideBlogPost from '~/components/variants/webside/Storefront/BlogPost.vue'
import ProductDetail from '~/components/Storefront/ProductDetail.vue'
import WebsideProductDetail from '~/components/variants/webside/Storefront/ProductDetail.vue'
import { FIXTURE_TIMESTAMP, fixtureUuid, makeProduct } from '~~/test/fixtures/product'
import { makeBlogAuthor } from '~~/test/fixtures/blog'
import { makeBuilderPage } from '~~/test/fixtures/builderPage'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'
import { ARTICLE_IMAGE_SIZES, OG_IMAGE_BOX } from '~~/shared/constants'

/**
 * The head of an ENGLISH entity page: its canonical and hreflang set
 * must name only versions that canonicalise to themselves. Ahrefs
 * (2026-10-16, "Hreflang to non-canonical") caught every `/en/**` blog
 * page canonicalising to the Greek URL while the hreflang set offered
 * the English one — each page had written its own canonical and its own
 * `el` / `x-default` alternates.
 *
 * The page declares what it renders and `setupPageHeader` writes the
 * head, so this mounts both together. `useLocaleHead` is replaced by
 * what the module emits for the route (observed live: each locale by
 * its `language` AND by its bare code, plus `x-default`, all built from
 * the ROUTE's own slug) — the thing under test is what the storefront
 * does with it.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)
mockComponent('UTooltip', { template: '<div><slot /></div>' })
// The product page's price trend loads its own history; its own spec covers it.
vi.mock('~/components/Product/PriceTrendDialog.vue', () => ({ default: { template: '<div />' } }))

// A stale slug answers a redirect (useDocumentLocales); the real router stays where it is.
const navigateToMock = vi.hoisted(() => vi.fn())
mockNuxtImport('navigateTo', () => navigateToMock)

/** The permanent redirects asked for; the i18n module's own language-switch navigations are not them. */
const redirects = () => navigateToMock.mock.calls.filter(([, options]) => options?.redirectCode === 301)

const route = vi.hoisted(() => ({ path: '', params: {} as Record<string, string>, name: '' }))
mockNuxtImport('useRoute', () => () => ({
  params: route.params,
  query: {},
  path: route.path,
  fullPath: route.path,
  name: route.name,
  hash: '',
  matched: [],
  meta: {},
}))

const ORIGIN = 'https://shop.test'
// The origin the module resolves per store (server/plugins/tenant-site-config.ts).
mockNuxtImport('useSiteConfig', () => () => ({ url: ORIGIN, name: 'Shop', description: '' }))
mockNuxtImport('useLocaleHead', () => () => computed(() => {
  const tail = route.path.replace(/^\/en(?=\/)/, '')
  const el = `${ORIGIN}${tail}`
  const en = `${ORIGIN}/en${tail}`
  const current = route.path.startsWith('/en/') ? en : el
  return {
    link: [
      { key: 'i18n-xd', rel: 'alternate', href: el, hreflang: 'x-default' },
      { key: 'i18n-alt-el', rel: 'alternate', href: el, hreflang: 'el' },
      { key: 'i18n-alt-el-GR', rel: 'alternate', href: el, hreflang: 'el-GR' },
      { key: 'i18n-alt-en', rel: 'alternate', href: en, hreflang: 'en' },
      { key: 'i18n-alt-en-US', rel: 'alternate', href: en, hreflang: 'en-US' },
      { key: 'i18n-can', rel: 'canonical', href: current },
    ],
    meta: [],
  }
}))

const GREEK_AND_ENGLISH = {
  el: { title: 'Οδηγός άνοιξης', subtitle: '', body: '<p>Κείμενο</p>', name: 'Οδηγός' },
  en: { title: 'Spring guide', subtitle: '', body: '<p>Text</p>', name: 'Guide' },
}
const GREEK_ONLY = { el: GREEK_AND_ENGLISH.el }

function post(translations: Record<string, unknown>) {
  return {
    id: 7,
    uuid: fixtureUuid(9, 7),
    slug: 'spring-guide',
    likes: [],
    translations,
    author: makeBlogAuthor({ id: 3 }),
    category: { id: 2, uuid: fixtureUuid(9, 2), slug: 'guides', translations: { el: { name: 'Οδηγοί' } } },
    tags: [],
    viewCount: 0,
    likesCount: 0,
    commentsCount: 0,
    tagsCount: 0,
    isPublished: true,
    publishedAt: FIXTURE_TIMESTAMP,
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    videos: [],
    embeddedVideos: [],
  }
}

function product(translations: Record<string, unknown>) {
  return { ...makeProduct({ id: 123 }), slug: 'bluetooth-speaker', translations }
}

interface Head {
  title: string
  description: string | null | undefined
  canonicals: string[]
  alternates: Record<string, string>
  author: string | null | undefined
  ogImage: string | null | undefined
  ogImageSize: (string | null | undefined)[]
  /** The schema.org graph's nodes. */
  graph: Record<string, unknown>[]
}

/**
 * Mount the page under the real head pipeline and read what a crawler would.
 * `afterMount` runs between the mount and the read (a refresh of the page's data).
 */
async function headOf(page: Component, afterMount?: () => Promise<void>): Promise<Head> {
  const head = injectHead()
  const before = new Set(head.entries.keys())
  const Harness = defineComponent({
    setup() {
      setupPageHeader()
      return () => h(page)
    },
  })
  const wrapper = await mountSuspended(Harness, { route: false })
  await flushPromises()
  if (afterMount) {
    await afterMount()
    await flushPromises()
  }
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  try {
    head.render()
    vi.runOnlyPendingTimers()
  }
  finally {
    vi.useRealTimers()
  }
  const path = (href: string | null) => (href ? new URL(href, ORIGIN).pathname : '')
  const read = {
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.getAttribute('content'),
    canonicals: [...document.querySelectorAll('link[rel="canonical"]')].map(l => path(l.getAttribute('href'))),
    alternates: Object.fromEntries(
      [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(l => [
        l.getAttribute('hreflang')!,
        path(l.getAttribute('href')),
      ]),
    ),
    author: document.querySelector('meta[name="author"]')?.getAttribute('content'),
    ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute('content'),
    ogImageSize: [
      document.querySelector('meta[property="og:image:width"]')?.getAttribute('content'),
      document.querySelector('meta[property="og:image:height"]')?.getAttribute('content'),
    ],
    graph: [...document.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap(script => (JSON.parse(script.textContent || '{}')['@graph'] ?? []) as Record<string, unknown>[]),
  }
  wrapper.unmount()
  for (const key of head.entries.keys()) {
    if (!before.has(key)) head.entries.delete(key)
  }
  return read
}

function visit(path: string, name: string, params: Record<string, string>) {
  route.path = path
  route.name = name
  route.params = params
}

describe.each(trees(BlogPost, WebsideBlogPost))('head of an English blog post ($tree tree)', ({ C: Component }) => {
  /** The body as its page shell mounts it, for the post in the route. */
  const Post = () => h(Component, { postId: 7 })

  beforeEach(async () => {
    clearNuxtData()
    navigateToMock.mockClear()
    clearCursorState()
    setTenant({ blogEnabled: true, availableLocales: ['el', 'en'] })
    setTenantFeatures({ blog: true, blogComments: true })
    await useNuxtApp().$i18n.setLocale('en')
  })

  /** Serve the post, and the empty answer to everything else the page asks. */
  function serve(translations: Record<string, unknown>) {
    api.routes({
      '/api/blog/posts/7': post(translations),
      '/api/blog/categories/2': post({}).category,
      '/api/shipping/policy': [],
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
  }

  afterEach(async () => {
    await useNuxtApp().$i18n.setLocale('el')
  })

  it('is its own canonical, and lists both versions, when it is written in English', async () => {
    serve(GREEK_AND_ENGLISH)
    visit('/en/blog/post/7/spring-guide', 'blog-post-id-slug___en', { id: '7', slug: 'spring-guide' })

    const head = await headOf(Post)

    expect(head.canonicals).toEqual(['/en/blog/post/7/spring-guide'])
    expect(head.alternates).toEqual({
      'x-default': '/blog/post/7/spring-guide',
      'el': '/blog/post/7/spring-guide',
      'en': '/en/blog/post/7/spring-guide',
    })
  })

  it('names the post own slug, not whatever the route carried, and redirects to it', async () => {
    serve(GREEK_AND_ENGLISH)
    visit('/en/blog/post/7/an-old-slug', 'blog-post-id-slug___en', { id: '7', slug: 'an-old-slug' })

    const head = await headOf(Post)

    expect(head.canonicals).toEqual(['/en/blog/post/7/spring-guide'])
    expect(head.alternates.en).toBe('/en/blog/post/7/spring-guide')
    expect(redirects()).toEqual([[
      { path: '/en/blog/post/7/spring-guide', query: {}, hash: '' },
      { redirectCode: 301, replace: true },
    ]])
  })

  it('does not redirect a post asked for at its own slug', async () => {
    serve(GREEK_AND_ENGLISH)
    visit('/en/blog/post/7/spring-guide', 'blog-post-id-slug___en', { id: '7', slug: 'spring-guide' })

    await headOf(Post)

    expect(redirects()).toEqual([])
  })

  it('keeps its own title and description under a blog-post page that carries SEO fields', async () => {
    api.routes({
      '/api/blog/posts/7': post({ en: { ...GREEK_AND_ENGLISH.en, seoTitle: 'Spring guide SEO', seoDescription: 'The own description of the article.' } }),
      '/api/blog/categories/2': post({}).category,
      '/api/shipping/policy': [],
      '/api/builder/pages/blog-post': {
        page: makeBuilderPage({ settings: { seoTitle: 'Page title', seoDescription: 'Page description' } }),
      },
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
    visit('/en/blog/post/7/spring-guide', 'blog-post-id-slug___en', { id: '7', slug: 'spring-guide' })

    const head = await headOf(Post)

    expect(head.title).toContain('Spring guide SEO')
    expect(head.title).not.toContain('Page title')
    expect(head.description).toBe('The own description of the article.')
  })

  it('names the post author, not the store, as its author', async () => {
    setTenant({ blogEnabled: true, availableLocales: ['el', 'en'], seoAuthor: 'store-owner' })
    serve(GREEK_AND_ENGLISH)
    visit('/en/blog/post/7/spring-guide', 'blog-post-id-slug___en', { id: '7', slug: 'spring-guide' })

    const head = await headOf(Post)

    const { firstName, lastName } = post({}).author.user
    expect(head.author).toBe(`${firstName} ${lastName}`.trim())
  })

  it('makes the cover the primary image of the page and draws the trail it shows as a BreadcrumbList', async () => {
    // The store's own crop position, not the default.
    setTenant({ blogEnabled: true, availableLocales: ['el', 'en'], blogCoverCropPosition: 'center' })
    // An earlier test's category is still cached under its key.
    clearNuxtData(['blogCategory-2'])
    api.routes({
      // A 440x300 cover: narrower than every box, so each is served smaller.
      '/api/blog/posts/7': {
        ...post(GREEK_AND_ENGLISH),
        mainImagePath: 'media/shop/uploads/blog/cover.jpg',
        mainImageWidth: 440,
        mainImageHeight: 300,
      },
      '/api/blog/categories/2': { ...post({}).category, translations: { en: { name: 'Guides' } } },
      '/api/shipping/policy': [],
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
    visit('/en/blog/post/7/spring-guide', 'blog-post-id-slug___en', { id: '7', slug: 'spring-guide' })

    const head = await headOf(Post)

    // The cover in Google's three shapes, each one ImageObject cut where
    // the page's cover is, stating the size the media service serves it at
    // from a 440x300 source, all three the Article's images. The page's primary image is the 16:9 one by reference, not the
    // store's logo or a second copy.
    const webPage = head.graph.find(node => [node['@type']].flat().includes('WebPage'))
    const article = head.graph.find(node => node['@type'] === 'Article')
    const covers = head.graph.filter(node => node['@type'] === 'ImageObject' && String(node.url).includes('/cover.jpg/'))
    const coverOf = ({ width, height }: { width: number, height: number }) =>
      covers.find(node => String(node.url).includes(`/cover.jpg/${width}/${height}/cover/center/`))
    const expected = ARTICLE_IMAGE_SIZES.map(coverOf)
    expect(covers).toHaveLength(ARTICLE_IMAGE_SIZES.length)
    expect(expected.map(node => [node?.width, node?.height])).toEqual([[440, 247], [400, 300], [300, 300]])
    // A set: this harness renders every mount of the file into one head, and
    // the second tree's Article is merged with an earlier one, which repeats
    // its arrays (`articleSection` too). A server render names each once.
    expect(new Set((article?.image as { '@id'?: string }[]).map(ref => ref['@id']).filter(Boolean)))
      .toEqual(new Set(expected.map(node => node?.['@id'])))
    expect(webPage?.primaryImageOfPage).toEqual({ '@id': expected[0]?.['@id'] })
    expect(head.ogImage).toContain(`/cover.jpg/${OG_IMAGE_BOX.width}/${OG_IMAGE_BOX.height}/cover/center/`)
    expect(head.ogImageSize).toEqual(['440', '231'])

    const list = head.graph.find(node => node['@type'] === 'BreadcrumbList')
    const crumbs = (list?.itemListElement as { name: string, item?: string }[])
      .map(crumb => [crumb.name, crumb.item && new URL(crumb.item, ORIGIN).pathname])
    expect(crumbs).toEqual([
      [useNuxtApp().$i18n.t('breadcrumb.items.index.label'), '/en'],
      ['Blog', '/en/blog'],
      ['Guides', '/en/blog/category/2/guides'],
      ['Spring guide', '/en/blog/post/7/spring-guide'],
    ])
  })

  it('states no size for a cover that was not measured', async () => {
    clearNuxtData(['blogCategory-2'])
    api.routes({
      '/api/blog/posts/7': {
        ...post(GREEK_AND_ENGLISH),
        mainImagePath: 'media/shop/uploads/blog/cover.svg',
        mainImageWidth: null,
        mainImageHeight: null,
      },
      '/api/blog/categories/2': { ...post({}).category, translations: { en: { name: 'Guides' } } },
      '/api/shipping/policy': [],
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
    visit('/en/blog/post/7/spring-guide', 'blog-post-id-slug___en', { id: '7', slug: 'spring-guide' })

    const head = await headOf(Post)

    const covers = head.graph.filter(node => node['@type'] === 'ImageObject' && String(node.url).includes('/cover.svg/'))
    expect(covers).toHaveLength(ARTICLE_IMAGE_SIZES.length)
    expect(covers.every(node => !('width' in node) && !('height' in node))).toBe(true)
    expect(head.ogImage).toContain('/cover.svg/')
    expect(head.ogImageSize).toEqual([undefined, undefined])
  })

  it('names the cover the post has now after its data is refreshed', async () => {
    clearNuxtData(['blogCategory-2'])
    const routes = (cover: string) => ({
      '/api/blog/posts/7': { ...post(GREEK_AND_ENGLISH), mainImagePath: `media/shop/uploads/blog/${cover}` },
      '/api/blog/categories/2': { ...post({}).category, translations: { en: { name: 'Guides' } } },
      '/api/shipping/policy': [],
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
    api.routes(routes('old-cover.jpg'))
    visit('/en/blog/post/7/spring-guide', 'blog-post-id-slug___en', { id: '7', slug: 'spring-guide' })

    const head = await headOf(Post, async () => {
      api.routes(routes('new-cover.jpg'))
      await refreshNuxtData('blogPost7')
    })

    const covers = head.graph.filter(node => node['@type'] === 'ImageObject' && String(node.url).includes('/uploads/blog/'))
    expect(covers.map(node => new URL(String(node.url)).pathname.split('/uploads/blog/')[1]?.split('/')[0]))
      .toEqual(ARTICLE_IMAGE_SIZES.map(() => 'new-cover.jpg'))
    expect(head.ogImage).toContain('/uploads/blog/new-cover.jpg/')
  })

  it('canonicalises to the Greek post, and offers no English version, when it is not written in English', async () => {
    serve(GREEK_ONLY)
    visit('/en/blog/post/7/spring-guide', 'blog-post-id-slug___en', { id: '7', slug: 'spring-guide' })

    const head = await headOf(Post)

    expect(head.canonicals).toEqual(['/blog/post/7/spring-guide'])
    expect(head.alternates).toEqual({})
  })
})

describe.each(trees(ProductDetail, WebsideProductDetail))('head of an English product page ($tree tree)', ({ C: Component }) => {
  beforeEach(async () => {
    clearNuxtData()
    navigateToMock.mockClear()
    setTenant({ availableLocales: ['el', 'en'] })
    await useNuxtApp().$i18n.setLocale('en')
  })

  /** Serve the product, and the empty answer to everything else the page asks. */
  function serve(translations: Record<string, unknown>, image: Record<string, unknown> = {}) {
    const empty = { count: 0, next: null, previous: null, results: [] }
    api.routes({
      '/api/products/123': { ...product(translations), ...image },
      '/api/products/123/images': [],
      '/api/products/categories/all': [],
      '/api/products/123/recommendations': { surface: 'pdp', items: [] } satisfies ApiV1RecommendationsRetrieveResponse,
      '/api/products/123/*': empty,
      '/api/shipping/policy': [],
      '/api/*': empty,
    })
  }

  afterEach(async () => {
    await useNuxtApp().$i18n.setLocale('el')
  })

  it('is its own canonical, and lists both versions, when it is named in English', async () => {
    serve(makeProduct({ id: 123 }).translations)
    visit('/en/products/123/bluetooth-speaker', 'products-id-slug___en', { id: '123', slug: 'bluetooth-speaker' })

    const head = await headOf(Component)

    expect(head.canonicals).toEqual(['/en/products/123/bluetooth-speaker'])
    expect(head.alternates).toEqual({
      'x-default': '/products/123/bluetooth-speaker',
      'el': '/products/123/bluetooth-speaker',
      'en': '/en/products/123/bluetooth-speaker',
    })
  })

  it('redirects a product asked for at a stale slug to its own, in the same language', async () => {
    serve(makeProduct({ id: 123 }).translations)
    visit('/en/products/123/old-name', 'products-id-slug___en', { id: '123', slug: 'old-name' })

    await headOf(Component)

    expect(redirects()).toEqual([[
      { path: '/en/products/123/bluetooth-speaker', query: {}, hash: '' },
      { redirectCode: 301, replace: true },
    ]])
  })

  it('states the size its og:image is served at, and none when the photo was not measured', async () => {
    const photo = { mainImagePath: 'media/shop/uploads/products/speaker.jpg' }
    serve(makeProduct({ id: 123 }).translations, { ...photo, mainImageWidth: 1000, mainImageHeight: 1000 })
    visit('/en/products/123/bluetooth-speaker', 'products-id-slug___en', { id: '123', slug: 'bluetooth-speaker' })

    const measured = await headOf(Component)

    expect(measured.ogImage).toContain(`/speaker.jpg/${OG_IMAGE_BOX.width}/${OG_IMAGE_BOX.height}/cover/`)
    expect(measured.ogImageSize).toEqual(['1000', '525'])

    clearNuxtData()
    serve(makeProduct({ id: 123 }).translations, { ...photo, mainImageWidth: null, mainImageHeight: null })

    const unmeasured = await headOf(Component)

    expect(unmeasured.ogImage).toContain('/speaker.jpg/')
    expect(unmeasured.ogImageSize).toEqual([undefined, undefined])
  })

  it('canonicalises to the Greek product, and offers no English version, when it has no English name', async () => {
    serve({ el: makeProduct({ id: 123 }).translations.el })
    visit('/en/products/123/bluetooth-speaker', 'products-id-slug___en', { id: '123', slug: 'bluetooth-speaker' })

    const head = await headOf(Component)

    expect(head.canonicals).toEqual(['/products/123/bluetooth-speaker'])
    expect(head.alternates).toEqual({})
  })
})
