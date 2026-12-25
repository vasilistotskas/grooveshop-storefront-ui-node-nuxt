import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, isRef, unref } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { injectHead } from '#imports'
import { setTenant } from '~~/test/helpers/tenant'
import type { BlogAuthorDetail, BlogCategory } from '~~/shared/openapi/types.gen'

/**
 * Only a paginated public list keeps `?page` in its canonical, `og:url` and
 * hreflang alternates (from page 2 on), and only when no filter or non-default
 * sort is active. Every non-list page (declared or not) and every filtered or
 * sorted view strips the query and names page 1.
 */
const route = vi.hoisted(() => ({
  path: '',
  name: '',
  params: {} as Record<string, string>,
  query: {} as Record<string, string>,
}))
mockNuxtImport('useRoute', () => () => ({
  params: route.params,
  query: route.query,
  path: route.path,
  fullPath: route.path,
  name: route.name,
  hash: '',
  matched: [],
  meta: {},
}))

const { useApiMock, useLazyApiMock } = await vi.hoisted(async () => {
  const { createAsyncDataMock } = await import('~~/test/helpers/asyncData')
  const { makeBlogAuthor, makeBlogCategory } = await import('~~/test/fixtures/blog')
  // Ten posts on each detail page: enough for a second page of results.
  const responseFor = (url: string) => {
    const mock = createAsyncDataMock<BlogCategory | BlogAuthorDetail | { results: never[], count: number }>()
    mock.status.value = 'success'
    if (/^\/api\/blog\/categories\/\d+$/.test(url)) {
      mock.data.value = makeBlogCategory({
        id: 3,
        slug: 'news',
        postCount: 10,
        translations: { el: { name: 'Νέα', description: '' }, en: { name: 'News', description: '' } },
      })
    }
    else if (/^\/api\/blog\/authors\/\d+$/.test(url)) {
      mock.data.value = makeBlogAuthor({ id: 5, numberOfPosts: 10 })
    }
    else {
      mock.data.value = { results: [], count: 0 }
    }
    return mock
  }
  return {
    useApiMock: vi.fn((url: string, _options?: { query?: Record<string, unknown> }) => responseFor(url)),
    useLazyApiMock: vi.fn((url: string, _options?: { query?: Record<string, unknown> }) => responseFor(url)),
  }
})
mockNuxtImport('useApi', () => useApiMock)
mockNuxtImport('useLazyApi', () => useLazyApiMock)

const ORIGIN = 'https://shop.test'
mockNuxtImport('useSiteConfig', () => () => ({ url: ORIGIN, name: 'Shop', description: '' }))
// What the i18n module emits for the route: no query at all, in both locales.
mockNuxtImport('useLocaleHead', () => () => computed(() => {
  const tail = route.path.replace(/^\/en(?=\/|$)/, '')
  const el = `${ORIGIN}${tail}`
  const en = `${ORIGIN}/en${tail}`
  const current = route.path.startsWith('/en') ? en : el
  return {
    link: [
      { key: 'i18n-alt-el', rel: 'alternate', href: el, hreflang: 'el' },
      { key: 'i18n-alt-en', rel: 'alternate', href: en, hreflang: 'en' },
      { key: 'i18n-can', rel: 'canonical', href: current },
    ],
    meta: [{ key: 'i18n-og-url', property: 'og:url', content: current }],
  }
}))

interface MountOptions {
  params?: Record<string, string>
  name?: string
  setupPage?: () => void | Promise<void>
}

/** Read the resolved query values passed to the last `useApi` call for `url`. */
function apiQueryFor(url: string): Record<string, unknown> {
  const call = [...useApiMock.mock.calls].reverse().find(([calledUrl]) => calledUrl === url)
  expect(call?.[1]?.query, `no useApi call for ${url}`).toBeDefined()
  return Object.fromEntries(
    Object.entries(call![1]!.query!).map(([key, value]) => [key, isRef(value) ? unref(value) : value]),
  )
}

