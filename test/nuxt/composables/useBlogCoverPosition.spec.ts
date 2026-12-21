import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport, mockComponent } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import GuideCard from '~/components/Search/GuideCard.vue'
import CategoriesList from '~/components/Blog/Categories/List.vue'
import WebsideCategoriesList from '~/components/variants/webside/Blog/Categories/List.vue'
import Rail from '~/components/Blog/Rail.vue'
import FeaturedPost from '~/components/Blog/FeaturedPost.vue'
import PostCard from '~/components/Blog/Post/Card.vue'
import WebsideCardDesktop from '~/components/variants/webside/Blog/Post/Card/Desktop.vue'
import WebsideCardMobile from '~/components/variants/webside/Blog/Post/Card/Mobile.vue'
import WebsideFavourites from '~/components/variants/webside/Blog/Post/Favourites/List.vue'
import BlogPostsFeature from '~/components/PageSection/BlogPostsFeature.vue'
import FyteiaBlogPosts from '~/components/PageSection/variants/ekfyseosfyteias/BlogPosts.vue'
import FyteiaBlogIndex from '~/components/variants/ekfyseosfyteias/Storefront/BlogIndex.vue'
import type { TenantConfig } from '~~/shared/openapi/types.gen'
import { makeBlogCategory, makeBlogPost } from '~~/test/fixtures/blog'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * Every card, rail and grid that crops a blog cover asks the media service
 * for the crop position the store chose (`useBlogCoverPosition`), in every
 * design. The post pages are covered by `Storefront/BlogPost.spec.ts`, the
 * head by `Storefront/EntityHead.spec.ts` and the feed by the RSS specs.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

mockNuxtImport('useRoute', () => () => ({ name: 'blog___el', params: {}, query: {}, path: '/blog', fullPath: '/blog', hash: '', meta: {}, matched: [] }))

mockComponent('Pagination', { template: '<nav />' })

const post = makeBlogPost({ id: 3, mainImagePath: 'media/shop/uploads/blog/cover.jpg' })
const category = makeBlogCategory({ id: 1, mainImagePath: 'media/shop/uploads/blog/category.jpg', postCount: 1 })

const envelope = (results: unknown[]) => ({
  count: results.length,
  totalPages: 1,
  pageSize: 10,
  page: 1,
  pageTotalResults: results.length,
  links: { next: null, previous: null },
  results,
})

/** The `position` of every cover the component draws. */
const positionsOf = (wrapper: VueWrapper) =>
  wrapper.findAllComponents({ name: 'ImgWithFallback' }).map(image => (image.props('modifiers') as { position?: string }).position)

const renderers: [string, Component, Record<string, unknown>, number][] = [
  ['Search/GuideCard', GuideCard, { post: { ...post, master: post.id, slug: post.slug } }, 1],
  ['Blog/Categories/List', CategoriesList, {}, 1],
  ['webside Blog/Categories/List', WebsideCategoriesList, {}, 1],
  ['Blog/Rail', Rail, { posts: [post] }, 1],
  ['Blog/RailBold', Rail, { posts: [post], look: 'bold' }, 1],
  ['Blog/FeaturedPost', FeaturedPost, { post }, 1],
  ['Blog/Post/Card', PostCard, { post }, 1],
  ['webside Blog/Post/Card/Desktop', WebsideCardDesktop, { post }, 1],
  ['webside Blog/Post/Card/Mobile', WebsideCardMobile, { post }, 1],
  ['webside Blog/Post/Favourites/List', WebsideFavourites, { favourites: [post] }, 1],
  ['PageSection/BlogPostsFeature', BlogPostsFeature, { heading: 'Άρθρα', posts: [post] }, 1],
  ['ekfyseosfyteias PageSection/BlogPosts', FyteiaBlogPosts, { posts: { status: 'ok', items: [post], total: 1, descriptor: { mode: 'filter', ordering: 'newest', limit: 4 } }, seeAllButton: {} }, 1],
  // The featured card and one card of the grid.
  ['ekfyseosfyteias Storefront/BlogIndex', FyteiaBlogIndex, {}, 2],
]

beforeEach(() => {
  clearNuxtData()
  useState<CursorState>('cursor-state').value = generateInitialCursorState()
  api.routes({
    '/api/blog/posts': () => envelope([post, makeBlogPost({ id: 4, mainImagePath: 'media/shop/uploads/blog/two.jpg' })]),
    '/api/blog/categories': () => envelope([category]),
  })
})

describe.each([
  ['the store\'s choice', 'entropy', 'entropy'],
  ['a centre crop, as the media service spells it', 'centre', 'center'],
  ['attention for a store that chose nothing', undefined, 'attention'],
] as const)('blog cover crop: %s', (_case, chosen, written) => {
  beforeEach(() => {
    setTenant({ blogCoverCropPosition: chosen } as Partial<TenantConfig>)
  })

  it.each(renderers)('%s', async (_name, component, props, covers) => {
    const wrapper = await mountSuspended(component, { route: false, props, global: { stubs: { ImgWithFallback: true, ButtonBlogPostLike: true, WebsideButtonBlogPostLike: true } } })
    await flushPromises()

    expect(positionsOf(wrapper)).toEqual(Array.from({ length: covers }, () => written))
  })
})
