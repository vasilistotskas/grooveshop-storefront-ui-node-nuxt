import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { defineComponent, h, onErrorCaptured } from 'vue'
import { resolve } from 'node:path'
import YAML from 'yaml'
import type { OrderDetail, PayWay } from '~~/shared/openapi/types.gen'
import CheckoutSuccess from '~/components/Storefront/CheckoutSuccess.vue'
import WebsideCheckoutSuccess from '~/components/variants/webside/Storefront/CheckoutSuccess.vue'
import { useCartStore } from '~/stores/cart'
import { REPO, parseSfc } from '~~/test/helpers/sourceText'
import { makeAnalyticsPurchase, makeOrder, makeOrderItem } from '~~/test/fixtures/order'
import { makePayWay } from '~~/test/fixtures/payWay'
import { makeBoxNowLocker, makeBoxNowShipment } from '~~/test/fixtures/boxnow'
import { fixtureUuid, makeProduct } from '~~/test/fixtures/product'
import { failWith, type ApiRoutes } from '~~/test/helpers/api'
import { componentTexts } from '~~/test/helpers/componentTexts'
import payNowSource from '~/components/Order/PayNow.vue?raw'
import stillCheckingSource from '~/components/Checkout/StillChecking.vue?raw'
import signInSource from '~/components/Checkout/SuccessSignIn.vue?raw'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { inlineCopy } from '~~/test/helpers/inlineCopy'
import { PUSH_KEY, fakePush, removeFakePush } from '~~/test/helpers/webPush'

// Each design's sign-up form, lazy on the page: replaced by what the page
// hands it (the sign-up itself is the form's own suite).
vi.mock('~/components/Account/Signup/Form.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return { default: defineComponent({
    props: { email: { type: String, default: '' } },
    setup: props => () => h('div', { 'data-signup': 'default', 'data-email': props.email }),
  }) }
})
vi.mock('~/components/variants/webside/Account/Signup/Form.vue', async () => {
  const { defineComponent, h } = await import('vue')
  return { default: defineComponent({
    props: { email: { type: String, default: '' }, embedded: { type: Boolean, default: false } },
    setup: props => () => h('div', { 'data-signup': props.embedded ? 'webside embedded' : 'webside', 'data-email': props.email }),
  }) }
})

/**
 * The order-confirmation page. Arriving from a payment provider it
 * polls the order until the provider's webhook lands — 5 tries for
 * Stripe, 15 for Viva (whose webhooks are slow), 2s apart, then every
 * 10s until five minutes after arrival — and stops early on a paid or
 * terminal status. An offline order (`placed`,
 * COD) is final on arrival and never polls. The local cart is cleared
 * once per order, whatever the URL is reopened with.
 *
 * Both trees run the same verification script, so that suite runs over
 * both; the default tree's own layout (heading, what happens next, the
 * summary and the ways on) has its own suite below.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

const { route } = vi.hoisted(() => ({
  route: { params: { uuid: '' } as Record<string, string>, query: {} as Record<string, string> },
}))
// The arrival a shopper's history entry holds (`app/utils/checkoutArrival.ts`).
mockNuxtImport('readCheckoutArrival', () => () => route.params.uuid
  ? {
      orderUuid: route.params.uuid,
      sessionId: route.query.session_id,
      vivaOrderCode: route.query.s,
      placed: route.query.placed === '1',
    }
  : undefined)

// The purchase trackers are not what the page's drawing is about; stubbed so
// a mount never loads a vendor script, and held apart to say which of them
// reported a purchase.
const purchases = vi.hoisted(() => ({
  meta: vi.fn(),
  tiktok: vi.fn(),
  openai: vi.fn(),
  ga4: vi.fn(),
  googleAds: vi.fn(),
  clarity: vi.fn(),
}))
const ga4CheckoutError = vi.hoisted(() => vi.fn())
mockNuxtImport('useMetaPixel', () => () => ({ trackPurchase: purchases.meta }))
mockNuxtImport('useTikTokPixel', () => () => ({ trackCompletePayment: purchases.tiktok }))
mockNuxtImport('useOpenAIPixel', () => () => ({ trackOrderCreated: purchases.openai }))
mockNuxtImport('useGA4', () => () => ({ trackPurchase: purchases.ga4, trackCheckoutError: ga4CheckoutError }))
mockNuxtImport('useGoogleAds', () => () => ({ trackPurchase: purchases.googleAds }))
mockNuxtImport('useClarity', () => () => ({ trackPurchase: purchases.clarity }))

const { session } = vi.hoisted(() => ({ session: { loggedIn: false } }))
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(session.loggedIn),
  user: ref(session.loggedIn ? { id: 7 } : null),
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

const UUID = fixtureUuid(7, 1)
const ORDER_URL = `/api/orders/uuid/${UUID}`
const POLL_INTERVAL = 2000
const SLOW_POLL_INTERVAL = 10_000
const PAYMENT_WAIT = 5 * 60_000

/** A Stripe order of 42€ (39€ of items + 3€ shipping), not yet paid. */
function order(overrides: Partial<OrderDetail> = {}): OrderDetail {
  return makeOrder({
    id: 1001,
    uuid: UUID,
    amountDue: 42,
    shippingPrice: 3,
    totalPriceItems: 39,
    totalPriceExtra: 3,
    payWayKey: 'STRIPE',
    isCollectedOnDelivery: false,
    ...overrides,
  })
}

/** The store's active pay ways (`useStorePayWays`): none unless a test sets them. */
let payWays: PayWay[] = []
beforeEach(() => {
  payWays = []
})

/** Answer `table`, with the store's pay ways beside it. */
function serve(table: ApiRoutes) {
  api.routes({
    '/api/pay-way': () => ({ count: payWays.length, next: null, previous: null, results: payWays }),
    ...table,
  })
}

