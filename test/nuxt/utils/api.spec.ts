import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { getRequestHeaders, readBody, setResponseHeader, setResponseStatus } from 'h3'
import type { H3Event } from 'h3'
import type { SupportedLocale } from '~~/i18n/locales'

/**
 * The page-locale hook every app fetcher uses (`pageLocaleHeader`,
 * app/utils/api.ts). Django answers in the `X-Language` it is sent and
 * the Nitro caches key on it, so every same-origin `/api` call must
 * carry the locale of the page the visitor is on.
 *
 * The endpoint echoes the header it received, so these tests go through
 * the real transports — the provided `$api` instance, `useApi`
 * (createUseFetch) and `useRequestApi` — not a mock of them.
 */
// The test transport keeps header-name case, so look the name up
// case-insensitively, as HTTP does.
registerEndpoint('/api/_test/locale-echo', (event) => {
  const headers = getRequestHeaders(event)
  const name = Object.keys(headers).find(key => key.toLowerCase() === 'x-language')
  return { language: name ? headers[name] : null }
})

function setLocale(code: SupportedLocale) {
  useNuxtApp().$i18n.locale.value = code
}

afterEach(() => {
  setLocale('el')
})

describe('pageLocaleHeader', () => {
  function headersAfter(request: string, locale: SupportedLocale) {
    setLocale(locale)
    const options = { headers: new Headers() }
    pageLocaleHeader(useNuxtApp())({ request, options } as any)
    return options.headers
  }

  it('states the page locale on a same-origin /api request', () => {
    expect(headersAfter('/api/products/1', 'el').get('X-Language')).toBe('el')
    expect(headersAfter('/api/products/1', 'en').get('X-Language')).toBe('en')
  })

  // The checkout's order is placed in the language its legal texts were
  // read in, whatever the page switched to meanwhile.
  it('keeps the language a call names itself', async () => {
    setLocale('en')

    expect(await $api('/api/_test/locale-echo', { headers: { 'X-Language': 'el' } })).toEqual({ language: 'el' })
  })

  it('leaves any other request alone', () => {
    expect(headersAfter('https://example.com/api/x', 'en').has('X-Language')).toBe(false)
    expect(headersAfter('/_nuxt/entry.js', 'en').has('X-Language')).toBe(false)
  })
})

describe('bypassBrowserCache', () => {
  function cacheAfter(request: string) {
    const options: { cache?: RequestCache } = {}
    bypassBrowserCache({ request, options } as any)
    return options.cache
  }

  it('keeps the browser cache out of a same-origin /api request', () => {
    // A stored 410 replayed on every sign-in signed an iPhone shopper out.
    expect(cacheAfter('/api/_allauth/app/v1/auth/session')).toBe('no-store')
  })

  it('leaves any other request alone', () => {
    expect(cacheAfter('https://example.com/api/x')).toBeUndefined()
    expect(cacheAfter('/_nuxt/entry.js')).toBeUndefined()
  })

  it('is one of the hooks every app fetcher runs', () => {
    expect(apiRequestHooks(useNuxtApp())).toContain(bypassBrowserCache)
  })
})

