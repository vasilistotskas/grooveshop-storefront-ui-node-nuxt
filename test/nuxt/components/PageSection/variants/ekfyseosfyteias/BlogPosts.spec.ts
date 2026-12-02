import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import BlogPosts from '~/components/PageSection/variants/ekfyseosfyteias/BlogPosts.vue'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { makeBlogPost } from '~~/test/fixtures/blog'

/** The component's own `<i18n>` copy (el), which the global `$i18n` cannot reach. */
const COPY = { heading: 'Ένας χρόνος στη Φυτειά', allPosts: 'Όλα τα άρθρα', read: 'Διαβάστε', loadMore: 'Φόρτωση περισσότερων άρθρων' }

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const POSTS_URL = '/api/blog/posts'

const post = (id: number, title: string, publishedAt: string, subtitle = '') =>
  makeBlogPost({
    id,
    publishedAt,
    mainImagePath: `https://assets.example.test/post-${id}.jpg`,
    translations: { el: { title, subtitle } },
  })

const POSTS = [
  post(1, 'Το ροζ χωράφι', '2026-03-14T10:00:00+02:00', 'Ανθισμένες ροδακινιές.'),
  post(2, 'Χορός στην πλατεία', '2025-08-02T10:00:00+03:00'),
  post(3, 'Γιορτή κάστανου', '2024-10-20T10:00:00+03:00'),
  post(4, 'Γλυκά και παραμύθια', '2024-12-15T10:00:00+02:00'),
]

/** The `posts` data setting as the page route hands it over. */
const posts = (items: BlogPost[], total = items.length) => ({
  status: items.length ? 'ok' : 'empty',
  items,
  total,
  descriptor: { mode: 'filter', ordering: 'newest', limit: 4 },
}) as ResolvedQuery<BlogPost, DataDescriptor<'blogPost'>>

const mountPosts = (props: Record<string, unknown> = {}, items: BlogPost[] = POSTS, total = items.length) =>
  mountSuspended(BlogPosts, { route: false, props: { posts: posts(items, total), seeAllButton: {}, ...props } })

/**
 * The season cards. The data path is the base band's (the posts arrive
 * read), so what is worth pinning is what this variant adds: the season and
 * month read off the publish date, the title as an h3, the optional
 * subtitle, and a link whose accessible name carries the post.
 */
