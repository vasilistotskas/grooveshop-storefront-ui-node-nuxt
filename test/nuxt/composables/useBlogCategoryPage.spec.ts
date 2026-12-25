import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { BlogCategoryDetail, BlogPost } from '~~/shared/openapi/types.gen'
import { makeBlogCategoryDetail, makeBlogPost } from '~~/test/fixtures/blog'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * What a blog category page decides once for every design: the head (the
 * store's own SEO title and description over the name and the
 * description), the store's own texts above and below the posts, and the
 * structured data (a CollectionPage, the page's posts as an ItemList, the
 * questions in those texts).
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const ORIGIN = 'https://shop.example'
mockNuxtImport('useSiteConfig', () => () => ({ url: ORIGIN, name: 'Shop', description: '' }))

// The page's address in the language it is drawn in: a path that is not the
// category's own address is redirected to it (`useDocumentLocales`).
const state = vi.hoisted(() => ({ query: {} as Record<string, string>, path: '/blog/category/4/odigoi' }))
mockNuxtImport('useRoute', () => () => ({ name: 'blog-category-id-slug___el', params: { id: '4', slug: 'odigoi' }, query: state.query, path: state.path, fullPath: state.path, hash: '', meta: {}, matched: [] }))
const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))
mockNuxtImport('navigateTo', () => navigate)

// What the page hands the head and the schema.org module.
const { seo, schema, faq } = vi.hoisted(() => ({
  seo: { value: {} as Record<string, any> },
  schema: { nodes: [] as Array<Record<string, any>> },
  faq: { html: [] as Array<string | null | undefined> },
}))
mockNuxtImport('useSeoMeta', () => (input: Record<string, unknown>) => {
  seo.value = input
})
mockNuxtImport('useSchemaOrg', () => (nodes: Array<Record<string, any>>) => {
  schema.nodes.push(...nodes)
})
mockNuxtImport('defineItemList', () => (input: unknown) => ({ itemList: input }))
mockNuxtImport('defineWebPage', () => (input: unknown) => ({ webPage: input }))
mockNuxtImport('useFaqSchema', () => (html: string | null | undefined) => {
  faq.html.push(html)
})

const NAME = 'Οδηγοί αγοράς'

function category(texts: Record<string, string> = {}): BlogCategoryDetail {
  return makeBlogCategoryDetail({ id: 4, slug: 'odigoi', translations: { el: { name: NAME, description: 'Όλοι οι οδηγοί.', ...texts } } })
}

const POSTS = [
  makeBlogPost({ id: 7, slug: 'proto', category: 4, translations: { el: { title: 'Πρώτο', subtitle: '' } } }),
  makeBlogPost({ id: 8, slug: 'deftero', category: 4, translations: { el: { title: 'Δεύτερο', subtitle: '' } } }),
]

const envelope = (results: BlogPost[]) => ({
  count: results.length,
  totalPages: 1,
  pageSize: 15,
  page: 1,
  pageTotalResults: results.length,
  links: { next: null, previous: null },
  results,
})

function serve(detail: BlogCategoryDetail, posts: BlogPost[] = POSTS) {
  api.routes({
    '/api/blog/categories/4': () => detail,
    '/api/blog/categories/4/posts': () => envelope(posts),
  })
}

type Page = Awaited<ReturnType<typeof useBlogCategoryPage>>

async function mountPage(): Promise<Page> {
  let page: Page | undefined
  const Harness = defineComponent({
    async setup() {
      page = await useBlogCategoryPage({ categoryId: '4', documentTitle: name => `${name}: articles` })
      return () => h('div')
    },
  })
  await mountSuspended(Harness, { route: false })
  await flushPromises()
  return page!
}

const itemList = () => schema.nodes.find(node => node.itemList)!.itemList.value