/**
 * Serve the order: the first answer is what the page loads with, each
 * later one what a refresh sees (the last repeats).
 */
function serveOrders(...answers: Array<OrderDetail | (() => never)>) {
  let served = 0
  serve({
    [ORDER_URL]: () => {
      const next = answers[Math.min(served, answers.length - 1)]!
      served++
      return typeof next === 'function' ? next() : next
    },
  })
}

const refreshes = () => api.callsTo(ORDER_URL).length - 1

describe.each([
  ['default', CheckoutSuccess, 'app/components/Storefront/CheckoutSuccess.vue'],
  ['webside', WebsideCheckoutSuccess, 'app/components/variants/webside/Storefront/CheckoutSuccess.vue'],
])('CheckoutSuccess (%s tree)', (tree, Component, file) => {
  const block = parseSfc(resolve(REPO, file)).customBlocks.find(b => b.type === 'i18n')!
  const messages = YAML.parse(block.content).el

  // Every mount is unmounted after its test (enableAutoUnmount in
  // test/fixtures/setup/nuxt.ts), so no page keeps polling into the next.
  const mount = () => mountSuspended(Component, { route: false })

  /**
   * The error the page's setup throws. Captured by a parent, as Nuxt's
   * error handling would; only the FIRST one counts — Vue still renders
   * the component whose setup threw, which fails on its missing
   * bindings right after.
   */
  async function setupError(): Promise<unknown> {
    let captured: unknown
    const Parent = defineComponent({
      setup() {
        onErrorCaptured((error) => {
          captured ??= error
          return false
        })
        return () => h(Component)
      },
    })
    await mountSuspended(Parent, { route: false })
    await flushPromises()
    return captured
  }

  beforeEach(() => {
    clearNuxtData()
    localStorage.clear()
    route.params = { uuid: UUID }
    route.query = {}
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('payment verification', () => {
    it('gives a Stripe order 5 attempts and then says the payment is processing', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order())
      const wrapper = await mount()

      expect(wrapper.text()).toContain(messages.verifying.payment)
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 5 + SLOW_POLL_INTERVAL - 1)

      expect(refreshes()).toBe(5)
      expect(wrapper.text()).not.toContain(messages.verifying.payment)
      expect(wrapper.text()).toContain(messages.payment.processing.title)
    })

    it('gives a Viva order 15 attempts', async () => {
      route.query = { s: '7310000000000' }
      serveOrders(order({ payWayKey: 'VIVA_WALLET' }))
      await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 14)
      expect(refreshes()).toBe(14)
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 5)
      expect(refreshes()).toBe(15)
    })

    it('waits the interval before each attempt', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order())
      await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL - 1)
      expect(refreshes()).toBe(0)
      await vi.advanceTimersByTimeAsync(1)
      expect(refreshes()).toBe(1)
    })

    it('stops as soon as the webhook marks the order paid', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order(), order(), order({ isPaid: true, paymentStatus: 'COMPLETED' }))
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 10)

      expect(refreshes()).toBe(2)
      expect(wrapper.text()).toContain(messages.payment.completed.title)
    })

    it.each([['FAILED'], ['CANCELED'], ['REFUNDED'], ['COMPLETED']])(
      'stops on the terminal status %s even while unpaid',
      async (paymentStatus) => {
        route.query = { session_id: 'cs_test_1' }
        serveOrders(order(), order({ paymentStatus: paymentStatus as OrderDetail['paymentStatus'] }))
        await mount()

        await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 10)

        expect(refreshes()).toBe(1)
      },
    )

    // A webhook can land after the fast attempts: the page goes on asking,
    // slower, saying the payment is processing, until five minutes after
    // the shopper arrived.
    it('then asks every 10s until five minutes after arrival', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order())
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 5 + SLOW_POLL_INTERVAL - 1)
      expect(refreshes()).toBe(5)
      await vi.advanceTimersByTimeAsync(1)
      expect(refreshes()).toBe(6)
      expect(wrapper.text()).not.toContain(messages.verifying.payment)
      expect(wrapper.text()).toContain(messages.payment.processing.title)

      await vi.advanceTimersByTimeAsync(PAYMENT_WAIT - POLL_INTERVAL * 5 - SLOW_POLL_INTERVAL)
      expect(refreshes()).toBe(5 + (PAYMENT_WAIT - POLL_INTERVAL * 5) / SLOW_POLL_INTERVAL)
      await vi.advanceTimersByTimeAsync(PAYMENT_WAIT)
      expect(refreshes()).toBe(5 + (PAYMENT_WAIT - POLL_INTERVAL * 5) / SLOW_POLL_INTERVAL)
      expect(wrapper.text()).toContain(messages.payment.processing.title)
    })

    it('stops the slower asking once the page is left', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order())
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 5 + SLOW_POLL_INTERVAL)
      expect(refreshes()).toBe(6)
      wrapper.unmount()
      await vi.advanceTimersByTimeAsync(PAYMENT_WAIT)

      expect(refreshes()).toBe(6)
    })

    it('leaves no wait behind once the page is left', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order())
      const setTimer = vi.spyOn(globalThis, 'setTimeout')
      const clearTimer = vi.spyOn(globalThis, 'clearTimeout')
      const wrapper = await mount()
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 5 + SLOW_POLL_INTERVAL / 2)
      const slowWait = setTimer.mock.calls.findLastIndex(([, ms]) => ms === SLOW_POLL_INTERVAL)
      expect(slowWait).toBeGreaterThanOrEqual(0)

      wrapper.unmount()

      expect(clearTimer).toHaveBeenCalledWith(setTimer.mock.results[slowWait]!.value)
    })

    it('stops polling once the page is left', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order())
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL)
      expect(refreshes()).toBe(1)
      wrapper.unmount()
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 10)

      expect(refreshes()).toBe(1)
    })

    it('keeps polling through a failed refetch and still ends the verification', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order(), failWith(502))
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 5)

      expect(refreshes()).toBe(5)
      expect(wrapper.text()).not.toContain(messages.verifying.payment)
    })

    // A failed poll used to reset the page's order to its empty default
    // (Nuxt clears `data` on a failed refetch): every total, line and the
    // order number vanished from the confirmation mid-poll.
    it('keeps the order on screen through a failed poll, and takes the next answer', async () => {
      route.query = { session_id: 'cs_test_1' }
      const paid = order({ isPaid: true, paymentStatus: 'COMPLETED' })
      serveOrders(order(), failWith(502), paid)
      const wrapper = await mount()
      const email = order().email!

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL)
      expect(wrapper.text()).toContain(email)

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL)
      expect(wrapper.text()).toContain(email)
      expect(wrapper.text()).toContain(messages.payment.completed.title)
      expect(refreshes()).toBe(2)
    })

    it('treats an order already paid on arrival as verified, without polling', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order({ isPaid: true, paymentStatus: 'COMPLETED' }))
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 10)

      expect(refreshes()).toBe(0)
      expect(wrapper.text()).toContain(messages.payment.completed.title)
    })

    it('never polls a cash-on-delivery order and tells the shopper they pay on delivery', async () => {
      route.query = { placed: '1' }
      serveOrders(order({ payWayKey: 'PAY_ON_DELIVERY', isCollectedOnDelivery: true }))
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 10)

      expect(refreshes()).toBe(0)
      expect(wrapper.text()).toContain(messages.payment.on_delivery.title)
      expect(wrapper.text()).not.toContain(messages.verifying.payment)
    })

    it('reports the purchase of a real arrival', async () => {
      localStorage.clear()
      route.query = { placed: '1' }
      serveOrders(order({ payWayKey: 'PAY_ON_DELIVERY', isCollectedOnDelivery: true, metaEventIds: { purchase: 'event-1' } }))

      await mount()
      await flushPromises()

      expect(purchases.meta).toHaveBeenCalledOnce()
      expect(purchases.meta.mock.calls[0]?.[1]).toEqual({ eventID: 'event-1' })
      expect(purchases.tiktok).toHaveBeenCalledOnce()
      expect(purchases.openai).toHaveBeenCalledOnce()
      expect(purchases.ga4).toHaveBeenCalledOnce()
      expect(purchases.googleAds).toHaveBeenCalledOnce()
      expect(purchases.clarity).toHaveBeenCalledExactlyOnceWith()
    })

    it('gives GA4 Django\'s purchase figures, the ones the server-side purchase sends', async () => {
      localStorage.clear()
      route.query = { placed: '1' }
      const figures = makeAnalyticsPurchase({
        value: 36.61,
        tax: 9.65,
        shipping: 3.63,
        items: [
          { itemId: '1', itemName: 'Κούπα', quantity: 2, price: 15.24, discount: 3.06 },
          { itemId: '2', itemName: 'Πετσέτα', quantity: 1, price: 6.13 },
        ],
      })
      serveOrders(order({
        payWayKey: 'PAY_ON_DELIVERY',
        isCollectedOnDelivery: true,
        items: [
          makeOrderItem({ id: 1, product: makeProduct({ id: 1 }), price: 22.7, quantity: 2 }),
          makeOrderItem({ id: 2, product: makeProduct({ id: 2 }), price: 7.6, quantity: 1 }),
        ],
        analyticsPurchase: figures,
      }))

      await mount()
      await flushPromises()

      expect(purchases.ga4.mock.calls[0]?.[0]).toMatchObject({
        currency: 'EUR',
        value: 36.61,
        tax: 9.65,
        shipping: 3.63,
        items: [
          expect.objectContaining({ item_id: '1', price: 15.24, discount: 3.06, quantity: 2 }),
          expect.objectContaining({ item_id: '2', price: 6.13, quantity: 1 }),
        ],
      })
    })

    it('reports no GA4 purchase for an order Django has no figures for, as the server does not', async () => {
      localStorage.clear()
      route.query = { placed: '1' }
      serveOrders(order({ payWayKey: 'PAY_ON_DELIVERY', isCollectedOnDelivery: true, analyticsPurchase: null }))

      await mount()
      await flushPromises()

      expect(purchases.ga4).not.toHaveBeenCalled()
      expect(purchases.googleAds).toHaveBeenCalledOnce()
      expect(purchases.clarity).toHaveBeenCalledExactlyOnceWith()
    })

    // The Meta event id exists only with ad consent. A shopper who allowed
    // analytics and declined ads is still counted by the trackers that need
    // no id; only Meta's browser leg, which dedups on it, is left out.
    it('reports the purchase to every tracker but Meta when the order has no Meta event id', async () => {
      localStorage.clear()
      route.query = { placed: '1' }
      serveOrders(order({ payWayKey: 'PAY_ON_DELIVERY', isCollectedOnDelivery: true, metaEventIds: {} }))

      await mount()
      await flushPromises()

      expect(purchases.meta).not.toHaveBeenCalled()
      expect(purchases.tiktok).toHaveBeenCalledOnce()
      expect(purchases.openai).toHaveBeenCalledOnce()
      expect(purchases.ga4).toHaveBeenCalledOnce()
      expect(purchases.googleAds).toHaveBeenCalledOnce()
    })

    // TikTok and OpenAI do not dedup: a reload must not count the sale again.
    it('does not report it again when this browser already did', async () => {
      localStorage.clear()
      markPurchaseReported(UUID)
      route.query = { placed: '1' }
      serveOrders(order({ payWayKey: 'PAY_ON_DELIVERY', isCollectedOnDelivery: true, metaEventIds: { purchase: 'event-1' } }))

      await mount()
      await flushPromises()

      expect(Object.values(purchases).map(spy => spy.mock.calls.length)).toEqual([0, 0, 0, 0, 0, 0])
    })

    it('sends GA4 purchase with shipping, named items, and customer_type="new" only for a signed-in first order', async () => {
      localStorage.clear()
      route.query = { placed: '1' }
      serveOrders(order({
        user: 7,
        isFirstOrder: true,
        payWayKey: 'PAY_ON_DELIVERY',
        isCollectedOnDelivery: true,
        shippingPrice: 3,
        amountDue: 42,
        items: [makeOrderItem({
          id: 1,
          product: makeProduct({ id: 1, brandName: 'Acme' }),
          productName: 'Πληκτρολόγιο',
          price: 39,
          quantity: 1,
        })],
        // 39.00 and 3.00 shipping at 24% VAT, as Django reports them.
        analyticsPurchase: makeAnalyticsPurchase(),
      }))

      await mount()
      await flushPromises()

      expect(purchases.ga4).toHaveBeenCalledExactlyOnceWith({
        transaction_id: '1001',
        currency: 'EUR',
        value: 31.45,
        tax: 8.13,
        shipping: 2.42,
        coupon: undefined,
        customer_type: 'new',
        items: [{ item_id: '1', item_name: 'Πληκτρολόγιο', item_brand: 'Acme', price: 31.45, quantity: 1 }],
      })
    })

    it.each([
      ['a guest first order', { user: null, isFirstOrder: true }],
      ['a signed-in repeat order (no 540-day cutoff)', { user: 7, isFirstOrder: false }],
    ])('omits customer_type on GA4 purchase for %s', async (_label, overrides) => {
      localStorage.clear()
      route.query = { placed: '1' }
      serveOrders(order({
        payWayKey: 'PAY_ON_DELIVERY',
        isCollectedOnDelivery: true,
        ...overrides,
      }))

      await mount()
      await flushPromises()

      expect(purchases.ga4).toHaveBeenCalledOnce()
      expect(purchases.ga4.mock.calls[0]?.[0]).not.toHaveProperty('customer_type')
    })

    // How many times each tracker reported a purchase: Meta, TikTok, OpenAI,
    // GA4, Google Ads, Clarity.
    const purchaseCounts = () => Object.values(purchases).map(spy => spy.mock.calls.length)

    // An online payment is a sale once the provider confirmed it: the moment
    // Django's server-side purchase reports it (`order_paid`). A payment that
    // fails is no tracker's purchase.
    it('reports an online payment\'s purchase once the provider confirmed it', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(
        order({ paymentStatus: 'PENDING', metaEventIds: { purchase: 'event-1' } }),
        order({ paymentStatus: 'COMPLETED', isPaid: true, metaEventIds: { purchase: 'event-1' } }),
      )

      await mount()
      await flushPromises()
      expect(purchaseCounts()).toEqual([0, 0, 0, 0, 0, 0])

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL)
      await flushPromises()

      expect(purchaseCounts()).toEqual([1, 1, 1, 1, 1, 1])
    })

    // Past the fast attempts the page still asks, and a confirmation then is
    // reported as one: once, with no read after it.
    it('reports an online payment confirmed after the fast attempts, once, and stops asking', async () => {
      route.query = { session_id: 'cs_test_1' }
      const pending = order({ paymentStatus: 'PENDING', metaEventIds: { purchase: 'event-1' } })
      const paid = order({ paymentStatus: 'COMPLETED', isPaid: true, metaEventIds: { purchase: 'event-1' } })
      // The load, the 5 fast reads and the first slow one see it pending.
      serveOrders(...Array.from({ length: 7 }, () => pending), paid)
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 5)
      expect(refreshes()).toBe(5)
      expect(purchaseCounts()).toEqual([0, 0, 0, 0, 0, 0])

      await vi.advanceTimersByTimeAsync(SLOW_POLL_INTERVAL * 2)
      expect(refreshes()).toBe(7)
      expect(wrapper.text()).toContain(messages.payment.completed.title)
      expect(purchaseCounts()).toEqual([1, 1, 1, 1, 1, 1])

      await vi.advanceTimersByTimeAsync(PAYMENT_WAIT)
      expect(refreshes()).toBe(7)
      expect(purchaseCounts()).toEqual([1, 1, 1, 1, 1, 1])
    })

    // Part of a gift card went back before the rest was paid: Django reads it
    // as partly refunded, and it is a sale all the same.
    it('reports a paid, partly refunded order\'s purchase, says it is paid and asks no more', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(
        order({ paymentStatus: 'PENDING', metaEventIds: { purchase: 'event-1' } }),
        order({ paymentStatus: 'PARTIALLY_REFUNDED', paymentMethod: 'stripe', metaEventIds: { purchase: 'event-1' } }),
      )
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(PAYMENT_WAIT)
      await flushPromises()

      expect(refreshes()).toBe(1)
      expect(wrapper.text()).toContain(messages.payment.completed.title)
      expect(purchaseCounts()).toEqual([1, 1, 1, 1, 1, 1])
    })

    it('takes an order already paid and partly refunded on arrival as verified, and reports it once', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order({ paymentStatus: 'PARTIALLY_REFUNDED', paymentMethod: 'stripe', metaEventIds: { purchase: 'event-1' } }))
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(PAYMENT_WAIT)
      await flushPromises()

      expect(refreshes()).toBe(0)
      expect(wrapper.text()).toContain(messages.payment.completed.title)
      expect(purchaseCounts()).toEqual([1, 1, 1, 1, 1, 1])
    })

    // The other way an order reads partly refunded: a charge that did not
    // match, booked for review and never marked paid.
    it('reports no purchase for a partly refunded charge that was never marked paid', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order({ paymentStatus: 'PARTIALLY_REFUNDED', paymentMethod: '', metaEventIds: { purchase: 'event-1' } }))
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 5)
      await flushPromises()

      expect(wrapper.text()).toContain(messages.payment.processing.title)
      expect(purchaseCounts()).toEqual([0, 0, 0, 0, 0, 0])
    })

    it('reports no purchase for an online payment the provider answered as failed', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(
        order({ paymentStatus: 'PENDING', metaEventIds: { purchase: 'event-1' } }),
        order({ paymentStatus: 'FAILED', metaEventIds: { purchase: 'event-1' } }),
      )

      await mount()
      await flushPromises()
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL)
      await flushPromises()

      expect(purchaseCounts()).toEqual([0, 0, 0, 0, 0, 0])
    })

    it('reports GA4 checkout_error once when the provider answers FAILED on a checkout return', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(order({ paymentStatus: 'PENDING' }), order({ paymentStatus: 'FAILED' }))

      await mount()
      await flushPromises()
      expect(ga4CheckoutError).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL)
      await flushPromises()

      expect(ga4CheckoutError).toHaveBeenCalledExactlyOnceWith({
        error_code: 'FAILED',
        step: 'payment_return',
      })
    })

    it('does not report GA4 checkout_error on a direct revisit of a failed order', async () => {
      serveOrders(order({ paymentStatus: 'FAILED' }))

      await mount()
      await flushPromises()

      expect(ga4CheckoutError).not.toHaveBeenCalled()
    })

    it('neither polls nor claims a payment state on a direct revisit', async () => {
      serveOrders(order())
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 10)

      expect(refreshes()).toBe(0)
      expect(wrapper.text()).not.toContain(messages.payment.processing.title)
      expect(wrapper.text()).not.toContain(messages.payment.completed.title)
    })
  })

  describe('paying for the order', () => {
    const payNow = (wrapper: Awaited<ReturnType<typeof mount>>) =>
      wrapper.findAll('button').find(b => b.text() === componentTexts(payNowSource, 'PayNow.vue').t('pay'))
    const waiting = (overrides: Partial<OrderDetail> = {}) => order({
      isOnlinePayment: true,
      paymentHoldExpiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      ...overrides,
    })

    it('forgets the order this browser kept for the cart once it is paid', async () => {
      rememberAwaitingPaymentOrder(UUID, new Date(Date.now() + 30 * 60 * 1000).toISOString())
      serveOrders(order({ isPaid: true, paymentStatus: 'COMPLETED' }))
      await mount()
      await flushPromises()

      expect(keptAwaitingPaymentOrder()).toBeNull()
    })

    it('offers it on the order\'s own link (the payment-failed email\'s)', async () => {
      serveOrders(waiting())
      const wrapper = await mount()
      await flushPromises()

      expect(payNow(wrapper)).toBeTruthy()
    })

    it('does not offer a second link to a shopper back from paying, while the provider has not answered', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(waiting())
      const wrapper = await mount()

      expect(payNow(wrapper)).toBeUndefined()
      await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 10)

      expect(wrapper.text()).toContain(messages.payment.processing.title)
      expect(payNow(wrapper)).toBeUndefined()
    })

    it('offers it again once the provider answered that the payment failed', async () => {
      route.query = { session_id: 'cs_test_1' }
      serveOrders(waiting(), waiting({ paymentStatus: 'FAILED' }))
      const wrapper = await mount()

      await vi.advanceTimersByTimeAsync(POLL_INTERVAL)
      await flushPromises()

      expect(payNow(wrapper)).toBeTruthy()
    })
  })

  describe('cart cleanup', () => {
    it('clears the local cart once per order, not on every reopening of the URL', async () => {
      const cleanCartState = vi.spyOn(useCartStore(), 'cleanCartState').mockResolvedValue(true)
      route.query = { placed: '1' }
      serveOrders(order({ isCollectedOnDelivery: true }))

      await mount()
      await flushPromises()
      expect(cleanCartState).toHaveBeenCalledTimes(1)

      clearNuxtData()
      await mount()
      await flushPromises()
      expect(cleanCartState).toHaveBeenCalledTimes(1)
    })

    it('leaves the cart alone on a direct revisit', async () => {
      const cleanCartState = vi.spyOn(useCartStore(), 'cleanCartState').mockResolvedValue(true)
      serveOrders(order())

      await mount()
      await flushPromises()

      expect(cleanCartState).not.toHaveBeenCalled()
    })
  })

  describe('order lines', () => {
    it('names each line as it was sold, not by the product it points at today', async () => {
      const line = makeOrderItem({ id: 5, productName: 'Αρχική ονομασία', sku: 'OLD-SKU' })
      line.product.translations = { el: { name: 'Νέα ονομασία' }, en: { name: 'New name' } } as typeof line.product.translations
      serveOrders(order({ items: [line] }))

      const text = (await mount()).text()

      expect(text).toContain('Αρχική ονομασία')
      expect(text).not.toContain('Νέα ονομασία')
    })
  })

  describe('the parcel', () => {
    // Read again later, from its email: another courier may have the parcel by then.
    const SENT = { shipmentProviderCode: 'boxnow', boxnowShipment: makeBoxNowShipment({ parcelState: 'lost', locker: makeBoxNowLocker() }), trackingDetails: { trackingNumber: '9990001112', shippingCarrier: 'Speedex', hasTracking: true, trackingUrl: 'https://tracking.test/9990001112' } }

    it('goes with the courier that has it now, not to the locker of the one before', async () => {
      serveOrders(order({ status: 'SHIPPED', ...SENT }))

      const text = (await mount()).text()

      expect(['Speedex', 'BOX NOW', 'Χάθηκε'].filter(word => text.includes(word))).toEqual(['Speedex'])
    })

    it('is followed on that courier\'s page, by its number', async () => {
      serveOrders(order({ status: 'SHIPPED', ...SENT }))

      const wrapper = await mount()

      expect(wrapper.text()).toContain('9990001112')
      expect(wrapper.findAll('a').filter(link => link.text() === 'Παρακολούθηση στο Speedex').map(link => link.attributes('href'))).toEqual(['https://tracking.test/9990001112'])
    })

    it('has no label here: Django gives it to the signed-in owner alone, and a guest reads this page', async () => {
      const trackingDetails = { trackingNumber: '9812447102', shippingCarrier: 'boxnow', hasTracking: true, trackingUrl: 'https://tracking.test/9812447102' }
      serveOrders(order({ status: 'SHIPPED', shipmentProviderCode: 'boxnow', boxnowShipment: makeBoxNowShipment({ parcelId: '9812447102', labelUrl: '/label.pdf' }), trackingDetails }))

      const wrapper = await mount()

      expect(wrapper.text()).toContain('9812447102')
      expect(wrapper.html()).not.toContain('shipment-label')
    })

    it('goes with nobody by name when the store delivers it itself', async () => {
      serveOrders(order({ status: 'PROCESSING', shipmentProviderCode: 'flat_rate' }))

      expect((await mount()).html()).not.toContain('flat_rate')
    })

    it('has no number to show before it is sent', async () => {
      serveOrders(order({ status: 'PENDING' }))

      expect((await mount()).text()).not.toContain('Αριθμός αποστολής')
    })
  })

  describe('missing order', () => {
    it('shows the error page when the order does not exist', async () => {
      serveOrders(failWith(404))

      expect(await setupError()).toMatchObject({ status: 404, fatal: true })
    })

    it('shows the error page when a guest\'s link is past its time', async () => {
      setTenantFeatures({ customerAccounts: true })
      serveOrders(failWith(403, { detail: 'This order link is not valid or has expired.', code: 'guest_order_requires_uuid' }))

      expect(await setupError()).toMatchObject({ status: 404, fatal: true })
    })

    it('404s without a uuid in the route', async () => {
      route.params = {}

      expect(await setupError()).toMatchObject({ status: 404 })
      expect(api.callsTo('/api/orders/uuid/*')).toEqual([])
    })
  })

  // The shopper may have just paid: nobody said the order does not exist.
  describe('an order that could not be read', () => {
    const texts = componentTexts(stillCheckingSource, 'StillChecking.vue')

    it.each([
      ['no answer in time', failWith(504)],
      ['a fault', failWith(500)],
      ['too many requests', failWith(429)],
      ['no connection', () => {
        throw new TypeError('fetch failed')
      }],
    ])('is still being checked after %s, and can be asked for again', async (_name, answer) => {
      serveOrders(answer)

      const wrapper = await mount()

      expect(wrapper.get('h1').text()).toBe(texts.t('title'))
      expect(wrapper.text()).toContain(texts.t('lead'))
      const again = wrapper.get('a[href="/checkout/success"]')
      expect(again.text()).toBe(texts.t('again'))
    })
  })

  // Django joins a guest's orders to the account that verifies their
  // address; the uuid link then opens the order for that account only.
  describe('an order an account holds now', () => {
    const CLAIMED = { detail: 'You do not have permission to access this order.', code: 'order_access_denied' }
    const signInTexts = componentTexts(signInSource, 'SuccessSignIn.vue')

    beforeEach(() => {
      session.loggedIn = false
      setTenantFeatures({ customerAccounts: true })
    })

    afterEach(() => {
      session.loggedIn = false
    })

    it('asks a signed-out shopper to sign in, back to this page', async () => {
      serveOrders(failWith(403, CLAIMED))

      const wrapper = await mount()

      expect(wrapper.get('h1').text()).toBe(signInTexts.t('title'))
      expect(wrapper.get('a[href^="/account/login"]').text()).toBe(signInTexts.t('sign_in'))
    })

    // The tab placed the order (its checkout arrival says so): the cart it
    // bought is spent. Cleared now, while it is still the guest's cart; after
    // the sign-in the cart is the account's, which the one-shot then spares.
    it('clears the cart of the checkout that placed it, before the sign-in', async () => {
      const cleanCartState = vi.spyOn(useCartStore(), 'cleanCartState').mockResolvedValue(true)
      route.query = { placed: '1' }
      serveOrders(failWith(403, CLAIMED))

      await mount()
      await flushPromises()

      expect(cleanCartState).toHaveBeenCalledTimes(1)
    })

    it('shows the error page to a signed-in shopper, whom the sign-in page turns away', async () => {
      session.loggedIn = true
      serveOrders(failWith(403, CLAIMED))

      expect(await setupError()).toMatchObject({ status: 404, fatal: true })
    })

    it('shows the error page on a store without accounts, which has no sign-in', async () => {
      setTenantFeatures({ customerAccounts: false })
      serveOrders(failWith(403, CLAIMED))

      expect(await setupError()).toMatchObject({ status: 404, fatal: true })
    })
  })

  describe('saving the details in an account', () => {
    const signup = (wrapper: Awaited<ReturnType<typeof mount>>) => vi.waitFor(() => {
      const form = wrapper.get('[data-signup]')
      return [form.attributes('data-signup'), form.attributes('data-email')]
    })

    beforeEach(() => {
      session.loggedIn = false
    })

    afterEach(() => {
      session.loggedIn = false
    })

    it('offers a signed-out buyer the design\'s sign-up form with the order\'s email', async () => {
      setTenantFeatures({ customerAccounts: true })
      serveOrders(order({ email: 'buyer@example.com' }))

      const wrapper = await mount()

      expect(await signup(wrapper)).toEqual([tree === 'webside' ? 'webside embedded' : 'default', 'buyer@example.com'])
    })

    it.each([
      ['a signed-in shopper', true, true],
      ['a store without accounts', false, false],
    ])('offers nothing new to %s', async (_who, signedIn, accounts) => {
      session.loggedIn = signedIn
      setTenantFeatures({ customerAccounts: accounts })
      serveOrders(order())

      const wrapper = await mount()
      await flushPromises()

      expect(wrapper.find('[data-signup]').exists()).toBe(false)
      expect(wrapper.find('#success-account').exists()).toBe(false)
    })
  })

  describe('the offer of notices', () => {
    const offer = inlineCopy('app/components/Checkout/SuccessPushOffer.vue')

    beforeEach(() => {
      session.loggedIn = true
      setTenant({ vapidPublicKey: PUSH_KEY, features: { ...validTenantConfig('test.local').features, webPush: true } })
      clearNuxtState(['web-push-status', 'web-push-busy'])
    })

    afterEach(() => {
      session.loggedIn = false
      setTenant()
      removeFakePush()
    })

    it('stands below the order\'s own news for a signed-in buyer whose browser has them off', async () => {
      fakePush()
      serveOrders(order())

      const wrapper = await mount()
      await flushPromises()

      const text = wrapper.text()
      expect(text).toContain(offer.title)
      expect(text.indexOf('#1001')).toBeGreaterThanOrEqual(0)
      expect(text.indexOf(offer.title)).toBeGreaterThan(text.indexOf('#1001'))
    })
  })

  // What the store tells a buyer after an order paid this way
  // (`PayWay.confirmationNote`): the store's own rich text, cleaned
  // before it is drawn.
  describe('the pay way\'s note', () => {
    const note = (wrapper: Awaited<ReturnType<typeof mount>>) => wrapper.find('.pay-way-note')

    beforeEach(() => {
      setTenantFeatures({ cart: true })
    })

    function withNotes(...notes: Array<[id: number, html: string]>) {
      payWays = notes.map(([id, html]) => makePayWay({
        id,
        translations: { el: { description: '', instructions: '', confirmationNote: html } },
      }))
    }

    it('shows the note of the pay way the order was placed with, cleaned', async () => {
      withNotes(
        [2, '<p>Άλλος τρόπος.</p>'],
        [1, '<p>Θα σε <strong>καλέσουμε</strong>.</p><script>alert(1)</script>'],
      )
      serveOrders(order({ payWay: 1 }))

      const wrapper = await mount()

      await vi.waitFor(() => expect(note(wrapper).element.innerHTML).toBe('<p>Θα σε <strong>καλέσουμε</strong>.</p>'))
    })

    it('plays a video of the note that is not Made For Kids, by the pay way\'s own list', async () => {
      payWays = [makePayWay({
        id: 1,
        translations: { el: { description: '', instructions: '', confirmationNote: '<p><iframe src="https://www.youtube.com/embed/AAAAAAAAAAA"></iframe></p>' } },
        embeddedVideos: [{ videoId: 'AAAAAAAAAAA', madeForKids: false }],
      })]
      serveOrders(order({ payWay: 1 }))

      const wrapper = await mount()

      await vi.waitFor(() => expect(note(wrapper).find('button.embed-facade').exists()).toBe(true))
    })

    it.each([
      ['an empty note', '<p>&nbsp;</p>'],
      ['no note', ''],
    ])('prints nothing for %s', async (_what, html) => {
      withNotes([1, html])
      serveOrders(order({ payWay: 1 }))

      const wrapper = await mount()
      await flushPromises()

      expect(api.callsTo('/api/pay-way')).toHaveLength(1)
      expect(note(wrapper).exists()).toBe(false)
    })
  })
})

