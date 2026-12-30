import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mockComponent, mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
// The files the page is made of, loaded before a test mounts it (`ListingTemplates.spec.ts`).
import '~/components/Storefront/BlogPost.vue'
import '~/components/variants/ekfyseosfyteias/Storefront/BlogPost.vue'
import '~/components/variants/webside/Storefront/BlogPost.vue'
import SharePreviewPage from '~/pages/_builder-preview/[token].vue'
import { makeBlogAuthor } from '~~/test/fixtures/blog'
import { FIXTURE_TIMESTAMP, fixtureUuid } from '~~/test/fixtures/product'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * A share link of a template every blog post draws mounts the store's REAL
 * post body, in each design, on the store's newest post. The body declares
 * the post's own address (`useDocumentLocales`), which on a store page
 * moves a stale address there with a 301; the share link's address is its
 * own, so it must stay where it is.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

const navigateToMock = vi.hoisted(() => vi.fn())
mockNuxtImport('navigateTo', () => navigateToMock)
/** The permanent redirects asked for; the i18n module's own navigations are not them. */
const redirects = () => navigateToMock.mock.calls.filter(([, options]) => options?.redirectCode === 301)

// The surface plugin reads it from the URL the app boots on, which in a
// test is not the share link this spec mounts.
mockNuxtImport('useBuilderSurface', () => () => 'share')

// The full surfaces: the app's boot reads them.
mockNuxtImport('useMetaPixel', () => () => ({ trackBlogRead: vi.fn() }))
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(false),
  user: ref(null),
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

// UTooltip needs UApp's TooltipProvider, which a bare mount does not have.
mockComponent('UTooltip', { template: '<div><slot /></div>' })

const TOKEN = 'share-token-for-tests-0000'

/** The store's newest post, its address not the share link's. */
const POST = {
  id: 7,
  uuid: fixtureUuid(9, 7),
  slug: 'spring-guide',
  translations: { el: { title: 'Οδηγός άνοιξης', subtitle: '', body: '<p>Κείμενο</p>' } },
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

describe.each(['default', 'webside', 'ekfyseosfyteias'])('a share link of the blog post template (%s design)', (schemaName) => {
  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    navigateToMock.mockClear()
    setTenant({ schemaName, blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
    api.routes({
      [`/api/builder/shared/${TOKEN}`]: { pages: {}, navigation: {} },
      '/api/blog/posts': { count: 1, next: null, previous: null, results: [POST] },
      '/api/blog/posts/7': POST,
      '/api/blog/categories/2': POST.category,
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
  })

  it('draws the newest post at the link, and moves nowhere', async () => {
    const wrapper = await mountSuspended(SharePreviewPage, { route: `/_builder/preview/${TOKEN}/blog-post` })
    await flushPromises()

    expect(wrapper.text()).toContain('Οδηγός άνοιξης')
    expect(redirects()).toEqual([])
  })
})
