import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
// The files the pages are made of, loaded before a test mounts one (`BlogTemplates.spec.ts`).
import '~/components/Storefront/BlogAuthor.vue'
import '~/components/Storefront/BlogCategory.vue'
import '~/components/Storefront/SavedPage.vue'
import '~/components/variants/webside/Storefront/BlogAuthor.vue'
import '~/components/variants/webside/Storefront/BlogCategory.vue'
import { makeBlogAuthor, makeBlogCategoryDetail, makeBlogPost } from '~~/test/fixtures/blog'
import { failWith } from '~~/test/helpers/api'
import { openShareLink } from '~~/test/helpers/shareLink'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/** A share link of a page every blog category, or every author, has draws the store's real page, in each design, on the newest one with posts. */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)
// The surface plugin reads it from the URL the app boots on, which in a
// test is not the share link this spec mounts.
mockNuxtImport('useBuilderSurface', () => () => 'share')
// A test has one document, which the link is opened in (`openShareLink`).
vi.mock('~/middleware/0.share-preview.global', () => ({ default: () => {} }))

const TOKEN = 'share-token-for-tests-0000'
const list = (results: unknown[]) => ({ count: results.length, totalPages: 1, pageSize: 15, page: 1, pageTotalResults: results.length, links: { next: null, previous: null }, results })
const text = { id: 'text', componentType: 'rich_text', props: { content: '<p>Κείμενο του συνδέσμου</p>' }, embeddedVideos: [] }

const PAGES = {
  'blog-category': { list: '/api/blog/categories', record: makeBlogCategoryDetail({ id: 5, slug: 'nea', translations: { el: { name: 'Νέα', description: '' } } }), anchor: 'blog_listing', h1: /^Νέα/, none: 'Δεν υπάρχει κατηγορία Blog για προεπισκόπηση', failed: 'Η κατηγορία για την προεπισκόπηση δεν φορτώθηκε' },
  'blog-author': { list: '/api/blog/authors', record: makeBlogAuthor({ id: 5 }), anchor: 'blog_author', h1: /^Νίκος Συντάκτης 5$/, none: 'Δεν υπάρχει συντάκτης για προεπισκόπηση', failed: 'Ο συντάκτης για την προεπισκόπηση δεν φορτώθηκε' },
} as const

describe.each(Object.keys(PAGES) as (keyof typeof PAGES)[])('a share link of %s', (name) => {
  const { list: address, record, anchor, h1, none, failed } = PAGES[name]
  const link = `/_builder/preview/${TOKEN}/${name}`
  const serve = (records: unknown) => api.routes({
    [`/api/builder/shared/${TOKEN}`]: { pages: { [`template:${name}`]: { sections: [{ id: 'main', componentType: anchor, props: {}, embeddedVideos: [] }, text] } }, navigation: {} },
    [address]: records,
    [`${address}/5`]: record,
    [`${address}/5/posts`]: list([makeBlogPost({ id: 9 })]),
    '/api/*': list([]),
  })
  beforeEach(() => {
    clearNuxtData()
    setTenant()
    setTenantFeatures({})
  })

  it.each(['default', 'webside', 'ekfyseosfyteias'])('draws the newest with its posts and the sections of the link (%s design)', async (schemaName) => {
    setTenant({ schemaName })
    serve(list([record]))

    const wrapper = await openShareLink(link)
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.text()).toContain('Κείμενο του συνδέσμου'), 4000)
    expect(wrapper.findAll('h1').map(heading => heading.text())).toEqual([expect.stringMatching(h1)])
    expect(wrapper.find('a[href*="/blog/post/9/"]').exists()).toBe(true)
  })

  it('says the store has none, or that they could not be read', async () => {
    serve(list([]))
    expect((await openShareLink(link)).text()).toContain(none)

    clearNuxtData()
    serve(failWith(503))
    const wrapper = await openShareLink(link)
    await flushPromises()
    expect(wrapper.text()).toContain(failed)
  })
})
