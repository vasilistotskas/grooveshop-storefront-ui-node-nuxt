import { describe, it, expect, beforeEach, onTestFinished, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { effectScope, ref } from 'vue'
import { useLoyalty } from '~/composables/useLoyalty'
import { setTenantFeatures } from '~~/test/helpers/tenant'
import { failWith } from '~~/test/helpers/api'
import { makeProductPoints, makeReadingStreak, makeSummary } from '~~/test/fixtures/loyalty'

/**
 * `useLoyalty` fetches through `useRequestApi` (it must forward the
 * session cookie and host during SSR) and runs the REAL `useAsyncData`
 * here, so each test sees the request it makes and the value it hands
 * back. Parsing and query building are table-tested in
 * `test/unit/app/utils/loyalty.spec.ts`.
 *
 * The store has the `loyalty` feature unless a test says otherwise:
 * without it `useLoyalty` asks nothing at all (the last suite).
 */

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())

mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

// The shopper's session: the summary is theirs alone, so it is asked for
// only while `loggedIn`. Signed in unless a test signs out. The whole
// surface, as the auth plugin reads it while the app boots
// (`.claude/rules/testing.md`); `loggedIn` is a real ref so the gating
// test can sign in on the page.
const session = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    loggedIn: ref(true),
    user: ref(null),
    session: ref(null),
    ready: ref(true),
    error: ref(null),
    fetch: vi.fn(() => Promise.resolve()),
    clear: vi.fn(() => Promise.resolve()),
  }
})
mockNuxtImport('useUserSession', () => () => session)

/**
 * What `serverRenderCachedData` answers: nothing in the browser, which this
 * environment is; a test of the server render gives what it gives there.
 */
const render = vi.hoisted(() => ({ options: {} as { getCachedData?: () => unknown } }))
mockNuxtImport('serverRenderCachedData', () => () => render.options)

