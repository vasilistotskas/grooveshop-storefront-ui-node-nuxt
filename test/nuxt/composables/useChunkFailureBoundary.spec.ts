import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, defineAsyncComponent, defineComponent, h, onErrorCaptured, Suspense } from 'vue'
import { renderToString } from 'vue/server-renderer'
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

  it('keeps the section the server rendered when its script fails while the page hydrates', async () => {
    const reachedNuxt = vi.fn()
    const Section = defineComponent({ setup: () => () => h('section', 'the section the server rendered') })
    const page = (loader: () => Promise<typeof Section>) => defineComponent({
      setup() {
        onErrorCaptured((error) => {
          reachedNuxt(error)
          return false
        })
        return () => h(Suspense, null, {
          default: () => h(defineComponent({
            setup() {
              useChunkFailureBoundary()
              return () => h('main', [h('p', 'before'), h(defineAsyncComponent(loader)), h('p', 'after')])
            },
          })),
        })
      },
    })
    const container = document.createElement('div')
    container.innerHTML = await renderToString(createSSRApp(page(() => Promise.resolve(Section))))
    document.body.append(container)

    // Vue's hydration waits on the loader with `load().then(...)` and no
    // catch, so the failure is also an unhandled rejection; in the browser
    // `plugins/error-reporting.client.ts` reports it at `warn`. Held here
    // for this test only, and asserted.
    const runnerListeners = process.rawListeners('unhandledRejection')
    const unhandled = vi.fn()
    process.removeAllListeners('unhandledRejection')
    process.on('unhandledRejection', unhandled)
    const app = createSSRApp(page(() => Promise.reject(chunkFailure())))
    try {
      app.mount(container)
      await flushPromises()
      await vi.waitFor(() => expect(unhandled).toHaveBeenCalledOnce())
    }
    finally {
      process.removeAllListeners('unhandledRejection')
      for (const listener of runnerListeners) process.on('unhandledRejection', listener as NodeJS.UnhandledRejectionListener)
    }

    expect(String(unhandled.mock.calls[0]![0])).toBe(String(chunkFailure()))
    expect(reachedNuxt).not.toHaveBeenCalled()
    expect(container.querySelector('main')?.textContent).toBe('beforethe section the server renderedafter')
    app.unmount()
    container.remove()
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
