import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mockComponent, mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
// Loaded before a test mounts a page: fetched while it waits, the first took
// longer than its `flushPromises` on a busy machine.
import SavedPage, { PageDrawing } from '~/components/Storefront/SavedPage.vue'
import '~/components/Storefront/BlogIndex.vue'
import '~/components/Storefront/BlogPost.vue'
import '~/components/variants/webside/Storefront/BlogIndex.vue'
import '~/components/variants/ekfyseosfyteias/Storefront/BlogIndex.vue'
import '~/components/variants/webside/Storefront/BlogPost.vue'
import '~/components/variants/ekfyseosfyteias/Storefront/BlogPost.vue'
import { resolvePage } from '~/utils/variantRegistry'
import { makeBlogAuthor, makeBlogCategoryDetail, makeBlogPost, makeBlogPostDetail } from '~~/test/fixtures/blog'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { failWith } from '~~/test/helpers/api'
import { plainMarkup } from '~~/test/helpers/plainMarkup'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The blog's pages as a store saved them: whatever that is, the working part is
 * there once, in its place, and the page has one h1.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const { route, surface } = vi.hoisted(() => ({
  route: { name: '', path: '', params: {} as Record<string, string> },
  surface: vi.fn<() => BuilderSurface | null>(() => null),
}))
mockNuxtImport('useRoute', () => () => ({ ...route, query: {}, fullPath: route.path, hash: '', matched: [], meta: {} }))
mockNuxtImport('useBuilderSurface', () => surface)
// UTooltip needs UApp's TooltipProvider, which a bare mount does not have.
mockComponent('UTooltip', { template: '<div><slot /></div>' })

const POST = makeBlogPost({ id: 9, slug: 'odigos', category: 3, author: 7 })
const CATEGORY = makeBlogCategoryDetail({ id: 3, slug: 'nea', postCount: 1, translations: { el: { name: 'Νέα', description: '' } } })
const DETAIL = makeBlogPostDetail({ id: 9, slug: 'odigos', category: CATEGORY, translations: { el: { title: 'Ο οδηγός', subtitle: '', body: '<p>Το κείμενο.</p><h2>Ένα</h2><p>Πρώτο.</p><h2>Δύο</h2><p>Δεύτερο.</p>' } } })

/** Each page: its address, the props its route gives it, its anchor, its h1 (ekfyseosfyteias calls its blog «Δράσεις»), and the link its working part is found by. */
const PAGES = {
  'blog': { name: 'blog___el', path: '/blog', params: {}, props: {}, anchor: 'blog_listing', h1: 'Blog', link: '/blog/post/9/' },
  'blog-category': { name: 'blog-category-id-slug___el', path: '/blog/category/3/nea', params: { id: '3', slug: 'nea' }, props: { categoryId: '3' }, anchor: 'blog_listing', h1: 'Νέα', link: '/blog/post/9/' },
  'blog-categories': { name: 'blog-categories___el', path: '/blog/categories', params: {}, props: {}, anchor: 'blog_category_list', h1: 'Κατηγορίες', link: '/blog/category/3/' },
  'blog-author': { name: 'blog-author-id___el', path: '/blog/author/7', params: { id: '7' }, props: { authorId: '7' }, anchor: 'blog_author', h1: 'Άννα Βέρα', link: '/blog/post/9/' },
  'blog-post': { name: 'blog-post-id-slug___el', path: '/blog/post/9/odigos', params: { id: '9', slug: 'odigos' }, props: { postId: 9 }, anchor: 'article', h1: 'Ο οδηγός', link: '' },
} as const
type PageName = keyof typeof PAGES
const RECORDS: readonly PageName[] = ['blog-category', 'blog-author', 'blog-post']

const STORE_TEXT = 'Ενότητα του καταστήματος'
const text = makeBuilderSection({ id: 'text', componentType: 'rich_text', props: { content: `<p>${STORE_TEXT}</p>` } })
const hero = makeBuilderSection({ id: 'hero', componentType: 'hero_banner', props: { heading: 'Τίτλος του καταστήματος' } })
const anchorOf = (page: PageName, id = 'anchor') => makeBuilderSection({ id, componentType: PAGES[page].anchor })

