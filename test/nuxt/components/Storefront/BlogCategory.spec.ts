import { describe, it, expect, beforeEach, vi } from 'vitest'
import { defineComponent, h, onErrorCaptured } from 'vue'
import { mountSuspended, mockNuxtImport, mockComponent } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { resolve } from 'node:path'
import YAML from 'yaml'
import { injectHead } from '#imports'
import BlogCategory from '~/components/Storefront/BlogCategory.vue'
import WebsideBlogCategory from '~/components/variants/webside/Storefront/BlogCategory.vue'
import type { BlogCategoryDetail, BlogPost } from '~~/shared/openapi/types.gen'
import { makeBlogCategoryDetail, makeBlogPost } from '~~/test/fixtures/blog'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'
import { OG_IMAGE_BOX } from '~~/shared/constants'
import { REPO, parseSfc } from '~~/test/helpers/sourceText'

/**
 * A blog category's page: Blog › Categories › name, the name with how
 * many posts it holds, the sort control, the posts in a grid with the
 * category named on each, a numbered pagination, and a word for a
 * category with nothing in it yet. The store's own texts sit above and
 * below the posts, and the trail is marked up as a BreadcrumbList.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const ORIGIN = 'https://shop.example'
mockNuxtImport('useSiteConfig', () => () => ({ url: ORIGIN, name: 'Shop', description: '' }))

const state = vi.hoisted(() => ({ query: {} as Record<string, string> }))
mockNuxtImport('useRoute', () => () => ({ name: 'blog-category-id-slug___el', params: { id: '4', slug: 'odigoi' }, query: state.query, path: '/blog/category/4/odigoi', fullPath: '/blog/category/4/odigoi', hash: '', meta: {}, matched: [] }))

mockComponent('BlogPostCard', {
  props: ['post', 'categoryName'],
  template: '<li data-stub="card" :data-id="post.id" :data-category="categoryName" />',
})
mockComponent('Pagination', {
  props: ['count'],
  template: '<nav data-stub="pagination" :data-count="count" />',
})
mockComponent('Ordering', { template: '<div data-stub="ordering" />' })

// The structured data the page hands the schema.org module.
const schema = vi.hoisted(() => ({ nodes: [] as Array<Record<string, any>> }))
mockNuxtImport('useSchemaOrg', () => (nodes: Array<Record<string, any>>) => {
  schema.nodes.push(...nodes)
})
mockNuxtImport('defineBreadcrumb', () => (input: unknown) => ({ breadcrumb: input }))
const breadcrumbList = () => schema.nodes.find(node => node.breadcrumb)!.breadcrumb.value.itemListElement

const TEXTS = { introText: '<p data-text="intro">Πριν αγοράσετε.</p>', footerText: '<h2 data-text="footer">Συχνές ερωτήσεις</h2>' }

/** Whether `first` comes before `second` in the page. */
const precedes = (first: Element, second: Element) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)

const read = (path: string) => YAML.parse(
  parseSfc(resolve(REPO, path)).customBlocks.find(block => block.type === 'i18n')!.content,
).el
const messages = read('app/components/Storefront/BlogCategory.vue')
const websideMessages = read('app/components/variants/webside/Storefront/BlogCategory.vue')

const CATEGORY = makeBlogCategoryDetail({ id: 4, slug: 'odigoi', postCount: 9, translations: { el: { name: 'Οδηγοί αγοράς', description: 'Όλοι οι οδηγοί.' } } })

const envelope = (results: BlogPost[]) => ({
  count: results.length,
  totalPages: 1,
  pageSize: 15,
  page: 1,
  pageTotalResults: results.length,
  links: { next: null, previous: null },
  results,
})

function given(posts: BlogPost[], category: BlogCategoryDetail = CATEGORY) {
  api.routes({
    '/api/builder/pages/blog-category': { page: null },
    '/api/blog/categories/4': () => category,
    '/api/blog/categories/4/posts': () => envelope(posts),
  })
}

beforeEach(() => {
  state.query = {}
  schema.nodes = []
  clearNuxtData(['blogCategory4', 'blogCategoryPosts4'])
  given([makeBlogPost({ id: 1, category: 4 }), makeBlogPost({ id: 2, category: 4 })])
})

async function mountPage() {
  const wrapper = await mountSuspended(BlogCategory, { props: { categoryId: '4' }, route: false })
  await flushPromises()
  return wrapper
}

