import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VNode } from 'vue'
import { useCartStore } from '~/stores/cart'
import { makeCart } from '~~/test/fixtures/cart'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

// The store captures the vendor composables at setup time, so these
// must be mocked before `useCartStore()` runs.
const pixels = vi.hoisted(() => ({
  meta: { trackAddToCart: vi.fn(), serverEventId: vi.fn<() => string | undefined>() },
  tiktok: { trackAddToCart: vi.fn() },
  openai: { trackItemsAdded: vi.fn() },
  googleAds: { trackAddToCart: vi.fn() },
  ga4: { trackAddToCart: vi.fn(), trackRemoveFromCart: vi.fn() },
}))
mockNuxtImport('useMetaPixel', () => () => pixels.meta)
mockNuxtImport('useTikTokPixel', () => () => pixels.tiktok)
mockNuxtImport('useOpenAIPixel', () => () => pixels.openai)
mockNuxtImport('useGoogleAds', () => () => pixels.googleAds)
mockNuxtImport('useGA4', () => () => pixels.ga4)

const { mockLog } = vi.hoisted(() => ({
  mockLog: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))
mockNuxtImport('log', () => mockLog)
const { endRejectedSession } = vi.hoisted(() => ({ endRejectedSession: vi.fn(() => Promise.resolve(false)) }))
mockNuxtImport('endRejectedSession', () => endRejectedSession)

const IMPRESSION = '3f9c2b6e-1d5a-4c8b-9e7f-2a1b3c4d5e6f'

/**
 * Two lines at VAT 0 so a unit price is simply the product's `price`:
 * 2 × product 1 at 50 (10 in stock) and 1 × product 2 at 30, sold out.
 */
const twoLineCart = (overrides: { quantity1?: number, currency?: string } = {}) => makeCart({
  currency: overrides.currency ?? 'EUR',
  items: [
    { id: 1, quantity: overrides.quantity1 ?? 2, product: { id: 1, price: 50, vatPercent: 0, stock: 10 } },
    { id: 2, quantity: 1, availableQuantity: 0, product: { id: 2, price: 30, vatPercent: 0 } },
  ],
})

function deferred<T = unknown>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => {
    resolve = r
  })
  return { promise, resolve }
}

const allTrackers = () => [
  pixels.meta.trackAddToCart,
  pixels.tiktok.trackAddToCart,
  pixels.openai.trackItemsAdded,
  pixels.googleAds.trackAddToCart,
  pixels.ga4.trackAddToCart,
  pixels.ga4.trackRemoveFromCart,
]