/** What no page but its own has a use for: a product's box fails without a product, and another list of the blog would draw this page again. */
const FOREIGN = ['product_main', 'blog_listing', 'blog_author', 'contact_form'].map(type => makeBuilderSection({ id: type, componentType: type }))

type Saved = BuilderSection[] | null | 'failed'
function serve(page: PageName, sections: Saved, middle: Saved = null) {
  const list = (results: unknown[]) => ({ count: results.length, totalPages: 1, pageSize: 15, page: 1, pageTotalResults: results.length, links: { next: null, previous: null }, results })
  const answer = (saved: Saved) => saved === 'failed' ? failWith(503) : { page: saved && { sections: saved } }
  api.routes({
    [`/api/builder/pages/${page}`]: answer(sections),
    '/api/builder/pages/blog-post-middle': answer(middle),
    '/api/blog/posts': list([POST]),
    '/api/blog/posts/9': DETAIL,
    '/api/blog/posts/9/related-posts': [],
    '/api/blog/categories': list([CATEGORY]),
    '/api/blog/categories/3': CATEGORY,
    '/api/blog/categories/3/posts': list([POST]),
    '/api/blog/authors/7': makeBlogAuthor({ id: 7, user: { ...makeBlogAuthor().user, firstName: 'Άννα', lastName: 'Βέρα' } }),
    '/api/blog/authors/7/posts': list([POST]),
    '/api/*': list([]),
  })
}

