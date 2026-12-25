import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, ref } from 'vue'
import { UApp } from '#components'
// The page at the route of these mounts, loaded before a test waits for one.
import '~/components/Builder/Shell.vue'
import BuilderCanvas from '~/components/Builder/Canvas.vue'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The editor's canvas draws a document on the store page that shows it. A
 * template every blog post draws has no page of its own, so the canvas draws
 * it on the store's newest published post, and says so when there is none.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const posts = (...results: { id: number, slug: string }[]) => ({ count: results.length, results })
const mount = (documentKey: string, route = '/_builder') => mountSuspended(defineComponent({
  setup: () => () => h(UApp, null, { default: () => h(BuilderCanvas, { documentKey }) }),
}), { route })

beforeEach(() => {
  clearNuxtData()
})

describe('the canvas of a template every blog post draws', () => {
  it.each(['template:blog-post', 'template:blog-post-middle'])('draws %s on the store\'s newest published post', async (documentKey) => {
    api.routes({ '/api/blog/posts': posts({ id: 41, slug: 'spring-guide' }) })

    const wrapper = await mount(documentKey)
    await flushPromises()

    expect(api.callsTo('/api/blog/posts')[0]!.options.query).toEqual({ paginationType: 'pageNumber', pageSize: 1, ordering: '-publishedAt' })
    expect(wrapper.get('iframe').attributes('src')).toBe(`/blog/post/41/spring-guide?${BUILDER_CANVAS_QUERY}`)
  })

  it('stays open on another post a link of the preview leads to, and goes back to the newest with another kind of page', async () => {
    api.routes({ '/api/blog/posts': posts({ id: 41, slug: 'spring-guide' }) })
    const documentKey = ref('template:blog-post')
    const wrapper = await mountSuspended(defineComponent({
      setup: () => () => h(UApp, null, { default: () => h(BuilderCanvas, { documentKey: documentKey.value }) }),
    }), { route: '/_builder', attachTo: document.body })
    await flushPromises()
    const follow = async (path: string) => {
      const source = wrapper.get<HTMLIFrameElement>('iframe').element.contentWindow
      window.dispatchEvent(new MessageEvent('message', { data: { channel: BUILDER_CANVAS_CHANNEL, type: 'navigate', path }, origin: window.location.origin, source }))
      await flushPromises()
    }
    const src = () => wrapper.get('iframe').attributes('src')

    await follow('/en/blog/post/7/autumn-guide?utm_source=x#comments')
    expect(src()).toBe(`/blog/post/7/autumn-guide?${BUILDER_CANVAS_QUERY}`)
    expect(useRoute().query.doc).toBeUndefined()

    documentKey.value = 'template:blog-post-middle'
    await flushPromises()
    expect(src()).toBe(`/blog/post/7/autumn-guide?${BUILDER_CANVAS_QUERY}`)

    documentKey.value = 'template:home'
    await flushPromises()
    documentKey.value = 'template:blog-post'
    await flushPromises()
    expect(src()).toBe(`/blog/post/41/spring-guide?${BUILDER_CANVAS_QUERY}`)
    wrapper.unmount()
  })

  it('says there is no post to draw it on when the store has published none', async () => {
    api.routes({ '/api/blog/posts': posts() })

    const wrapper = await mount('template:blog-post')
    await flushPromises()

    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(wrapper.text()).toContain('Δεν υπάρχει άρθρο για προεπισκόπηση')
    expect(wrapper.text()).not.toContain('δεν φορτώθηκε')
  })

  it('says the posts did not load when the list cannot be read, and draws the post once a retry reads it', async () => {
    api.routes({ '/api/blog/posts': failWith(503) })

    const wrapper = await mount('template:blog-post')
    await flushPromises()

    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(wrapper.text()).toContain('Το άρθρο για την προεπισκόπηση δεν φορτώθηκε')
    expect(wrapper.text()).not.toContain('Δεν υπάρχει άρθρο για προεπισκόπηση')

    api.routes({ '/api/blog/posts': posts({ id: 41, slug: 'spring-guide' }) })
    await wrapper.findAll('button').find(button => button.text() === 'Δοκιμή ξανά')!.trigger('click')
    await flushPromises()

    expect(wrapper.get('iframe').attributes('src')).toBe(`/blog/post/41/spring-guide?${BUILDER_CANVAS_QUERY}`)
  })
})

describe('the canvas of any other template', () => {
  it('draws it at its own address, asking for no post', async () => {
    api.routes({})

    const wrapper = await mount('template:blog')
    await flushPromises()

    expect(wrapper.get('iframe').attributes('src')).toBe(`/blog?${BUILDER_CANVAS_QUERY}`)
    expect(api.callsTo('/api/blog/posts')).toEqual([])
  })
})

describe('the canvas of the search page', () => {
  const src = async () => {
    const wrapper = await mount('template:search')
    await flushPromises()
    return decodeURIComponent(wrapper.get('iframe').attributes('src')!)
  }

  it('searches for a word of the newest product, loaded once', async () => {
    const { promise, resolve: answer } = Promise.withResolvers<unknown>()
    api.routes({ '/api/products': () => promise })
    const wrapper = await mount('template:search')
    await flushPromises()
    expect(wrapper.find('iframe').exists()).toBe(false)
    expect(wrapper.find('[role=status]').exists()).toBe(true)

    answer({ count: 1, results: [{ id: 3, slug: 'charger', translations: { el: { name: 'Φορτιστής USB-C' } } }] })
    await flushPromises()
    expect(decodeURIComponent(wrapper.get('iframe').attributes('src')!)).toBe(`/search?query=Φορτιστής&${BUILDER_CANVAS_QUERY}`)
  })

  it('searches in the language the page is edited in, not the editor\'s own', async () => {
    setTenant({ defaultLocale: 'el', availableLocales: ['el', 'en'] })
    api.routes({ '/api/products': { count: 1, results: [{ id: 3, slug: 'charger', translations: { el: { name: 'Φορτιστής USB-C' }, en: { name: 'Charger USB-C' } } }] } })
    const wrapper = await mount('template:search', `/_builder?${BUILDER_EDITOR_QUERY.locale}=en`)
    await flushPromises()

    expect(decodeURIComponent(wrapper.get('iframe').attributes('src')!)).toBe(`/en/search?query=Charger&${BUILDER_CANVAS_QUERY}`)
  })

  it('opens without a search in a store with no product, or whose products cannot be read', async () => {
    api.routes({ '/api/products': { count: 0, results: [] } })
    expect(await src()).toBe(`/search?${BUILDER_CANVAS_QUERY}`)

    clearNuxtData()
    api.routes({ '/api/products': failWith(503) })
    expect(await src()).toBe(`/search?${BUILDER_CANVAS_QUERY}`)
  })
})
