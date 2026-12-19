import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import BuilderCanvas from '~/components/Builder/Canvas.vue'
import { failWith } from '~~/test/helpers/api'

/**
 * The editor's canvas draws a document on the store page that shows it. A
 * template every blog post draws has no page of its own, so the canvas draws
 * it on the store's newest published post, and says so when there is none.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const posts = (...results: { id: number, slug: string }[]) => ({ count: results.length, results })
const mount = (documentKey: string) => mountSuspended(defineComponent({
  setup: () => () => h(UApp, null, { default: () => h(BuilderCanvas, { documentKey }) }),
}), { route: '/_builder' })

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