describe('ekfyseosfyteias blog_posts_grid', () => {
  beforeEach(() => {
    setTenant()
    setTenantFeatures({ blog: true })
  })

  it('names the season and the month of every post, in the page\'s language', async () => {
    const wrapper = await mountPosts()

    const stamps = wrapper.findAll('ol > li').map(li => li.find('p').text())
    expect(stamps).toEqual([
      'ΆνοιξηΜάρτιος 2026',
      'ΚαλοκαίριΑύγουστος 2025',
      'ΦθινόπωροΟκτώβριος 2024',
      'ΧειμώναςΔεκέμβριος 2024',
    ])
  })

  it('makes each title an h3 and prints the subtitle only where there is one', async () => {
    const wrapper = await mountPosts()

    expect(wrapper.findAll('h3').map(h => h.text())).toEqual(POSTS.map(p => p.translations.el!.title))
    expect(wrapper.text()).toContain('Ανθισμένες ροδακινιές.')
    expect(wrapper.findAll('ol > li')[1]!.findAll('p')).toHaveLength(1)
  })

  it('links each card to its post with the title in the link\'s name', async () => {
    const wrapper = await mountPosts({}, POSTS.slice(0, 1))

    const link = wrapper.find('ol a')
    expect(link.attributes('href')).toBe('/blog/post/1/post-1')
    expect(link.text()).toBe(`${COPY.read}: Το ροζ χωράφι`)
  })

  it('clips the off-screen cards\' screen-reader text inside the swiped row', async () => {
    const wrapper = await mountPosts()

    // The class pair is the contract: an overflow clips an absolute box
    // only when it is that box's containing block. Without `relative`
    // the links' `sr-only` text of the cards to the right widened the
    // phone page to ~1000px (v3.248.0), which happy-dom cannot lay out.
    const row = wrapper.find('ol')
    expect(row.classes()).toEqual(expect.arrayContaining(['overflow-x-auto', 'relative']))
    expect(row.find('.sr-only').exists()).toBe(true)
  })

  it('treats the photo as decoration, since the title sits beside it', async () => {
    const wrapper = await mountPosts({}, POSTS.slice(0, 1))

    expect(wrapper.find('ol img').attributes('alt')).toBe('')
  })

  it('heads the band with its own copy and link, else the blog\'s', async () => {
    const custom = await mountPosts({ heading: 'Δράσεις', subheading: 'Όλο τον χρόνο.', seeAllButton: { label: 'Όλες οι δράσεις', to: '/info' } })
    expect(custom.find('h2').text()).toBe('Δράσεις')
    expect(custom.text()).toContain('Όλο τον χρόνο.')
    expect(custom.find('a').attributes('href')).toBe('/info')

    const fallback = await mountPosts()
    expect(fallback.find('h2').text()).toBe(COPY.heading)
    const link = fallback.find('a')
    expect([link.text(), link.attributes('href')]).toEqual([COPY.allPosts, '/blog'])
  })

  // Resolved once, by `useButtonElement`: a second resolution would rely on `localePath` taking its own output back.
  it('sends the part\'s link to the page in the shopper\'s language once, and someone else\'s https page as it is', async () => {
    setTenant({ availableLocales: ['el', 'en'] })
    const i18n = useNuxtApp().$i18n
    await i18n.setLocale('en')
    try {
      const own = await mountPosts({ seeAllButton: { label: 'Events', to: '/blog/category/5/events?page=2#top' } })
      const external = await mountPosts({ seeAllButton: { label: 'Partner', to: 'https://example.org/stories' } })
      const fallback = await mountPosts()

      expect(own.find('section > div > div a').attributes('href')).toBe('/en/blog/category/5/events?page=2#top')
      expect(external.find('section > div > div a').attributes('href')).toBe('https://example.org/stories')
      expect(fallback.find('section > div > div a').attributes('href')).toBe('/en/blog')
      const postLinks = fallback.findAll('ol a').map(a => a.attributes('href'))
      expect(postLinks).toHaveLength(POSTS.length)
      expect(postLinks.every(href => href?.startsWith('/en/blog/post/'))).toBe(true)
    }
    finally {
      await i18n.setLocale('el')
    }
  })

  it('draws nothing when nothing is published', async () => {
    const wrapper = await mountPosts({}, [])

    expect(wrapper.find('section').exists()).toBe(false)
  })

  describe('with `loadMore` on', () => {
    const loadMoreButton = (wrapper: Awaited<ReturnType<typeof mountPosts>>) => wrapper.findAll('button').find(button => button.text() === COPY.loadMore)

    it('draws no button when the setting is off', async () => {
      const wrapper = await mountPosts({}, POSTS.slice(0, 2), 4)

      expect(loadMoreButton(wrapper)).toBeUndefined()
    })

    it('adds the next posts of the same list below the first ones, and takes the button away when the list is shown', async () => {
      api.routes({ [POSTS_URL]: { count: 4, links: { next: null, previous: null }, results: POSTS.slice(2) } })
      const wrapper = await mountPosts({ loadMore: true }, POSTS.slice(0, 2), 4)

      await loadMoreButton(wrapper)!.trigger('click')
      await vi.waitFor(() => expect(wrapper.findAll('ol > li')).toHaveLength(4))

      expect(wrapper.findAll('h3').map(h => h.text())).toEqual(POSTS.map(p => p.translations.el!.title))
      expect(api.callsTo(POSTS_URL)[0]!.options.query).toMatchObject({ pageSize: 4, page: 2 })
      expect(loadMoreButton(wrapper)).toBeUndefined()
    })
  })
})