describe('useBlogCategoryPage', () => {
  beforeEach(async () => {
    // The locale itself, not `setLocale`: that navigates the real router to
    // the page in the other language, whose route gates then run.
    useNuxtApp().$i18n.locale.value = 'el'
    state.query = {}
    state.path = '/blog/category/4/odigoi'
    seo.value = {}
    schema.nodes = []
    faq.html = []
    clearNuxtData(['blogCategory4', 'blogCategoryPosts4'])
    setTenant({ availableLocales: ['el', 'en'] })
    serve(category())
  })

  it('titles the document with the store\'s own SEO title when it wrote one', async () => {
    serve(category({ seoTitle: 'Οδηγοί αγοράς για κάθε συσκευή' }))

    await mountPage()

    expect(seo.value.title()).toBe('Οδηγοί αγοράς για κάθε συσκευή')
  })

  it('titles the document from the name when the category has no SEO title', async () => {
    await mountPage()

    expect(seo.value.title()).toBe(`${NAME}: articles`)
  })

  it('describes the page with the store\'s own SEO description over the category\'s description', async () => {
    serve(category({ seoDescription: 'Ό,τι χρειάζεστε πριν αγοράσετε.' }))

    await mountPage()

    expect([seo.value.description(), seo.value.ogDescription()]).toEqual(['Ό,τι χρειάζεστε πριν αγοράσετε.', 'Ό,τι χρειάζεστε πριν αγοράσετε.'])
  })

  it('describes the page with the category\'s description when it has no SEO description, and with nothing when neither is set', async () => {
    await mountPage()

    expect(seo.value.description()).toBe('Όλοι οι οδηγοί.')

    clearNuxtData(['blogCategory4', 'blogCategoryPosts4'])
    serve(category({ description: '' }))
    await mountPage()

    expect(seo.value.description()).toBeUndefined()
  })

  it('plays the videos of those texts that are not Made For Kids, by the category\'s own list', async () => {
    const frame = '<p><iframe src="https://www.youtube.com/embed/AAAAAAAAAAA"></iframe></p>'
    serve({
      ...category({ introText: frame, footerText: frame }),
      embeddedVideos: [{ videoId: 'AAAAAAAAAAA', madeForKids: false }],
    })

    const page = await mountPage()

    expect([page.categoryIntro.value, page.categoryFooter.value].map(text => text.includes('data-embed-src'))).toEqual([true, true])
    // The line under a video is drawn, and is no part of the store's questions.
    expect(faq.html).toEqual([`${frame}${frame}`])
  })

  it('gives the store\'s intro and footer texts as sanitised rich text', async () => {
    serve(category({
      introText: '<p>Αρχή <strong>εδώ</strong></p><script>alert(1)</script>',
      footerText: '<h2>Τέλος</h2>',
    }))

    const page = await mountPage()

    expect(page.categoryIntro.value).toBe('<p>Αρχή <strong>εδώ</strong></p>')
    expect(page.categoryFooter.value).toBe('<h2>Τέλος</h2>')
  })

  it('gives no text for an intro or footer the store emptied or never wrote', async () => {
    serve(category({ introText: '<p></p>' }))

    const page = await mountPage()

    expect([page.categoryIntro.value, page.categoryFooter.value]).toEqual(['', ''])
  })

  it('reads the questions of the intro and the footer for the FAQ markup', async () => {
    serve(category({ introText: '<p>Α</p>', footerText: '<p>Β</p>' }))

    await mountPage()

    expect(faq.html).toEqual(['<p>Α</p><p>Β</p>'])
  })

  // A 404 is taken for a page that is gone, and the store's redirect for its
  // address would answer it: a Django that fails is no such page.
  it.each([[503, 503], [500, 503], [404, 404]])('answers a category read that fails with %s as %s', async (upstream, status) => {
    api.routes({ '/api/blog/categories/4': failWith(upstream) })
    let thrown: unknown
    const Harness = defineComponent({
      async setup() {
        thrown = await useBlogCategoryPage({ categoryId: '4', documentTitle: name => name }).catch((error: unknown) => error)
        return () => h('div')
      },
    })

    await mountSuspended(Harness, { route: false })

    expect(thrown).toMatchObject({ statusCode: status })
  })

  it('marks the page up as a collection of the posts on it, each at its address', async () => {
    await mountPage()

    expect(schema.nodes.find(node => node.webPage)!.webPage).toEqual({ '@type': 'CollectionPage' })
    expect(itemList()).toEqual({
      name: NAME,
      itemListElement: [
        { '@type': 'ListItem', 'position': 1, 'url': `${ORIGIN}/blog/post/7/proto`, 'name': 'Πρώτο' },
        { '@type': 'ListItem', 'position': 2, 'url': `${ORIGIN}/blog/post/8/deftero`, 'name': 'Δεύτερο' },
      ],
    })
  })

  it('numbers the posts of a later page on from the earlier pages', async () => {
    state.query = { page: '2' }

    await mountPage()

    expect(itemList().itemListElement.map((item: { position: number }) => item.position)).toEqual([16, 17])
  })

  it('links each post in the page\'s language', async () => {
    useNuxtApp().$i18n.locale.value = 'en'
    state.path = '/en/blog/category/4/odigoi'

    await mountPage()

    // Drawn at its own address, the page redirects nowhere.
    expect(navigate).not.toHaveBeenCalled()

    expect(itemList().itemListElement.map((item: { url: string }) => item.url)).toEqual([
      `${ORIGIN}/en/blog/post/7/proto`,
      `${ORIGIN}/en/blog/post/8/deftero`,
    ])
  })
})