describe('onFailedCall', () => {
  let asked = 0
  let status = 504
  registerEndpoint('/api/_test/failing', (event) => {
    asked++
    setResponseStatus(event, status)
    return {}
  })
  /** The app while a server renders `event`. */
  const rendering = (event: object) => ({ ssrContext: { event }, $i18n: useNuxtApp().$i18n }) as any
  const call = (nuxtApp: any, own?: () => void) =>
    $fetch('/api/_test/failing', { onRequest: apiRequestHooks(nuxtApp), onResponseError: own }).catch(() => undefined)

  beforeEach(() => {
    asked = 0
  })

  it.each([[504, 1], [503, 2]])('asks once more after a %i: %i in all', async (failure, times) => {
    status = failure
    await useNuxtApp().$api('/api/_test/failing').catch(() => undefined)
    expect(asked).toBe(times)
  })

  it.each([[504, true], [500, true], [404, undefined]])('keeps a page the server renders out of every cache after a %i: %s', async (failure, degraded) => {
    status = failure
    const event = { context: {} as { degradedRender?: boolean } }
    await call(rendering(event))
    expect(event.context.degradedRender).toBe(degraded)
  })

  describe('on a 425, the session replaced while the call was out', () => {
    const sent: unknown[] = []
    /** The seconds each refusal says to wait, the last for all after it. */
    let waits = [1]
    const refuse = async (event: H3Event) => {
      sent.push(event.method === 'POST' ? await readBody(event) : null)
      setResponseStatus(event, SESSION_REPLACED)
      setResponseHeader(event, 'Retry-After', waits[Math.min(sent.length, waits.length) - 1]!)
      return {}
    }
    registerEndpoint('/api/_test/replaced', refuse)
    registerEndpoint('/api/cart/quote', { method: 'POST', handler: refuse })
    registerEndpoint('/api/cart/items', { method: 'POST', handler: refuse })
    const ask = (path: string, options: object = {}, nuxtApp: any = useNuxtApp()) =>
      $fetch(path, { ...options, onRequest: apiRequestHooks(nuxtApp) }).catch(() => undefined)
    const post = (path: string) => ask(path, { method: 'POST', body: { countryCode: 'GR' } })

    beforeEach(() => {
      sent.length = 0
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    /** Until `is`, without moving the clock, which `vi.waitFor` does at every look. */
    async function until(is: () => boolean) {
      while (!is()) await new Promise(resolve => setImmediate(resolve))
    }
    /** Lets the wait that has begun last `ms`. */
    async function wait(ms: number) {
      await until(() => vi.getTimerCount() === 1)
      await vi.advanceTimersByTimeAsync(ms)
    }

    // The server knows when it can judge (`sessionJudgedIn`): three more times and no more.
    it.each([
      ['a read', () => ask('/api/_test/replaced')],
      ['a read sent as a POST', () => post('/api/cart/quote')],
    ])('asks %s again when the server says, three times at most', async (_what, send) => {
      waits = [1, 9, 2]
      const read = send()

      await wait(999)
      expect(sent).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(1)
      await until(() => sent.length === 2)
      await wait(8_999)
      expect(sent).toHaveLength(2)
      await vi.advanceTimersByTimeAsync(1)
      await until(() => sent.length === 3)
      await wait(2_000)
      await read

      expect(sent).toEqual(Array.from({ length: 4 }, () => sent[0]))
    })

    it('never sends a change twice', async () => {
      await post('/api/cart/items')
      expect(sent).toEqual([{ countryCode: 'GR' }])
    })

    it('asks no more while the server renders, which has the old session to the end', async () => {
      await ask('/api/_test/replaced', {}, rendering({ context: {} }))
      expect(sent).toHaveLength(1)
    })
  })

  it('still runs the hook of the call itself', async () => {
    status = 504
    const own = vi.fn()
    await call(useNuxtApp(), own)
    expect(own).toHaveBeenCalledTimes(1)
  })
})

describe('the app fetchers send it', () => {
  it('$api (the provided instance)', async () => {
    setLocale('en')
    expect(await useNuxtApp().$api('/api/_test/locale-echo')).toEqual({ language: 'en' })

    // Read at request time: a language switch applies to the next call.
    setLocale('el')
    expect(await useNuxtApp().$api('/api/_test/locale-echo')).toEqual({ language: 'el' })
  })

  it('$api (the auto-imported accessor)', async () => {
    setLocale('en')
    expect(await $api('/api/_test/locale-echo')).toEqual({ language: 'en' })
  })

  it('useApi, keeping a caller\'s own onRequest hook', async () => {
    setLocale('en')
    let callerHookRan = false
    const { data } = await useApi('/api/_test/locale-echo', {
      key: 'locale-echo-useApi',
      onRequest: () => {
        callerHookRan = true
      },
    })

    expect(data.value).toEqual({ language: 'en' })
    expect(callerHookRan).toBe(true)
  })

  it('useLazyApi', async () => {
    setLocale('en')
    const { data, execute } = useLazyApi('/api/_test/locale-echo', {
      key: 'locale-echo-useLazyApi',
      immediate: false,
    })
    await execute()

    expect(data.value).toEqual({ language: 'en' })
  })

  it('useRequestApi', async () => {
    setLocale('en')
    const requestApi = useRequestApi()

    expect(await requestApi('/api/_test/locale-echo')).toEqual({ language: 'en' })
  })
})