describe('Storefront/BlogCategory', () => {
  it('names the category in the h1 with how many posts it holds, under Blog › Categories', async () => {
    const wrapper = await mountPage()

    expect(wrapper.get('h1').text()).toBe('Οδηγοί αγοράς(9)')
    const crumbs = wrapper.findAll('nav a').map(link => [link.text(), link.attributes('href')])
    expect(crumbs).toContainEqual([messages.breadcrumb.items.blog.label, '/blog'])
    expect(crumbs).toContainEqual([messages.breadcrumb.items.blog.categories.label, '/blog/categories'])
  })

  it('lists the posts, each with the category named, and numbers the pages', async () => {
    const wrapper = await mountPage()

    expect(wrapper.findAll('[data-stub="card"]').map(card => [card.attributes('data-id'), card.attributes('data-category')])).toEqual([
      ['1', 'Οδηγοί αγοράς'],
      ['2', 'Οδηγοί αγοράς'],
    ])
    expect(wrapper.get('[data-stub="pagination"]').attributes('data-count')).toBe('2')
    expect(wrapper.find('[data-stub="ordering"]').exists()).toBe(true)
  })

  it('asks for the page, the sort and the language from the posts route', async () => {
    state.query = { page: '2', ordering: 'createdAt' }

    await mountPage()

    expect(api.callsTo('/api/blog/categories/4/posts')[0]!.options.query).toMatchObject({ page: 2, ordering: 'createdAt', languageCode: 'el' })
  })

  it('says the category has no articles yet, with a way to all of them, and numbers no pages', async () => {
    given([])

    const wrapper = await mountPage()

    expect(wrapper.text()).toContain(messages.empty.title)
    expect(wrapper.text()).toContain(messages.empty.description)
    expect(wrapper.findAll('a').map(link => link.attributes('href'))).toContain('/blog')
    expect(wrapper.find('[data-stub="card"]').exists()).toBe(false)
    expect(wrapper.find('[data-stub="pagination"]').exists()).toBe(false)
  })

  it('draws the store\'s intro text above the posts and its footer text below them and the pages', async () => {
    given([makeBlogPost({ id: 1, category: 4 })], { ...CATEGORY, translations: { el: { ...CATEGORY.translations.el, ...TEXTS } } })

    const wrapper = await mountPage()

    const intro = wrapper.get('[data-text="intro"]').element
    const footer = wrapper.get('[data-text="footer"]').element
    expect([intro.textContent, footer.textContent]).toEqual(['Πριν αγοράσετε.', 'Συχνές ερωτήσεις'])
    expect(precedes(intro, wrapper.get('[data-stub="card"]').element)).toBe(true)
    expect(precedes(wrapper.get('[data-stub="pagination"]').element, footer)).toBe(true)
  })

  it('draws no text block for a category without intro or footer text', async () => {
    const wrapper = await mountPage()

    expect(wrapper.find('.article').exists()).toBe(false)
  })

  it('marks the trail up as a BreadcrumbList: Home › Blog › Categories › the category', async () => {
    await mountPage()

    expect(breadcrumbList()).toEqual([
      { name: useNuxtApp().$i18n.t('breadcrumb.items.index.label'), item: '/' },
      { name: messages.breadcrumb.items.blog.label, item: '/blog' },
      { name: messages.breadcrumb.items.blog.categories.label, item: '/blog/categories' },
      { name: 'Οδηγοί αγοράς', item: `${ORIGIN}/blog/category/4/odigoi` },
    ])
  })

  it('is a 404 for a category that does not exist', async () => {
    api.routes({ '/api/builder/pages/blog-category': { page: null }, '/api/blog/categories/4': failWith(404) })
    let captured: unknown
    const Parent = defineComponent({
      setup() {
        onErrorCaptured((error) => {
          captured ??= error
          return false
        })
        return () => h(BlogCategory, { categoryId: '4' })
      },
    })

    await mountSuspended(Parent, { route: false })
    await flushPromises()

    expect(captured).toMatchObject({ status: 404 })
  })

  describe('og:image size', () => {
    beforeEach(() => {
      setTenant()
    })

    async function ogMeta(category: BlogCategoryDetail) {
      api.routes({ '/api/builder/pages/blog-category': { page: null }, '/api/blog/categories/4': () => category, '/api/blog/categories/4/posts': () => envelope([]) })
      const head = injectHead()
      const before = new Set(head.entries.keys())
      const wrapper = await mountPage()
      vi.useFakeTimers({ toFake: ['setTimeout'] })
      try {
        head.render()
        vi.runOnlyPendingTimers()
      }
      finally {
        vi.useRealTimers()
      }
      const read = (property: string) => document.querySelector(`meta[property="${property}"]`)?.getAttribute('content') ?? null
      const painted = { image: read('og:image'), width: read('og:image:width'), height: read('og:image:height'), alt: read('og:image:alt') }
      wrapper.unmount()
      for (const key of head.entries.keys()) {
        if (!before.has(key)) head.entries.delete(key)
      }
      return painted
    }

    it('states the size the category image rendition is served at', async () => {
      const og = await ogMeta({ ...CATEGORY, mainImagePath: 'media/uploads/blog/odigoi.png', mainImageWidth: 1600, mainImageHeight: 900 })

      expect(og.image).toContain(`${OG_IMAGE_BOX.width}/${OG_IMAGE_BOX.height}`)
      expect([og.width, og.height]).toEqual([String(OG_IMAGE_BOX.width), String(OG_IMAGE_BOX.height)])
    })

    it('states the smaller size a narrow category image is served at', async () => {
      const og = await ogMeta({ ...CATEGORY, mainImagePath: 'media/uploads/blog/odigoi.png', mainImageWidth: 1080, mainImageHeight: 720 })

      expect([og.width, og.height]).toEqual(['1080', '567'])
    })

    it('states no size when the category image was not measured', async () => {
      const og = await ogMeta({ ...CATEGORY, mainImagePath: 'media/uploads/blog/odigoi.svg', mainImageWidth: null, mainImageHeight: null })

      expect(og.image).toContain('odigoi.svg')
      expect([og.width, og.height]).toEqual([null, null])
    })

    it('describes the category image by the category\'s name', async () => {
      const og = await ogMeta({ ...CATEGORY, mainImagePath: 'media/uploads/blog/odigoi.png', mainImageWidth: 1600, mainImageHeight: 900 })

      expect(og.alt).toBe('Οδηγοί αγοράς')
    })

    it('states no alt of its own when the category has no image', async () => {
      const og = await ogMeta({ ...CATEGORY, mainImagePath: '' })

      expect(og.alt).toBeNull()
    })

    it('states no size when the category has no image', async () => {
      const og = await ogMeta({ ...CATEGORY, mainImagePath: '' })

      expect(og.width).toBeNull()
      expect(og.height).toBeNull()
    })
  })
})

