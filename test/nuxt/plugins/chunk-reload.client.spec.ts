import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { ComponentPublicInstance } from 'vue'
import { navigationTargetOf } from '~/utils/clientErrors'

const { reload } = vi.hoisted(() => ({ reload: vi.fn() }))
mockNuxtImport('reloadNuxtApp', () => reload)

/**
 * The page that loads again after a script that could not be downloaded, as
 * the plugin the test app registered at boot decides it. That a browser keeps
 * its page through a failed start is `test/browser/failedChunk.spec.ts`'s.
 */
/** Loads the address in the browser as it is. */
const AS_IT_IS = { path: undefined, force: true }

const at = (fullPath: string) => ({ fullPath, matched: [{ path: fullPath }] })

describe('chunk-reload plugin', () => {
  const failed = () => useNuxtApp().callHook('app:chunkError', { error: new Error('Failed to fetch dynamically imported module') })

  beforeEach(() => {
    window.history.replaceState(null, '', '/blog?page=2#posts')
    useLostPart().value = false
  })
  afterEach(() => {
    sessionStorage.clear()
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
  })

  it('says that a part is missing when the page was loaded again for it already, or cannot be, and not when it is now', async () => {
    await failed()
    expect([reload.mock.calls.length, useLostPart().value]).toEqual([1, false])
    await failed()
    expect([reload.mock.calls.length, useLostPart().value]).toEqual([1, true])

    useLostPart().value = false
    sessionStorage.clear()
    vi.stubGlobal('sessionStorage', {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('refused', 'SecurityError')
      },
    })
    await failed()
    expect([reload.mock.calls.length, useLostPart().value]).toEqual([1, true])
    vi.unstubAllGlobals()
  })

  it('says so until the visitor is on another page, but of a part that went there with them', async () => {
    const nuxtApp = useNuxtApp()
    const partOfHeader = document.body.appendChild(document.createElement('nav'))
    const goTo = async (path: string) => {
      window.history.replaceState(null, '', path)
      await nuxtApp.callHook('page:finish')
      return useLostPart().value
    }
    const lose = async (part?: Element) => {
      if (part) await nuxtApp.callHook('page:part-lost', { $el: part } as unknown as ComponentPublicInstance)
      await failed()
      await failed()
    }
    await lose(document.createElement('section'))
    expect([await goTo('/blog?page=3'), await goTo('/contact')]).toEqual([true, false])

    await lose(partOfHeader)
    expect(await goTo('/products')).toBe(true)
    partOfHeader.remove()
    expect(await goTo('/offers')).toBe(false)
  })

  it('loads the page again when a newer build is out', async () => {
    await useNuxtApp().callHook('app:manifest:update', undefined)

    expect(reload).toHaveBeenCalledExactlyOnceWith()
  })

  describe('a page somebody has typed in', () => {
    const form = document.createElement('form')
    beforeEach(() => {
      const field = form.appendChild(document.createElement('input'))
      document.body.append(form)
      field.dispatchEvent(new Event('input', { bubbles: true }))
    })
    afterEach(() => {
      form.replaceChildren()
      form.remove()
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
      await useNuxtApp().callHook('page:part-lost', { $el: form } as unknown as ComponentPublicInstance)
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
