import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { defineComponent, effectScope, h } from 'vue'
import { navigationTargetOf } from '~/utils/clientErrors'
import { refuseSessionStorage } from '~~/test/helpers/sessionStorage'

const { reload, left } = vi.hoisted(() => ({
  reload: vi.fn(),
  /** The page a link was pressed on, which the app shows until the next one stands. Without it: the router's own. */
  left: { route: undefined as { fullPath: string } | undefined },
}))
mockNuxtImport('reloadNuxtApp', () => reload)
mockNuxtImport('useRoute', () => () => left.route ?? useNuxtApp()._route)

/**
 * The page that loads again after a script that could not be downloaded, as
 * the plugin the test app registered at boot decides it. That a browser keeps
 * its page through a failed start is `test/browser/failedChunk.spec.ts`'s.
 */
/** Loads the address in the browser as it is. */
const AS_IT_IS = { force: true }

const at = (fullPath: string) => ({ fullPath, matched: [{ path: fullPath }] })

/** A part of the page, as Vue draws one: here a field in an element of `tag`, or what it is `around`. */
const drawPart = (tag: string, around?: string) => mount(
  defineComponent({ setup: (_, { slots }) => () => h(tag, slots.default?.() ?? [h('input')]) }),
  { attachTo: document.body, slots: around === undefined ? {} : { default: around } },
)