/**
 * Webside draws the same page its own way over the same
 * `useBlogCategoryPage`: the request is the page's behaviour, so it is
 * pinned for that tree too.
 */
describe('webside Storefront/BlogCategory', () => {
  it('asks for the page, the sort and the language from the posts route', async () => {
    state.query = { page: '2', ordering: 'createdAt' }

    await mountSuspended(WebsideBlogCategory, { props: { categoryId: '4' }, route: false })
    await flushPromises()

    expect(api.callsTo('/api/blog/categories/4/posts')[0]!.options.query).toMatchObject({ page: 2, ordering: 'createdAt', languageCode: 'el' })
  })

  async function mountWebside() {
    const wrapper = await mountSuspended(WebsideBlogCategory, { props: { categoryId: '4' }, route: false })
    await flushPromises()
    return wrapper
  }

  it('draws the store\'s intro text under the heading, above the posts, and its footer text below them', async () => {
    given([makeBlogPost({ id: 1, category: 4 })], { ...CATEGORY, translations: { el: { ...CATEGORY.translations.el, ...TEXTS } } })

    const wrapper = await mountWebside()

    const intro = wrapper.get('[data-text="intro"]').element
    const footer = wrapper.get('[data-text="footer"]').element
    const list = wrapper.get('a[href="/blog/post/1/post-1"]').element
    expect([intro.textContent, footer.textContent]).toEqual(['Πριν αγοράσετε.', 'Συχνές ερωτήσεις'])
    expect(precedes(wrapper.get('h1').element, intro)).toBe(true)
    expect(precedes(intro, list)).toBe(true)
    expect(precedes(list, footer)).toBe(true)
  })

  it('draws no text block for a category without intro or footer text', async () => {
    const wrapper = await mountWebside()

    expect(wrapper.find('.article').exists()).toBe(false)
  })

  it('marks its own trail up as a BreadcrumbList: Home › Categories › the category', async () => {
    await mountWebside()

    expect(breadcrumbList()).toEqual([
      { name: useNuxtApp().$i18n.t('breadcrumb.items.index.label'), item: '/' },
      { name: websideMessages.breadcrumb.items.blog.categories.label, item: '/blog/categories' },
      { name: 'Οδηγοί αγοράς', item: `${ORIGIN}/blog/category/4/odigoi` },
    ])
  })

  it('is a 404 for a category that does not exist', async () => {
    api.routes({ '/api/builder/pages/blog-category': { page: null }, '/api/blog/categories/4': failWith(404) })
    let captured: unknown
    const Parent = defineComponent({
      setup() {
        onErrorCaptured((error) => {
          captured ??= error
          return false
        })
        return () => h(WebsideBlogCategory, { categoryId: '4' })
      },
    })

    await mountSuspended(Parent, { route: false })
    await flushPromises()

    expect(captured).toMatchObject({ status: 404 })
  })
})