describe('Cart Store', () => {
  let store: ReturnType<typeof useCartStore>

  beforeEach(() => {
    setActivePinia(createPinia())
    setTenant()
    store = useCartStore()
    window.sessionStorage.clear()
  })

  describe('on a store without the cart feature', () => {
    beforeEach(() => {
      setTenant({ features: { ...validTenantConfig('test.local').features, cart: false } })
      store.cart = twoLineCart()
    })

    // The cart bootstrap (`plugins/setup.ts`), a sign-in refresh, a click and
    // the shopping assistant all route through these: none may reach Django.
    it.each([
      ['setupCart', () => store.setupCart()],
      ['refreshCart', () => store.refreshCart()],
      ['claimCart', () => store.claimCart('3f9c2b6e-1d5a-4c8b-9e7f-2a1b3c4d5e6f')],
      ['createCartItem', () => store.createCartItem({ product: 1, quantity: 1 })],
      ['updateCartItem', () => store.updateCartItem(1, { quantity: 3 })],
      ['deleteCartItem', () => store.deleteCartItem(1)],
      ['clearCart', () => store.clearCart()],
    ])('%s makes no request', async (_action, call) => {
      await call()

      expect(api).not.toHaveBeenCalled()
    })

    it('forgets the cart without telling the server when the session ends', async () => {
      await store.cleanCartState()

      expect(api).not.toHaveBeenCalled()
      expect(store.cart).toBeNull()
    })
  })

  it('starts with no cart, nothing pending and no error', () => {
    expect(store.cart).toBeNull()
    expect(store.pending).toBe(false)
    expect(store.initialLoading).toBe(false)
    expect(store.error).toBeNull()
    expect(store.getCartItems).toEqual([])
    expect(store.getCartTotalItems).toBe(0)
    expect(store.getCartItemIds).toEqual([])
  })

  it('reads the lines, the unit count and the line ids from the cart', () => {
    const cart = twoLineCart()
    store.cart = cart

    expect(store.getCartItems).toEqual(cart.items)
    expect(store.getCartTotalItems).toBe(3)
    expect(store.getCartItemIds).toEqual([1, 2])
  })

  it('lists the product ids of the lines, the seeds of the cart suggestions', () => {
    store.cart = twoLineCart()

    expect(store.getCartProductIds).toEqual([1, 2])
  })

  it('finds a line by its id or by its product, and null for neither', () => {
    store.cart = twoLineCart()

    expect(store.getCartItemById(2)?.product.id).toBe(2)
    expect(store.getCartItemByProductId(1)?.id).toBe(1)
    expect(store.getCartItemById(999)).toBeNull()
    expect(store.getCartItemByProductId(999)).toBeNull()
  })

  it('names every line the checkout would refuse, and why (`cartLineProblem`)', () => {
    store.cart = makeCart({ items: [
      { id: 1, quantity: 10, availableQuantity: 5, product: { id: 1 } },
      { id: 2, product: { id: 2 }, availableQuantity: 0 },
      { id: 3, product: { id: 3 }, isPurchasable: false, availableQuantity: 0 },
      { id: 4, product: { id: 4 } },
    ] })

    expect(store.problemLines.map(({ item, problem }) => [item.id, problem])).toEqual([[1, 'short'], [2, 'none_available'], [3, 'not_sold']])
    expect(store.hasProblems).toBe(true)

    store.cart = makeCart({ items: [{ id: 4 }] })
    expect(store.hasProblems).toBe(false)
  })

  describe('what one answer tells of the cart (`mergeWarning`)', () => {
    // Django's words, in whatever language it was asked in, are never shown.
    const WARNING = 'Left out, says Django.'
    const LEFT_OUT = 'Κάποια προϊόντα έμειναν εκτός, γιατί δεν χωρούσαν στο καλάθι σου.'
    const warned = () => makeCart({ mergeWarning: WARNING })
    const shown = () => useToast().toasts.value.map(({ title, duration }) => ({ title: ((title as () => VNode)()).children, duration }))
    beforeEach(() => useToast().clear())

    it.each([
      ['a load of the cart', '/api/cart', () => store.setupCart()],
      ['a sign-in\'s read', '/api/cart', () => store.refreshCart()],
      ['the assistant\'s cart', '/api/cart/claim', () => store.claimCart('3f9c2b6e-1d5a-4c8b-9e7f-2a1b3c4d5e6f')],
      ['an add', '/api/cart/items', () => store.createCartItem({ product: 1, quantity: 1 })],
      ['a change of quantity', '/api/cart/items/1', () => store.updateCartItem(1, { quantity: 1 })],
      ['a coupon', '/api/cart/coupon', () => store.changeCart(() => $api('/api/cart/coupon', { method: 'POST' }))],
    ])('is said until it is closed, whichever answer has it: %s', async (_answer, route, call) => {
      api.routes({ [route]: warned() })

      await call()

      expect(shown()).toEqual([{ title: LEFT_OUT, duration: 0 }])
    })

    it('is said once, though a second read follows at once and says nothing', async () => {
      const answers = [warned(), makeCart()]
      api.routes({ '/api/cart': () => answers.shift() })

      await Promise.all([store.refreshCart(), store.setupCart()])

      expect(shown()).toEqual([{ title: LEFT_OUT, duration: 0 }])
    })

    it('is said when the answer that has it comes too late to be the cart', async () => {
      const late = deferred()
      const reads = [() => late.promise, () => makeCart({ items: [{ id: 5 }] })]
      api.routes({ '/api/cart': () => reads.shift()!(), '/api/cart/items': makeCart({ items: [{ id: 5 }] }) })

      const read = store.refreshCart()
      await store.createCartItem({ product: 1, quantity: 1 })
      late.resolve(makeCart({ items: [], mergeWarning: WARNING }))
      await read

      expect(store.getCartItemIds).toEqual([5])
      expect(shown()).toEqual([{ title: LEFT_OUT, duration: 0 }])
    })

    it('is not there for an answer without it', async () => {
      api.routes({ '/api/cart': makeCart() })
      await store.refreshCart()
      expect(shown()).toEqual([])
    })
  })

  it.each([
    ['fewer are left', 'insufficient_stock', { availableQuantity: 1 }, 'short'],
    ['it is not sold any more', 'product_unavailable', { isPurchasable: false, availableQuantity: 0 }, 'not_sold'],
  ])('reads the cart again when Django refuses a quantity, so that the line says why: %s', async (_why, code, line, problem) => {
    store.cart = twoLineCart()
    api.routes({ '/api/cart/items/1': failWith(400, { code }), '/api/cart': makeCart({ items: [{ id: 1, quantity: 2, product: { id: 1 }, ...line }] }) })

    await expect(store.updateCartItem(1, { quantity: 3 })).rejects.toMatchObject({ status: 400 })
    expect(store.problemLines.map(({ problem }) => problem)).toEqual([problem])
  })

  it('does not read the cart again when a quantity got no answer, which says nothing of the line', async () => {
    store.cart = twoLineCart()
    api.routes({ '/api/cart/items/1': failWith(502), '/api/cart': twoLineCart() })

    await expect(store.updateCartItem(1, { quantity: 3 })).rejects.toMatchObject({ status: 502 })
    expect(api.callsTo('/api/cart')).toEqual([])
  })

  describe('pending', () => {
    it('is initial loading only while the first cart load is in flight', async () => {
      const load = deferred()
      api.routes({ '/api/cart': () => load.promise })

      const setup = store.setupCart()
      expect(store.pending).toBe(true)
      expect(store.initialLoading).toBe(true)

      load.resolve(twoLineCart())
      await setup
      expect(store.pending).toBe(false)
      expect(store.initialLoading).toBe(false)
    })

    it('does not count an item mutation on a loaded cart as initial loading', async () => {
      store.cart = twoLineCart()
      const put = deferred()
      api.routes({ '/api/cart/items/*': () => put.promise, '/api/cart': twoLineCart() })

      const update = store.updateCartItem(1, { quantity: 3 })
      expect(store.pending).toBe(true)
      expect(store.initialLoading).toBe(false)

      put.resolve({})
      await update
      expect(store.pending).toBe(false)
    })

    it('stays pending until every concurrent operation has settled', async () => {
      store.cart = twoLineCart()
      const put = deferred()
      const del = deferred()
      api.routes({
        '/api/cart/items/1': () => put.promise,
        '/api/cart/items/2': () => del.promise,
        '/api/cart': twoLineCart(),
      })

      const update = store.updateCartItem(1, { quantity: 3 })
      const remove = store.deleteCartItem(2)

      put.resolve({})
      await update
      expect(store.pending).toBe(true)

      del.resolve({})
      await remove
      expect(store.pending).toBe(false)
    })

    it('settles pending when an operation fails', async () => {
      api.routes({
        '/api/cart/items': () => {
          throw new Error('Failed to create')
        },
      })

      await expect(store.createCartItem({ product: 1, quantity: 1 })).rejects.toThrow('Failed to create')
      expect(store.pending).toBe(false)
    })
  })

  describe('setupCart', () => {
    it('loads the cart and clears a previous error', async () => {
      const cart = twoLineCart()
      store.error = { message: 'stale' }
      api.routes({ '/api/cart': cart })

      await store.setupCart()

      expect(api.callsTo('/api/cart')).toEqual([{ url: '/api/cart', options: { method: 'GET', signal: expect.any(AbortSignal), headers: {} } }])
      expect(store.cart).toEqual(cart)
      expect(store.error).toBeNull()
    })

    it('stores no cart when there is none', async () => {
      store.cart = twoLineCart()
      api.routes({ '/api/cart': null })

      await store.setupCart()

      expect(store.cart).toBeNull()
    })

    describe('a signed-in shopper', () => {
      // nuxt-auth-utils keeps the session in this state; a user in it is `loggedIn`.
      beforeEach(() => {
        useState('nuxt-session').value = { user: { id: 6 } }
      })
      afterEach(() => {
        useState('nuxt-session').value = null
      })

      it('reports a load that answered with no cart, since Django always has one for them', async () => {
        api.routes({ '/api/cart': null })

        await store.setupCart()

        expect(mockLog.error).toHaveBeenCalledWith(expect.objectContaining({
          action: 'cart:setup:signed-in-without-cart',
          signedIn: true,
          page: window.location.pathname,
          cachedPage: false,
        }))
      })

      it('reports nothing when their cart loads', async () => {
        api.routes({ '/api/cart': twoLineCart() })

        await store.setupCart()

        expect(mockLog.error).not.toHaveBeenCalled()
      })

      it('says who and where on a failed load', async () => {
        api.routes({
          '/api/cart': () => {
            throw new Error('502')
          },
        })

        await store.setupCart()

        expect(mockLog.error).toHaveBeenCalledWith(expect.objectContaining({ action: 'cart:setup', signedIn: true }))
      })
    })

    it('reports nothing when a guest has no cart', async () => {
      api.routes({ '/api/cart': null })

      await store.setupCart()

      expect(mockLog.error).not.toHaveBeenCalled()
    })

    it('swallows a failed load, keeping what it had', async () => {
      const cart = twoLineCart()
      store.cart = cart
      api.routes({
        '/api/cart': () => {
          throw new Error('502')
        },
      })

      await expect(store.setupCart()).resolves.toBeUndefined()
      expect(store.cart).toEqual(cart)
      expect(store.pending).toBe(false)
    })
  })

  describe('refreshCart', () => {
    it('replaces the cart with the server\'s, and says it read it', async () => {
      const cart = twoLineCart({ quantity1: 4 })
      store.cart = twoLineCart()
      api.routes({ '/api/cart': cart })

      await expect(store.refreshCart()).resolves.toBe('cart')

      expect(store.cart).toEqual(cart)
    })

    // Emptied in another tab: the session names no cart any more.
    it('takes the answer that there is no cart', async () => {
      store.cart = twoLineCart()
      api.routes({ '/api/cart': () => null })

      await expect(store.refreshCart()).resolves.toBe('none')
      expect(store.cart).toBeNull()
    })

    it('keeps the previous cart when the read failed, and says so', async () => {
      const cart = twoLineCart()
      store.cart = cart
      api.routes({ '/api/cart': failWith(502, {}) })

      await expect(store.refreshCart()).resolves.toBe('failed')
      expect(store.cart).toEqual(cart)
    })
  })

  describe('a call Django refuses the shopper\'s token of', () => {
    const refused = failWith(401, { detail: 'Invalid token.' })

    it.each<[string, () => Promise<unknown>]>([
      ['the first read', () => store.setupCart()],
      ['a later read', () => store.refreshCart()],
      ['an add', () => store.createCartItem({ product: 1, quantity: 1 }).catch(() => {})],
      ['a change of quantity', () => store.updateCartItem(1, { quantity: 1 }).catch(() => {})],
      ['a removal', () => store.deleteCartItem(1).catch(() => {})],
      ['a coupon', () => store.changeCart(() => $api('/api/cart/coupon', { method: 'POST' })).catch(() => {})],
    ])('is handed to the one way a sign-in ends, and empties no cart: %s', async (_call, call) => {
      const cart = twoLineCart()
      store.cart = cart
      api.routes({ '/api/cart': refused, '/api/cart/items': refused, '/api/cart/items/1': refused, '/api/cart/coupon': refused })
      endRejectedSession.mockClear()

      await call()

      expect(endRejectedSession).toHaveBeenCalledWith(expect.objectContaining({ status: 401 }))
      expect(store.cart).toEqual(cart)
    })

    it('says of a read that it failed, and is no fault of ours', async () => {
      api.routes({ '/api/cart': refused })
      mockLog.error.mockClear()

      await expect(store.refreshCart()).resolves.toBe('failed')
      expect(store.readFailed).toBe(true)
      expect(mockLog.error).not.toHaveBeenCalled()

      api.routes({ '/api/cart': twoLineCart() })
      await store.refreshCart()
      expect(store.readFailed).toBe(false)
    })

    it('says the same of a read that was sent before the session was replaced', async () => {
      api.routes({ '/api/cart': failWith(SESSION_REPLACED) })
      mockLog.error.mockClear()

      await expect(store.refreshCart()).resolves.toBe('failed')
      expect(mockLog.error).not.toHaveBeenCalled()
    })

    // The sign-in ended here with its cart: what was asked of it is over, and there is nothing to tell but that.
    it('tells nobody of a change that ended with the sign-in', async () => {
      store.cart = twoLineCart()
      api.routes({ '/api/cart/items': refused, '/api/cart/clear-session': null })
      endRejectedSession.mockImplementationOnce(async () => {
        await store.cleanCartState()
        return true
      })
      mockLog.error.mockClear()

      const added = await store.createCartItem({ product: 1, quantity: 1 }).then(() => null, (error: unknown) => error)

      expect([isAborted(added), store.cart, store.error, mockLog.error.mock.calls]).toEqual([true, null, null, []])
    })
  })

  describe('changeCart', () => {
    it('takes the cart a coupon call answers with as the cart', async () => {
      const cart = twoLineCart({ quantity1: 4 })
      store.cart = twoLineCart()

      await store.changeCart(() => Promise.resolve(cart))

      expect(store.cart).toEqual(cart)
      expect(api.mock.calls).toEqual([])
    })

    it('leaves the cart as it was when the call fails', async () => {
      const cart = twoLineCart()
      store.cart = cart

      await expect(store.changeCart(() => Promise.reject(new Error('Refused')))).rejects.toThrow('Refused')

      expect(store.cart).toEqual(cart)
    })
  })

  // storefront #844: the read made at page load is not in the changes' queue.
  describe('a read on its way while the cart changes', () => {
    const lines = (...products: number[]) => makeCart({ items: products.map(id => ({ id, product: { id } })) })

    /** Answers the n-th cart read with the n-th of `reads`. */
    function serve(reads: Array<Promise<unknown>>, rest: Record<string, unknown> = {}) {
      let sent = 0
      api.routes({ '/api/cart': () => reads[sent++]!, ...rest })
    }
    const cartReads = () => api.callsTo('/api/cart').filter(({ options }) => options.method === 'GET')

    it('keeps the added line when the older read answers last, and reads the cart again', async () => {
      const [old, again] = [deferred<unknown>(), deferred<unknown>()]
      serve([old.promise, again.promise], { '/api/cart/items': lines(1, 2) })

      const setup = store.setupCart()
      await store.createCartItem({ product: 2, quantity: 1 })
      old.resolve(lines(1))
      await flushPromises()

      expect(store.getCartProductIds).toEqual([1, 2])
      expect(cartReads()).toHaveLength(2)

      again.resolve(lines(1, 2, 3))
      await setup
      expect(store.getCartProductIds).toEqual([1, 2, 3])
      expect(cartReads()).toHaveLength(2)
    })

    // The checkout reads the cart again as the shopper comes back from the
    // payment page, where the summary may offer a product to add.
    it('keeps the line added while the cart was being read again', async () => {
      const [old, again] = [deferred<unknown>(), deferred<unknown>()]
      serve([old.promise, again.promise], { '/api/cart/items': lines(1, 2) })

      const refresh = store.refreshCart()
      await store.createCartItem({ product: 2, quantity: 1 })
      old.resolve(lines(1))
      await flushPromises()
      expect(store.getCartProductIds).toEqual([1, 2])

      again.resolve(lines(1, 2))
      await expect(refresh).resolves.toBe('cart')
      expect(store.getCartProductIds).toEqual([1, 2])
    })

    it('takes both answers when the read answers first, and reads nothing again', async () => {
      const [read, add] = [deferred<unknown>(), deferred<unknown>()]
      serve([read.promise], { '/api/cart/items': () => add.promise })

      const setup = store.setupCart()
      const adding = store.createCartItem({ product: 2, quantity: 1 })
      read.resolve(lines(1))
      await setup
      expect(store.getCartProductIds).toEqual([1])

      add.resolve(lines(1, 2))
      await adding
      expect(store.getCartProductIds).toEqual([1, 2])
      expect(cartReads()).toHaveLength(1)
    })

    it.each<[string, () => Promise<unknown>, Record<string, unknown>, number[]]>([
      ['a quantity was changed', () => store.updateCartItem(1, { quantity: 2 }), { '/api/cart/items/1': lines(1, 2) }, [1, 2]],
      ['a coupon was applied', () => store.changeCart(() => Promise.resolve(lines(1, 2))), {}, [1, 2]],
      ['the assistant\'s cart was taken', () => store.claimCart('a-uuid'), { '/api/cart/claim': lines(1, 2) }, [1, 2]],
    ])('drops the older answer after %s', async (_name, change, routes, held) => {
      const old = deferred<unknown>()
      serve([old.promise, new Promise(() => {})], routes)

      void store.setupCart()
      await change()
      old.resolve(lines(9))
      await flushPromises()

      expect(store.getCartProductIds).toEqual(held)
      expect(cartReads()).toHaveLength(2)
    })

    it('drops the older answer after the cart was emptied', async () => {
      const old = deferred<unknown>()
      let reads = 0
      api.routes({ '/api/cart': (_url: string, { method }: { method: string }) =>
        method === 'DELETE' ? null : reads++ ? new Promise(() => {}) : old.promise })

      void store.setupCart()
      await store.clearCart()
      old.resolve(lines(9))
      await flushPromises()

      expect(store.cart).toBeNull()
      expect(reads).toBe(2)
    })

    it('drops the older answer after a line was removed, though the read that follows failed', async () => {
      const old = deferred<unknown>()
      serve([old.promise, Promise.reject(new Error('502')), Promise.resolve(lines(2))], { '/api/cart/items/1': null })

      const setup = store.setupCart()
      await store.deleteCartItem(1)
      old.resolve(lines(1, 2))
      await setup

      expect(store.getCartProductIds).toEqual([2])
    })

    it('drops the answers a later read overtook, and asks nothing again: the store holds the newer one', async () => {
      const old = Array.from({ length: 4 }, () => deferred<unknown>())
      serve([...old.map(({ promise }) => promise), Promise.resolve(lines(1, 2))])

      const setup = store.setupCart()
      const refreshes = [store.refreshCart(), store.refreshCart(), store.refreshCart()]
      await expect(store.refreshCart()).resolves.toBe('cart')
      for (const { resolve } of old) resolve(lines(1))
      await setup

      await expect(Promise.all(refreshes)).resolves.toEqual(['cart', 'cart', 'cart'])
      expect(store.getCartProductIds).toEqual([1, 2])
      expect(cartReads()).toHaveLength(5)
    })

    it('says that no cart was read when the later read found none', async () => {
      const old = deferred<unknown>()
      serve([old.promise, Promise.resolve(null)])

      const overtaken = store.refreshCart()
      await expect(store.refreshCart()).resolves.toBe('none')
      old.resolve(lines(1))

      await expect(overtaken).resolves.toBe('none')
      expect(cartReads()).toHaveLength(2)
    })

    it('reads again when a change overtook the read after a later read did', async () => {
      const old = deferred<unknown>()
      serve([old.promise, Promise.resolve(lines(1)), Promise.resolve(lines(1, 2))], { '/api/cart/items': lines(1, 2) })

      const setup = store.setupCart()
      await store.refreshCart()
      await store.createCartItem({ product: 2, quantity: 1 })
      old.resolve(lines(9))
      await setup

      expect(store.getCartProductIds).toEqual([1, 2])
      expect(cartReads()).toHaveLength(3)
    })
  })

  // Each cart-changing call answers with the whole cart. Two in flight can be
  // answered out of order, and the older snapshot would replace the newer one.
  describe('overlapping changes', () => {
    it('sends them one after the other, so the last answer is the newest cart', async () => {
      const first = deferred<unknown>()
      const second = deferred<unknown>()
      const answers = [first, second]
      const sent: number[] = []
      api.routes({
        '/api/cart/items': (_url: string, options: { body: { product: number } }) => {
          sent.push(options.body.product)
          return answers[sent.length - 1]!.promise
        },
      })

      const adding1 = store.createCartItem({ product: 1, quantity: 1 })
      const adding2 = store.createCartItem({ product: 2, quantity: 1 })
      await flushPromises()
      // The second waits for the first: only one request is out.
      expect(sent).toEqual([1])

      first.resolve(makeCart({ items: [{ id: 1, product: { id: 1 } }] }))
      await adding1
      await flushPromises()
      expect(sent).toEqual([1, 2])

      second.resolve(makeCart({ items: [{ id: 1, product: { id: 1 } }, { id: 2, product: { id: 2 } }] }))
      await adding2

      expect(store.getCartProductIds).toEqual([1, 2])
    })

    it('keeps going after a change failed', async () => {
      api.routes({
        '/api/cart/items': (_url: string, options: { body: { product: number } }) => {
          if (options.body.product === 1) throw new Error('Out of stock')
          return makeCart({ items: [{ id: 2, product: { id: 2 } }] })
        },
      })

      const failing = store.createCartItem({ product: 1, quantity: 1 })
      const following = store.createCartItem({ product: 2, quantity: 1 })

      await expect(failing).rejects.toThrow('Out of stock')
      await following
      expect(store.getCartProductIds).toEqual([2])
    })
  })

  describe('createCartItem', () => {
    it('adds the line and takes the cart Django answers with, without reloading it', async () => {
      const cart = twoLineCart()
      api.routes({ '/api/cart/items': cart })

      await store.createCartItem({ product: 1, quantity: 2 })

      expect(api.mock.calls).toEqual([
        ['/api/cart/items', { method: 'POST', signal: expect.any(AbortSignal), headers: {}, body: { product: 1, quantity: 2 } }],
      ])
      expect(store.cart).toEqual(cart)
      expect(store.error).toBeNull()
    })

    it('carries the captured order attribution on the add, and none when nothing was captured', async () => {
      api.routes({ '/api/cart/items': twoLineCart() })
      const bodies = () => api.callsTo('/api/cart/items').map(call => call.options.body)

      await store.createCartItem({ product: 1, quantity: 1 })
      window.sessionStorage.setItem('order-attribution', JSON.stringify({ utmMedium: 'cpc', referrer: 'https://www.google.com' }))
      await store.createCartItem({ product: 2, quantity: 1 })

      expect(bodies()).toEqual([
        { product: 1, quantity: 1 },
        { product: 2, quantity: 1, attribution: { utmMedium: 'cpc', referrer: 'https://www.google.com' } },
      ])
    })

    it('records the failure and rethrows it', async () => {
      const failure = new Error('Failed to create')
      api.routes({
        '/api/cart/items': () => {
          throw failure
        },
      })

      await expect(store.createCartItem({ product: 1, quantity: 2 })).rejects.toBe(failure)
      expect(store.error).toEqual(expect.objectContaining({ message: 'Failed to create' }))
    })

    it('carries the suggestion-strip impression the product was reached from', async () => {
      useRecommendationAttribution().remember(1, Promise.resolve(IMPRESSION))
      api.routes({ '/api/cart/items': twoLineCart() })

      await store.createCartItem({ product: 1, quantity: 1 })

      expect(api.callsTo('/api/cart/items')[0]!.options.body)
        .toEqual({ product: 1, quantity: 1, recommendationImpressionId: IMPRESSION })
    })

    it('carries the impression once — a second add of the product goes plain', async () => {
      useRecommendationAttribution().remember(1, Promise.resolve(IMPRESSION))
      api.routes({ '/api/cart/items': twoLineCart() })

      await store.createCartItem({ product: 1, quantity: 1 })
      await store.createCartItem({ product: 1, quantity: 1 })

      expect(api.callsTo('/api/cart/items').map(call => call.options.body)).toEqual([
        { product: 1, quantity: 1, recommendationImpressionId: IMPRESSION },
        { product: 1, quantity: 1 },
      ])
    })

    it('does not carry an impression remembered for another product', async () => {
      useRecommendationAttribution().remember(2, Promise.resolve(IMPRESSION))
      api.routes({ '/api/cart/items': twoLineCart() })

      await store.createCartItem({ product: 1, quantity: 1 })

      expect(api.callsTo('/api/cart/items')[0]!.options.body).toEqual({ product: 1, quantity: 1 })
    })
  })

  describe('updateCartItem', () => {
    it('sets the line quantity and takes the cart Django answers with, without reloading it', async () => {
      store.cart = twoLineCart()
      const updated = twoLineCart({ quantity1: 5 })
      api.routes({ '/api/cart/items/*': updated })

      await store.updateCartItem(1, { quantity: 5 })

      expect(api.mock.calls).toEqual([
        ['/api/cart/items/1', { method: 'PUT', signal: expect.any(AbortSignal), headers: {}, body: { quantity: 5 } }],
      ])
      expect(store.cart).toEqual(updated)
    })

    it('carries the impression of the line\'s product on a quantity bump', async () => {
      store.cart = twoLineCart()
      useRecommendationAttribution().remember(1, Promise.resolve(IMPRESSION))
      api.routes({ '/api/cart/items/*': twoLineCart({ quantity1: 3 }) })

      await store.updateCartItem(1, { quantity: 3 })

      expect(api.callsTo('/api/cart/items/1')[0]!.options.body)
        .toEqual({ quantity: 3, recommendationImpressionId: IMPRESSION })
    })

    it('records the failure and rethrows it', async () => {
      store.cart = twoLineCart()
      api.routes({
        '/api/cart/items/*': () => {
          throw new Error('Failed to update')
        },
      })

      await expect(store.updateCartItem(1, { quantity: 5 })).rejects.toThrow('Failed to update')
      expect(store.error).toEqual(expect.objectContaining({ message: 'Failed to update' }))
    })
  })

  describe('deleteCartItem', () => {
    it('removes the line, then reloads the cart', async () => {
      store.cart = twoLineCart()
      api.routes({ '/api/cart': makeCart({ items: [] }) })

      await store.deleteCartItem(1)

      expect(api.callsTo('/api/cart/items/1')).toEqual([
        { url: '/api/cart/items/1', options: { method: 'DELETE', signal: expect.any(AbortSignal), headers: {} } },
      ])
      expect(store.getCartItems).toEqual([])
      expect(store.error).toBeNull()
    })

    it('records the failure and rethrows it', async () => {
      api.routes({
        '/api/cart/items/*': () => {
          throw new Error('Failed to delete')
        },
      })

      await expect(store.deleteCartItem(1)).rejects.toThrow('Failed to delete')
      expect(store.error).toEqual(expect.objectContaining({ message: 'Failed to delete' }))
    })
  })

  describe('clearCart', () => {
    it('deletes the cart, forgets it, and reports each line as removed', async () => {
      store.cart = twoLineCart()
      api.routes({ '/api/cart': null })

      await store.clearCart()

      expect(api.callsTo('/api/cart')).toEqual([
        { url: '/api/cart', options: { method: 'DELETE', signal: expect.any(AbortSignal), headers: {} } },
      ])
      expect(store.cart).toBeNull()
      expect(store.error).toBeNull()
      expect(pixels.ga4.trackRemoveFromCart.mock.calls.map(([event]) => event.items)).toEqual([
        [{ item_id: '1', item_name: 'Προϊόν 1', quantity: 2, price: 50 }],
        [{ item_id: '2', item_name: 'Προϊόν 2', quantity: 1, price: 30 }],
      ])
    })

    it('keeps the cart, records the failure and rethrows it', async () => {
      store.cart = twoLineCart()
      api.routes({
        '/api/cart': () => {
          throw new Error('Failed to empty')
        },
      })

      await expect(store.clearCart()).rejects.toThrow('Failed to empty')
      expect(store.getCartItems).toHaveLength(2)
      expect(store.error).toEqual(expect.objectContaining({ message: 'Failed to empty' }))
      expect(pixels.ga4.trackRemoveFromCart).not.toHaveBeenCalled()
    })
  })

  describe('cleanCartState', () => {
    it.each([
      ['the server cleared the session', () => ({}), true],
      ['clearing the session failed', () => { throw new Error('500') }, false],
    ])('resets the cart when %s, and says whether the session let it go', async (_case, answer, isLetGo) => {
      store.cart = twoLineCart()
      store.error = { message: 'stale' }
      api.routes({ '/api/cart/clear-session': answer })

      await expect(store.cleanCartState()).resolves.toBe(isLetGo)

      expect(api.callsTo('/api/cart/clear-session')[0]!.options).toEqual({ method: 'POST' })
      expect(store.cart).toBeNull()
      expect(store.pending).toBe(false)
      expect(store.error).toBeNull()
    })

    // A button of the store on the order's confirmation, pressed as it arrives.
    it('starts the next cart with a product added meanwhile, once the session let the old one go', async () => {
      const cleared = deferred<unknown>()
      const next = makeCart({ items: [{ id: 9, product: { id: 1 } }] })
      store.cart = twoLineCart()
      api.routes({ '/api/cart/clear-session': () => cleared.promise, '/api/cart/items': next })

      const cleaning = store.cleanCartState()
      await flushPromises()
      expect([store.cart, store.pending]).toEqual([null, true])
      const adding = store.createCartItem({ product: 1, quantity: 1 })
      await flushPromises()
      expect(api.callsTo('/api/cart/items')).toHaveLength(0)

      cleared.resolve({})
      await Promise.all([cleaning, adding])
      expect(api.callsTo('/api/cart/items')).toHaveLength(1)
      expect([store.cart, store.pending]).toEqual([next, false])
    })

    describe('ends what was asked of the old one', () => {
      const lines = (...products: number[]) => makeCart({ items: products.map(id => ({ id, product: { id } })) })
      /** How each change ended: what it rejected with, if it did. */
      const outcomeOf = (change: Promise<unknown>) => change.then(() => 'done', error => isAborted(error) ? 'aborted' : error)
      const CHANGES: [string, string, () => Promise<unknown>][] = [
        ['an add', '/api/cart/items', () => store.createCartItem({ product: 1, quantity: 1 })],
        ['a quantity', '/api/cart/items/*', () => store.updateCartItem(1, { quantity: 3 })],
        ['a removal', '/api/cart/items/*', () => store.deleteCartItem(1)],
        ['an emptying', '/api/cart', () => store.clearCart()],
        ['a coupon', '/api/cart/coupon', () => store.changeCart(signal => api('/api/cart/coupon', { method: 'POST', signal }))],
        ['the assistant\'s cart', '/api/cart/claim', () => store.claimCart('cart-uuid')],
      ]

      it.each(CHANGES)('%s still on its way: its call is aborted, and an answer that comes all the same is not taken', async (_name, route, change) => {
        const old = deferred<unknown>()
        store.cart = twoLineCart()
        api.routes({ [route]: () => old.promise, '/api/cart/clear-session': {} })
        const outcome = outcomeOf(change())
        await flushPromises()
        const { signal } = api.callsTo(route)[0]!.options as { signal: AbortSignal }

        await store.cleanCartState()
        expect([signal.aborted, store.cart, store.pending]).toEqual([true, null, false])

        old.resolve(lines(7, 1))
        // The assistant's own call has nobody who waits for how it ends.
        expect(await outcome).toBe(route === '/api/cart/claim' ? 'done' : 'aborted')
        expect([store.cart, store.error]).toEqual([null, null])
      })

      it('and holds what the shopper adds to the next one, whatever answers after it', async () => {
        const old = deferred<unknown>()
        const answers = [() => old.promise, () => lines(2)]
        api.routes({ '/api/cart/items': () => answers.shift()!(), '/api/cart/clear-session': {} })
        const first = outcomeOf(store.createCartItem({ product: 1, quantity: 1 }))
        await flushPromises()
        await store.cleanCartState()

        await store.createCartItem({ product: 2, quantity: 1 })
        old.resolve(lines(7, 1))

        expect(await first).toBe('aborted')
        expect([api.callsTo('/api/cart/items').length, store.getCartProductIds]).toEqual([2, [2]])
      })

      it('and sends nothing that was still in the queue', async () => {
        const old = deferred<unknown>()
        api.routes({ '/api/cart/items': () => old.promise, '/api/cart/clear-session': {} })
        const asked = [1, 3].map(product => outcomeOf(store.createCartItem({ product, quantity: 1 })))
        await flushPromises()

        await store.cleanCartState()
        old.resolve(lines(7, 1))

        expect(await Promise.all(asked)).toEqual(['aborted', 'aborted'])
        expect([api.callsTo('/api/cart/items').length, store.cart]).toEqual([1, null])
      })
    })

    // Its answer names the cart in the cookie, so an old one would bring it back.
    it.each([
      ['refreshCart', () => store.refreshCart()],
      ['setupCart', () => store.setupCart()],
    ] as const)('ends a read of the old one still on its way (%s), which is no failure', async (_name, read) => {
      const logged = vi.spyOn(log, 'error')
      const old = deferred<unknown>()
      api.routes({ '/api/cart/clear-session': {}, '/api/cart': () => old.promise })
      const reading = read()
      await flushPromises()
      const { signal } = api.callsTo('/api/cart')[0]!.options as { signal: AbortSignal }

      await store.cleanCartState()
      old.resolve(twoLineCart())
      await reading

      expect([signal.aborted, store.cart, store.pending, logged.mock.calls]).toEqual([true, null, false, []])
    })

    it('holds a read and the assistant\'s cart back until the session has let the old one go', async () => {
      const cleared = deferred<unknown>()
      const next = twoLineCart()
      api.routes({ '/api/cart/clear-session': () => cleared.promise, '/api/cart': next, '/api/cart/claim': next })

      const cleaning = store.cleanCartState()
      const asked = [store.refreshCart(), store.claimCart('cart-uuid')]
      await flushPromises()
      expect([api.callsTo('/api/cart').length, api.callsTo('/api/cart/claim').length]).toEqual([0, 0])

      cleared.resolve({})
      await Promise.all([cleaning, ...asked])
      expect([api.callsTo('/api/cart').length, api.callsTo('/api/cart/claim').length, store.cart]).toEqual([1, 1, next])
    })

    it('lets go one after the other when it is asked twice, each of them to its end', async () => {
      const first = deferred<unknown>()
      const answers = [() => first.promise, () => ({})]
      api.routes({ '/api/cart/clear-session': () => answers.shift()!() })

      const both = Promise.all([store.cleanCartState(), store.cleanCartState()])
      await flushPromises()
      expect([api.callsTo('/api/cart/clear-session').length, store.pending]).toEqual([1, true])
      first.resolve({})

      expect([await both, api.callsTo('/api/cart/clear-session').length, store.pending]).toEqual([[true, true], 2, false])
    })
  })

  describe('analytics', () => {
    it('fires add_to_cart on every vendor, valued from the returned cart', async () => {
      api.routes({ '/api/cart/items': twoLineCart() })

      await store.createCartItem({ product: 1, quantity: 2 })

      expect(pixels.meta.trackAddToCart).toHaveBeenCalledWith({
        currency: 'EUR',
        value: 100,
        contentIds: ['1'],
        contents: [{ id: '1', quantity: 2, itemPrice: 50 }],
        contentType: 'product',
      }, { eventID: undefined })
      expect(pixels.tiktok.trackAddToCart).toHaveBeenCalledWith({
        currency: 'EUR',
        value: 100,
        contentType: 'product',
        contents: [{ contentId: '1', quantity: 2, price: 50 }],
      })
      expect(pixels.openai.trackItemsAdded).toHaveBeenCalledWith({
        currency: 'EUR',
        amount: 100,
        contents: [{ id: '1', contentType: 'product', quantity: 2 }],
      })
      expect(pixels.googleAds.trackAddToCart).toHaveBeenCalledWith({ currency: 'EUR', value: 100 })
      expect(pixels.ga4.trackAddToCart).toHaveBeenCalledWith({
        currency: 'EUR',
        value: 100,
        items: [{ item_id: '1', item_name: 'Προϊόν 1', quantity: 2, price: 50 }],
      })
      expect(pixels.ga4.trackRemoveFromCart).not.toHaveBeenCalled()
    })

    it('values an add at the product\'s final (VAT-in) price, not its net price', async () => {
      // Net 50 at 24% VAT: finalPrice 62.
      api.routes({ '/api/cart/items': makeCart({ items: [{ id: 1, product: { id: 1, price: 50, vatPercent: 24 } }] }) })

      await store.createCartItem({ product: 1, quantity: 1 })

      expect(pixels.googleAds.trackAddToCart).toHaveBeenCalledWith({ currency: 'EUR', value: 62 })
    })

    it('values an offered product at its offer price, and Meta\'s copy at the product\'s own, as the server\'s', async () => {
      api.routes({ '/api/cart/items': twoLineCart() })

      await store.createCartItem({ product: 1, quantity: 1 }, { offerPrice: 25 })

      expect(pixels.ga4.trackAddToCart).toHaveBeenCalledWith({
        currency: 'EUR',
        value: 25,
        items: [{ item_id: '1', item_name: 'Προϊόν 1', quantity: 1, price: 25 }],
      })
      expect(pixels.tiktok.trackAddToCart).toHaveBeenCalledWith(expect.objectContaining({ value: 25, contents: [{ contentId: '1', quantity: 1, price: 25 }] }))
      expect(pixels.openai.trackItemsAdded).toHaveBeenCalledWith(expect.objectContaining({ amount: 25 }))
      expect(pixels.googleAds.trackAddToCart).toHaveBeenCalledWith({ currency: 'EUR', value: 25 })
      expect(pixels.meta.trackAddToCart).toHaveBeenCalledWith(
        expect.objectContaining({ value: 50, contents: [{ id: '1', quantity: 1, itemPrice: 50 }] }),
        { eventID: undefined },
      )
    })

    it('counts the refreshed line\'s quantity when the add named none', async () => {
      api.routes({ '/api/cart/items': twoLineCart({ quantity1: 3 }) })

      await store.createCartItem({ product: 1 } as CartItemCreateRequest)

      expect(pixels.googleAds.trackAddToCart).toHaveBeenCalledWith({ currency: 'EUR', value: 150 })
    })

    it('fires nothing when the added product is missing from the returned cart', async () => {
      api.routes({ '/api/cart/items': twoLineCart() })

      await store.createCartItem({ product: 999, quantity: 1 })

      for (const track of allTrackers()) expect(track).not.toHaveBeenCalled()
    })

    it('fires add_to_cart for the increase only when an update raises the quantity', async () => {
      store.cart = twoLineCart()
      api.routes({ '/api/cart/items/*': twoLineCart({ quantity1: 5 }) })

      await store.updateCartItem(1, { quantity: 5 })

      // 2 → 5 is three units added.
      expect(pixels.ga4.trackAddToCart).toHaveBeenCalledWith({
        currency: 'EUR',
        value: 150,
        items: [{ item_id: '1', item_name: 'Προϊόν 1', quantity: 3, price: 50 }],
      })
      expect(pixels.meta.trackAddToCart).toHaveBeenCalledOnce()
      expect(pixels.ga4.trackRemoveFromCart).not.toHaveBeenCalled()
    })

    it('fires only GA4\'s remove_from_cart when an update lowers the quantity', async () => {
      store.cart = twoLineCart()
      api.routes({ '/api/cart/items/*': twoLineCart({ quantity1: 1 }) })

      await store.updateCartItem(1, { quantity: 1 })

      expect(pixels.ga4.trackRemoveFromCart).toHaveBeenCalledWith({
        currency: 'EUR',
        value: 50,
        items: [{ item_id: '1', item_name: 'Προϊόν 1', quantity: 1, price: 50 }],
      })
      expect(pixels.meta.trackAddToCart).not.toHaveBeenCalled()
      expect(pixels.ga4.trackAddToCart).not.toHaveBeenCalled()
    })

    it('fires nothing when an update keeps the quantity', async () => {
      store.cart = twoLineCart()
      api.routes({ '/api/cart/items/*': twoLineCart() })

      await store.updateCartItem(1, { quantity: 2 })

      for (const track of allTrackers()) expect(track).not.toHaveBeenCalled()
    })

    it('counts a line the cart did not hold yet from zero, with no impression', async () => {
      // The local cart is stale: line 5 exists only on the server.
      store.cart = twoLineCart()
      useRecommendationAttribution().remember(5, Promise.resolve(IMPRESSION))
      api.routes({
        '/api/cart/items/*': makeCart({ items: [{ id: 5, quantity: 3, product: { id: 5, price: 10, vatPercent: 0 } }] }),
      })

      await store.updateCartItem(5, { quantity: 3 })

      expect(api.callsTo('/api/cart/items/5')[0]!.options.body).toEqual({ quantity: 3 })
      expect(pixels.ga4.trackAddToCart).toHaveBeenCalledWith({
        currency: 'EUR',
        value: 30,
        items: [{ item_id: '5', item_name: 'Προϊόν 5', quantity: 3, price: 10 }],
      })
    })

    it('fires remove_from_cart for the whole line when it is deleted', async () => {
      store.cart = twoLineCart()
      api.routes({ '/api/cart': makeCart({ items: [] }) })

      await store.deleteCartItem(1)

      expect(pixels.ga4.trackRemoveFromCart).toHaveBeenCalledWith({
        currency: 'EUR',
        value: 100,
        items: [{ item_id: '1', item_name: 'Προϊόν 1', quantity: 2, price: 50 }],
      })
      expect(pixels.meta.trackAddToCart).not.toHaveBeenCalled()
    })

    it('fires nothing when deleting a line the cart does not hold', async () => {
      store.cart = twoLineCart()
      api.routes({ '/api/cart': twoLineCart() })

      await store.deleteCartItem(999)

      for (const track of allTrackers()) expect(track).not.toHaveBeenCalled()
    })

    /** The id the request that writes the cart sends for Meta's server copy of the AddToCart. */
    describe('the event id shared with the server', () => {
      const EVENT_ID = 'b7c1f0a2d94e4f6b8a1c3e5d7f9a0b12'
      const sentHeaders = (url: string) => api.callsTo(url)[0]?.options.headers

      it.each([
        ['an added line', '/api/cart/items', () => store.createCartItem({ product: 1, quantity: 1 })],
        ['a raised quantity', '/api/cart/items/1', () => store.updateCartItem(1, { quantity: 4 })],
      ])('is sent with %s and is the pixel event\'s id', async (_case, url, change) => {
        pixels.meta.serverEventId.mockReturnValue(EVENT_ID)
        store.cart = twoLineCart()
        api.routes({ '/api/cart/items': twoLineCart({ quantity1: 4 }), '/api/cart/items/1': twoLineCart({ quantity1: 4 }) })

        await change()

        expect(sentHeaders(url)).toEqual({ 'X-Meta-Event-Id': EVENT_ID })
        expect(pixels.meta.trackAddToCart).toHaveBeenCalledExactlyOnceWith(expect.anything(), { eventID: EVENT_ID })
      })

      it('is not sent when the server is not to be told: no pixel or no advertising consent', async () => {
        pixels.meta.serverEventId.mockReturnValue(undefined)
        api.routes({ '/api/cart/items': twoLineCart() })

        await store.createCartItem({ product: 1, quantity: 1 })

        expect(sentHeaders('/api/cart/items')).toEqual({})
        expect(pixels.meta.trackAddToCart).toHaveBeenCalledExactlyOnceWith(expect.anything(), { eventID: undefined })
      })
    })

    it('tracks a server-side change (reorder) through trackCartQuantityChange', () => {
      store.cart = twoLineCart()

      store.trackCartQuantityChange(1, 3, 50, undefined, undefined, undefined)

      expect(pixels.meta.trackAddToCart).toHaveBeenCalledWith({
        currency: 'EUR',
        value: 150,
        contentIds: ['1'],
        contents: [{ id: '1', quantity: 3, itemPrice: 50 }],
        contentType: 'product',
      }, { eventID: undefined })
    })

    it('ignores a zero change', () => {
      store.trackCartQuantityChange(1, 0, 50, undefined, undefined, undefined)

      for (const track of allTrackers()) expect(track).not.toHaveBeenCalled()
    })

    it.each([
      ['the cart\'s own currency', 'USD', 'USD'],
      ['the store currency when there is no cart', null, 'CHF'],
    ])('reports %s', (_case, cartCurrency, expected) => {
      setTenant({ defaultCurrency: 'CHF' })
      store.cart = cartCurrency ? twoLineCart({ currency: cartCurrency }) : null

      store.trackCartQuantityChange(1, 1, 50, undefined, undefined, undefined)

      expect(pixels.googleAds.trackAddToCart).toHaveBeenCalledWith({ currency: expected, value: 50 })
    })

    it('never lets a failing pixel break the cart', async () => {
      pixels.meta.trackAddToCart.mockImplementation(() => {
        throw new Error('fbq blocked')
      })
      api.routes({ '/api/cart': twoLineCart() })

      await expect(store.createCartItem({ product: 1, quantity: 1 })).resolves.toBeUndefined()
      expect(store.error).toBeNull()
      expect(() => store.trackCartQuantityChange(1, 1, 50, undefined, undefined, undefined)).not.toThrow()
    })
  })
})
