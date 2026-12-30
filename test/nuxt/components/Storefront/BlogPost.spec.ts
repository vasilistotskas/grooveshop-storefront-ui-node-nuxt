import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { computed, ref, toValue } from 'vue'
import { mountSuspended, mockComponent, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { injectHead } from '#imports'
import BlogPost from '~/components/Storefront/BlogPost.vue'
import WebsideBlogPost from '~/components/variants/webside/Storefront/BlogPost.vue'
import FyteiaBlogPost from '~/components/variants/ekfyseosfyteias/Storefront/BlogPost.vue'
import type { BlogPostDetail } from '~~/shared/openapi/types.gen'
import { FIXTURE_TIMESTAMP, fixtureUuid } from '~~/test/fixtures/product'
import { setTenant, setTenantFeatures, setTenantPreferences } from '~~/test/helpers/tenant'
import { createViewportMock } from '~~/test/helpers/intersection'
import { makeBlogAuthor, makeBlogPost, makeBlogQuizQuestion, makeBlogVideo } from '~~/test/fixtures/blog'
import { makeBuilderPage, makeBuilderSection } from '~~/test/fixtures/builderPage'
import { ARTICLE_COLUMN_MAX_WIDTH, WEBSIDE_ARTICLE_COLUMN_MAX_WIDTH } from '~~/shared/utils/html'
import { componentTexts } from '~~/test/helpers/componentTexts'
import listenSource from '~/components/Blog/Listen.vue?raw'
import aidSource from '~/components/Blog/ReadingAids.vue?raw'
// The post pages load these lazily: loaded here, a page test waits for the
// draw, not for the first transform of the module.
import '~/components/Blog/Listen.vue'
import '~/components/Blog/ReadingAids.vue'
import BlogLevel from '~/components/Blog/Level.vue'
import BlogQuiz from '~/components/Blog/Quiz.vue'
import BlogSeriesNext from '~/components/Blog/SeriesNext.vue'
import BlogSeriesPlace from '~/components/Blog/SeriesPlace.vue'
import postLikeSource from '~/components/Button/Blog/Post/Like.vue?raw'
import websidePostLikeSource from '~/components/variants/webside/Button/Blog/Post/Like.vue?raw'

const listenTexts = componentTexts(listenSource, 'Listen.vue')
const aidTexts = componentTexts(aidSource, 'ReadingAids.vue')

const sharing = vi.hoisted(() => ({ supported: false, share: vi.fn() }))
mockNuxtImport('useShare', () => () => ({ isSupported: sharing.supported, share: sharing.share }))

/**
 * A blog post page counts one view of the post in its route, once it
 * has mounted (so a server render never counts one).
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

// The full surface: the cart store takes the pixel while the app boots.
const { trackBlogRead } = vi.hoisted(() => ({ trackBlogRead: vi.fn() }))
mockNuxtImport('useMetaPixel', () => () => ({ trackBlogRead }))
const { reportReading } = vi.hoisted(() => ({ reportReading: vi.fn() }))
mockNuxtImport('useReadingStreak', () => () => ({ report: reportReading }))

// The full surface: the app's auth plugin reads it at boot.
const session = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  return reactive({ loggedIn: false })
})
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: computed(() => session.loggedIn),
  user: computed(() => (session.loggedIn ? { id: 7 } : null)),
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

// UTooltip needs UApp's TooltipProvider, which a bare mount does not have.
mockComponent('UTooltip', { template: '<div><slot /></div>' })

const { route } = vi.hoisted(() => ({ route: { params: { id: '7', slug: 'spring-guide' } } }))
mockNuxtImport('useRoute', () => () => ({
  params: route.params,
  query: {},
  path: `/blog/post/${route.params.id}/${route.params.slug}`,
  fullPath: `/blog/post/${route.params.id}/${route.params.slug}`,
  name: 'blog-post-id-slug___el',
  hash: '',
  matched: [],
  meta: {},
}))

const { schemaNodes } = vi.hoisted(() => ({ schemaNodes: [] as Array<Record<string, any>> }))
mockNuxtImport('useSchemaOrg', () => (nodes: Array<Record<string, any>>) => {
  schemaNodes.push(...nodes)
})

/** The fields of a `BlogPostDetail` the page reads. */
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
  level: null,
  series: null,
  quiz: [],
}

describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
])('BlogPost view count (%s tree)', (_tree, Component) => {
  beforeEach(() => {
    clearNuxtData()
    // What app.vue's setupCursorState provides the comment list.
    clearCursorState()
    setTenant({ blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
    const empty = { count: 0, next: null, previous: null, results: [] }
    api.routes({
      '/api/blog/posts/7': POST,
      '/api/blog/categories/2': POST.category,
      '/api/*': empty,
    })
  })

  it('offers the two share links only without native sharing', async () => {
    const label = useNuxtApp().$i18n.t('share')
    const links = 'a[href^="https://wa.me/"], a[href^="viber://"]'
    for (const supported of [true, false]) {
      sharing.supported = supported
      const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
      await flushPromises()
      const native = wrapper.findAll('button').filter(button => button.attributes('title') === label)
      expect(native).toHaveLength(supported ? 1 : 0)
      if (supported) {
        await native[0]!.trigger('click')
      }
      expect(sharing.share).toHaveBeenCalledOnce()
      const text = encodeURIComponent(`${POST.translations.el.title} ${window.location.href}`)
      expect(wrapper.findAll(links).map(link => link.attributes('href'))).toEqual(supported
        ? []
        : [`https://wa.me/?text=${text}`, `viber://forward?text=${text}`])
      wrapper.unmount()
    }
  })

  it('draws the own bands of the store under the post from its blog-post page', async () => {
    api.routes({
      '/api/blog/posts/7': POST,
      '/api/blog/categories/2': POST.category,
      '/api/builder/pages/blog-post': {
        page: makeBuilderPage({ sections: [makeBuilderSection()] }),
      },
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })

    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()

    expect(wrapper.findAllComponents({ name: 'PageSectionRenderer' })).toHaveLength(1)
    wrapper.unmount()
  })

  it('keeps the post\'s title the one h1 under a hero of the store', async () => {
    api.routes({
      '/api/blog/posts/7': POST,
      '/api/blog/categories/2': POST.category,
      '/api/builder/pages/blog-post': {
        page: makeBuilderPage({ sections: [makeBuilderSection({ componentType: 'hero_banner', props: { heading: 'Τίτλος του καταστήματος' } })] }),
      },
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })

    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })

    await vi.waitFor(() => expect(wrapper.findAll('h2').map(h2 => h2.text())).toContain('Τίτλος του καταστήματος'))
    expect(wrapper.findAll('h1').map(h1 => h1.text())).toEqual([POST.translations.el.title])
    wrapper.unmount()
  })

  it('draws no band when the store has no blog-post layout', async () => {
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()

    expect(wrapper.findAllComponents({ name: 'PageSectionRenderer' })).toHaveLength(0)
    wrapper.unmount()
  })

  it('reads the author from the post, not a second request', async () => {
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()

    expect(api.callsTo('/api/blog/authors/*')).toEqual([])
    wrapper.unmount()
  })

  it('posts one view for the post in the route once mounted', async () => {
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()

    expect(api.callsTo('/api/blog/posts/*').filter(call => call.url.endsWith('/update-view-count'))).toEqual([
      { url: '/api/blog/posts/7/update-view-count', options: expect.objectContaining({ method: 'POST' }) },
    ])
    wrapper.unmount()
  })
})

/**
 * The post's videos, in every design: what Django says of each decides
 * whether it has a player, and only a video that plays is declared to search
 * engines.
 */
describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
  ['ekfyseosfyteias', FyteiaBlogPost],
])('BlogPost videos (%s tree)', (_tree, Component) => {
  const frame = (id: string) => `<p><iframe src="https://www.youtube.com/embed/${id}"></iframe></p>`

  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    schemaNodes.length = 0
    setTenant({ blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
    api.routes({
      '/api/blog/posts/7': {
        ...POST,
        translations: { el: { ...POST.translations.el, body: `${frame('AAAAAAAAAAA')}${frame('BBBBBBBBBBB')}` } },
        embeddedVideos: [{ videoId: 'AAAAAAAAAAA', madeForKids: false }, { videoId: 'BBBBBBBBBBB', madeForKids: true }],
        videos: [makeBlogVideo({ videoId: 'AAAAAAAAAAA' }), makeBlogVideo({ videoId: 'BBBBBBBBBBB' })],
      },
      '/api/blog/categories/2': POST.category,
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
  })

  it('plays the one that is not Made For Kids, links the other and declares only the first', async () => {
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.find('a.embed-facade').exists()).toBe(true))
    expect(wrapper.findAll('button.embed-facade')).toHaveLength(1)
    expect(wrapper.get('a.embed-facade').attributes('href')).toBe('https://www.youtube.com/watch?v=BBBBBBBBBBB')
    expect(schemaNodes.filter(node => node['@type'] === 'VideoObject').map(node => node.embedUrl))
      .toEqual([expect.stringContaining('/AAAAAAAAAAA')])
    wrapper.unmount()
  })
})

/**
 * The post's own cover is the og:image, and its alt is the post's title.
 * Without a cover the og:image is the store's logo, whose alt the app's
 * default states, so the post states none.
 */
describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
])('BlogPost og:image:alt (%s tree)', (_tree, Component) => {
  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    setTenant({ blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
  })

  async function ogImageAlt(post: typeof POST & { mainImagePath: string }) {
    api.routes({
      '/api/blog/posts/7': post,
      '/api/blog/categories/2': post.category,
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
    const head = injectHead()
    const before = new Set(head.entries.keys())
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    try {
      head.render()
      vi.runOnlyPendingTimers()
    }
    finally {
      vi.useRealTimers()
    }
    const alt = document.querySelector('meta[property="og:image:alt"]')?.getAttribute('content') ?? null
    wrapper.unmount()
    for (const key of head.entries.keys()) {
      if (!before.has(key)) head.entries.delete(key)
    }
    return alt
  }

  it('describes the cover by the post\'s title', async () => {
    expect(await ogImageAlt({ ...POST, mainImagePath: 'media/uploads/blog/spring.png' })).toBe('Οδηγός άνοιξης')
  })

  it('states no alt for a post without a cover', async () => {
    expect(await ogImageAlt({ ...POST, mainImagePath: '' })).toBeNull()
  })
})

/**
 * The post's cover, in every design, is cut where the store's crop
 * position says (`useBlogCoverPosition`).
 */
describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
  ['ekfyseosfyteias', FyteiaBlogPost],
])('BlogPost cover crop (%s tree)', (_tree, Component) => {
  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    setTenantFeatures({ blog: true, blogComments: true })
    api.routes({
      '/api/blog/posts/7': { ...POST, mainImagePath: 'media/shop/uploads/blog/spring.png' },
      '/api/blog/posts/7/related-posts': [makeBlogPost({ id: 9, mainImagePath: 'media/shop/uploads/blog/related.png' })],
      '/api/blog/categories/2': POST.category,
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
  })

  it.each(['attention', 'center'] as const)('draws every cut at %s', async (chosen) => {
    setTenant({ blogEnabled: true, blogCoverCropPosition: chosen })

    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()

    // Every rendition URL of a post cover in the drawing, its own and a
    // related post's: `src` and `srcset`.
    const cuts = wrapper.html().match(/(spring|related)\.png\/\d+\/\d+\/cover\/[a-z]+\//g) ?? []
    expect(new Set(cuts.map(cut => cut.split('/').at(-2)))).toEqual(new Set([chosen]))
    expect(new Set(cuts.map(cut => cut.split('.')[0]))).toContain('spring')
    wrapper.unmount()
  })
})

/**
 * An inline image is requested no wider than the column the page shows
 * it in: each tree's own article column, never the page frame. A 1440px
 * request on webside's 672px column cost every visitor twice the pixels
 * and made a cold post exhaust the media service.
 */
describe.each([
  ['default', BlogPost, ARTICLE_COLUMN_MAX_WIDTH],
  ['webside', WebsideBlogPost, WEBSIDE_ARTICLE_COLUMN_MAX_WIDTH],
])('BlogPost inline images (%s tree)', (_tree, Component, columnWidth) => {
  const IMAGE = 'https://api.store.test/media/webside/uploads/tinymce/chart.png'

  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    setTenant({ blogEnabled: true, apiDomain: 'api.store.test', assetsDomain: 'assets.store.test' })
    setTenantFeatures({ blog: true, blogComments: true })
    const empty = { count: 0, next: null, previous: null, results: [] }
    api.routes({
      '/api/blog/posts/7': {
        ...POST,
        translations: { el: { ...POST.translations.el, body: `<p>x</p><img src="${IMAGE}" alt="chart">` } },
      },
      '/api/blog/categories/2': POST.category,
      '/api/*': empty,
    })
  })

  it('asks the media service for the article column\'s width', async () => {
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()

    const image = await vi.waitFor(() => {
      const found = wrapper.find('img[alt="chart"]')
      expect(found.exists()).toBe(true)
      return found
    })
    expect(image.attributes('src')).toContain(
      `/media/webside/uploads/tinymce/chart.png/${columnWidth}/0/`,
    )
    wrapper.unmount()
  })
})

