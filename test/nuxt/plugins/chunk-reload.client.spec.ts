import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { navigationTargetOf } from '~/utils/clientErrors'

const { reload } = vi.hoisted(() => ({ reload: vi.fn() }))
mockNuxtImport('reloadNuxtApp', () => reload)

/**
 * The page that loads again after a script that could not be downloaded, as
 * the plugin the test app registered at boot decides it. That a browser keeps
 * its page through a failed start is `test/browser/failedChunk.spec.ts`'s.
 */
/** Far longer than a script on a stalled connection takes to fail, so its second failure loads nothing. */
const FIVE_MINUTES = 300_000

const at = (fullPath: string) => ({ fullPath, matched: [{ path: fullPath }] })

describe('chunk-reload plugin', () => {
  const failed = () => useNuxtApp().callHook('app:chunkError', { error: new Error('Failed to fetch dynamically imported module') })

  beforeEach(() => {
    window.history.replaceState(null, '', '/blog?page=2#posts')
  })

  it('loads the address in the browser again while nothing is navigating', async () => {
    await failed()

    expect(reload).toHaveBeenCalledExactlyOnceWith({ ttl: FIVE_MINUTES })
  })

  it('loads the address in the browser again while the first navigation heads for it', async () => {
    const to = at('/blog?page=2#posts')
    navigationTargetOf(useNuxtApp()).start(to)
    await failed()
    navigationTargetOf(useNuxtApp()).settle(to)

    expect(reload).toHaveBeenCalledExactlyOnceWith({ ttl: FIVE_MINUTES })
  })

  it('loads the page a navigation heads for', async () => {
    const to = at('/products?sort=price')
    navigationTargetOf(useNuxtApp()).start(to)
    await failed()
    navigationTargetOf(useNuxtApp()).settle(to)

    expect(reload).toHaveBeenCalledExactlyOnceWith({ path: '/products?sort=price', ttl: FIVE_MINUTES })
  })

  it('loads the page the visitor is still on after a navigation that threw', async () => {
    const router = useRouter()
    const stop = router.beforeEach(() => {
      throw new Error('the guard threw')
    })
    await expect(router.push('/contact')).rejects.toThrow('the guard threw')
    stop()
    await failed()

    expect(reload).toHaveBeenCalledExactlyOnceWith({ ttl: FIVE_MINUTES })
  })

  describe('offline', () => {
    beforeEach(() => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    })

    it('keeps the page it shows', async () => {
      await failed()

      expect(reload).not.toHaveBeenCalled()
    })

    it('still loads the page a navigation heads for', async () => {
      const to = at('/products')
      navigationTargetOf(useNuxtApp()).start(to)
      await failed()
      navigationTargetOf(useNuxtApp()).settle(to)

      expect(reload).toHaveBeenCalledExactlyOnceWith({ path: '/products', ttl: FIVE_MINUTES })
    })
  })

  it('loads the page again when a newer build is out', async () => {
    await useNuxtApp().callHook('app:manifest:update', undefined)

    expect(reload).toHaveBeenCalledExactlyOnceWith()
  })
})