describe('useLoyalty', () => {
  beforeEach(() => {
    clearNuxtData()
    session.loggedIn.value = true
    setTenantFeatures({ loyalty: true })
    render.options = {}
  })

  // Django answers 401 to a summary asked for without a session, so a
  // signed-out visitor is not asked at all, and is asked once they sign in.
  describe('fetchSummary gating', () => {
    it('asks nothing for a visitor who is not signed in, and asks once they sign in', async () => {
      const body = { pointsBalance: 100, totalXp: 500, level: 5, tier: null, pointsToNextTier: 200, streak: null }
      api.routes({ '/api/loyalty/summary': body })
      session.loggedIn.value = false

      // In a scope that ends with the test: the key's watcher must not
      // outlive it and refetch while a later test flips the feature.
      const scope = effectScope()
      const { data, status } = scope.run(() => useLoyalty().fetchSummary())!
      await flushPromises()
      expect(api.callsTo('/api/loyalty/summary')).toEqual([])
      expect(data.value).toBeUndefined()
      expect(status.value).toBe('idle')

      session.loggedIn.value = true
      await flushPromises()

      expect(api.callsTo('/api/loyalty/summary')).toHaveLength(1)
      expect(data.value).toEqual(body)
      scope.stop()
    })
  })

  // Several parts of one page read the summary.
  describe('fetchSummary with several readers', () => {
    const body = makeSummary({ pointsBalance: 100 })

    it('asks once for two readers mounting together', async () => {
      api.routes({ '/api/loyalty/summary': body })

      const scope = effectScope()
      onTestFinished(() => scope.stop())
      const [first, second] = scope.run(() => [useLoyalty().fetchSummary(), useLoyalty().fetchSummary()])!
      await flushPromises()

      expect(api.callsTo('/api/loyalty/summary')).toHaveLength(1)
      expect([first!.data.value, second!.data.value]).toEqual([body, body])
    })

    // On the server a reader that sets up after the answer came reads it from
    // the render's payload (`serverRenderCachedData`, specified with
    // `payloadCachedData`), not from Django again.
    it('takes the server render\'s cached answer instead of asking', async () => {
      render.options = { getCachedData: () => body }

      const scope = effectScope()
      onTestFinished(() => scope.stop())
      const { data } = scope.run(() => useLoyalty().fetchSummary())!
      await flushPromises()

      expect(api.callsTo('/api/loyalty/summary')).toEqual([])
      expect(data.value).toEqual(body)
    })
  })

  describe('fetchTransactions', () => {
    it('sends the filters in Django names and refetches when they change', async () => {
      api.routes({ '/api/loyalty/transactions': { count: 0, results: [] } })
      const params = ref<{ page?: number, transactionType?: string }>({ page: 1 })

      await useLoyalty().fetchTransactions(params)
      params.value = { page: 2, transactionType: 'EARN' }
      await vi.waitFor(() => expect(api.callsTo('/api/loyalty/transactions')).toHaveLength(2))

      expect(api.callsTo('/api/loyalty/transactions').map(call => call.options)).toEqual([
        { method: 'GET', query: { page: 1 } },
        { method: 'GET', query: { page: 2, transaction_type: 'EARN' } },
      ])
    })
  })

  describe.each([
    ['fetchSummary', () => useLoyalty().fetchSummary(), '/api/loyalty/summary', { pointsBalance: 100, totalXp: 500, level: 5, tier: null, pointsToNextTier: 200, streak: null }],
    ['fetchTiers', () => useLoyalty().fetchTiers(), '/api/loyalty/tiers', [{ id: 1 }]],
    ['fetchProductPoints', () => useLoyalty().fetchProductPoints(42, true), '/api/loyalty/product/42/points', { points: 12 }],
  ] as const)('%s', (_name, fetch, url, body) => {
    it(`GETs ${url} and hands back its answer`, async () => {
      api.routes({ [url]: body })

      const { data } = await fetch()

      expect(api.callsTo(url)).toEqual([{ url, options: { method: 'GET' } }])
      expect(data.value).toEqual(body)
    })

    it('surfaces a failed request as the error', async () => {
      api.routes({
        [url]: () => {
          throw new Error('Server error')
        },
      })

      const { data, error } = await fetch()

      expect(error.value?.message).toBe('Server error')
      expect(data.value).toBeUndefined()
    })
  })

  describe('fetchPointsPerProduct', () => {
    it('asks for every product\'s points in one request', async () => {
      api.routes({
        '/api/loyalty/product/points': [
          makeProductPoints({ productId: 7, potentialPoints: 12 }),
          makeProductPoints({ productId: 8, potentialPoints: 3 }),
        ],
      })

      const points = await useLoyalty().fetchPointsPerProduct([7, 8, 9])

      expect(api.callsTo('/api/loyalty/product/*')).toEqual([
        { url: '/api/loyalty/product/points', options: { method: 'GET', query: { productIds: '7,8,9' } } },
      ])
      // 9 is gone: Django leaves it out, and it earns nothing.
      expect(points).toEqual(new Map([[7, 12], [8, 3]]))
    })

    it('rejects when the points cannot be read', async () => {
      api.routes({ '/api/loyalty/product/points': failWith(503) })

      await expect(useLoyalty().fetchPointsPerProduct([7])).rejects.toMatchObject({ status: 503 })
    })

    it('asks nothing for no products', async () => {
      const points = await useLoyalty().fetchPointsPerProduct([])

      expect(api.callsTo('/api/loyalty/product/*')).toEqual([])
      expect(points).toEqual(new Map())
    })
  })

  describe('the daily reading reward', () => {
    it('reports a read with no body', async () => {
      await useLoyalty().reportReadingDay()

      expect(api.callsTo('/api/loyalty/streak/read')).toEqual([
        { url: '/api/loyalty/streak/read', options: { method: 'POST' } },
      ])
    })

    it('sends the badge choice and hands back the streak as it is then', async () => {
      const streak = makeReadingStreak({ showBadge: true })
      api.routes({ '/api/loyalty/streak/badge': streak })

      const answer = await useLoyalty().setReadingBadge(true)

      expect(api.callsTo('/api/loyalty/streak/badge')).toEqual([
        { url: '/api/loyalty/streak/badge', options: { method: 'PUT', body: { showBadge: true } } },
      ])
      expect(answer).toEqual(streak)
    })

    it.each([
      ['a read', () => useLoyalty().reportReadingDay()],
      ['a badge choice', () => useLoyalty().setReadingBadge(false)],
    ])('rejects when %s is refused', async (_case, write) => {
      api.routes({ '/api/loyalty/streak/*': failWith(403) })

      await expect(write()).rejects.toMatchObject({ status: 403 })
    })
  })

  // The caller's own condition (a signed-in shopper): no request until it
  // holds, and one as soon as it does.
  describe('fetchProductPoints gating', () => {
    // Its own product: a key's options are its first reader's, and the
    // generic case above already registered product 42 outside any scope.
    const URL = '/api/loyalty/product/43/points'

    it('asks nothing while disabled, and asks once it is enabled', async () => {
      api.routes({ [URL]: { productId: 43, potentialPoints: 12, tierMultiplierApplied: false } })
      const enabled = ref(false)

      const { data } = useLoyalty().fetchProductPoints(43, enabled)
      await flushPromises()
      expect(api.callsTo(URL)).toEqual([])

      enabled.value = true
      await flushPromises()

      expect(api.callsTo(URL)).toHaveLength(1)
      expect(data.value).toMatchObject({ potentialPoints: 12 })
    })
  })

  // The card asks only while the store pays for referrals, and the code is
  // the signed-in shopper's own.
  describe('fetchReferral gating', () => {
    const URL = '/api/loyalty/referral'

    it('asks nothing while the store pays nothing or nobody is signed in', async () => {
      api.routes({ [URL]: { code: 'AB12CD34EF' } })
      const paying = ref(false)
      session.loggedIn.value = false
      const scope = effectScope()
      const { data } = scope.run(() => useLoyalty().fetchReferral(paying))!
      await flushPromises()

      paying.value = true
      await flushPromises()
      expect(api.callsTo(URL)).toEqual([])

      session.loggedIn.value = true
      await vi.waitFor(() => expect(data.value).toEqual({ code: 'AB12CD34EF' }))
      expect(api.callsTo(URL)).toHaveLength(1)
      scope.stop()
    })
  })

  // Django refuses every loyalty read of a store with the programme
  // switched off and logs `feature_gate:refused`, which pages the team.
  // Components gate what they RENDER, and one that forgot to gate its
  // request did exactly that on webside's checkout; so `useLoyalty`
  // itself asks nothing there, whoever calls it.
  describe('on a store without the loyalty feature', () => {
    type Loyalty = ReturnType<typeof useLoyalty>
    // One entry per method: the completeness test below fails on a new
    // one that is not listed, so none can join ungated.
    const FETCHES: Record<keyof Loyalty, (loyalty: Loyalty) => Promise<unknown>> = {
      fetchReferral: async loyalty => (await loyalty.fetchReferral(true)).data.value,
      fetchSummary: async loyalty => (await loyalty.fetchSummary()).data.value,
      fetchTransactions: async loyalty => (await loyalty.fetchTransactions({ page: 1 })).data.value,
      fetchTiers: async loyalty => (await loyalty.fetchTiers()).data.value,
      fetchProductPoints: async loyalty => (await loyalty.fetchProductPoints(44, true)).data.value,
      reportReadingDay: loyalty => loyalty.reportReadingDay(),
      setReadingBadge: loyalty => loyalty.setReadingBadge(true),
      // Its first entry: none, when nothing was asked.
      fetchPointsPerProduct: async loyalty => [...await loyalty.fetchPointsPerProduct([44])][0],
    }

    beforeEach(async () => {
      setTenantFeatures({ loyalty: false })
      api.routes({ '/api/loyalty/*': { pointsBalance: 1 } })
      // Keyed fetches the earlier tests registered outside any component
      // live on, and refetched while the feature flipped back on for the
      // outer `beforeEach`: count only what this test asks.
      await flushPromises()
      clearNuxtData()
      api.mockClear()
    })

    it('lists every method useLoyalty has', () => {
      expect(Object.keys(useLoyalty()).sort()).toEqual(Object.keys(FETCHES).sort())
    })

    it.each(Object.entries(FETCHES))('%s asks nothing and hands back nothing', async (_name, fetch) => {
      const value = await fetch(useLoyalty())
      await flushPromises()

      expect(api.callsTo('/api/loyalty/*')).toEqual([])
      expect(value).toBeUndefined()
    })
  })
})