/**
 * A signed-in reader is told which posts they like, so the like button
 * shows its state: one request for the post in the route, and none for a
 * visitor.
 */
describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
] as const)('BlogPost likes (%s tree)', (tree, Component) => {
  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    session.loggedIn = false
    useUserStore().blogLikedPosts = []
    setTenant({ blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
    const empty = { count: 0, next: null, previous: null, results: [] }
    api.routes({
      '/api/blog/posts/7': POST,
      '/api/blog/categories/2': POST.category,
      '/api/blog/posts/liked-posts': { postIds: [7] },
      '/api/*': empty,
    })
  })

  afterEach(() => {
    session.loggedIn = false
  })

  it('asks which of the post a signed-in reader likes, and marks it liked', async () => {
    session.loggedIn = true

    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()

    expect(api.callsTo('/api/blog/posts/liked-posts').map(call => call.options.body)).toEqual([{ postIds: [7] }])
    expect(useUserStore().blogPostLiked(7)).toBe(true)
    wrapper.unmount()
  })

  it('asks a visitor nothing about likes', async () => {
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()

    expect(api.callsTo('/api/blog/posts/liked-posts')).toHaveLength(0)
    wrapper.unmount()
  })

  it('loads the reader\'s like state when the session arrives after setup', async () => {
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()
    expect(api.callsTo('/api/blog/posts/liked-posts')).toHaveLength(0)

    session.loggedIn = true
    await flushPromises()

    expect(api.callsTo('/api/blog/posts/liked-posts')).toEqual([{
      url: '/api/blog/posts/liked-posts',
      options: expect.objectContaining({ method: 'POST', body: { postIds: [7] } }),
    }])
    expect(useUserStore().blogPostLiked(7)).toBe(true)
    wrapper.unmount()
  })

  it('redraws the like button with the server count and leaves the cached post object untouched', async () => {
    session.loggedIn = true
    const post = { ...POST, likesCount: 0 }
    api.routes({
      '/api/blog/posts/7': post,
      '/api/blog/categories/2': post.category,
      '/api/blog/posts/liked-posts': { postIds: [] },
      '/api/blog/posts/7/like': { likesCount: 9, userHasLiked: true },
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
    const texts = tree === 'default'
      ? componentTexts(postLikeSource, 'Like.vue')
      : componentTexts(websidePostLikeSource, 'Like.vue')
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()

    const likeButton = wrapper.get(`button[aria-label="${texts.t('like')}"]`)
    await likeButton.trigger('click')
    await flushPromises()

    expect(api.callsTo('/api/blog/posts/7/like')).toEqual([
      { url: '/api/blog/posts/7/like', options: expect.objectContaining({ method: 'PUT' }) },
    ])
    expect(likeButton.attributes('aria-label')).toBe(texts.t('with_count', { text: texts.t('liked'), count: 9 }))
    expect(post.likesCount).toBe(0)
    wrapper.unmount()
  })
})

/**
 * The category is read after the post, so the page's composable starts that
 * request after an await. Left unbound it outlived the article, and a change
 * of language anywhere later asked Django for it again.
 */
describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
  ['ekfyseosfyteias', FyteiaBlogPost],
])('BlogPost requests (%s tree)', (_tree, Component) => {
  const category = () => api.callsTo('/api/blog/categories/2').length

  beforeEach(async () => {
    clearNuxtData()
    clearCursorState()
    setTenant({ blogEnabled: true, availableLocales: ['el', 'en'] })
    setTenantFeatures({ blog: true, blogComments: true })
    await useNuxtApp().$i18n.setLocale('el')
    api.routes({
      '/api/blog/posts/7': POST,
      '/api/blog/categories/2': POST.category,
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
  })

  afterEach(async () => {
    await useNuxtApp().$i18n.setLocale('el')
  })

  it('asks for the category in the new language while the article is open, and no more once it is left', async () => {
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()
    const open = category()
    await useNuxtApp().$i18n.setLocale('en')
    await flushPromises()
    expect(category()).toBe(open + 1)

    wrapper.unmount()
    await flushPromises()
    await useNuxtApp().$i18n.setLocale('el')
    await flushPromises()

    expect(category()).toBe(open + 1)
  })
})

/**
 * The redesigned post page: breadcrumb, byline, the article with its
 * "On this page" list, and the posts to read next. The webside
 * page has its own markup, so these run on the default tree only.
 */
const BODY = '<p>Εισαγωγή</p><h2>Τι μετράει</h2><p>x</p><h3>Η τάση</h3><p>y</p><h2>Πόσο χρειάζεσαι</h2>'

const RICH_POST = {
  ...POST,
  translations: { el: { ...POST.translations.el, body: BODY } },
  author: { ...POST.author, user: { id: 5, username: 'anna', firstName: 'Άννα', lastName: 'Κ.', mainImagePath: '' } },
  readingTime: 6,
  commentsCount: 12,
}

describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
  ['ekfyseosfyteias', FyteiaBlogPost],
])('BlogPost reading aids (%s tree)', (_tree, Component) => {
  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    setTenant({ blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
    const empty = { count: 0, next: null, previous: null, results: [] }
    api.routes({
      '/api/blog/posts/7': POST,
      '/api/blog/categories/2': POST.category,
      '/api/*': empty,
    })
    // A device that reads the article's language.
    vi.stubGlobal('speechSynthesis', Object.assign(new EventTarget(), {
      getVoices: () => [{ lang: 'el-GR', localService: true }],
      speak: () => {},
      cancel: () => {},
    }))
  })

  async function expectDrawnAids(preferences: { blogReadingAids: boolean, blogListen: boolean }) {
    setTenantPreferences(preferences)
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await vi.waitFor(() => {
      expect(wrapper.find('[data-reading-progress]').exists()).toBe(preferences.blogReadingAids)
      expect(wrapper.findAll('button').some(button => button.text() === listenTexts.t('listen'))).toBe(preferences.blogListen)
    })
    return wrapper
  }

  it('draws neither aid, nor their attributes, for a store that switched neither on', async () => {
    const wrapper = await expectDrawnAids({ blogReadingAids: false, blogListen: false })

    expect(wrapper.find('[data-reading-body]').exists()).toBe(false)
    expect(wrapper.get('h1').attributes('tabindex')).toBeUndefined()
  })

  it('draws the bar inside the article\'s text and lets the title take the focus', async () => {
    const wrapper = await expectDrawnAids({ blogReadingAids: true, blogListen: false })

    expect(wrapper.find('[data-reading-body] [data-reading-progress]').exists()).toBe(true)
    expect(wrapper.get('[data-reading-body]').text()).toContain('Κείμενο')
    expect(wrapper.get('h1').attributes('tabindex')).toBe('-1')
  })

  it('offers to read the post to a store that switched listening on', async () => {
    const wrapper = await expectDrawnAids({ blogReadingAids: false, blogListen: true })

    expect(wrapper.find('[data-reading-body]').exists()).toBe(false)
  })

  it('puts the button back to the top after the article\'s text, where Tab arrives', async () => {
    const wrapper = await expectDrawnAids({ blogReadingAids: true, blogListen: false })

    await vi.waitFor(() => {
      const body = wrapper.get('[data-reading-body]')
      const text = body.findAll('p').find(paragraph => paragraph.text() === 'Κείμενο')!.element
      const top = body.findAll('button').find(button => button.text() === aidTexts.t('top'))!.element
      expect(text.compareDocumentPosition(top)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    })
  })

  it('offers an untranslated post in the voice of the language it is written in', async () => {
    const empty = { count: 0, next: null, previous: null, results: [] }
    api.routes({
      '/api/blog/posts/7': { ...POST, translations: { en: { title: 'Spring guide', subtitle: '', body: '<p>Text.</p>' } } },
      '/api/blog/categories/2': POST.category,
      '/api/*': empty,
    })
    vi.stubGlobal('speechSynthesis', Object.assign(new EventTarget(), {
      getVoices: () => [{ lang: 'en-US', localService: true }],
      speak: () => {},
      cancel: () => {},
    }))

    await expectDrawnAids({ blogReadingAids: false, blogListen: true })
  })
})

describe('BlogPost page (default tree)', () => {
  function serve(post: Record<string, unknown> = RICH_POST, related: unknown[] = [], category: unknown = POST.category) {
    const empty = { count: 0, next: null, previous: null, results: [] }
    api.routes({
      '/api/blog/posts/7': post,
      '/api/blog/categories/2': category,
      '/api/blog/posts/7/related-posts': related,
      '/api/*': empty,
    })
  }

  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    setTenant({ blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
    serve()
  })

  async function mount() {
    const wrapper = await mountSuspended(BlogPost, { route: false, props: { postId: 7 } })
    await flushPromises()
    return wrapper
  }

  it('gives the table of contents the headings of the post, an h3 under its h2, and puts their anchors on the headings', async () => {
    const wrapper = await mount()

    const toc = wrapper.findComponent({ name: 'UContentToc' })
    expect(toc.props('title')).toBe('Σε αυτή τη σελίδα')
    expect(toc.props('links')).toEqual([
      { id: 'section-1', depth: 2, text: 'Τι μετράει', children: [{ id: 'section-2', depth: 3, text: 'Η τάση' }] },
      { id: 'section-3', depth: 2, text: 'Πόσο χρειάζεσαι' },
    ])
    await vi.waitFor(() => expect(wrapper.find('#section-1').text()).toBe('Τι μετράει'))
  })

  it('draws no list for a post without headings', async () => {
    serve({ ...RICH_POST, translations: { el: { ...POST.translations.el, body: '<p>Μόνο κείμενο</p>' } } })

    const wrapper = await mount()

    expect(wrapper.findComponent({ name: 'UContentToc' }).exists()).toBe(false)
    expect(wrapper.find('aside').exists()).toBe(false)
  })

  it('trails Blog, the category linked to its page, then the post as the current page', async () => {
    const wrapper = await mount()

    expect(wrapper.findComponent({ name: 'PageBreadcrumb' }).props('items')).toEqual([
      { label: 'Blog', to: '/blog' },
      { label: 'Οδηγοί', to: '/blog/category/2/guides' },
      { label: 'Οδηγός άνοιξης' },
    ])
  })

  // Named in the language it is written in (`extractTranslated`), never a
  // blank link.
  it('names a category not written in the page\'s language in the one it is', async () => {
    serve(RICH_POST, [], { ...POST.category, translations: { en: { name: 'Guides' } } })

    const wrapper = await mount()

    expect(wrapper.findComponent({ name: 'PageBreadcrumb' }).props('items')).toEqual([
      { label: 'Blog', to: '/blog' },
      { label: 'Guides', to: '/blog/category/2/guides' },
      { label: 'Οδηγός άνοιξης' },
    ])
  })

  it('names the author and says how long the post takes to read', async () => {
    const wrapper = await mount()

    const byline = wrapper.find('header').text()
    expect(byline).toContain('Άννα Κ.')
    expect(byline).toContain('6 λεπτά ανάγνωσης')
  })

  it('says the post was updated only when it changed after it went live', async () => {
    const unchanged = await mount()
    expect(unchanged.find('header').text()).not.toContain('Ενημερώθηκε στις')

    clearNuxtData()
    serve({ ...RICH_POST, updatedAt: '2026-06-01T10:00:00Z', publishedAt: '2026-05-01T10:00:00Z' })
    const changed = await mount()

    expect(changed.find('header').text()).toContain('Ενημερώθηκε στις')
  })

  it('shows the comment count beside the like button', async () => {
    const wrapper = await mount()

    expect(wrapper.find('header button[title="12 σχόλια"]').text()).toBe('12')
  })

  describe('keep reading', () => {
    const related = [1, 2, 3, 4].map(id => makeBlogPost({ id: 100 + id, slug: `related-${id}`, translations: { el: { title: `Σχετικό ${id}`, subtitle: '' } } }))

    it('offers the first three related posts, and a way to all of them', async () => {
      serve(RICH_POST, related)

      const wrapper = await mount()

      const section = wrapper.find('section[aria-label="Συνέχισε το διάβασμα"]')
      expect(section.findAll('h3').map(heading => heading.text())).toEqual(['Σχετικό 1', 'Σχετικό 2', 'Σχετικό 3'])
      expect(section.find('a[href$="/blog"]').exists()).toBe(true)
    })

    it('leaves the section out when there are none', async () => {
      const wrapper = await mount()

      expect(wrapper.find('section[aria-label="Συνέχισε το διάβασμα"]').exists()).toBe(false)
    })
  })
})

/**
 * The comments button scrolls to the comments. The page used to give
 * the comments section its own id, which replaced the one the button
 * looks for, so the button did nothing (owner review, 2026-10-16).
 */
describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
])('BlogPost comments button (%s tree)', (_tree, Component) => {
  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    setTenant({ blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
    const empty = { count: 0, next: null, previous: null, results: [] }
    api.routes({
      '/api/blog/posts/7': { ...POST, commentsCount: 3 },
      '/api/blog/categories/2': POST.category,
      '/api/*': empty,
    })
  })

  it('only shows and announces positive comment counts', async () => {
    const { t } = useNuxtApp().$i18n
    const named = (count: number) => t('comments.count', { count }, count)
    for (const [commentsCount, label, name] of [[3, '3', named(3)], [1, '1', named(1)], [0, '', t('comments.label')]] as const) {
      clearNuxtData()
      api.routes({
        '/api/blog/posts/7': { ...POST, commentsCount },
        '/api/blog/categories/2': POST.category,
        '/api/*': { count: 0, next: null, previous: null, results: [] },
      })
      const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
      await flushPromises()
      const button = wrapper.get('button[title="' + name + '"]')
      expect(button.text()).toBe(label)
      expect(button.attributes('aria-label')).toBe(name)
      wrapper.unmount()
    }
  })

  it('scrolls the comments section into view', async () => {
    const scrolled: Element[] = []
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
      scrolled.push(this)
    })
    const wrapper = await mountSuspended(Component, { route: false, attachTo: document.body, props: { postId: 7 } })
    await flushPromises()

    // The button shows the comment count (both trees label it with it).
    const button = await vi.waitFor(() => {
      const found = wrapper.findAll('button').find(candidate => candidate.text() === '3')
      expect(found).toBeTruthy()
      return found!
    })
    await vi.waitFor(() => expect(document.getElementById(BLOG_POST_COMMENTS_ID)).not.toBeNull())
    await button.trigger('click')

    expect(scrolled.map(element => element.id)).toContain(BLOG_POST_COMMENTS_ID)
    wrapper.unmount()
  })
})