describe('chunk-reload plugin', () => {
  const failed = () => useNuxtApp().callHook('app:chunkError', { error: new Error('Failed to fetch dynamically imported module') })
  const lose = (part: ReturnType<typeof drawPart>) => useNuxtApp().callHook('page:part-lost', part.vm)
  /** The address is that of the page at `path`, and that page stands. */
  const arrive = async (path: string) => {
    window.history.replaceState(null, '', path)
    await useNuxtApp().callHook('page:finish')
  }

  beforeEach(() => {
    sessionStorage.clear()
    window.history.replaceState(null, '', '/blog?page=2#posts')
    useLostPart().value = false
    left.route = undefined
  })

  it('loads the address in the browser again while nothing is navigating', async () => {
    await failed()

    expect(reload).toHaveBeenCalledExactlyOnceWith(AS_IT_IS)
  })

  it('loads the address in the browser again while the first navigation heads for it', async () => {
    const to = at('/blog?page=2#posts')
    navigationTargetOf(useNuxtApp()).start(to)
    await failed()
    navigationTargetOf(useNuxtApp()).settle(to)

    expect(reload).toHaveBeenCalledExactlyOnceWith(AS_IT_IS)
  })

  it('loads the page a navigation heads for', async () => {
    const to = at('/products?sort=price')
    navigationTargetOf(useNuxtApp()).start(to)
    await failed()
    navigationTargetOf(useNuxtApp()).settle(to)

    expect(reload).toHaveBeenCalledExactlyOnceWith({ path: '/products?sort=price', force: true })
  })

  it.each([['', () => {}], [' in a browser that keeps nothing', refuseSessionStorage]])('opens the page a link leads to every time one of its scripts is lost%s, before the address is that page\'s and after', async (_browser, prepare) => {
    prepare()
    const to = at('/products?sort=price')
    navigationTargetOf(useNuxtApp()).start(to)
    await failed()
    await failed()
    navigationTargetOf(useNuxtApp()).settle(to)
    expect([reload.mock.calls, useLostPart().value]).toEqual([[[{ path: '/products?sort=price', force: true }], [{ path: '/products?sort=price', force: true }]], false])

    reload.mockClear()
    // The address is that page's, and the one they left is shown until the scripts are there.
    left.route = at('/blog')
    window.history.replaceState(null, '', useRouter().currentRoute.value.fullPath)
    await failed()
    await failed()
    expect([reload.mock.calls, useLostPart().value]).toEqual([[[AS_IT_IS], [AS_IT_IS]], false])
  })

  it('loads the page the visitor is still on after a navigation that threw', async () => {
    const router = useRouter()
    const stop = router.beforeEach(() => {
      throw new Error('the guard threw')
    })
    await expect(router.push('/contact')).rejects.toThrow('the guard threw')
    stop()
    await failed()

    expect(reload).toHaveBeenCalledExactlyOnceWith(AS_IT_IS)
  })

  describe('offline', () => {
    beforeEach(() => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    })

    it('keeps the page it shows, and loads it again once the connection is back', async () => {
      await failed()
      expect([reload.mock.calls, useLostPart().value]).toEqual([[], false])

      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
      window.dispatchEvent(new Event('online'))
      window.dispatchEvent(new Event('online'))
      expect([reload.mock.calls, useLostPart().value]).toEqual([[[AS_IT_IS]], false])
    })

    it('still loads the page a navigation heads for', async () => {
      const to = at('/products')
      navigationTargetOf(useNuxtApp()).start(to)
      await failed()
      navigationTargetOf(useNuxtApp()).settle(to)

      expect(reload).toHaveBeenCalledExactlyOnceWith({ path: '/products', force: true })
    })

    const comeBack = () => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
      window.dispatchEvent(new Event('online'))
      return [reload.mock.calls, useLostPart().value]
    }

    it('leaves the page they went on to alone once the connection is back: it lost nothing', async () => {
      await failed()
      await arrive('/contact')
      expect(comeBack()).toEqual([[], false])
    })

    it('still decides on the next page of a part that went there with them', async () => {
      const header = drawPart('nav')
      await failed()
      await lose(header)
      await arrive('/contact')
      expect(comeBack()).toEqual([[[AS_IT_IS]], false])
      header.unmount()
    })
  })

  it('says that a part is missing when the page was loaded again for it already, or cannot be, and not when it is now', async () => {
    await failed()
    expect([reload.mock.calls.length, useLostPart().value]).toEqual([1, false])
    await failed()
    expect([reload.mock.calls.length, useLostPart().value]).toEqual([1, true])

    useLostPart().value = false
    sessionStorage.clear()
    refuseSessionStorage()
    await failed()
    expect([reload.mock.calls.length, useLostPart().value]).toEqual([1, true])
  })

  it('says so until the visitor is on another page, but of a part that went there with them', async () => {
    const tell = async (part?: ReturnType<typeof drawPart>) => {
      await failed()
      if (part) await lose(part)
      await failed()
    }
    await tell()
    await arrive('/blog?page=3')
    expect(useLostPart().value).toBe(true)
    await arrive('/contact')
    expect(useLostPart().value).toBe(false)

    const header = drawPart('nav')
    await tell(header)
    await arrive('/products')
    expect(useLostPart().value).toBe(true)
    header.unmount()
    await arrive('/offers')
    expect(useLostPart().value).toBe(false)
  })

  it('says so no more once the last page\'s layout is gone, which is after the next page is there', async () => {
    const layout = drawPart('main')
    await failed()
    await lose(layout)
    await failed()
    await arrive('/contact')
    expect(useLostPart().value).toBe(true)
    layout.unmount()
    await nextTick()
    expect(useLostPart().value).toBe(false)
  })

  it('opens the next page as a document when it would stand in a part that is lost, and only then', async () => {
    const router = useRouter()
    const from = router.currentRoute.value.fullPath
    for (const [part, opened] of [[drawPart('section'), []], [drawPart('main', 'the page'), [[{ path: '/contact', force: true }]]]] as const) {
      await failed()
      await lose(part)
      reload.mockClear()
      await router.push('/contact')
      expect(reload.mock.calls).toEqual(opened)
      part.unmount()
      await router.push(from)
    }
  })

  it('loads the page again when a newer build is out', async () => {
    await useNuxtApp().callHook('app:manifest:update', undefined)

    expect(reload).toHaveBeenCalledExactlyOnceWith()
  })

  describe('a page with something under way on it, which nobody typed in', () => {
    const scope = effectScope()
    const underWay = ref(true)
    beforeEach(() => {
      underWay.value = true
      scope.run(() => usePageHold().holdWhile(() => underWay.value))
    })
    afterAll(() => scope.stop())

    it('stays, offline or not, and says that a part is missing', async () => {
      const offline = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      await failed()
      offline.mockReturnValue(true)
      window.dispatchEvent(new Event('online'))
      expect([reload.mock.calls, useLostPart().value]).toEqual([[], true])
    })

    it('loads again for what is lost once that ended', async () => {
      underWay.value = false
      await failed()
      expect(reload).toHaveBeenCalledExactlyOnceWith(AS_IT_IS)
    })

    it('stays when a newer build is out', async () => {
      await useNuxtApp().callHook('app:manifest:update', undefined)
      expect(reload).not.toHaveBeenCalled()
    })
  })

  describe('a page somebody has typed in', () => {
    let form: ReturnType<typeof drawPart>
    beforeEach(async () => {
      form = drawPart('form')
      await form.get('input').trigger('input')
    })
    afterEach(() => {
      form.unmount()
    })

    it('stays once it is live, and says that a part is missing', async () => {
      await failed()

      expect([reload.mock.calls, useLostPart().value]).toEqual([[], true])
    })

    it('loads again once the connection is back when the form they typed in is what was lost, and stays when it is not', async () => {
      const offline = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
      const back = () => {
        offline.mockReturnValue(true)
        window.dispatchEvent(new Event('online'))
        return [reload.mock.calls, useLostPart().value]
      }
      await failed()
      expect(back()).toEqual([[], true])

      useLostPart().value = false
      offline.mockReturnValue(false)
      await failed()
      await lose(form)
      expect(back()).toEqual([[[AS_IT_IS]], false])
    })

    it('still loads the page they go on to, and is one they typed in no more there', async () => {
      const to = at('/products')
      navigationTargetOf(useNuxtApp()).start(to)
      await failed()
      navigationTargetOf(useNuxtApp()).settle(to)
      expect(reload).toHaveBeenCalledExactlyOnceWith({ path: '/products', force: true })

      window.history.replaceState(null, '', '/offers')
      await failed()
      expect(reload).toHaveBeenCalledTimes(2)
    })
  })
})
