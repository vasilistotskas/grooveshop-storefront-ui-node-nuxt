import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { clearNuxtData } from '#app'
import { makeBlogCategory, makeBlogPost } from '~~/test/fixtures/blog'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import BlogPostsList from '~/components/PageSection/BlogPostsList.vue'
import Rail from '~/components/Blog/Rail.vue'
import RailMagazine from '~/components/Blog/RailMagazine.vue'
import WebsideGrid from '~/components/variants/webside/Blog/Post/BandGrid.vue'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const POSTS_URL = '/api/blog/posts'
const LOAD_MORE = 'Φόρτωση περισσότερων άρθρων'

/** The `posts` data setting as the page route hands it over. */
const posts = (total: number) => ({
  status: 'ok',
  items: [makeBlogPost({ id: 1 }), makeBlogPost({ id: 2 })],
  total,
  descriptor: { mode: 'filter', ordering: 'newest', limit: 2 },
}) as ResolvedQuery<BlogPost, DataDescriptor<'blogPost'>>

const CARDS = { default: Rail, webside: WebsideGrid }

const mountList = async (props: Record<string, unknown> = {}, total = 2, cards: typeof CARDS[keyof typeof CARDS] | typeof RailMagazine = WebsideGrid) => {
  const wrapper = await mountSuspended(BlogPostsList, { route: false, props: { posts: posts(total), seeAllButton: {}, ...props } })
  await vi.waitFor(() => expect(wrapper.findComponent(cards).exists()).toBe(true), { timeout: 4000 })
  return wrapper
}
const shown = (wrapper: Awaited<ReturnType<typeof mountList>>) => (wrapper.getComponent(WebsideGrid).props('posts') as BlogPost[]).map(post => post.id)

/** `blog_posts_list`: one band in every design, its posts in the design's own cards. */
describe('PageSection/BlogPostsList', () => {
  beforeEach(() => {
    clearNuxtData()
    setTenantFeatures({ blog: true })
    api.routes({
      '/api/blog/categories': { results: [makeBlogCategory({ id: 1 })], count: 1 },
      [POSTS_URL]: { count: 4, links: { next: null, previous: null }, results: [makeBlogPost({ id: 3 }), makeBlogPost({ id: 4 })] },
    })
  })

  it.each(['default', 'webside'] as const)('draws the heading, the link and the design\'s own cards in %s', async (design) => {
    setTenant({ schemaName: design })
    const wrapper = await mountList({ heading: 'Άρθρα', seeAllButton: { label: 'Όλα', to: '/blog' } }, 2, CARDS[design])

    expect(wrapper.get('h2').text()).toBe('Άρθρα')
    expect(wrapper.findAll('a').find(link => link.text() === 'Όλα')?.attributes('href')).toBe('/blog')
    expect(Object.entries(CARDS).filter(([, cards]) => wrapper.findComponent(cards).exists()).map(([name]) => name)).toEqual([design])
  })

  it('draws the season cards of the magazine look in webside too', async () => {
    setTenant({ schemaName: 'webside' })
    const wrapper = await mountList({ look: 'magazine' }, 2, RailMagazine)

    expect(wrapper.findComponent(WebsideGrid).exists()).toBe(false)
  })

  it('adds the next posts of the same list to webside\'s cards, and takes the button away when the list is shown', async () => {
    setTenant({ schemaName: 'webside' })
    const wrapper = await mountList({ loadMore: true }, 4)
    expect(shown(wrapper)).toEqual([1, 2])

    await wrapper.findAll('button').find(button => button.text() === LOAD_MORE)!.trigger('click')
    await vi.waitFor(() => expect(shown(wrapper)).toEqual([1, 2, 3, 4]))

    expect(wrapper.findAll('button').filter(button => button.text() === LOAD_MORE)).toEqual([])
  })
})