/**
 * The page's Markdown copy (nuxt-ai-ready) reads the header as text, so
 * the gaps flex draws must be real characters: before, it read
 * «Δημοσιεύθηκε:29 Νοεμβρίου 2025Ενημερώθηκε στις:…» on webside and the
 * author's name glued to the date on the default design.
 */
describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
] as const)('BlogPost dates as text (%s tree)', (tree, Component) => {
  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    setTenant({ blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
    api.routes({
      '/api/blog/posts/7': { ...POST, readingTime: 6, publishedAt: '2026-05-01T10:00:00Z', updatedAt: '2026-06-01T10:00:00Z' },
      '/api/blog/categories/2': POST.category,
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
  })

  /** Each paragraph that holds a date, as the text a converter reads. */
  async function dateLines() {
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()
    return wrapper.findAll('p').filter(p => p.find('time').exists()).map(p => p.element.textContent!.replace(/\s+/g, ' ').trim())
  }

  it.runIf(tree === 'webside')('puts each date on a line of its own, a space after its label', async () => {
    const lines = await dateLines()

    expect(lines).toHaveLength(2)
    expect(lines[0]).toMatch(/^Δημοσιεύθηκε: \d/)
    expect(lines[1]).toMatch(/^Ενημερώθηκε στις: \d/)
  })

  it.runIf(tree === 'default')('puts the date line in a block of its own, its parts spaced around the dots', async () => {
    const lines = await dateLines()

    expect(lines).toHaveLength(1)
    expect(lines[0]).toMatch(/^\S.* · 6 λεπτά ανάγνωσης · Ενημερώθηκε στις \S/)
  })
})

/**
 * Each tree marks where its post's text ends, and nothing else: the read is
 * `useArticleRead`'s, through `useBlogPostPage`, which tells the Meta Pixel and
 * the reading streak.
 */
describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
])('BlogPost read event (%s tree)', (_tree, Component) => {
  const viewport = createViewportMock()

  beforeEach(() => {
    viewport.reset()
    vi.stubGlobal('IntersectionObserver', viewport.Observer)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    clearNuxtData()
    clearCursorState()
    setTenant({ blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
    api.routes({
      '/api/blog/posts/7': POST,
      '/api/blog/categories/2': POST.category,
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  /** The post as it opens, read: its end on screen and the time passed. */
  async function read() {
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.find('article').text()).toContain('Κείμενο'))

    // Links are observed too (prefetch); the mark is the hidden block.
    const marks = viewport.observed().filter(element => element.matches('div[aria-hidden="true"]')
      && wrapper.find('article').element.contains(element))
    expect(marks).toHaveLength(1)
    expect(marks[0]!.previousElementSibling!.textContent).toContain('Κείμενο')
    expect(marks[0]!.nextElementSibling).toBeNull()

    viewport.enter(marks[0]!)
    await vi.advanceTimersByTimeAsync(BLOG_READ_MIN_TIME_MS)
    wrapper.unmount()
  }

  it('tells of the read once the end of the text is on screen and the time has passed', async () => {
    await read()

    expect(trackBlogRead.mock.calls).toEqual([
      [{ contentName: 'Οδηγός άνοιξης', contentCategory: 'Οδηγοί', contentIds: ['7'] }],
    ])
    expect(reportReading.mock.calls).toEqual([[]])
  })

  it('tells the pixel of no category the post\'s has no name for', async () => {
    api.routes({
      '/api/blog/posts/7': POST,
      '/api/blog/categories/2': { ...POST.category, translations: { el: { name: '' } } },
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })

    await read()

    expect(trackBlogRead.mock.calls).toEqual([
      [{ contentName: 'Οδηγός άνοιξης', contentCategory: undefined, contentIds: ['7'] }],
    ])
  })
})

describe.each([
  ['default', BlogPost, '.blog-article'],
  ['webside', WebsideBlogPost, '.article-lg'],
  ['ekfyseosfyteias', FyteiaBlogPost, '.fy-prose'],
] as const)('BlogPost article bands (%s)', (schemaName, Component, prose) => {
  async function render(withMiddle: boolean, { blogListen = false, middle = 'Middle' } = {}) {
    clearNuxtData()
    clearCursorState()
    setTenant({ schemaName, blogEnabled: true })
    setTenantFeatures({ blog: true })
    setTenantPreferences({ blogListen })
    const body = '<h2>First</h2><p>Opening</p><h2>Second</h2><p>Closing</p>'
    const band = (content: string) => makeBuilderSection({ componentType: 'rich_text', props: { content } })
    api.routes({
      '/api/blog/posts/7': { ...POST, translations: { el: { ...POST.translations.el, body } } },
      '/api/blog/categories/2': POST.category,
      '/api/builder/pages/blog-post-middle': { page: makeBuilderPage({ sections: withMiddle ? [band(middle)] : [] }) },
      '/api/builder/pages/blog-post': { page: makeBuilderPage({ sections: [band('End')] }) },
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()
    return wrapper
  }

  it('draws the middle band between the two halves and the end band below', async () => {
    const wrapper = await render(true)
    await vi.waitFor(() => {
      expect(wrapper.findAll(`${prose}, .article.max-w-none`).map(node => node.text()))
        .toEqual(['FirstOpening', 'Middle', 'SecondClosing', 'End'])
    })
    expect(wrapper.findAll(`${prose} h2`).map(node => node.element.id))
      .toEqual(schemaName === 'default' ? ['section-1', 'section-2'] : ['', ''])
    expect(wrapper.get(`${prose} + [aria-hidden="true"]`).element.previousElementSibling?.textContent).toBe('SecondClosing')
  })

  it('reads both halves of a split article and not the store\'s section between them', async () => {
    const spoken: string[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      onend?: () => void
      constructor(public text: string) {}
    })
    vi.stubGlobal('speechSynthesis', Object.assign(new EventTarget(), {
      getVoices: () => [{ lang: 'el-GR', localService: true }],
      speak: (utterance: { text: string, onend?: () => void }) => {
        spoken.push(utterance.text)
        utterance.onend?.()
      },
      cancel: () => {},
    }))
    const wrapper = await render(true, { blogListen: true, middle: '<p>Middle.</p>' })
    const listen = () => wrapper.findAll('button').find(button => button.text() === listenTexts.t('listen'))
    await vi.waitFor(() => {
      expect(listen()).toBeDefined()
      expect(wrapper.text()).toContain('Middle.')
      expect(wrapper.text()).toContain('Closing')
    })

    await listen()!.trigger('click')

    expect(spoken).toEqual([POST.translations.el.title, 'First', 'Opening', 'Second', 'Closing'])
  })

  it('keeps one body when there are no middle sections', async () => {
    const wrapper = await render(false)
    await vi.waitFor(() => {
      expect(wrapper.findAll(prose).map(node => node.text())).toEqual(['FirstOpeningSecondClosing'])
    })
  })
})

describe.each([
  ['default', BlogPost, '.blog-article'],
  ['webside', WebsideBlogPost, '.article-lg'],
  ['ekfyseosfyteias', FyteiaBlogPost, '.fy-prose'],
] as const)('BlogPost first FAQ accordion preference (%s)', (schemaName, Component, prose) => {
  const faq = (q: string, a: string) => `<details class="mce-accordion"><summary>${q}</summary><p>${a}</p></details>`

  async function render(body: string, options: { blogFaqFirstOpen: boolean, withMiddle?: boolean }) {
    clearNuxtData()
    clearCursorState()
    setTenant({ schemaName, blogEnabled: true })
    setTenantFeatures({ blog: true })
    setTenantPreferences({ blogFaqFirstOpen: options.blogFaqFirstOpen })
    const band = makeBuilderSection({ componentType: 'rich_text', props: { content: 'Middle' } })
    api.routes({
      '/api/blog/posts/7': { ...POST, translations: { el: { ...POST.translations.el, body } } },
      '/api/blog/categories/2': POST.category,
      '/api/builder/pages/blog-post-middle': { page: makeBuilderPage({ sections: options.withMiddle ? [band] : [] }) },
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()
    await vi.waitFor(() => {
      expect(wrapper.findAll(`${prose} details.mce-accordion`).length).toBeGreaterThan(0)
    })
    return wrapper.findAll(`${prose} details.mce-accordion`).map(el => el.element.hasAttribute('open'))
  }

  it('opens only the first FAQ accordion when blogFaqFirstOpen is on', async () => {
    const body = `<p>Εισαγωγή</p>${faq('Πρώτη;', 'Απάντηση 1.')}${faq('Δεύτερη;', 'Απάντηση 2.')}`
    expect(await render(body, { blogFaqFirstOpen: true })).toEqual([true, false])
  })

  it('leaves every FAQ accordion closed when blogFaqFirstOpen is off', async () => {
    const body = `<p>Εισαγωγή</p>${faq('Πρώτη;', 'Απάντηση 1.')}${faq('Δεύτερη;', 'Απάντηση 2.')}`
    expect(await render(body, { blogFaqFirstOpen: false })).toEqual([false, false])
  })

  it('opens only one FAQ accordion across a split article when both halves have one', async () => {
    const body = `<h2>Α</h2>${faq('Πρώτη;', 'Απάντηση 1.')}<h2>Β</h2>${faq('Δεύτερη;', 'Απάντηση 2.')}`
    expect(await render(body, { blogFaqFirstOpen: true, withMiddle: true })).toEqual([true, false])
  })

  it('opens the first FAQ accordion in the second half of a split article when the first half has none', async () => {
    const body = `<h2>Α</h2><p>Κείμενο</p><h2>Συχνές ερωτήσεις</h2>${faq('Πρώτη;', 'Απάντηση 1.')}${faq('Δεύτερη;', 'Απάντηση 2.')}`
    expect(await render(body, { blogFaqFirstOpen: true, withMiddle: true })).toEqual([true, false])
  })
})

/**
 * A post of a series, in every design: which part it is and of what, with
 * links to the parts around it, above the text; a card to the next part after
 * it; and the level in the header.
 */
describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
  ['ekfyseosfyteias', FyteiaBlogPost],
])('BlogPost series and level (%s tree)', (_tree, Component) => {
  const part = (id: number) => ({ id, slug: `part-${id}`, translations: { el: { title: `Μέρος με id ${id}` } } })
  const SERIES = {
    id: 4,
    translations: { el: { name: 'Φόρτιση με απλά λόγια' } },
    position: 2,
    total: 5,
    previous: part(6),
    next: part(8),
  }

  const mountPost = async (fields: Partial<BlogPostDetail>) => {
    api.routes({
      '/api/blog/posts/7': { ...POST, ...fields },
      '/api/blog/categories/2': POST.category,
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()
    return wrapper
  }

  /** The Article node as the page gives it to the schema module. */
  const article = (): Record<string, any> => toValue(schemaNodes.find(node => 'headline' in (toValue(node) ?? {}))!)

  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    schemaNodes.length = 0
    setTenant({ blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
  })

  it('says which part it is, links the parts around it and leads to the next one after the text', async () => {
    const wrapper = await mountPost({ series: SERIES })

    const place = wrapper.get('nav[aria-label="Σειρά άρθρων: Φόρτιση με απλά λόγια"]')
    expect(place.get('p').text()).toBe('Μέρος 2 από 5 · Φόρτιση με απλά λόγια')
    expect(place.findAll('a').map(link => [link.text(), link.attributes('href')])).toEqual([
      ['Προηγούμενο μέρος: Μέρος με id 6', '/blog/post/6/part-6'],
      ['Επόμενο μέρος: Μέρος με id 8', '/blog/post/8/part-8'],
    ])

    const next = wrapper.get('nav[aria-label="Συνέχεια της σειράς: Φόρτιση με απλά λόγια"]')
    expect(next.findAll('a').map(link => [link.text().replace(/\s+/g, ' '), link.attributes('href')])).toEqual([
      ['Επόμενο · Μέρος 3 από 5 Μέρος με id 8', '/blog/post/8/part-8'],
    ])

    // Above the text and right after it, outside what is read aloud and measured.
    const text = wrapper.findAll('div[aria-hidden="true"]').find(mark => mark.element.childNodes.length === 0)!.element
    const FOLLOWING = Node.DOCUMENT_POSITION_FOLLOWING
    expect(place.element.compareDocumentPosition(text) & FOLLOWING).toBe(FOLLOWING)
    expect(text.compareDocumentPosition(next.element) & FOLLOWING).toBe(FOLLOWING)
    expect(text.parentElement!.contains(next.element)).toBe(false)
    wrapper.unmount()
  })

  // The class is the contract (happy-dom lays nothing out): without it a word
  // wider than a phone made the whole page scroll sideways.
  it('breaks a title\'s word that is wider than the screen', async () => {
    const wrapper = await mountPost({})

    expect(wrapper.get('h1').classes()).toContain('wrap-anywhere')
    wrapper.unmount()
  })

  it('has no way back on the first part and no card on the last', async () => {
    const first = await mountPost({ series: { ...SERIES, position: 1, previous: null } })
    expect(first.getComponent(BlogSeriesPlace).findAll('a').map(link => link.attributes('href'))).toEqual(['/blog/post/8/part-8'])
    first.unmount()

    clearNuxtData()
    const last = await mountPost({ series: { ...SERIES, position: 5, next: null } })
    expect(last.getComponent(BlogSeriesPlace).findAll('a').map(link => link.attributes('href'))).toEqual(['/blog/post/6/part-6'])
    expect(last.findComponent(BlogSeriesNext).exists()).toBe(false)
    last.unmount()
  })

  it.each([
    ['outside a series', null],
    ['of a series with one part to read', { ...SERIES, position: 1, total: 1, previous: null, next: null }],
  ])('says nothing for a post %s', async (_case, series) => {
    const wrapper = await mountPost({ series })

    expect(wrapper.findComponent(BlogSeriesPlace).exists()).toBe(false)
    expect(wrapper.findComponent(BlogSeriesNext).exists()).toBe(false)
    expect(article().isPartOf).toBeUndefined()
    expect(article().position).toBeUndefined()
    wrapper.unmount()
  })

  it('tells search engines the series and the place the page shows', async () => {
    const wrapper = await mountPost({ series: SERIES })

    expect(article().isPartOf).toEqual({ '@type': 'CreativeWorkSeries', 'name': 'Φόρτιση με απλά λόγια' })
    expect(article().position).toBe(2)
    wrapper.unmount()
  })

  it.each([
    ['whose author has no name', { author: { ...POST.author, user: { ...POST.author.user, firstName: '', lastName: '' } } }],
    ['not published yet', { isPublished: false, publishedAt: null }],
  ])('shows the level of a post %s', async (_case, fields) => {
    const wrapper = await mountPost({ level: 3, ...fields })

    expect(wrapper.findAllComponents(BlogLevel).map(label => label.text())).toEqual(['Επίπεδο 3 · Προχωρημένο'])
    wrapper.unmount()
  })

  it('shows the level in words, and nothing for a post without one', async () => {
    const levelled = await mountPost({ level: 3 })
    expect(levelled.findAllComponents(BlogLevel).map(label => label.text())).toEqual(['Επίπεδο 3 · Προχωρημένο'])
    levelled.unmount()

    clearNuxtData()
    const plain = await mountPost({})
    expect(plain.findComponent(BlogLevel).exists()).toBe(false)
    plain.unmount()
  })
})

/**
 * The quiz of a post, in every design: after the text, before the way to the
 * next part. How it is answered: `Blog/Quiz.spec.ts`.
 */
describe.each([
  ['default', BlogPost],
  ['webside', WebsideBlogPost],
  ['ekfyseosfyteias', FyteiaBlogPost],
])('BlogPost quiz (%s tree)', (_tree, Component) => {
  const mountPost = async (post: Record<string, unknown>) => {
    api.routes({
      '/api/blog/posts/7': post,
      '/api/blog/categories/2': POST.category,
      '/api/*': { count: 0, next: null, previous: null, results: [] },
    })
    const wrapper = await mountSuspended(Component, { route: false, props: { postId: 7 } })
    await flushPromises()
    return wrapper
  }

  beforeEach(() => {
    clearNuxtData()
    clearCursorState()
    setTenant({ blogEnabled: true })
    setTenantFeatures({ blog: true, blogComments: true })
  })

  it('stands between the text and the next part', async () => {
    const next = { id: 8, slug: 'part-8', translations: { el: { title: 'Επόμενο' } } }
    const wrapper = await mountPost({
      ...POST,
      quiz: [makeBlogQuizQuestion({ id: 1 }), makeBlogQuizQuestion({ id: 2 })],
      series: { id: 4, translations: { el: { name: 'Σειρά' } }, position: 1, total: 2, previous: null, next },
    })

    await vi.waitFor(() => expect(wrapper.findComponent(BlogQuiz).exists()).toBe(true))
    const quiz = wrapper.getComponent(BlogQuiz)
    expect(quiz.props('questions').map(question => question.question)).toEqual(['Ερώτηση 1;', 'Ερώτηση 2;'])
    const FOLLOWING = Node.DOCUMENT_POSITION_FOLLOWING
    const text = wrapper.findAll('div[aria-hidden="true"]').find(mark => mark.element.childNodes.length === 0)!.element
    expect(text.compareDocumentPosition(quiz.element) & FOLLOWING).toBe(FOLLOWING)
    expect(quiz.element.compareDocumentPosition(wrapper.getComponent(BlogSeriesNext).element) & FOLLOWING).toBe(FOLLOWING)
    wrapper.unmount()
  })

  // From the page's first render, not from the quiz's own code, which loads late.
  it('is on a page nothing records, until the reader leaves it', async () => {
    const { held } = useRecordingHold()
    const wrapper = await mountPost({ ...POST, quiz: [makeBlogQuizQuestion({ id: 1 })] })
    expect(held.value).toBe(true)

    wrapper.unmount()
    expect(held.value).toBe(false)
  })

  // The second is a post cached by the release before this one.
  it.each([
    ['without a quiz', POST],
    ['whose answer names no quiz at all', (({ quiz: _quiz, ...post }) => post)(POST)],
  ])('draws none for a post %s', async (_case, post) => {
    const wrapper = await mountPost(post)

    expect(wrapper.get('h1').text()).toBe('Οδηγός άνοιξης')
    expect(wrapper.findComponent({ name: 'LazyBlogQuiz' }).exists() || wrapper.findComponent(BlogQuiz).exists()).toBe(false)
    expect(useRecordingHold().held.value).toBe(false)
    wrapper.unmount()
  })
})