/** Mount `setupPageHeader` followed by the page's own setup, and read what a crawler would. */
async function headAt(url: string, options: MountOptions = {}) {
  const [pathname = '', search = ''] = url.split('?')
  route.path = pathname
  route.name = options.name ?? ''
  route.params = options.params ?? {}
  route.query = Object.fromEntries(new URLSearchParams(search))
  const head = injectHead()
  const before = new Set(head.entries.keys())
  const Harness = defineComponent({
    async setup() {
      setupCursorState()
      setupPageHeader()
      await options.setupPage?.()
      return () => h('div')
    },
  })
  const wrapper = await mountSuspended(Harness, { route: false })
  await flushPromises()
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  try {
    head.render()
    vi.runOnlyPendingTimers()
  }
  finally {
    vi.useRealTimers()
  }
  const read = {
    canonicals: [...document.querySelectorAll('link[rel="canonical"]')].map(l => l.getAttribute('href')),
    ogUrls: [...document.querySelectorAll('meta[property="og:url"]')].map(m => m.getAttribute('content')),
    alternates: Object.fromEntries(
      [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(l => [l.getAttribute('hreflang'), l.getAttribute('href')]),
    ),
  }
  wrapper.unmount()
  for (const key of head.entries.keys()) {
    if (!before.has(key)) head.entries.delete(key)
  }
  return read
}

function resetState() {
  useState('list-page', () => null).value = null
  useState<Record<string, unknown>>('document-locales', () => ({})).value = {}
  useApiMock.mockClear()
  useLazyApiMock.mockClear()
}

const LISTS: [string, string, MountOptions][] = [
  [
    'the products index',
    '/products',
    {
      name: 'products___el',
      setupPage: () => {
        useProductListingSearch(undefined)
      },
    },
  ],
  [
    'the product category list',
    '/products/category/4/power-banks',
    {
      name: 'products-category-id-slug___el',
      params: { id: '4', slug: 'power-banks' },
      setupPage: () => {
        const { declare, canonicalUrl } = useDocumentLocales()
        useProductListingSearch(4)
        declare(['el', 'en'], '/products/category/4/power-banks')
        useSeoMeta({ ogUrl: () => canonicalUrl.value })
      },
    },
  ],
  [
    'the blog category list',
    '/blog/category/3/news',
    {
      name: 'blog-category-id-slug___el',
      params: { id: '3', slug: 'news' },
      setupPage: async () => {
        await useBlogCategoryPage({ categoryId: '3', documentTitle: name => name })
      },
    },
  ],
  [
    'the blog author list',
    '/blog/author/5',
    {
      name: 'blog-author-id___el',
      params: { id: '5' },
      setupPage: async () => {
        await useBlogAuthorPage({ authorId: '5', documentTitle: name => name })
      },
    },
  ],
  [
    'the blog index',
    '/blog',
    {
      name: 'blog___el',
      setupPage: async () => {
        await useBlogListing({ paginationType: PaginationTypeEnum.PAGE_NUMBER, pageSize: 12, categories: false })
      },
    },
  ],
  [
    'the blog categories list',
    '/blog/categories',
    {
      name: 'blog-categories___el',
      setupPage: async () => {
        await useBlogCategoriesPage({ paginationType: PaginationTypeEnum.PAGE_NUMBER, pageSize: 12 })
      },
    },
  ],
]

describe.each(LISTS)('the head of %s', (_list, path, options) => {
  beforeEach(async () => {
    resetState()
    setTenant({ availableLocales: ['el', 'en'] })
    await useNuxtApp().$i18n.setLocale('el')
  })

  it('names page 2 as its own canonical, og:url and hreflang alternates', async () => {
    const head = await headAt(`${path}?page=2`, options)

    expect(head).toEqual({
      canonicals: [`${ORIGIN}${path}?page=2`],
      ogUrls: [`${ORIGIN}${path}?page=2`],
      alternates: { el: `${ORIGIN}${path}?page=2`, en: `${ORIGIN}/en${path}?page=2` },
    })
  })

  it('names the list itself, with no query, on page 1', async () => {
    const head = await headAt(path, options)

    expect(head).toEqual({
      canonicals: [`${ORIGIN}${path}`],
      ogUrls: [`${ORIGIN}${path}`],
      alternates: { el: `${ORIGIN}${path}`, en: `${ORIGIN}/en${path}` },
    })
  })

  it('keeps the page and strips unrelated tracking parameters', async () => {
    const head = await headAt(`${path}?utm_source=x&page=3&fbclid=abc`, options)

    expect(head.canonicals).toEqual([`${ORIGIN}${path}?page=3`])
    expect(head.ogUrls).toEqual([`${ORIGIN}${path}?page=3`])
  })

  it('strips a tracking parameter from page 1 and a page that is not a page number', async () => {
    expect((await headAt(`${path}?utm_source=x`, options)).canonicals).toEqual([`${ORIGIN}${path}`])
    expect((await headAt(`${path}?page=1`, options)).canonicals).toEqual([`${ORIGIN}${path}`])
    expect((await headAt(`${path}?page=abc`, options)).canonicals).toEqual([`${ORIGIN}${path}`])
  })

  it('names the English page 2 in the English prefix', async () => {
    await useNuxtApp().$i18n.setLocale('en')

    const head = await headAt(`/en${path}?page=2`, options)

    expect(head.canonicals).toEqual([`${ORIGIN}/en${path}?page=2`])
    expect(head.alternates.el).toBe(`${ORIGIN}${path}?page=2`)
  })
})

describe('non-list pages never keep ?page in their head', () => {
  beforeEach(async () => {
    resetState()
    setTenant({ availableLocales: ['el', 'en'] })
    await useNuxtApp().$i18n.setLocale('el')
  })

  it('strips ?page from a declared non-list document (e.g. product detail)', async () => {
    const head = await headAt('/products/5/mini-power-bank?page=2', {
      name: 'products-id-slug___el',
      setupPage: () => {
        const { declare, canonicalUrl } = useDocumentLocales()
        declare(['el', 'en'], '/products/5/mini-power-bank')
        useSeoMeta({ ogUrl: () => canonicalUrl.value })
      },
    })

    expect(head).toEqual({
      canonicals: [`${ORIGIN}/products/5/mini-power-bank`],
      ogUrls: [`${ORIGIN}/products/5/mini-power-bank`],
      alternates: {
        el: `${ORIGIN}/products/5/mini-power-bank`,
        en: `${ORIGIN}/en/products/5/mini-power-bank`,
      },
    })
  })

  it('strips ?page from an undeclared non-list page (e.g. contact)', async () => {
    const head = await headAt('/contact?page=7', { name: 'contact___el' })

    expect(head).toEqual({
      canonicals: [`${ORIGIN}/contact`],
      ogUrls: [`${ORIGIN}/contact`],
      alternates: {
        el: `${ORIGIN}/contact`,
        en: `${ORIGIN}/en/contact`,
      },
    })
  })

  it('ignores a list page recorded for a previous route', async () => {
    await headAt('/blog?page=2', {
      name: 'blog___el',
      setupPage: async () => {
        await useBlogListing({ paginationType: PaginationTypeEnum.PAGE_NUMBER, pageSize: 12, categories: false })
      },
    })

    const head = await headAt('/contact?page=2', { name: 'contact___el' })

    expect(head.canonicals).toEqual([`${ORIGIN}/contact`])
    expect(head.ogUrls).toEqual([`${ORIGIN}/contact`])
  })
})

describe('blog lists normalize ?page before requesting the API', () => {
  beforeEach(async () => {
    resetState()
    setTenant({ availableLocales: ['el', 'en'] })
    await useNuxtApp().$i18n.setLocale('el')
  })

  it('sends page 1 and canonicalises to page 1 when /blog has ?page=abc', async () => {
    const head = await headAt('/blog?page=abc', {
      name: 'blog___el',
      setupPage: async () => {
        await useBlogListing({ paginationType: PaginationTypeEnum.PAGE_NUMBER, pageSize: 12, categories: false })
      },
    })

    expect(apiQueryFor('/api/blog/posts').page).toBe(1)
    expect(head.canonicals).toEqual([`${ORIGIN}/blog`])
  })

  it('sends page 2 and canonicalises to ?page=2 when /blog has ?page=2', async () => {
    const head = await headAt('/blog?page=2', {
      name: 'blog___el',
      setupPage: async () => {
        await useBlogListing({ paginationType: PaginationTypeEnum.PAGE_NUMBER, pageSize: 12, categories: false })
      },
    })

    expect(apiQueryFor('/api/blog/posts').page).toBe(2)
    expect(head.canonicals).toEqual([`${ORIGIN}/blog?page=2`])
  })

  it('sends page 1 when /blog/categories has ?page=abc', async () => {
    const head = await headAt('/blog/categories?page=abc', {
      name: 'blog-categories___el',
      setupPage: async () => {
        await useBlogCategoriesPage({ paginationType: PaginationTypeEnum.PAGE_NUMBER, pageSize: 12 })
      },
    })

    expect(apiQueryFor('/api/blog/categories').page).toBe(1)
    expect(head.canonicals).toEqual([`${ORIGIN}/blog/categories`])
  })
})

describe('filtered and sorted lists name the unfiltered list\'s page 1 as canonical', () => {
  beforeEach(async () => {
    resetState()
    setTenant({ availableLocales: ['el', 'en'] })
    await useNuxtApp().$i18n.setLocale('el')
  })

  it.each([
    ['category filter', '/blog?category=3&page=2'],
    ['tags filter', '/blog?tags=tech&page=2'],
    ['author filter', '/blog?author=5&page=2'],
    ['search filter', '/blog?search=battery&page=2'],
    ['id filter', '/blog?id=9&page=2'],
    ['slug filter', '/blog?slug=news&page=2'],
    ['non-default ordering', '/blog?ordering=createdAt&page=2'],
  ])('blog index with %s names /blog (page 1) as canonical while fetching page 2', async (_label, url) => {
    const head = await headAt(url, {
      name: 'blog___el',
      setupPage: async () => {
        await useBlogListing({ paginationType: PaginationTypeEnum.PAGE_NUMBER, pageSize: 12, categories: false })
      },
    })

    expect(apiQueryFor('/api/blog/posts').page).toBe(2)
    expect(head).toEqual({
      canonicals: [`${ORIGIN}/blog`],
      ogUrls: [`${ORIGIN}/blog`],
      alternates: { el: `${ORIGIN}/blog`, en: `${ORIGIN}/en/blog` },
    })
  })

  it('blog index with explicit default ordering still keeps ?page=2', async () => {
    const head = await headAt('/blog?ordering=-createdAt&page=2', {
      name: 'blog___el',
      setupPage: async () => {
        await useBlogListing({ paginationType: PaginationTypeEnum.PAGE_NUMBER, pageSize: 12, categories: false })
      },
    })

    expect(head.canonicals).toEqual([`${ORIGIN}/blog?page=2`])
  })

  it('blog category with non-default ordering names the unfiltered category page 1 as canonical', async () => {
    const head = await headAt('/blog/category/3/news?ordering=createdAt&page=2', {
      name: 'blog-category-id-slug___el',
      params: { id: '3', slug: 'news' },
      setupPage: async () => {
        await useBlogCategoryPage({ categoryId: '3', documentTitle: name => name })
      },
    })

    expect(head).toEqual({
      canonicals: [`${ORIGIN}/blog/category/3/news`],
      ogUrls: [`${ORIGIN}/blog/category/3/news`],
      alternates: { el: `${ORIGIN}/blog/category/3/news`, en: `${ORIGIN}/en/blog/category/3/news` },
    })
  })

  it('blog author with non-default ordering names the unfiltered author page 1 as canonical', async () => {
    const head = await headAt('/blog/author/5?ordering=createdAt&page=2', {
      name: 'blog-author-id___el',
      params: { id: '5' },
      setupPage: async () => {
        await useBlogAuthorPage({ authorId: '5', documentTitle: name => name })
      },
    })

    expect(head).toEqual({
      canonicals: [`${ORIGIN}/blog/author/5`],
      ogUrls: [`${ORIGIN}/blog/author/5`],
      alternates: { el: `${ORIGIN}/blog/author/5`, en: `${ORIGIN}/en/blog/author/5` },
    })
  })

  it.each([
    ['brand filter', '/products?brand=4&page=2'],
    ['non-default sort', '/products?sort=-createdAt&page=2'],
    ['inStock filter', '/products?inStock=true&page=2'],
  ])('product listing with %s names /products (page 1) as canonical while fetching page 2', async (_label, url) => {
    const head = await headAt(url, {
      name: 'products___el',
      setupPage: () => {
        useProductListingSearch(undefined)
      },
    })

    expect(apiQueryFor('/api/products/search').offset).toBe(12)
    expect(head).toEqual({
      canonicals: [`${ORIGIN}/products`],
      ogUrls: [`${ORIGIN}/products`],
      alternates: { el: `${ORIGIN}/products`, en: `${ORIGIN}/en/products` },
    })
  })

  it('product category listing with a filter names the unfiltered category page 1 as canonical', async () => {
    const head = await headAt('/products/category/4/power-banks?brand=4&page=2', {
      name: 'products-category-id-slug___el',
      params: { id: '4', slug: 'power-banks' },
      setupPage: () => {
        const { declare, canonicalUrl } = useDocumentLocales()
        useProductListingSearch(4)
        declare(['el', 'en'], '/products/category/4/power-banks')
        useSeoMeta({ ogUrl: () => canonicalUrl.value })
      },
    })

    expect(head).toEqual({
      canonicals: [`${ORIGIN}/products/category/4/power-banks`],
      ogUrls: [`${ORIGIN}/products/category/4/power-banks`],
      alternates: {
        el: `${ORIGIN}/products/category/4/power-banks`,
        en: `${ORIGIN}/en/products/category/4/power-banks`,
      },
    })
  })
})