describe.each(['test', 'webside', 'ekfyseosfyteias'])('in the design of %s', (schemaName) => {
  beforeEach(() => {
    clearNuxtData()
    // The app's setup plugin starts it.
    useState('cursor-state').value = generateInitialCursorState()
    setTenant({ schemaName })
    setTenantFeatures({})
    surface.mockReturnValue(null)
  })
  const heading = (page: PageName) => page === 'blog' && schemaName === 'ekfyseosfyteias' ? 'Δράσεις' : PAGES[page].h1

  async function draw(page: PageName, sections: Saved, middle?: Saved) {
    const { name, path, params, props, link } = PAGES[page]
    Object.assign(route, { name, path, params })
    serve(page, sections, middle)
    const Page = defineComponent({ setup: () => () => h(resolvePage(page, schemaName), props) })
    const wrapper = await mountSuspended(Page, { route: false })
    await flushPromises()
    /** The page's parts from top to bottom: its working part, and the store's text. */
    const parts = () => {
      const main = page === 'blog-post' ? wrapper.findAll('h1') : wrapper.findAll(`a[href*="${link}"]`).slice(0, 1)
      const found = [
        ...main.map(node => ['main', node.element] as const),
        ...wrapper.findAll('p').filter(node => node.text() === STORE_TEXT).map(node => ['text', node.element] as const),
      ]
      return found.toSorted(([, a], [, b]) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1).map(([part]) => part)
    }
    return { wrapper, parts }
  }
  type Drawn = Awaited<ReturnType<typeof draw>>
  const h1s = (wrapper: Drawn['wrapper']) => wrapper.findAll('h1').map(h1 => h1.text().replace(/\(\d+\)$/, '').trim())

  describe.each(Object.keys(PAGES) as PageName[])('%s', (page) => {
    // An article comes before what a store adds, a list after it.
    const missing = page === 'blog-post' ? ['main', 'text'] : ['text', 'main']
    it.each([
      ['never saved', null, ['main']],
      ['that cannot be read', 'failed', ['main']],
      ['saved with no section', [], ['main']],
      ['saved without its working part', [text], missing],
      ['with a section above its working part', [text, anchorOf(page)], ['text', 'main']],
      ['with a section below its working part', [anchorOf(page), text], ['main', 'text']],
      ['with its working part twice', [anchorOf(page), text, anchorOf(page, 'again')], ['main', 'text']],
      ['with the working parts of other pages', [...FOREIGN.filter(({ componentType }) => componentType !== PAGES[page].anchor), anchorOf(page), text], ['main', 'text']],
    ] as const)('draws a page %s', async (_what, saved, expected) => {
      const { wrapper, parts } = await draw(page, saved as Saved)

      await vi.waitFor(() => expect(parts()).toEqual(expected))
      expect(h1s(wrapper)).toEqual([heading(page)])
    })

    it('draws a page saved as it was the same as one never saved', async () => {
      const markup = async (sections: Saved) => {
        const { wrapper, parts } = await draw(page, sections)
        await vi.waitFor(() => expect(parts()).toEqual(['main']))
        const html = plainMarkup(wrapper.html())
        wrapper.unmount()
        return html
      }

      const saved = await markup([anchorOf(page)])
      clearNuxtData()
      expect(await markup(null)).toBe(saved)
    })

    it('gives the h1 to a hero above it, but on the page of a record, whose name it is', async () => {
      const { wrapper, parts } = await draw(page, [hero, anchorOf(page)])

      await vi.waitFor(() => expect(parts()).toContain('main'))
      await vi.waitFor(() => expect(wrapper.text()).toContain('Τίτλος του καταστήματος'))
      expect(h1s(wrapper)).toEqual([RECORDS.includes(page) ? heading(page) : 'Τίτλος του καταστήματος'])
    })

    it('is marked on the editor\'s canvas, where a page nobody saved is one too', async () => {
      surface.mockReturnValue('canvas')
      const { wrapper, parts } = await draw(page, null)

      await vi.waitFor(() => expect(parts()).toEqual(['main']))
      const marks = wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)
      expect(marks.map(mark => mark.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))).toEqual([PAGES[page].anchor])
      expect(marks[0]!.find(page === 'blog-post' ? 'h1' : `a[href*="${PAGES[page].link}"]`).exists()).toBe(true)
    })
  })

  it('draws a post with sections above it, inside its text and below it, each in its place', async () => {
    const said = (id: string, words: string) => makeBuilderSection({ id, componentType: 'rich_text', props: { content: `<p>${words}</p>` } })
    const { wrapper } = await draw('blog-post', [said('a', 'Από πάνω'), anchorOf('blog-post'), said('b', 'Από κάτω')], [said('m', 'Ανάμεσα')])

    await vi.waitFor(() => expect(wrapper.text()).toContain('Από κάτω'))
    const at = ['Από πάνω', 'Ο οδηγός', 'Το κείμενο.', 'Ανάμεσα', 'Από κάτω'].map(words => wrapper.text().lastIndexOf(words))
    expect(at.every(place => place >= 0)).toBe(true)
    const order = ['Από πάνω', 'Το κείμενο.', 'Ανάμεσα', 'Δεύτερο.', 'Από κάτω'].map(words => wrapper.text().indexOf(words))
    expect(order).toEqual(order.toSorted((a, b) => a - b))
    const placed = wrapper.findAllComponents({ name: 'PageSectionRenderer' }).map(section => [section.props('section').id, section.props('placement')])
    expect(placed).toEqual([['a', 'top'], ['m', 'below-content'], ['b', 'below-content']])
  })

  it('gives the contents of a post its sections, above, inside its text and below, in their order', async () => {
    const held = (id: string, heading: string, type = 'badge') => makeBuilderSection({ id, componentType: 'free_section', props: { heading, elements: [{ type, part: { nodeId: `${id}-part`, label: 'Ν' } }] } })
    const { wrapper } = await draw('blog-post', [held('top', 'Αρχή', 'page_contents'), held('a', 'Από πάνω'), anchorOf('blog-post'), held('b', 'Από κάτω')], [held('m', 'Ανάμεσα')])

    await vi.waitFor(() => expect(wrapper.findAll('nav[aria-label="Σε αυτή τη σελίδα"] a').map(link => [link.text(), link.attributes('href')]))
      .toEqual([['Από πάνω', '#section-a'], ['Ανάμεσα', '#section-m'], ['Από κάτω', '#section-b']]))
  })
})

describe('the working part of a page', () => {
  it('fails where no page draws it', async () => {
    expect(SavedPage).toBeDefined()
    await expect(mountSuspended(PageDrawing, { route: false })).rejects.toThrow('a page that does not draw it')
  })
})
