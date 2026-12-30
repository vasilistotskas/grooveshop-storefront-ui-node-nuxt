import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { effectScope, nextTick } from 'vue'
import type { EffectScope } from 'vue'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { failWith } from '~~/test/helpers/api'
import { makeCart } from '~~/test/fixtures/cart'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())

const { session } = vi.hoisted(() => ({
  // Holder for a REACTIVE session — created inside the mock factory
  // (Vue isn't importable in vi.hoisted). A plain object here would
  // cache `active` as a dep-less computed and the composable's watcher
  // (the late-session-restore path under test) would never fire.
  session: { state: null as { userId: number | null } | null },
}))

/** Who holds the tab: `null` is a guest. The app's own plugins watch it. */
function setShopper(userId: number | null) {
  if (session.state) {
    session.state.userId = userId
  }
}

function setLoggedIn(value: boolean) {
  setShopper(value ? 1 : null)
}

mockNuxtImport('$api', () => api)
mockNuxtImport('useUserSession', () => {
  session.state ??= reactive({ userId: null })
  const state = session.state
  return () => ({
    loggedIn: computed(() => state.userId !== null),
    ready: ref(true),
    error: ref(null),
    user: computed(() => (state.userId === null ? null : { id: state.userId })),
    fetch: vi.fn().mockResolvedValue(undefined),
  })
})

// Wire-contract fixture: zB2bPrice declares NUMBERS (DRF renders
// Decimals as JSON numbers here) — a string fixture would encode a
// shape parseDataAs would 422 on.
const PRICE_ROW = {
  productId: 1,
  netPrice: 90,
  finalPrice: 111.6,
  discountPercent: 10,
}

