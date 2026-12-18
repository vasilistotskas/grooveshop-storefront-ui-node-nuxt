import { describe, expect, it, vi } from 'vitest'
import { defineAsyncComponent, defineComponent, h, onErrorCaptured } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import appSource from '~/app.vue?raw'

// What Chrome says when a lazily loaded part's script cannot be downloaded.
const chunkFailure = () => new TypeError('Failed to fetch dynamically imported module: https://store.test/_nuxt/Section.js')

/**
 * `App` stands for `app.vue`, and `NuxtRoot` for Nuxt's root component
 * above it, whose `onErrorCaptured` calls `vue:error` and hands the
 * error on to the error page: what reaches `reachedNuxt` is what Nuxt sees.
 */
function mountUnder(child: ReturnType<typeof defineComponent>) {
  const reachedNuxt = vi.fn()
  const App = defineComponent({
    setup() {
      useChunkFailureBoundary()
      return () => h('main', [h('p', 'before'), h(child), h('p', 'after')])
    },
  })
  const NuxtRoot = defineComponent({
    setup() {
      onErrorCaptured((error) => {
        reachedNuxt(error)
        return false
      })
      return () => h(App)
    },
  })
  const wrapper = mount(NuxtRoot)
  return { wrapper, reachedNuxt }
}

describe('useChunkFailureBoundary', () => {
  it('stops a part whose script could not be downloaded from reaching Nuxt, and keeps the rest of the page', async () => {
    const Section = defineAsyncComponent(() => Promise.reject(chunkFailure()))
    const { wrapper, reachedNuxt } = mountUnder(Section)
    await flushPromises()

    expect(reachedNuxt).not.toHaveBeenCalled()
    expect(wrapper.findAll('p').map(p => p.text())).toEqual(['before', 'after'])
  })

  it('lets every other error reach Nuxt, so a fault in our code still shows the error page', async () => {
    const fault = new Error('a bug in a section')
    const Section = defineComponent({
      setup() {
        throw fault
      },
    })
    const { reachedNuxt } = mountUnder(Section)
    await flushPromises()

    expect(reachedNuxt).toHaveBeenCalledOnce()
    expect(reachedNuxt.mock.calls[0]![0]).toBe(fault)
  })

  it('is mounted at the root of the app, above every layout, page and section', () => {
    expect(appSource).toMatch(/^useChunkFailureBoundary\(\)$/m)
  })
})