describe('CheckoutSuccess (default layout)', () => {
  const block = parseSfc(resolve(REPO, 'app/components/Storefront/CheckoutSuccess.vue')).customBlocks.find(b => b.type === 'i18n')!
  const messages = YAML.parse(block.content).el
  const money = (value: number) => useNuxtApp().$i18n.n(value, 'currency')

  const mount = () => mountSuspended(CheckoutSuccess, { route: false })

  /** Each step of "what happens next": its title and UTimeline's state for it. */
  const steps = (wrapper: Awaited<ReturnType<typeof mount>>) =>
    wrapper.findAll('[data-slot="item"]').map(item => ({
      title: item.get('[data-slot="title"]').text(),
      state: item.attributes('data-state') ?? '',
    }))

  /** The amount beside the summary row named `label`. */
  const total = (wrapper: Awaited<ReturnType<typeof mount>>, label: string) =>
    wrapper.findAll('dt').find(dt => dt.text() === label)?.element.nextElementSibling?.textContent?.trim()

  beforeEach(() => {
    clearNuxtData()
    localStorage.clear()
    session.loggedIn = false
    route.params = { uuid: UUID }
    route.query = {}
  })

  it('thanks the shopper by name, with the order number and where the order confirmation went', async () => {
    serveOrders(order())

    const wrapper = await mount()

    expect(wrapper.get('h1').text()).toBe('Ευχαριστούμε, Maria. Η παραγγελία σου καταχωρήθηκε.')
    // The email sent now is the order confirmation; a receipt exists only
    // once the store registers one (`hasInvoice`).
    expect(wrapper.text()).toContain('Παραγγελία #1001 · στείλαμε την επιβεβαίωση της παραγγελίας στο maria@example.com.')
    expect(wrapper.text()).not.toContain('απόδειξη')
  })

  it('says a failed payment charged nothing, once the provider answered', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    route.query = { session_id: 'cs_test_1' }
    serveOrders(order(), order({ paymentStatus: 'FAILED' }))
    const wrapper = await mount()

    await vi.advanceTimersByTimeAsync(POLL_INTERVAL * 2)
    vi.useRealTimers()

    expect(wrapper.get('[role="status"]').text()).toContain(messages.payment.failed.title)
  })

  it('walks a paid order from received through payment to delivery', async () => {
    serveOrders(order({ isPaid: true, paymentStatus: 'COMPLETED', status: 'PROCESSING' }))

    const wrapper = await mount()

    expect(steps(wrapper)).toEqual([
      { title: messages.steps.received, state: 'completed' },
      { title: messages.steps.payment, state: 'active' },
      { title: messages.steps.preparing, state: '' },
      { title: messages.steps.shipped, state: '' },
      { title: messages.steps.delivered, state: '' },
    ])
  })

  it('collects a cash-on-delivery order\'s payment on its last step, at the locker it goes to', async () => {
    serveOrders(order({
      payWayKey: 'PAY_ON_DELIVERY',
      isCollectedOnDelivery: true,
      status: 'SHIPPED',
      shipmentProviderCode: 'boxnow',
      boxnowShipment: makeBoxNowShipment({ locker: makeBoxNowLocker() }),
    }))

    const wrapper = await mount()

    expect(steps(wrapper).map(step => step.title)).toEqual([
      messages.steps.received,
      messages.steps.preparing,
      messages.steps.shipped,
      messages.steps.ready_for_pickup,
    ])
    expect(steps(wrapper).map(step => step.state)).toEqual(['completed', 'completed', 'active', ''])
    expect(wrapper.text()).toContain('BOX NOW')
    expect(wrapper.text()).toContain(`Πληρωμή ${money(42)} κατά την παραλαβή`)
  })

  it('closes the timeline with the date Django promised while the order is on its way', async () => {
    serveOrders(order({
      isPaid: true,
      paymentStatus: 'COMPLETED',
      status: 'SHIPPED',
      trackingDetails: { estimatedDelivery: '2026-10-08' },
    }))

    const wrapper = await mount()

    const last = wrapper.findAll('[data-slot="item"]').at(-1)!
    expect(last.get('time').attributes('datetime')).toBe('2026-10-08T00:00:00.000Z')
    expect(last.text()).toContain('Εκτιμώμενη:')
  })

  it.each(['DELIVERED', 'CANCELED'] as const)('promises no date once the order is %s', async (status) => {
    serveOrders(order({ status, trackingDetails: { estimatedDelivery: '2026-10-08' } }))

    const wrapper = await mount()

    expect(wrapper.text()).not.toContain('Εκτιμώμενη:')
  })

  it('promises no date for an order Django gave none', async () => {
    serveOrders(order({ status: 'PROCESSING', trackingDetails: { estimatedDelivery: null } }))

    const wrapper = await mount()

    expect(wrapper.text()).not.toContain('Εκτιμώμενη:')
  })

  it('lists the lines and what the order came to', async () => {
    serveOrders(order({
      isPaid: true,
      paymentStatus: 'COMPLETED',
      items: [makeOrderItem({ id: 1, quantity: 2, totalPrice: 40 })],
      pricingBreakdown: { discount: 4, loyaltyDiscount: 1, giftCardAmount: 10, shippingCost: 0, paymentMethodFee: 2 },
    }))

    const wrapper = await mount()

    expect(wrapper.text()).toContain(money(40))
    expect(total(wrapper, messages.totals.discounts)).toBe(`−${money(5)}`)
    expect(total(wrapper, messages.totals.gift_card)).toBe(`−${money(10)}`)
    expect(total(wrapper, messages.totals.delivery)).toBe(messages.totals.free)
    expect(total(wrapper, messages.totals.payment_fee)).toBe(money(2))
    expect(total(wrapper, messages.totals.paid)).toBe(money(42))
  })

  it('totals an unpaid order without calling it paid', async () => {
    serveOrders(order({ isPaid: false }))

    const wrapper = await mount()

    expect(total(wrapper, messages.totals.paid)).toBeUndefined()
    expect(total(wrapper, messages.totals.total)).toBe(money(42))
  })

  it.each([
    [true, true],
    [false, false],
  ])('links a signed-in shopper to the order page (signed in: %s)', async (signedIn, linked) => {
    session.loggedIn = signedIn
    serveOrders(order())

    const wrapper = await mount()

    const track = wrapper.findAll('a').find(a => a.text() === messages.actions.track)
    expect(track?.attributes('href')).toBe(linked ? '/account/orders/1001' : undefined)
  })

  it('opens the invoice by the order\'s uuid, so a guest can have it too', async () => {
    serveOrders(order({ hasInvoice: true }))
    const tab = { opener: {} as unknown, location: { href: '' }, close: vi.fn() }
    vi.stubGlobal('open', vi.fn(() => tab))
    const wrapper = await mount()
    serve({ '/api/orders/1001/invoice': { downloadUrl: 'https://cdn.example/invoice.pdf' } })

    await wrapper.findAll('button').find(button => button.text() === messages.actions.invoice)!.trigger('click')
    await flushPromises()

    expect(api.callsTo('/api/orders/1001/invoice')[0]!.options?.query).toEqual({ uuid: UUID })
    expect(tab.location.href).toBe('https://cdn.example/invoice.pdf')
  })

  it('offers no invoice before one exists', async () => {
    serveOrders(order({ hasInvoice: false }))

    const wrapper = await mount()

    expect(wrapper.findAll('button').some(button => button.text() === messages.actions.invoice)).toBe(false)
  })

  it('offers the specimen receipt by the order\'s uuid, only while Django offers one', async () => {
    serveOrders(order({ hasSpecimenReceipt: true }))

    const specimen = (await mount()).findComponent({ name: 'OrderSpecimenButton' })

    expect(specimen.props()).toMatchObject({ orderId: 1001, uuid: UUID })
  })

  it('offers no specimen receipt when Django does not', async () => {
    serveOrders(order({ hasSpecimenReceipt: false }))

    expect((await mount()).findComponent({ name: 'OrderSpecimenButton' }).exists()).toBe(false)
  })
})
