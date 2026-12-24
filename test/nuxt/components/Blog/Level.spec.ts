import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Level from '~/components/Blog/Level.vue'
import FeaturedPost from '~/components/Blog/FeaturedPost.vue'
import Card from '~/components/Blog/Post/Card.vue'
import Rail from '~/components/Blog/Rail.vue'
import Feature from '~/components/PageSection/BlogPostsFeature.vue'
import FyteiaBlogPosts from '~/components/PageSection/variants/ekfyseosfyteias/BlogPosts.vue'
import WebsideCardDesktop from '~/components/variants/webside/Blog/Post/Card/Desktop.vue'
import WebsideCardMobile from '~/components/variants/webside/Blog/Post/Card/Mobile.vue'
import WebsideFavourites from '~/components/variants/webside/Blog/Post/Favourites/List.vue'
import source from '~/components/Blog/Level.vue?raw'
import type { BlogPost } from '~~/shared/openapi/types.gen'
import { makeBlogPost } from '~~/test/fixtures/blog'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * How hard a post is, in words, on the post and on every card that draws one
 * (the post pages: `Storefront/BlogPost.spec.ts`; ekfyseosfyteias's index: its
 * own spec).
 */
vi.mock('~/components/ImgWithFallback.vue', () => ({ default: { template: '<i />' } }))

const texts = componentTexts(source, 'Level.vue')

beforeEach(() => {
  setTenant()
})

describe('Blog/Level', () => {
  it.each([
    [1, 'Επίπεδο 1 · Εύκολο', 'Level 1 · Easy'],
    [2, 'Επίπεδο 2 · Μέτριο', 'Level 2 · Medium'],
    [3, 'Επίπεδο 3 · Προχωρημένο', 'Level 3 · Advanced'],
  ] as const)('says level %i in words', async (level, el, en) => {
    const wrapper = await mountSuspended(Level, { route: false, props: { level } })

    expect(wrapper.text()).toBe(el)
    expect(texts.t(`level.${level}`, {}, { locale: 'en' })).toBe(en)
  })
})

const list = (post: BlogPost) => ({ status: 'ok', items: [post], total: 1, descriptor: { mode: 'filter', ordering: 'newest', limit: 4 } })

describe.each<[string, Component, (post: BlogPost) => Record<string, unknown>]>([
  ['the default card', Card, post => ({ post })],
  ['the featured post', FeaturedPost, post => ({ post })],
  ['the rail', Rail, post => ({ posts: [post] })],
  ['the bold rail', Rail, post => ({ posts: [post], look: 'bold' })],
  ['the feature band', Feature, post => ({ heading: 'Οδηγοί', posts: [post] })],
  ['the season cards of ekfyseosfyteias', FyteiaBlogPosts, post => ({ posts: list(post), seeAllButton: {} })],
  ['webside\'s desktop card', WebsideCardDesktop, post => ({ post })],
  ['webside\'s phone card', WebsideCardMobile, post => ({ post })],
  ['webside\'s saved posts', WebsideFavourites, post => ({ favourites: [post], favouritesCount: 1 })],
])('the level on %s', (_name, component, props) => {
  const levelsOn = async (level: BlogPost['level']) => {
    const wrapper = await mountSuspended(component, { route: false, props: props(makeBlogPost({ id: 7, level })) })
    return wrapper.findAllComponents(Level).map(label => label.text())
  }

  it('is drawn once for a post that has one', async () => {
    expect(await levelsOn(2)).toEqual(['Επίπεδο 2 · Μέτριο'])
  })

  it('is not drawn for a post without one', async () => {
    expect(await levelsOn(null)).toEqual([])
  })
})

describe('the level in a line of a rail', () => {
  const line = async (props: Record<string, unknown>, post: Partial<BlogPost>, slot: string) => {
    const wrapper = await mountSuspended(Rail, {
      route: false,
      props: { posts: [makeBlogPost({ level: 3, readingTime: 6, publishedAt: null, ...post })], phoneLayout: 'list', ...props },
    })
    return wrapper.get(`[data-slot="${slot}"]`).text().replace(/\s+/g, ' ')
  }
  const categoryName = () => 'Κινητό'

  it.each([
    ['a phone row', { categoryName }, {}, 'compact-meta', 'Κινητό · 6 λεπτά ανάγνωσης · Επίπεδο 3 · Προχωρημένο'],
    ['a bold phone row', { categoryName, look: 'bold' }, {}, 'compact-meta', 'Κινητό · 6′ · Επίπεδο 3 · Προχωρημένο'],
    ['a bold card', { look: 'bold' }, {}, 'meta', '6′ · Επίπεδο 3 · Προχωρημένο'],
    ['a bold card with nothing before it', { look: 'bold' }, { readingTime: 0 }, 'meta', 'Επίπεδο 3 · Προχωρημένο'],
  ])('comes after the reading time, a dot between: %s', async (_case, props, post, slot, expected) => {
    expect(await line(props, post, slot)).toBe(expected)
  })
})
