import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineCachedRoute } from '~~/server/utils/cachedRoute'
import { cacheOptionsOf, callRoute, createTestEvent } from '~~/test/helpers/nitro'

const NOW = Date.parse('2026-12-27T10:00:00Z')

/**
 * `defineCachedRoute` asserts one thing about types: that a `nuxt/server`
 * handler can be cached by Nitro 2, whose cache is typed on h3's event.
 * What makes that true is runtime behaviour, pinned here: the handler is
 * given the portable event, and Nitro's cache gets the options as written.
 */
describe('defineCachedRoute', () => {
  it('gives the handler the portable event: a web Request, a URL and the request context', async () => {
    const route = defineCachedRoute(event => ({
      method: event.req.method,
      varied: event.req.headers.get('x-probe'),
      unvaried: event.req.headers.get('x-other'),
      path: event.url.pathname,
      query: event.url.searchParams.get('page'),
      store: event.context.tenantHost,
      isRequest: event.req instanceof Request,
    }), { name: 'probe', varies: ['x-probe'] })

    const response = await callRoute(route, { url: '/api/probe?page=2', host: 'webside.gr', headers: { 'x-probe': 'yes', 'x-other': 'no' } })

    expect(response.body).toEqual({
      method: 'GET',
      // Nitro's cached handler sees only the headers it varies on.
      varied: 'yes',
      unvaried: null,
      path: '/api/probe',
      query: '2',
      store: 'webside.gr',
      isRequest: true,
    })
  })

  it('gives shouldBypassCache the portable event too, as Nitro calls it with h3\'s', async () => {
    const route = defineCachedRoute(() => ({}), {
      name: 'probe',
      shouldBypassCache: event => event.url.searchParams.get('fresh') === '1' && event.req.headers.get('x-probe') === 'yes',
    })

    const { shouldBypassCache } = cacheOptionsOf(route)

    expect(await shouldBypassCache!(createTestEvent({ url: '/api/probe?fresh=1', headers: { 'x-probe': 'yes' } }))).toBe(true)
    expect(await shouldBypassCache!(createTestEvent({ url: '/api/probe', headers: { 'x-probe': 'yes' } }))).toBe(false)
  })

  it('hands Nitro\'s cache the options as written', () => {
    const getKey = () => 'key'
    const route = defineCachedRoute(() => ({}), { name: 'probe', maxAge: 60, swr: true, getKey })

    expect(cacheOptionsOf(route)).toEqual({ name: 'probe', maxAge: 60, swr: true, getKey })
  })

  describe('an answer that says until when it holds', () => {
    const answering = (...moments: (string | null)[]) => callRoute(
      defineCachedRoute(async () => ({ moments }), { name: 'probe', maxAge: 60, validUntil: answer => answer.moments }),
      { url: '/api/probe' },
    )
    const inSeconds = (seconds: number) => new Date(NOW + seconds * 1000).toISOString()

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'], now: NOW })
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('is not stored when one of its moments comes before the entry is up', async () => {
      const response = await answering(null, inSeconds(600), inSeconds(59))

      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(response.body).toEqual({ moments: [null, inSeconds(600), inSeconds(59)] })
    })

    it('is stored when it holds as long as the entry, or states no end', async () => {
      expect((await answering(inSeconds(60), null)).headers.get('cache-control')).toBeNull()
    })

    it('is never served stale: Nitro does that unless told otherwise', () => {
      const route = defineCachedRoute(() => [], { name: 'probe', maxAge: 60, validUntil: () => [] })

      expect(cacheOptionsOf(route)).toEqual({ name: 'probe', maxAge: 60, swr: false })
    })
  })
})