const NEXT_SHOPPER_ROW = {
  productId: 1,
  netPrice: 80,
  finalPrice: 99.2,
  discountPercent: 20,
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function httpError(status: number): unknown {
  try {
    failWith(status)()
  }
  catch (error) {
    return error
  }
}

/** The composable's own batching delay (`FLUSH_DELAY_MS`). */
const FLUSH_DELAY_MS = 50

const priceRequests = () => api.callsTo('/api/b2b/prices')

/**
 * The composable registers an `active` watcher; outside a component
 * nothing would ever stop it, so every call runs in a scope that
 * `afterEach` stops — a watcher from one test must not react to the
 * next test's login.
 */
let scopes: EffectScope[] = []
function b2bPricing() {
  const scope = effectScope()
  scopes.push(scope)
  return scope.run(() => useB2BPricing())!
}

describe('useB2BPricing', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    setLoggedIn(false)
    resetB2BPricing()
    useState('b2b-prices-wanted').value = {}
    setTenant()
    api.routes({ '/api/b2b/prices': [PRICE_ROW] })
  })

  afterEach(async () => {
    // The flush timer is module state: a timer still pending when the
    // fake clock is uninstalled would never fire, and `flushTimer`
    // would block every later test from scheduling.
    await vi.runOnlyPendingTimersAsync()
    vi.useRealTimers()
    scopes.forEach(scope => scope.stop())
    scopes = []
  })

  it('does not fetch for logged-out visitors', async () => {
    setTenantFeatures({ wholesale: true })
    b2bPricing().register([1, 2])
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)

    expect(priceRequests()).toEqual([])
  })

  it('does not fetch when the store lacks the wholesale feature', async () => {
    setLoggedIn(true)
    b2bPricing().register(1)
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)

    expect(priceRequests()).toEqual([])
  })

  it('batches every id registered within the delay into one request', async () => {
    setLoggedIn(true)
    setTenantFeatures({ wholesale: true })

    const { register, pricingOf, isWholesale } = b2bPricing()
    register(1)
    register([1, 2]) // 1 deduped, 2 appended before the flush
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS - 1)
    expect(priceRequests()).toEqual([])

    await vi.advanceTimersByTimeAsync(1)

    expect(priceRequests()).toEqual([
      { url: '/api/b2b/prices', options: { query: { ids: '1,2' } } },
    ])
    expect(pricingOf(1, { finalPrice: 124 }).price).toBe(111.6)
    expect(pricingOf(2, { finalPrice: 124 }).price).toBe(124) // not in the response — retail
    expect([1, 2].map(isWholesale)).toEqual([true, false])
  })

  it('never re-requests an id it already fetched', async () => {
    setLoggedIn(true)
    setTenantFeatures({ wholesale: true })

    const { register } = b2bPricing()
    register(1)
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
    register([1, 3])
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)

    expect(priceRequests().map(call => call.options.query.ids)).toEqual(['1', '3'])
  })

  it('buffers registrations while inactive and replays on activation', async () => {
    // The cached-page hard-load case: components register in
    // onMounted BEFORE the async session restore flips loggedIn.
    setTenantFeatures({ wholesale: true })

    const { register, pricingOf, active } = b2bPricing()
    expect(active.value).toBe(false)
    register([1]) // logged out — buffered, no fetch
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
    expect(priceRequests()).toEqual([])

    setLoggedIn(true) // session restore lands
    await nextTick()
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)

    expect(pricingOf(1, { finalPrice: 124 }).price).toBe(111.6)
  })

  it('hides a fetched price as soon as the visitor logs out', async () => {
    setLoggedIn(true)
    setTenantFeatures({ wholesale: true })

    const { register, pricingOf } = b2bPricing()
    register(1)
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
    expect(pricingOf(1, { finalPrice: 124 }).price).toBe(111.6)

    setLoggedIn(false)

    expect(pricingOf(1, { finalPrice: 124 }).price).toBe(124)
  })

  it.each([
    [404, 'the runtime gate is off'],
    [403, 'the caller is outside the program'],
  ])('halts for the session on a %i (%s)', async (status) => {
    setLoggedIn(true)
    setTenantFeatures({ wholesale: true })
    api.routes({ '/api/b2b/prices': failWith(status) })

    const { register, active } = b2bPricing()
    register(1)
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
    expect(active.value).toBe(false)

    register(2)
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
    expect(priceRequests()).toHaveLength(1)
  })

  it.each([
    ['a transient 401', failWith(401)],
    ['a network failure', () => { throw new TypeError('Failed to fetch') }],
  ])('does not halt on %s — the next registration retries the wanted set', async (_label, failure) => {
    setLoggedIn(true)
    setTenantFeatures({ wholesale: true })
    api.routes({ '/api/b2b/prices': failure })

    const { register, active, pricingOf } = b2bPricing()
    register(1)
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
    expect(active.value).toBe(true)

    api.routes({ '/api/b2b/prices': [PRICE_ROW] })
    register(2)
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)

    expect(priceRequests().at(-1)?.options.query.ids).toBe('1,2')
    expect(pricingOf(1, { finalPrice: 124 }).price).toBe(111.6)
  })

  it('resetB2BPricing clears prices but keeps the wanted set for the next identity', async () => {
    setLoggedIn(true)
    setTenantFeatures({ wholesale: true })

    const { register, pricingOf } = b2bPricing()
    register(1)
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
    expect(pricingOf(1, { finalPrice: 124 }).price).toBe(111.6)

    resetB2BPricing()
    expect(pricingOf(1, { finalPrice: 124 }).price).toBe(124)

    register(2)
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)

    expect(priceRequests().at(-1)?.options.query.ids).toBe('1,2')
    expect(pricingOf(1, { finalPrice: 124 }).price).toBe(111.6)
  })

  it('asks for the mounted products again when another customer takes the tab', async () => {
    setLoggedIn(true)
    setTenantFeatures({ wholesale: true })

    const { register, pricingOf } = b2bPricing()
    register(1)
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
    expect(pricingOf(1, { finalPrice: 124 }).price).toBe(111.6)

    api.routes({ '/api/b2b/prices': [NEXT_SHOPPER_ROW] })
    setShopper(2) // no sign-out between the two
    await nextTick()
    await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)

    expect(priceRequests().map(call => call.options.query.ids)).toEqual(['1', '1'])
    expect(pricingOf(1, { finalPrice: 124 }).price).toBe(99.2)
  })

  describe('an answer that comes once the shopper who asked is gone', () => {
    /** The first customer's lookup of product 1 is out; the next one waits. */
    async function askedByTheFirstCustomer() {
      setLoggedIn(true)
      setTenantFeatures({ wholesale: true })
      const first = deferred<B2bPrice[]>()
      const second = deferred<B2bPrice[]>()
      const replies = [() => first.promise, () => second.promise]
      api.routes({ '/api/b2b/prices': () => replies.shift()?.() ?? [] })

      const pricing = b2bPricing()
      pricing.register(1)
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
      return { ...pricing, first, second }
    }

    async function takeTheTab(userId: number | null) {
      setShopper(userId)
      await nextTick()
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
    }

    it('writes no price once they have signed out', async () => {
      const { first } = await askedByTheFirstCustomer()
      await takeTheTab(null)

      first.resolve([PRICE_ROW])
      await flushPromises()

      expect(useState('b2b-prices').value).toEqual({})
    })

    it.each([401, 403, 404])('neither halts nor marks anything on a %i once they have signed out', async (status) => {
      const { first } = await askedByTheFirstCustomer()
      await takeTheTab(null)

      first.reject(httpError(status))
      await flushPromises()

      expect(useState('b2b-prices-halted').value).toBe(false)
      expect(useState('b2b-prices-fetched').value).toEqual({})
    })

    it.each([
      ['another customer', 2],
      ['the same account signed in again', 1],
    ])('writes no price of theirs for %s, who signed in after them', async (_case, userId) => {
      const { first, second, pricingOf } = await askedByTheFirstCustomer()
      await takeTheTab(null)
      await takeTheTab(userId)
      expect(priceRequests().map(call => call.options.query.ids)).toEqual(['1', '1'])

      first.resolve([PRICE_ROW])
      await flushPromises()
      expect(useState('b2b-prices').value).toEqual({})

      second.resolve([NEXT_SHOPPER_ROW])
      await flushPromises()
      expect(pricingOf(1, { finalPrice: 124 }).price).toBe(99.2)
    })

    it.each([401, 403, 404])('keeps the next customer\'s pending lookup on a late %i', async (status) => {
      const { first, second, register, active, pricingOf } = await askedByTheFirstCustomer()
      await takeTheTab(2)

      first.reject(httpError(status))
      await flushPromises()

      expect(active.value).toBe(true)
      expect(useState('b2b-prices-fetched').value).toEqual({ 1: true })

      register(2)
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
      expect(priceRequests().map(call => call.options.query.ids)).toEqual(['1', '1', '2'])

      second.resolve([NEXT_SHOPPER_ROW])
      await flushPromises()
      expect(pricingOf(1, { finalPrice: 124 }).price).toBe(99.2)
    })
  })

  describe('a product a promotion takes below its wholesale price', () => {
    // Retail 124, 105.40 with the promotion; the wholesale row says 111.60.
    const product = { finalPrice: 124, effectivePrice: 105.4, priorPrice: 124, announcedDiscountPercent: 15 }
    const priced = async () => {
      setLoggedIn(true)
      setTenantFeatures({ wholesale: true })
      const pricing = b2bPricing()
      pricing.register(1)
      await vi.advanceTimersByTimeAsync(FLUSH_DELAY_MS)
      return pricing
    }

    it.each([
      ['no cart', null],
      ['a cart that takes no promotion', makeCart({ b2bPricing: { applied: true, allowPromotions: false } })],
    ])('costs the wholesale price with %s', async (_label, cart) => {
      const { pricingOf } = await priced()
      useCartStore().cart = cart

      expect(pricingOf(1, product)).toEqual({ price: 111.6, wasPrice: undefined, announcement: undefined })
    })

    it('costs the promoted price where the cart takes promotions', async () => {
      const { pricingOf } = await priced()
      useCartStore().cart = makeCart({ b2bPricing: { applied: true, allowPromotions: true } })

      expect(pricingOf(1, product)).toEqual({
        price: 105.4,
        wasPrice: 124,
        announcement: { priorPrice: 124, percent: 15 },
      })
    })
  })
})
