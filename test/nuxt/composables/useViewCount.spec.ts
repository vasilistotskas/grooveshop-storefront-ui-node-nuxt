import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'

/**
 * A view is a shopper's: the editor's canvas and a share link draw a real
 * post or product (a blog-post template is previewed on the newest post), and
 * count no view of it.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const surface = vi.hoisted(() => ({ current: null as BuilderSurface | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.current)

/** Track one view of `entity` from a component's setup, where the surface is read. */
async function track(entity: 'product' | 'blog', id: number) {
  await mountSuspended(defineComponent({
    setup() {
      useViewCount().trackView(entity, id)
      return () => h('div')
    },
  }), { route: false })
  await flushPromises()
}

beforeEach(() => {
  surface.current = null
})

describe('useViewCount', () => {
  it.each([
    ['product', '/api/products/12/update-view-count'],
    ['blog', '/api/blog/posts/12/update-view-count'],
  ] as const)('counts one view of a %s a shopper opens', async (entity, url) => {
    await track(entity, 12)

    expect(api.callsTo(url)).toEqual([{ url, options: { method: 'POST' } }])
  })

  it.each(['editor', 'share', 'canvas'] as const)('counts no view on the builder\'s %s surface', async (builderSurface) => {
    surface.current = builderSurface

    await track('blog', 12)

    expect(api.callsTo('/api/blog/posts/12/update-view-count')).toEqual([])
  })
})
