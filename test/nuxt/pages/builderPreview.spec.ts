import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import SharePreviewPage from '~/pages/_builder-preview/[token].vue'
import pageSource from '~/pages/_builder-preview/[token].vue?raw'
import { failWith } from '~~/test/helpers/api'
import { componentTexts } from '~~/test/helpers/componentTexts'

/**
 * A share link opened: the page of the link is drawn by the body the store
 * serves that page with, from the answer of `/api/builder/shared/<token>`,
 * which goes where the editor's canvas puts its own (`useBuilderCanvasPreview`).
 * An expired link says so, in words, instead of a blank page.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const resolved = vi.hoisted(() => ({ keys: [] as string[] }))
mockNuxtImport('resolvePage', () => (key: string) => {
  resolved.keys.push(key)
  return defineComponent({
    props: { pageType: { type: String, default: '' }, slug: { type: String, default: '' }, postId: { type: Number, default: 0 } },
    setup: props => () => h('div', { 'data-body': key, 'data-page-type': props.pageType, 'data-slug': props.slug, 'data-post-id': props.postId }),
  })
})

const TOKEN = 'share-token-for-tests-0000'
const PREVIEW = { pages: { 'page:about': { sections: [] } }, navigation: {} }

const mount = (query: string) => mountSuspended(SharePreviewPage, { route: `/_builder/preview/${TOKEN}${query}` })

beforeEach(async () => {
  resolved.keys = []
  clearNuxtData()
  // The link is read on the way to its page: a test that starts on it would read nothing.
  await useRouter().push('/')
})

describe('a share link opened', () => {
  it('asks for the page the link names, with its token, and says it is a preview', async () => {
    api.routes({ [`/api/builder/shared/${TOKEN}`]: PREVIEW })

    const wrapper = await mount('?page=about')
    await flushPromises()

    const call = api.callsTo(`/api/builder/shared/${TOKEN}`)[0]!
    expect(call.options.query).toEqual({ page: 'about' })
    expect(wrapper.text()).toContain('Κοινή προεπισκόπηση')
    expect(useBuilderCanvasPreview().value).toEqual(PREVIEW)
  })

  it.each([
    ['drawn', PREVIEW],
    ['refused', failWith(404, { code: 'preview_link_expired' })],
    ['not answered', failWith(503)],
  ])('asks for a link once, %s', async (_case, answer) => {
    api.routes({ [`/api/builder/shared/${TOKEN}`]: answer })

    await mount('?page=about')
    await flushPromises()

    expect(api.callsTo(`/api/builder/shared/${TOKEN}`)).toHaveLength(1)
  })

  it.each([
    ['of the page', { ...PREVIEW, pages: { 'page:about': { sections: [], readFailed: true } } }, true],
    ['around the header or the footer', { ...PREVIEW, navigation: { readFailed: true } }, true],
    ['anywhere: none', PREVIEW, false],
  ])('says beside the page that a section could not be read, %s', async (_case, preview, said) => {
    api.routes({ [`/api/builder/shared/${TOKEN}`]: preview })

    const wrapper = await mount('?page=about')
    await flushPromises()

    expect(wrapper.text().includes(componentTexts(pageSource, '[token].vue').t('readFailed.title'))).toBe(said)
    expect(wrapper.find('[data-body]').exists()).toBe(true)
  })

  it.each([
    ['?page=search&query=USB-C', '/search', { query: 'USB-C' }],
    ['/search?query=USB-C&page=2', '/search', { query: 'USB-C', page: '2' }],
    ['', '/home', {}],
  ])('keeps the page of the link in its path, clear of the page\'s own query (%j)', async (link, path, query) => {
    api.routes({ [`/api/builder/shared/${TOKEN}`]: PREVIEW })

    await mount(link)
    await flushPromises()

    const route = useRoute()
    expect([route.path, route.query]).toEqual([`/_builder/preview/${TOKEN}${path}`, query])
    expect(api.callsTo(`/api/builder/shared/${TOKEN}`)[0]!.options.query).toEqual({ page: path.slice(1) })
  })

  it.each([
    ['about', { key: 'brand-page', pageType: 'about', slug: '' }],
    ['summer-sale', { key: 'custom-page', pageType: '', slug: 'summer-sale' }],
  ])('draws the page %s with the body the store serves it with', async (page, body) => {
    api.routes({ [`/api/builder/shared/${TOKEN}`]: PREVIEW })

    const wrapper = await mount(`?page=${page}`)
    await flushPromises()

    const drawn = wrapper.find('[data-body]')
    expect(drawn.attributes('data-body')).toBe(body.key)
    expect(drawn.attributes('data-page-type')).toBe(body.pageType)
    expect(drawn.attributes('data-slug')).toBe(body.slug)
  })

  describe('a template every blog post draws', () => {
    const NEWEST = { id: 41, slug: 'spring-guide' }
    const posts = (...results: { id: number, slug: string }[]) => ({ count: results.length, results })

    it.each(['blog-post', 'blog-post-middle'])('draws %s with the store\'s post body, on its newest published post', async (page) => {
      api.routes({ [`/api/builder/shared/${TOKEN}`]: PREVIEW, '/api/blog/posts': posts(NEWEST) })

      const wrapper = await mount(`?page=${page}`)
      await flushPromises()

      expect(api.callsTo('/api/blog/posts')[0]!.options.query).toEqual({ paginationType: 'pageNumber', pageSize: 1, ordering: '-publishedAt' })
      const drawn = wrapper.find('[data-body]')
      expect(drawn.attributes('data-body')).toBe('blog-post')
      expect(drawn.attributes('data-post-id')).toBe('41')
    })

    it('says there is no post to draw it on, and draws no body, for a store without a published post', async () => {
      api.routes({ [`/api/builder/shared/${TOKEN}`]: PREVIEW, '/api/blog/posts': posts() })

      const wrapper = await mount('?page=blog-post')
      await flushPromises()

      expect(wrapper.text()).toContain('Δεν υπάρχει άρθρο για προεπισκόπηση')
      expect(wrapper.text()).not.toContain('δεν φορτώθηκε')
      expect(wrapper.find('[data-body]').exists()).toBe(false)
    })

    it('says the posts did not load when the list cannot be read, and draws the post once a retry reads it', async () => {
      api.routes({ [`/api/builder/shared/${TOKEN}`]: PREVIEW, '/api/blog/posts': failWith(503) })

      const wrapper = await mount('?page=blog-post')
      await flushPromises()

      expect(wrapper.text()).toContain('Το άρθρο για την προεπισκόπηση δεν φορτώθηκε')
      expect(wrapper.text()).not.toContain('Δεν υπάρχει άρθρο για προεπισκόπηση')
      expect(wrapper.find('[data-body]').exists()).toBe(false)

      api.routes({ [`/api/builder/shared/${TOKEN}`]: PREVIEW, '/api/blog/posts': posts(NEWEST) })
      await wrapper.findAll('button').find(button => button.text() === 'Δοκιμή ξανά')!.trigger('click')
      await flushPromises()

      expect(wrapper.get('[data-body]').attributes('data-post-id')).toBe('41')
    })

    it('says it is loading, not that there is no post, while a retry is on its way', async () => {
      api.routes({ [`/api/builder/shared/${TOKEN}`]: PREVIEW, '/api/blog/posts': failWith(503) })
      const wrapper = await mount('?page=blog-post')
      await flushPromises()

      let answer!: (value: unknown) => void
      api.routes({ [`/api/builder/shared/${TOKEN}`]: PREVIEW, '/api/blog/posts': () => new Promise((resolve) => {
        answer = resolve
      }) })
      await wrapper.findAll('button').find(button => button.text() === 'Δοκιμή ξανά')!.trigger('click')
      await flushPromises()

      expect(wrapper.get('[role="status"]').text()).toBe('Φορτώνεται το άρθρο της προεπισκόπησης…')
      expect(wrapper.text()).not.toContain('Δεν υπάρχει άρθρο για προεπισκόπηση')
      expect(wrapper.text()).not.toContain('δεν φορτώθηκε')
      expect(wrapper.find('[data-body]').exists()).toBe(false)

      answer(posts(NEWEST))
      await flushPromises()

      expect(wrapper.get('[data-body]').attributes('data-post-id')).toBe('41')
    })

    it('asks for no post for any other page', async () => {
      api.routes({ [`/api/builder/shared/${TOKEN}`]: PREVIEW })

      await mount('?page=blog')
      await flushPromises()

      expect(api.callsTo('/api/blog/posts')).toEqual([])
    })
  })

  it('says the link is no longer valid, and draws no page, when Django has none to show', async () => {
    api.routes({ [`/api/builder/shared/${TOKEN}`]: failWith(404, { code: 'preview_link_expired' }) })

    const wrapper = await mount('?page=home')
    await flushPromises()

    expect(wrapper.text()).toContain('Ο σύνδεσμος δεν ισχύει πια')
    expect(wrapper.find('[data-body]').exists()).toBe(false)
    expect(useBuilderCanvasPreview().value).toBeNull()
  })

  it('says the link is no longer valid for a link whose token has a shape no link has, not that the store is unavailable', async () => {
    api.routes({ [`/api/builder/shared/${TOKEN}`]: failWith(400, { message: 'Validation failed' }) })

    const wrapper = await mount('?page=home')
    await flushPromises()

    expect(wrapper.text()).toContain('Ο σύνδεσμος δεν ισχύει πια')
    expect(wrapper.find('[data-body]').exists()).toBe(false)
  })

  it.each([503, 422])('says the preview is unavailable, not that the link is invalid, for a %s', async (status) => {
    api.routes({ [`/api/builder/shared/${TOKEN}`]: failWith(status, {}) })

    const wrapper = await mount('?page=home')
    await flushPromises()

    expect(wrapper.text()).toContain('Η προεπισκόπηση δεν φορτώθηκε')
    expect(wrapper.text()).not.toContain('Ο σύνδεσμος δεν ισχύει πια')
    expect(wrapper.find('[data-body]').exists()).toBe(false)
  })

  it.each(['..%2F..%2Fcart', 'a%2Fb', '..%2Fx'])('keeps the token %s inside /api/builder/shared/ when it asks for the link', async (encoded) => {
    api.routes({ '/api/builder/shared/*': PREVIEW })

    await mountSuspended(SharePreviewPage, { route: `/_builder/preview/${encoded}?page=home` })
    await flushPromises()

    const requested = api.mock.calls.map(([request]) => String(request).split('?')[0]!)
    // One path segment: the slash and the dots of the token are escaped, so the request cannot leave the route.
    expect(requested).toContain(`/api/builder/shared/${encoded}`)
    for (const path of requested.filter(path => path.startsWith('/api/builder/shared/'))) {
      expect(path.slice('/api/builder/shared/'.length)).not.toContain('/')
    }
  })
})
