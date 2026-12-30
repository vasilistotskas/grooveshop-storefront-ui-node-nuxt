/**
 * The checkout submit orchestration: stock holds, the payment-provider
 * branch (Stripe and Viva order-first / offline), retries, idempotency, and
 * where the shopper lands. What the order body contains and how a
 * rejected order is worded are pure functions with their own unit specs
 * (`test/unit/app/utils/checkoutOrder.spec.ts`,
 * `checkoutAnalytics.spec.ts`); here they run for real inside the flow.
 *
 * `useCheckout` is the HTTP boundary for stock holds (it has its
 * own spec) and is mocked; `/api/orders` and everything else go through
 * the `$api` mock. The cart is the REAL cart store in a fresh Pinia.
 *
 * Not testable here: whether Django actually dedups two requests that
 * carry the same Idempotency-Key.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import type { RouteLocationNormalized } from 'vue-router'
import { setActivePinia, createPinia, getActivePinia, piniaSymbol } from 'pinia'
import { computed, defineComponent, effectScope, nextTick, reactive } from 'vue'
import { useCartStore } from '~/stores/cart'
import { zCreateUserAddressBody, zGa4ContextRequest, zGoogleAdsContextRequest } from '~~/shared/openapi/zod.gen'
import { makeBoxNowPickedLocker } from '~~/test/fixtures/boxnow'
import { makeCheckoutForm } from '~~/test/fixtures/checkoutForm'
import { makeCart } from '~~/test/fixtures/cart'
import { CART_DIGEST, makeCartQuote, makeCheckoutOffer, makeCheckoutQuote, unpricedQuote } from '~~/test/fixtures/checkoutQuote'
import { makeCountry } from '~~/test/fixtures/country'
import { makeOrder } from '~~/test/fixtures/order'
import { makePayWay } from '~~/test/fixtures/payWay'
import { setTenant } from '~~/test/helpers/tenant'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const m = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return {
    toastAdd: vi.fn(),
    navigateTo: vi.fn(() => Promise.resolve()),
    onOrderCreated: vi.fn((_order: OrderDetail) => Promise.resolve()),
    sessionFetch: vi.fn(() => Promise.resolve()),
    reserveStock: vi.fn(() => Promise.resolve([42])),
    releaseReservations: vi.fn(() => Promise.resolve()),
    // Reactive like the real cookie-control state: the consent gates are computed from it.
    consent: ref<string[]>([]),
    isConsentGiven: ref(false),
    meta: {
      newEventId: vi.fn(() => 'purchase-id'),
      trackInitiateCheckout: vi.fn(() => 'initiate-id'),
      serverEventId: vi.fn(() => undefined),
      trackAddToCart: vi.fn(),
      trackAddPaymentInfo: vi.fn(() => 'payment-info-id'),
    },
    // Clarity's `checkout_step` tag (`useClarity` has its own spec).
    clarity: { canTrack: ref(true), setCheckoutStep: vi.fn() },
    tiktok: { trackAddToCart: vi.fn(), trackInitiateCheckout: vi.fn(), trackAddPaymentInfo: vi.fn() },
    openai: { trackItemsAdded: vi.fn(), trackCheckoutStarted: vi.fn() },
    googleAds: { trackAddToCart: vi.fn(), trackBeginCheckout: vi.fn(), trackAddPaymentInfo: vi.fn() },
    ga4: {
      getClientContext: vi.fn<() => Promise<Ga4ContextRequest | undefined>>(() => Promise.resolve(undefined)),
      trackAddToCart: vi.fn(),
      trackBeginCheckout: vi.fn(),
      trackAddShippingInfo: vi.fn(),
      trackAddPaymentInfo: vi.fn(),
      trackCheckoutError: vi.fn(),
    },
  }
})

mockNuxtImport('useToast', () => () => ({ add: m.toastAdd }))
mockNuxtImport('navigateTo', () => m.navigateTo)
mockNuxtImport('useLocalePath', () => () => (route: unknown) => route)
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: computed(() => false),
  user: computed(() => null),
  session: computed(() => ({})),
  ready: computed(() => true),
  error: ref(null),
  fetch: m.sessionFetch,
  clear: () => Promise.resolve(),
}))
mockNuxtImport('useCheckout', () => () => ({
  reserveStock: m.reserveStock,
  releaseReservations: m.releaseReservations,
}))
mockNuxtImport('useCookieControl', () => () => ({ cookiesEnabledIds: m.consent, isConsentGiven: m.isConsentGiven, moduleOptions: { cookies: { optional: [{ id: 'ad_storage' }] } } }))
mockNuxtImport('useMetaPixel', () => () => m.meta)
mockNuxtImport('useTikTokPixel', () => () => m.tiktok)
mockNuxtImport('useOpenAIPixel', () => () => m.openai)
mockNuxtImport('useGoogleAds', () => () => m.googleAds)
mockNuxtImport('useGA4', () => () => m.ga4)
mockNuxtImport('useClarity', () => () => m.clarity)

/**
 * The checkout quote (`useCheckoutQuote` has its own spec): `shown` is
 * the quote on the page, `priced` (or `error`) what asking for the
 * current one settles on. `request` is the body the submit asks with.
 */
const q = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  return reactive({
    shown: null as CheckoutQuote | null,
    priced: null as CheckoutQuote | null,
    error: null as unknown,
    refusalCode: null as string | null,
    pending: false,
    request: null as null | (() => CartQuoteRequestRequest),
    refresh: vi.fn(() => Promise.resolve()),
  })
})
mockNuxtImport('useCheckoutQuote', () => ({ request }: { request: () => CartQuoteRequestRequest }) => {
  q.request = request
  return {
    quote: computed(() => q.shown),
    quotedFor: computed(() => null),
    pending: computed(() => q.pending),
    refusal: computed(() => null),
    refusalCode: computed(() => q.refusalCode),
    current: () => Promise.resolve({ quote: q.priced, error: q.error }),
    refresh: q.refresh,
  }
})

/**
 * The legal texts the order is placed under (`useCheckoutLegalTexts` has its
 * own spec): `versionsFor` answers with the version of each text shown,
 * unless a test says otherwise.
 */
const legal = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  const shown = {
    outcome: 'shown' as const,
    documents: [
      { slug: 'terms' as const, contentHash: 'a'.repeat(64) },
      { slug: 'privacy' as const, contentHash: 'b'.repeat(64) },
    ],
  }
  return {
    shown,
    versionsFor: vi.fn<(locale: string) => Promise<ShownLegalTexts>>(() => Promise.resolve(shown)),
    refusedAsChanged: vi.fn<(documents: readonly string[]) => Promise<void>>(() => Promise.resolve()),
    refusedAsUnavailable: vi.fn<(documents: readonly string[]) => void>(),
    changed: ref<CheckoutLegalDocumentEnum[]>([]),
  }
})
mockNuxtImport('useCheckoutLegalTexts', () => () => ({
  changed: legal.changed,
  versionsFor: legal.versionsFor,
  refusedAsChanged: legal.refusedAsChanged,
  refusedAsUnavailable: legal.refusedAsUnavailable,
}))

const t = (key: string) => useNuxtApp().$i18n.t(key)

const STRIPE = makePayWay({ id: 1, providerCode: 'stripe', settlement: 'online' })

const CYPRUS = makeCountry({
  translations: { el: { name: 'Κύπρος' }, en: { name: 'Cyprus' } },
  alpha2: 'CY',
  alpha3: 'CYP',
  phoneCode: 357,
  phoneMetadata: null,
  sortOrder: 2,
})
const VIVA = makePayWay({ id: 1, providerCode: 'viva_wallet', settlement: 'online' })
const COD = makePayWay({ id: 1 })

function makeFormState(overrides: Partial<CheckoutFormState> = {}): CheckoutFormState {
  return makeCheckoutForm({
    payWayId: 1,
    payWay: 1,
    countryId: 'GR',
    firstName: 'Test',
    lastName: 'User',
    email: 'test@example.com',
    street: 'Main St',
    streetNumber: '1',
    city: 'Athens',
    zipcode: '10001',
    phone: '+306901234567',
    customerNotes: '',
    documentType: 'RECEIPT',
    billingVatId: '',
    billingCountry: '',
    shippingMethod: 'home_delivery',
    saveAddress: false,
    ...overrides,
  })
}

/** The checkout the last `setup()` built, to read the failure it is showing. */
let current: ReturnType<typeof useCheckoutSubmit>
const lastFailure = () => current.submitError.value!
/** The component that `setup()` mounted: unmounting it is the shopper leaving the checkout. */
let checkoutPage: VueWrapper

function setup(payWay: PayWay, options: {
  formState?: CheckoutFormState
  selectedCountry?: Country
  refetchShippingOptions?: () => Promise<boolean>
  shippingOverWeight?: Ref<ShippingOverWeight | null>
  /** Pay ways the shopper can switch to, beside the selected one. */
  otherPayWays?: PayWay[]
} = {}) {
  const payWays = [payWay, ...options.otherPayWays ?? []]
  checkoutPage = mount(defineComponent({
    setup: () => {
      current = useCheckoutSubmit({
        formState: options.formState ?? makeFormState(),
        selectedPayWay: ref<PayWay | null>(payWay),
        payWays: ref<Pagination<PayWay>>({ count: payWays.length, results: payWays }),
        selectedCountry: ref(options.selectedCountry),
        refetchShippingOptions: options.refetchShippingOptions,
        shippingOverWeight: options.shippingOverWeight,
        onOrderCreated: m.onOrderCreated,
      })
    },
    render: () => null,
  }), {
    // The app's provides (i18n, router), with the test's Pinia over the app's.
    global: { provide: { ...useNuxtApp().vueApp._context.provides, [piniaSymbol]: getActivePinia()! } },
  })
  return current
}

/** Django accepted the order: ofetch resolves with its body. */
const orderCreated = (data: Record<string, unknown> = { uuid: 'order-uuid' }) =>
  () => data

/** Django refused it: ofetch rejects with a FetchError carrying the answer. */
const orderRejected = (status: number, body: unknown) =>
  () => {
    const response = { ok: false, status, _data: body }
    throw Object.assign(new Error(String(status)), { response, data: body })
  }

const orderBodies = () => api.callsTo('/api/orders').map(call => call.options.body)
const lastToast = () => m.toastAdd.mock.calls.at(-1)?.[0] as { title: string, description?: string, color: string }

let cart: ReturnType<typeof useCartStore>

beforeEach(() => {
  setActivePinia(createPinia())
  setTenant()
  cart = useCartStore()
  cart.cart = makeCart()
  m.consent.value = []
  m.isConsentGiven.value = false
  // A ref of its own per test: a watcher a test leaves behind never sees the next one's.
  m.clarity.canTrack = ref(true)
  q.shown = makeCartQuote()
  q.priced = makeCartQuote()
  q.error = null
  q.refusalCode = null
  q.pending = false
  window.sessionStorage.clear()
  window.localStorage.clear()
  vi.spyOn(crypto, 'randomUUID').mockReturnValue('0000-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useCheckoutSubmit', () => {
  describe('Stripe', () => {
    it('posts the order with no payment intent, under one idempotency key, and waits for the payment', async () => {
      api.routes({ '/api/orders': orderCreated(makeOrder({ uuid: 'order-stripe' })) })
      const { onSubmit, createdOrder, awaitsOnlinePayment } = setup(STRIPE)

      await onSubmit()

      expect(awaitsOnlinePayment.value).toBe(true)
      const [order] = api.callsTo('/api/orders')
      expect(order!.options.method).toBe('POST')
      expect(order!.options.headers['Idempotency-Key']).toBe('0000-idem-key')
      expect(order!.options.body).toMatchObject({ payWayId: 1, shippingKind: 'home_delivery' })
      expect(order!.options.body).not.toHaveProperty('paymentIntentId')
      // The order is the only request: nothing prices or opens a payment first.
      expect(api.callsTo('/api/cart/create-payment-intent')).toEqual([])
      expect(createdOrder.value).toMatchObject({ uuid: 'order-stripe' })
      expect(m.onOrderCreated.mock.calls).toEqual([[createdOrder.value]])
      expect(lastToast()).toMatchObject({ title: t('order_created_payment_required'), color: 'info' })
      // The shopper still has to pay: the cart stays, nothing navigates.
      expect(cart.cart).not.toBeNull()
      expect(m.navigateTo).not.toHaveBeenCalled()
    })

    it('sends the E.164 the phone field built from the PICKED country, not the delivery one', async () => {
      api.routes({ '/api/orders': orderCreated() })
      // A Greek mobile (+30, picked in the phone field) delivering to Cyprus.
      const { onSubmit } = setup(STRIPE, {
        formState: makeFormState({ country: 'CY', region: 'NICOSIA', phone: '+306912345678', phoneCountry: 'GR' }),
        selectedCountry: CYPRUS,
      })

      await onSubmit()

      expect(orderBodies()[0].phone).toBe('+306912345678')
    })

    it('redeems the applied gift cards on the order, once per code', async () => {
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit, onGiftCardApplied, onGiftCardRemoved } = setup(STRIPE)

      onGiftCardApplied({ code: 'GC-1', balance: 10 })
      onGiftCardApplied({ code: 'GC-1', balance: 10 })
      onGiftCardApplied({ code: 'GC-2', balance: 5 })
      onGiftCardApplied({ code: 'GC-3', balance: 1 })
      onGiftCardRemoved('GC-3')
      // Asked for with the codes it settles, so the summary shows Django's figure.
      expect(q.request!().giftCardCodes).toEqual(['GC-1', 'GC-2'])

      await onSubmit()

      expect(orderBodies()[0].giftCardCodes).toEqual(['GC-1', 'GC-2'])
    })

    it('leaves an order the gift cards only partly cover to be paid for the rest', async () => {
      api.routes({ '/api/orders': orderCreated(makeOrder({ uuid: 'order-part', paymentStatus: 'PENDING' })) })
      const { onSubmit, onGiftCardApplied, createdOrder } = setup(STRIPE)
      onGiftCardApplied({ code: 'GC-1', balance: 10 })

      await onSubmit()

      expect(createdOrder.value).toMatchObject({ uuid: 'order-part' })
      expect(lastToast()).toMatchObject({ title: t('order_created_payment_required') })
      expect(cart.cart).not.toBeNull()
      expect(m.navigateTo).not.toHaveBeenCalled()
    })

    it('finishes like an offline order when the deductions cover everything and Django settled it', async () => {
      api.routes({ '/api/orders': orderCreated(makeOrder({ uuid: 'order-free', paymentStatus: 'COMPLETED' })) })
      const { onSubmit, awaitsOnlinePayment } = setup(STRIPE)

      await onSubmit()

      // No payment step: Django refuses a paid order a payment session.
      expect(awaitsOnlinePayment.value).toBe(false)

      expect(orderBodies()).toHaveLength(1)
      // Once: the confirmation finds it done (`letOrderedCartGo`).
      await letOrderedCartGo('order-free')
      expect(api.callsTo('/api/cart/clear-session')).toEqual([{ url: '/api/cart/clear-session', options: { method: 'POST' } }])
      expect(cart.cart).toBeNull()
      expect(m.sessionFetch).not.toHaveBeenCalled()
      expect(m.navigateTo).toHaveBeenCalledWith({ name: 'checkout-success' })
      expect(readCheckoutArrival()).toEqual({ orderUuid: 'order-free', placed: true })
      expect(m.toastAdd).not.toHaveBeenCalledWith(expect.objectContaining({ title: t('order_created_payment_required') }))
    })

    it('drops a redemption Django refuses at the order, and says why', async () => {
      api.routes({
        '/api/orders': orderRejected(400, {
          detail: 'Invalid order data',
          error: { type: 'invalid_order_data' },
          code: 'invalid_order_data',
          fieldErrors: { loyaltyPointsToRedeem: ['Not enough points.'] },
        }),
      })
      const { onSubmit, onLoyaltyRedeemed, loyaltyDiscount, createdOrder } = setup(STRIPE)
      onLoyaltyRedeemed({ amount: 5, currency: 'EUR', points: 500 })

      await onSubmit()

      expect(loyaltyDiscount.value).toBeNull()
      expect(createdOrder.value).toBeNull()
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.loyalty_redemption_invalid'),
        description: 'Not enough points.',
      })
    })

    it('reports an order request that got no answer, and releases the holds', async () => {
      api.routes({
        '/api/orders': () => {
          throw new TypeError('fetch failed')
        },
      })
      const { onSubmit } = setup(STRIPE)

      await onSubmit()

      expect(lastFailure()).toMatchObject({ title: t('payment_intent_error') })
      expect(m.releaseReservations).toHaveBeenCalledExactlyOnceWith([42])
    })

    it('backToForm releases the holds, resyncs the cart, and a resubmit places a fresh order', async () => {
      api.routes({ '/api/orders': orderCreated(), '/api/cart': makeCart() })
      const { onSubmit, backToForm, currentStep, createdOrder } = setup(STRIPE)
      await onSubmit()
      expect(m.releaseReservations).not.toHaveBeenCalled()

      await backToForm()

      expect(m.releaseReservations).toHaveBeenCalledWith([42])
      expect(api.callsTo('/api/cart')).toHaveLength(1)
      expect(createdOrder.value).toBeNull()
      expect(currentStep.value).toBe(2)
      expect(m.navigateTo).not.toHaveBeenCalled()
    })
  })

  // The door asks the same (`checkout-admission`).
  describe('a cart the checkout takes no more', () => {
    const HELD = makeCart({ items: [{ id: 1, availableQuantity: 0 }] })
    const NOT_TAKEN = [['no cart', null], ['an empty one', makeCart({ items: [] })], ['one with a line it refuses', HELD]] as const

    it.each(NOT_TAKEN)('leads to the cart page after backToForm: %s', async (_case, cart) => {
      api.routes({ '/api/orders': orderCreated(), '/api/cart': () => cart })
      const { onSubmit, backToForm } = setup(STRIPE)
      await onSubmit()

      await backToForm()

      await vi.waitFor(() => expect(m.navigateTo.mock.calls).toEqual([['cart']]))
    })

    // The page's own first read, the reminder's, a line removed in the drawer.
    it.each(NOT_TAKEN)('leads there whoever read the cart: %s', async (_case, cart) => {
      setup(COD)
      expect(m.navigateTo).not.toHaveBeenCalled()

      useCartStore().cart = cart
      await nextTick()

      expect(m.navigateTo.mock.calls).toEqual([['cart']])
    })

    it.each([
      ['an order was made of it, whose confirmation is next', COD],
      ['an order made of it waits to be paid', STRIPE],
    ])('is no reason to leave once %s', async (_case, payWay) => {
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit } = setup(payWay)
      await onSubmit()
      useCartStore().cart = null
      await nextTick()

      expect(m.navigateTo.mock.calls.flat()).not.toContain('cart')
    })

    it('leaves a shopper alone who has already chosen another page', async () => {
      setup(COD)
      const target = navigationTargetOf(useNuxtApp())
      target.start(useRouter().resolve('/contact') as unknown as RouteLocationNormalized)
      try {
        useCartStore().cart = null
        await nextTick()
        expect(m.navigateTo).not.toHaveBeenCalled()
      }
      finally {
        target.stay()
      }
    })
  })

  describe('Viva Wallet', () => {
    it('posts the order under an Idempotency-Key and asks for payment', async () => {
      api.routes({ '/api/orders': orderCreated({ uuid: 'order-viva' }) })
      const { onSubmit, createdOrder } = setup(VIVA)

      await onSubmit()

      expect(api.callsTo('/api/orders')[0]!.options.headers['Idempotency-Key']).toBe('0000-idem-key')
      expect(createdOrder.value).toEqual({ uuid: 'order-viva' })
      expect(lastToast()).toMatchObject({ title: t('order_created_payment_required') })
    })

    it('remembers in this browser an order left to be paid on the provider\'s page', async () => {
      const order = makeOrder({ id: 9, isOnlinePayment: true, paymentHoldExpiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString() })
      api.routes({ '/api/orders': orderCreated(order) })
      const { onSubmit } = setup(VIVA)

      await onSubmit()
      await nextTick()

      expect(keptAwaitingPaymentOrder()?.uuid).toBe(order.uuid)
    })

    it('releases the holds when the order request itself fails', async () => {
      api.routes({
        '/api/orders': () => {
          throw new TypeError('fetch failed')
        },
      })
      const { onSubmit } = setup(VIVA)

      await onSubmit()

      expect(lastFailure()).toMatchObject({ title: t('payment_intent_error') })
      expect(m.releaseReservations).toHaveBeenCalledExactlyOnceWith([42])
    })
  })

  describe('isOnlinePayment', () => {
    it.each([
      ['online', true],
      ['courier_cash', false],
      ['carrier_terminal', false],
      ['offline_transfer', false],
    ] as const)('follows the pay way settlement: %s -> %s', (settlement, expected) => {
      const { isOnlinePayment } = setup(makePayWay({ id: 1, settlement }))

      expect(isOnlinePayment.value).toBe(expected)
    })

    // The flag the template reads and the flow onSubmit runs come from
    // the same settlement: an online order stays on the page awaiting
    // payment, an offline one lands on the success page.
    it.each([
      ['stripe', 'online', true],
      ['viva_wallet', 'online', true],
      ['cash_on_delivery', 'courier_cash', false],
      ['boxnow', 'carrier_terminal', false],
      ['bank_transfer', 'offline_transfer', false],
      ['stripe', 'offline_transfer', false],
      ['viva_wallet', 'courier_cash', false],
    ] as const)('runs the flow its flag names: %s / %s', async (providerCode, settlement, online) => {
      api.routes({ '/api/orders': orderCreated({ uuid: 'order-x' }) })
      const { onSubmit, isOnlinePayment, createdOrder } = setup(makePayWay({ id: 1, providerCode, settlement }))

      await onSubmit()

      // Online flows leave the order on the page awaiting payment;
      // offline ones navigate to the success page.
      expect(isOnlinePayment.value).toBe(online)
      expect(createdOrder.value !== null && m.navigateTo.mock.calls.length === 0).toBe(online)
    })

    it('refuses an online pay way whose provider has no checkout flow, ordering nothing', async () => {
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit } = setup(makePayWay({ id: 1, providerCode: 'future_psp', settlement: 'online' }))

      await onSubmit()

      expect(api.callsTo('/api/orders')).toEqual([])
      expect(lastFailure()).toMatchObject({ title: t('form.submit.error.general') })
    })
  })

  describe('offline (cash on delivery)', () => {
    it('posts the order, clears the cart, and lands on the success page marked as placed', async () => {
      api.routes({ '/api/orders': orderCreated({ uuid: 'order-cod' }) })
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(api.callsTo('/api/orders')[0]!.options.headers['Idempotency-Key']).toBe('0000-idem-key')
      expect(api.callsTo('/api/cart/clear-session')).toEqual([{ url: '/api/cart/clear-session', options: { method: 'POST' } }])
      expect(cart.cart).toBeNull()
      expect(m.sessionFetch).not.toHaveBeenCalled()
      // ``placed`` gates the success page's purchase pixels and cart
      // cleanup; offline pay-ways have no provider redirect param.
      expect(m.navigateTo).toHaveBeenCalledWith({ name: 'checkout-success' })
      expect(readCheckoutArrival()).toEqual({ orderUuid: 'order-cod', placed: true })
      expect(m.releaseReservations).not.toHaveBeenCalled()
      // The success page is the confirmation: no toast beside it.
      expect(m.toastAdd).not.toHaveBeenCalled()
    })

    // The newsletter the checkout's box asked for follows the order once it
    // exists, before the shopper leaves for the confirmation.
    it('hands the order Django created to what follows it, before landing on the success page', async () => {
      const created = makeOrder({ id: 31, uuid: 'order-cod', email: 'buyer@example.com' })
      api.routes({ '/api/orders': orderCreated(created) })
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(m.onOrderCreated.mock.calls).toEqual([[created]])
      expect(m.onOrderCreated.mock.invocationCallOrder[0]).toBeLessThan(m.navigateTo.mock.invocationCallOrder[0]!)
    })

    // A newsletter request that hangs must not keep the shopper from their confirmation.
    it('lands on the success page without waiting for what follows the order', async () => {
      api.routes({ '/api/orders': orderCreated(makeOrder({ id: 31, uuid: 'order-cod' })) })
      m.onOrderCreated.mockImplementation(() => new Promise<void>(() => {}))
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(m.onOrderCreated).toHaveBeenCalledOnce()
      expect(m.navigateTo).toHaveBeenCalledWith({ name: 'checkout-success' })
    })

    // Django forgets the guest's address with the order, so the box of a
    // payment tried again, or of the next order, starts unticked.
    it('unticks the cart reminder box once the order exists, not before', async () => {
      const reminder = useCheckoutReminderStore()
      await reminder.setTicked(true, '')
      api.routes({ '/api/orders': orderRejected(400, { detail: 'invalid', code: 'invalid_order_data' }) })
      const { onSubmit } = setup(COD)

      await onSubmit()
      expect(reminder.ticked).toBe(true)

      api.routes({ '/api/orders': orderCreated(makeOrder({ id: 9, paymentHoldExpiresAt: null })) })
      // An online payment keeps the cart, so the cart alone would not untick it.
      await setup(STRIPE).onSubmit()

      expect(cart.cart).not.toBeNull()
      expect(reminder.ticked).toBe(false)
    })

    /** A reminder request on its way as the order is placed; `settle` answers it. */
    async function placeWithReminderOnItsWay(payWay: PayWay) {
      const reminder = useCheckoutReminderStore()
      const save = Promise.withResolvers<undefined>()
      api.routes({
        '/api/cart/checkout-reminder': () => save.promise,
        '/api/cart': cart.cart,
        '/api/orders': orderCreated(makeOrder({ id: 9, paymentHoldExpiresAt: null })),
      })
      const outcome = reminder.setTicked(true, 'maria@example.com')
      await vi.waitFor(() => expect(api.callsTo('/api/cart/checkout-reminder')).toHaveLength(1))
      await setup(payWay).onSubmit()
      return { reminder, save, outcome }
    }

    it('waits for the reminder request on its way when the cart stays until the order is paid', async () => {
      const { reminder, save } = await placeWithReminderOnItsWay(STRIPE)
      expect(reminder.ticked).toBe(true)

      save.resolve(undefined)

      await vi.waitFor(() => expect(reminder.ticked).toBe(false))
    })

    it('says and sends nothing more of a reminder whose cart went with the order', async () => {
      const { save, outcome } = await placeWithReminderOnItsWay(COD)

      save.reject(new Error('cart_not_found'))

      expect(await outcome).toBeNull()
      expect(api.callsTo('/api/cart/checkout-reminder')).toHaveLength(1)
    })

    it('hands nothing on when the order was not placed', async () => {
      api.routes({ '/api/orders': orderRejected(400, { detail: 'invalid', code: 'invalid_order_data' }) })
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(m.onOrderCreated).not.toHaveBeenCalled()
    })

    it('remembers no order that waits for no online payment', async () => {
      api.routes({ '/api/orders': orderCreated(makeOrder({ id: 9 })) })
      const { onSubmit } = setup(COD)

      await onSubmit()
      await nextTick()

      expect(keptAwaitingPaymentOrder()).toBeNull()
    })

    it('clears the failure of the last attempt when a new one starts', async () => {
      api.routes({ '/api/orders': orderCreated({ uuid: 'order-cod' }) })
      const { onSubmit, submitError } = setup(COD)
      submitError.value = { title: 'Η προηγούμενη προσπάθεια απέτυχε', description: 'x', fieldErrors: [], serverFault: false }

      await onSubmit()

      expect(submitError.value).toBeNull()
    })

    // The request got no answer: no hook runs, so the catch must say it,
    // or «Place order» does nothing and the shopper is left guessing.
    it('tells the shopper the order was not placed when the request got no answer', async () => {
      api.routes({
        '/api/orders': () => {
          throw new TypeError('fetch failed')
        },
      })
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(lastFailure()).toMatchObject({ title: t('form.submit.error.general') })
      expect(m.navigateTo).not.toHaveBeenCalled()
      expect(cart.cart).not.toBeNull()
    })

    it('stays put when the created order has no uuid to land on', async () => {
      api.routes({ '/api/orders': orderCreated({}) })
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(cart.cart).toBeNull()
      expect(m.navigateTo).not.toHaveBeenCalled()
    })

    it('sends the landing attribution captured in this tab', async () => {
      const attribution = { utmSource: 'ig', utmMedium: 'social', clickIds: ['fbclid'], landingPath: '/products/42' }
      window.sessionStorage.setItem('order-attribution', JSON.stringify(attribution))
      api.routes({ '/api/orders': orderCreated() })

      await setup(COD).onSubmit()

      expect(orderBodies()[0].attribution).toEqual(attribution)
    })
  })

  describe('saving the delivery address', () => {
    const saving = (addressTitle: string) => makeFormState({
      saveAddress: true,
      addressTitle,
      country: 'GR',
      region: 'ATT',
      zipcode: ' 105  63 ',
    })

    it('saves the address under its title once the order is placed', async () => {
      api.routes({ '/api/orders': orderCreated() })

      await setup(COD, { formState: saving('  Home  ') }).onSubmit()

      await vi.waitFor(() => expect(m.toastAdd).toHaveBeenCalledWith(expect.objectContaining({
        title: t('form.submit.address_saved_title'),
        color: 'success',
      })))
      expect(api.callsTo('/api/user/addresses')[0]!.options).toMatchObject({
        method: 'POST',
        body: {
          title: 'Home',
          firstName: 'Test',
          lastName: 'User',
          phone: '+306901234567',
          street: 'Main St',
          streetNumber: '1',
          city: 'Athens',
          zipcode: '105 63',
          country: 'GR',
          region: 'ATT',
        },
      })
    })

    it('saves an address of a country without regions, as the proxy takes it', async () => {
      api.routes({
        '/api/orders': orderCreated(),
        '/api/user/addresses': (_url: string, options: { body: unknown }) => zCreateUserAddressBody.parse(options.body),
      })
      const formState = Object.assign(saving('Home'), { country: 'MC', region: '', zipcode: '98000' })

      await setup(COD, { formState, selectedCountry: makeCountry({ alpha2: 'MC', hasRegions: false }) }).onSubmit()

      await vi.waitFor(() => expect(m.toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: t('form.submit.address_saved_title') })))
      expect(api.callsTo('/api/user/addresses').map(({ options }) => options.body)).toEqual([expect.objectContaining({ country: 'MC', region: null })])
    })

    // #767: a pickup order is delivered to the point and has none of the
    // shopper's address, so nothing goes to the address book.
    it('saves nothing for a pickup order', async () => {
      api.routes({ '/api/orders': orderCreated() })

      await setup(COD, { formState: Object.assign(saving('Home'), { shippingMethod: 'box_now_locker', boxnowLockerId: '4' }) }).onSubmit()

      await vi.waitFor(() => expect(api.callsTo('/api/orders')).toHaveLength(1))
      expect(api.callsTo('/api/user/addresses')).toEqual([])
    })

    // django-api #769: the address book keeps the line 2 typed at checkout.
    it('saves the address line 2 with it', async () => {
      api.routes({ '/api/orders': orderCreated() })

      await setup(COD, { formState: Object.assign(saving('Home'), { addressLine2: ' 3ος όροφος ' }) }).onSubmit()

      await vi.waitFor(() => expect(api.callsTo('/api/user/addresses')).toHaveLength(1))
      expect(api.callsTo('/api/user/addresses')[0]!.options.body).toMatchObject({ addressLine2: '3ος όροφος' })
    })

    it('tells the shopper the order went through when only the save failed', async () => {
      api.routes({
        '/api/orders': orderCreated({ uuid: 'order-cod' }),
        '/api/user/addresses': () => { throw new Error('500') },
      })

      await setup(COD, { formState: saving('Home') }).onSubmit()

      await vi.waitFor(() => expect(m.toastAdd).toHaveBeenCalledWith(expect.objectContaining({
        title: t('form.submit.address_save_failed_title'),
        color: 'warning',
      })))
      expect(m.navigateTo).toHaveBeenCalled()
    })

    it('saves nothing without a title', async () => {
      api.routes({ '/api/orders': orderCreated() })

      await setup(COD, { formState: saving('   ') }).onSubmit()

      expect(api.callsTo('/api/user/addresses')).toEqual([])
    })
  })

  describe('Meta dedup ids', () => {
    it('sends the ids of every Meta event fired so far, with ad-storage consent', async () => {
      m.isConsentGiven.value = true
      m.consent.value = ['ad_storage']
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit, fireInitiateCheckout, nextStep } = setup(COD)

      fireInitiateCheckout()
      await nextStep(CHECKOUT_STEP.details)
      await nextStep(CHECKOUT_STEP.delivery)
      await onSubmit()

      expect(orderBodies()[0].meta).toEqual({
        consent: { ads: true },
        event_ids: {
          initiate_checkout: 'initiate-id',
          add_payment_info: 'payment-info-id',
          purchase: 'purchase-id',
        },
      })
    })

    it('sends no ids while the banner was never answered, whatever ids the device kept', async () => {
      m.isConsentGiven.value = false
      m.consent.value = ['ad_storage']
      api.routes({ '/api/orders': orderCreated() })

      await setup(COD).onSubmit()

      expect(orderBodies()[0]).not.toHaveProperty('meta')
    })

    it('sends no ids at all without consent', async () => {
      api.routes({ '/api/orders': orderCreated() })

      await setup(COD).onSubmit()

      expect(orderBodies()[0]).not.toHaveProperty('meta')
      expect(m.meta.newEventId).not.toHaveBeenCalled()
    })
  })

  describe('GA4 and Google Ads order contexts', () => {
    /** The GA4 lookup the next submit waits on, answered by the test. */
    function holdGa4Lookup() {
      let answer!: (context: Ga4ContextRequest | undefined) => void
      m.ga4.getClientContext.mockImplementationOnce(() => new Promise((resolve) => {
        answer = resolve
      }))
      return {
        started: () => vi.waitFor(() => expect(m.ga4.getClientContext).toHaveBeenCalled()),
        answer: (context?: Ga4ContextRequest) => answer(context),
      }
    }

    it('a pay way picked while the GA4 tag answers is the one the flow and the order both use', async () => {
      const cod = makePayWay({ id: 2 })
      const card = makePayWay({ id: 3, providerCode: 'stripe', settlement: 'online' })
      const formState = makeFormState({ payWay: cod.id, payWayId: cod.id })
      const { onSubmit, createdOrder } = setup(cod, { formState, otherPayWays: [card] })
      api.routes({ '/api/orders': orderCreated() })
      const lookup = holdGa4Lookup()

      const submitted = onSubmit()
      await lookup.started()
      formState.payWay = card.id
      formState.payWayId = card.id
      lookup.answer()
      await submitted

      expect(orderBodies()[0]).toMatchObject({ payWayId: card.id })
      // The card flow asks for payment; the unpaid order is not shown as done.
      expect(m.navigateTo).not.toHaveBeenCalled()
      expect(createdOrder.value).not.toBeNull()
    })

    it('reads ad consent for Meta once the GA4 tag answered', async () => {
      m.isConsentGiven.value = true
      m.consent.value = ['ad_storage']
      api.routes({ '/api/orders': orderCreated() })
      const lookup = holdGa4Lookup()

      const submitted = setup(COD).onSubmit()
      await lookup.started()
      m.consent.value = []
      lookup.answer()
      await submitted

      expect(orderBodies()[0]).not.toHaveProperty('meta')
    })

    it('sends ga4 and googleAds matching the generated schemas when consent is granted', async () => {
      const ga4Context: Ga4ContextRequest = {
        clientId: '1234567890.1700000000',
        sessionId: '1700000123',
        adUserData: true,
        adPersonalization: false,
      }
      m.ga4.getClientContext.mockResolvedValueOnce(ga4Context)
      m.isConsentGiven.value = true
      m.consent.value = ['ad_storage', 'ad_user_data', 'analytics_storage']
      window.localStorage.setItem('google-ads-click-id', JSON.stringify({
        kind: 'gclid',
        value: 'Cj0KCQjw_order_123',
        at: Date.now(),
      }))
      api.routes({ '/api/orders': orderCreated() })

      await setup(COD).onSubmit()

      const body = orderBodies()[0]
      expect(body.ga4).toEqual(ga4Context)
      expect(body.googleAds).toEqual({
        gclid: 'Cj0KCQjw_order_123',
        adUserData: true,
        adPersonalization: false,
      })
      expect(zGa4ContextRequest.safeParse(body.ga4).success).toBe(true)
      expect(zGoogleAdsContextRequest.safeParse(body.googleAds).success).toBe(true)
    })

    it('omits ga4 and googleAds without consent even when a click id is in storage', async () => {
      m.isConsentGiven.value = false
      m.consent.value = []
      window.localStorage.setItem('google-ads-click-id', JSON.stringify({
        kind: 'gclid',
        value: 'Cj0KCQjw_no_consent',
        at: Date.now(),
      }))
      api.routes({ '/api/orders': orderCreated() })

      await setup(COD).onSubmit()

      expect(orderBodies()[0]).not.toHaveProperty('ga4')
      expect(orderBodies()[0]).not.toHaveProperty('googleAds')
    })

    it('omits googleAds when ad consent is granted but the stored click id is expired', async () => {
      m.isConsentGiven.value = true
      m.consent.value = ['ad_storage', 'ad_user_data', 'ad_personalization']
      window.localStorage.setItem('google-ads-click-id', JSON.stringify({
        kind: 'gbraid',
        value: 'expired_click',
        at: Date.now() - GOOGLE_ADS_CLICK_ID_TTL_MS - 1000,
      }))
      api.routes({ '/api/orders': orderCreated() })

      await setup(COD).onSubmit()

      expect(orderBodies()[0]).not.toHaveProperty('googleAds')
    })
  })

  describe('analytics', () => {
    beforeEach(() => {
      cart.cart = makeCart({
        currency: 'EUR',
        appliedCouponCodes: ['SAVE5', 'VIP'],
        items: [
          { id: 1, quantity: 2, product: { id: 1, price: 50, vatPercent: 0 } },
          { id: 2, quantity: 1, product: { id: 2, price: 30, vatPercent: 0 } },
        ],
      })
    })

    it('fires begin-checkout on every vendor once, however often it is called', () => {
      const { fireInitiateCheckout } = setup(COD)

      fireInitiateCheckout()
      fireInitiateCheckout()

      expect(m.meta.trackInitiateCheckout).toHaveBeenCalledExactlyOnceWith({
        currency: 'EUR',
        value: 130,
        contentType: 'product',
        contentIds: ['1', '2'],
        numItems: 3,
      })
      expect(m.openai.trackCheckoutStarted).toHaveBeenCalledOnce()
      expect(m.tiktok.trackInitiateCheckout).toHaveBeenCalledOnce()
      expect(m.googleAds.trackBeginCheckout).toHaveBeenCalledExactlyOnceWith({ currency: 'EUR', value: 130 })
      expect(m.ga4.trackBeginCheckout).toHaveBeenCalledExactlyOnceWith({
        currency: 'EUR',
        value: 130,
        coupon: 'SAVE5,VIP',
        items: [
          { item_id: '1', item_name: 'Προϊόν 1', quantity: 2, price: 50 },
          { item_id: '2', item_name: 'Προϊόν 2', quantity: 1, price: 30 },
        ],
      })
    })

    describe('the Clarity checkout_step tag', () => {
      it('names the step the shopper is on, from the first one, wherever it changes', async () => {
        api.routes({
          '/api/orders': orderRejected(400, { countryId: ['Select a valid country.'] }),
        })
        const { nextStep, prevStep, onSubmit, currentStep } = setup(COD)
        expect(m.clarity.setCheckoutStep.mock.calls).toEqual([['details']])

        await nextStep(CHECKOUT_STEP.details)
        await nextStep(CHECKOUT_STEP.delivery)
        prevStep()
        await nextTick()
        await nextStep(CHECKOUT_STEP.delivery)
        // A refused order sends the shopper back to the step with the error.
        await onSubmit()
        await nextTick()

        expect(currentStep.value).toBe(0)
        expect(m.clarity.setCheckoutStep.mock.calls).toEqual([
          ['details'],
          ['delivery'],
          ['payment'],
          ['delivery'],
          ['payment'],
          ['details'],
        ])
      })

      it('sets the step again once analytics are allowed after the page opened', async () => {
        m.clarity.canTrack.value = false
        const { nextStep } = setup(COD)
        await nextStep(CHECKOUT_STEP.details)
        m.clarity.setCheckoutStep.mockClear()

        m.clarity.canTrack.value = true
        await nextTick()

        expect(m.clarity.setCheckoutStep.mock.calls).toEqual([['delivery']])
      })
    })

    it('fires add_shipping_info once on leaving the delivery step with the chosen method label', async () => {
      const { nextStep, prevStep, currentStep } = setup(STRIPE, {
        formState: makeFormState({ shippingMethod: 'box_now_locker' }),
      })

      await nextStep(CHECKOUT_STEP.details)
      expect(m.ga4.trackAddShippingInfo).not.toHaveBeenCalled()

      await nextStep(CHECKOUT_STEP.delivery)
      prevStep()
      await nextStep(CHECKOUT_STEP.delivery)

      expect(currentStep.value).toBe(2)
      expect(m.ga4.trackAddShippingInfo).toHaveBeenCalledExactlyOnceWith({
        currency: 'EUR',
        value: 130,
        coupon: 'SAVE5,VIP',
        shipping_tier: t('shipping.method.boxnow.label'),
        items: [
          { item_id: '1', item_name: 'Προϊόν 1', quantity: 2, price: 50 },
          { item_id: '2', item_name: 'Προϊόν 2', quantity: 1, price: 30 },
        ],
      })
    })

    it('leaves a step once, however many submits of it validated', async () => {
      const { nextStep, currentStep } = setup(COD)

      await Promise.all([nextStep(CHECKOUT_STEP.details), nextStep(CHECKOUT_STEP.details)])

      expect(currentStep.value).toBe(CHECKOUT_STEP.delivery)
    })

    it('fires Meta/TikTok/Google Ads add-payment-info on entering the payment step, and GA4 add_payment_info on submit', async () => {
      const stripeWithKey = makePayWay({ id: 1, key: 'STRIPE', providerCode: 'stripe', settlement: 'online' })
      api.routes({ '/api/orders': orderCreated() })
      const { nextStep, prevStep, onSubmit, currentStep } = setup(stripeWithKey)

      await nextStep(CHECKOUT_STEP.details)
      expect(m.meta.trackAddPaymentInfo).not.toHaveBeenCalled()

      await nextStep(CHECKOUT_STEP.delivery)
      prevStep()
      await nextStep(CHECKOUT_STEP.delivery)
      await nextStep(CHECKOUT_STEP.delivery)

      expect(currentStep.value).toBe(2)
      expect(m.meta.trackAddPaymentInfo).toHaveBeenCalledOnce()
      expect(m.tiktok.trackAddPaymentInfo).toHaveBeenCalledOnce()
      expect(m.googleAds.trackAddPaymentInfo).toHaveBeenCalledExactlyOnceWith({
        currency: 'EUR',
        value: 130,
      })
      expect(m.ga4.trackAddPaymentInfo).not.toHaveBeenCalled()

      await onSubmit()

      expect(m.ga4.trackAddPaymentInfo).toHaveBeenCalledExactlyOnceWith({
        currency: 'EUR',
        value: 130,
        coupon: 'SAVE5,VIP',
        payment_type: t('payment_methods.STRIPE'),
        items: [
          { item_id: '1', item_name: 'Προϊόν 1', quantity: 2, price: 50 },
          { item_id: '2', item_name: 'Προϊόν 2', quantity: 1, price: 30 },
        ],
      })
    })

    it('reports checkout_error with the API error code from failCheckout and never free text from onPaymentError', async () => {
      api.routes({
        '/api/orders': orderRejected(400, { detail: 'Coupon invalid', code: 'coupon_invalid' }),
      })
      const { nextStep, onSubmit, onPaymentError } = setup(STRIPE)
      await nextStep(CHECKOUT_STEP.details)
      await nextStep(CHECKOUT_STEP.delivery)

      await onSubmit()

      expect(m.ga4.trackCheckoutError).toHaveBeenCalledExactlyOnceWith({
        error_code: 'coupon_invalid',
        step: 'payment',
      })

      m.ga4.trackCheckoutError.mockClear()
      await onPaymentError(describeApiError(null))

      expect(m.ga4.trackCheckoutError).toHaveBeenCalledExactlyOnceWith({
        error_code: 'unknown',
        step: 'payment',
      })
    })

    it('never lets a failing pixel block the checkout', async () => {
      m.meta.trackInitiateCheckout.mockImplementation(() => {
        throw new Error('fbq blocked')
      })
      m.meta.trackAddPaymentInfo.mockImplementation(() => {
        throw new Error('fbq blocked')
      })
      const { fireInitiateCheckout, nextStep, currentStep } = setup(COD)

      expect(() => fireInitiateCheckout()).not.toThrow()
      await nextStep(CHECKOUT_STEP.details)
      await nextStep(CHECKOUT_STEP.delivery)
      expect(currentStep.value).toBe(2)
    })
  })

  describe('after the provider refuses the payment', () => {
    it('shows a refused payment and releases the holds', async () => {
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit, onPaymentError } = setup(STRIPE)
      await onSubmit()

      await onPaymentError(describeApiError({ status: 400, data: { detail: 'Your card was declined.' } }))

      expect(lastFailure()).toMatchObject({ title: t('payment_failed'), description: 'Your card was declined.' })
      expect(m.releaseReservations).toHaveBeenCalledExactlyOnceWith([42])
      expect(cart.cart).not.toBeNull()
    })

    it('never says the payment failed when its page only took too long to open', async () => {
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit, onPaymentError } = setup(STRIPE)
      await onSubmit()

      await onPaymentError(describeApiError({ status: 504, options: { method: 'POST' } }, { opensPayment: true }))

      expect(lastFailure()).toMatchObject({ title: t('error.unanswered.title'), description: t('error.unanswered.payment_page') })
    })
  })

  describe('guards', () => {
    it('ignores a second submit while the first is in flight', async () => {
      let resolveReserve!: (ids: number[]) => void
      m.reserveStock.mockImplementationOnce(() => new Promise((resolve) => {
        resolveReserve = resolve
      }))
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit, isSubmitting } = setup(COD)

      const first = onSubmit()
      expect(isSubmitting.value).toBe(true)
      await onSubmit()
      expect(m.reserveStock).toHaveBeenCalledOnce()

      resolveReserve([42])
      await first
      expect(isSubmitting.value).toBe(false)
      expect(orderBodies()).toHaveLength(1)
    })

    it('stops at a missing cart before reserving anything', async () => {
      cart.cart = null
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(m.reserveStock).not.toHaveBeenCalled()
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.stock_reservation'),
        description: t('form.submit.error.stock_reservation_description'),
      })
      expect(orderBodies()).toEqual([])
    })

    it('shows the lines that could not be held, instead of a toast', async () => {
      const failedItems = [{ productId: 1, productName: 'Shirt', available: 0, requested: 1 }]
      m.reserveStock.mockRejectedValue(Object.assign(new Error('Insufficient stock'), { code: 'insufficient_stock', failedItems }))
      const { onSubmit, stockError } = setup(COD)

      await onSubmit()

      expect(stockError.value).toEqual({ show: true, failedItems })
      expect(m.toastAdd).not.toHaveBeenCalled()
      expect(orderBodies()).toEqual([])
      // GA4 still learns why the order did not go through.
      expect(m.ga4.trackCheckoutError).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ error_code: 'insufficient_stock' }),
      )
    })

    it('asks for the cart again when its stock could not be held, so that the cart says which line', async () => {
      const failedItems = [{ productId: 1, productName: 'Shirt', available: 0, requested: 1 }]
      m.reserveStock.mockRejectedValue(Object.assign(new Error('Insufficient stock'), { code: 'insufficient_stock', failedItems }))
      api.routes({ '/api/cart': makeCart({ items: [{ id: 1, availableQuantity: 0 }] }) })
      const { onSubmit } = setup(COD)
      expect(useCartStore().hasProblems).toBe(false)

      await onSubmit()

      await vi.waitFor(() => expect(useCartStore().hasProblems).toBe(true))
    })

    it('reports any other reservation failure', async () => {
      m.reserveStock.mockRejectedValue(new Error('503'))
      const { onSubmit, stockError } = setup(COD)

      await onSubmit()

      expect(stockError.value).toBeNull()
      expect(lastFailure()).toMatchObject({ title: t('form.submit.error.stock_reservation') })
    })

    it('goes back to the shipping step when the shipping price cannot be confirmed', async () => {
      const { onSubmit, currentStep } = setup(COD, { refetchShippingOptions: () => Promise.resolve(false) })
      currentStep.value = 2

      await onSubmit()

      expect(currentStep.value).toBe(1)
      expect(lastFailure()).toMatchObject({ title: t('form.submit.error.shipping_unavailable') })
      expect(orderBodies()).toEqual([])
      // No order will follow: the holds are let go.
      expect(m.releaseReservations).toHaveBeenCalledExactlyOnceWith([42])
    })

    it('says the cart is too heavy when no method can carry it, not that shipping is unavailable', async () => {
      const overWeight = { cartWeight: '12,5 κιλά', maxWeight: '10 κιλά' }
      const { onSubmit, currentStep } = setup(COD, {
        refetchShippingOptions: () => Promise.resolve(false),
        shippingOverWeight: ref(overWeight),
      })
      currentStep.value = 2

      await onSubmit()

      expect(currentStep.value).toBe(1)
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.shipping_over_weight'),
        description: useNuxtApp().$i18n.t('shipping.method.over_weight_description', overWeight),
      })
      expect(orderBodies()).toEqual([])
    })

    it('releases the holds when the shopper leaves mid-order', async () => {
      let answerOrder!: () => void
      api.routes({
        '/api/orders': () => new Promise((resolve) => {
          answerOrder = () => resolve({})
        }),
      })
      const { onSubmit } = setup(COD)

      const submitting = onSubmit()
      await vi.waitFor(() => expect(api.callsTo('/api/orders')).toHaveLength(1))
      checkoutPage.unmount()

      expect(m.releaseReservations).toHaveBeenCalledWith([42])
      answerOrder()
      await submitting
    })

    // A phone's order button is far below the reason; the page of a shopper who left is another.
    it.each([
      ['the order', '/api/orders', 'stays', true],
      ['the order', '/api/orders', 'left', false],
      ['the stock', 'stock', 'stays', true],
      ['the stock', 'stock', 'left', false],
    ])('takes a refusal of %s (%s) to the top of the page only while the shopper %s', async (_what, refused, shopper, moved) => {
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
      let answer!: () => void
      const answered = new Promise<void>((resolve) => {
        answer = resolve
      })
      if (refused === 'stock') {
        m.reserveStock.mockImplementationOnce(async () => {
          await answered
          throw Object.assign(new Error('409'), { code: 'insufficient_stock', failedItems: [{ productId: 1, productName: 'Mug', available: 0, requested: 1 }] })
        })
      }
      else {
        const refusal = orderRejected(400, { detail: 'No.' })
        api.routes({ '/api/orders': async (...args: Parameters<typeof refusal>) => {
          await answered
          return refusal(...args)
        } })
      }
      const { onSubmit } = setup(COD)

      const submitting = onSubmit()
      await vi.waitFor(() => expect(refused === 'stock' ? m.reserveStock.mock.calls : api.callsTo(refused)).toHaveLength(1))
      scrollTo.mockClear()
      if (shopper === 'left') checkoutPage.unmount()
      answer()
      await submitting

      expect(scrollTo.mock.calls).toEqual(moved ? [[{ top: 0, behavior: 'instant' }]] : [])
      scrollTo.mockRestore()
    })

    it('keeps the holds of a placed order when the shopper leaves', async () => {
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit } = setup(COD)
      await onSubmit()

      checkoutPage.unmount()

      expect(m.releaseReservations).not.toHaveBeenCalled()
    })
  })

  describe('the total the order is placed at', () => {
    const NEW_TOTAL = makeCartQuote({ grandTotal: 70, amountDue: 70, expectedTotal: { amount: 7000, currency: 'EUR' } })
    const money = (value: number) => useNuxtApp().$i18n.n(value, 'currency')

    it.each([
      ['cash on delivery', COD],
      ['Viva Wallet', VIVA],
      ['Stripe', STRIPE],
    ])('sends the total and the cart the shopper was shown with a %s order, as the quote stated them', async (_label, payWay) => {
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit } = setup(payWay)

      await onSubmit()

      expect(orderBodies()[0].expectedTotal).toEqual({ amount: 6300, currency: 'EUR' })
      expect(orderBodies()[0].expectedCartDigest).toBe(CART_DIGEST)
    })

    it('quotes the choices the shopper has reached, and every one on the payment step', () => {
      const { currentStep } = setup(COD)

      const onAddress = q.request!()
      expect(onAddress).not.toHaveProperty('payWayId')
      expect(onAddress).not.toHaveProperty('shippingKind')
      expect(onAddress).not.toHaveProperty('email')

      currentStep.value = 2
      expect(q.request!()).toMatchObject({ payWayId: 1, shippingKind: 'home_delivery', email: 'test@example.com' })
    })

    // The region is picked on the delivery step now (#767): a home
    // delivery is quoted at the one picked there, so the price follows it,
    // and a pickup point, which Django prices without one, sends none.
    it('quotes a home delivery at the region picked on the delivery step, and a pickup with none', () => {
      const formState = makeFormState({ region: 'I', regionId: 'I' })
      const { currentStep } = setup(COD, { formState })
      currentStep.value = 1

      expect(q.request!()).toMatchObject({ regionId: 'I', shippingKind: 'home_delivery' })
      formState.region = 'M'
      formState.regionId = 'M'
      expect(q.request!()).toMatchObject({ regionId: 'M' })
      formState.shippingMethod = 'box_now_locker'
      formState.boxnowLockerId = '4'
      expect(q.request!().regionId).toBeUndefined()
    })

    it('shows a total that changed since the click instead of ordering at it', async () => {
      q.priced = NEW_TOTAL
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(api.callsTo('/api/orders')).toEqual([])
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.total_changed'),
        description: useNuxtApp().$i18n.t('form.submit.error.total_changed_description', { total: money(70) }),
      })
      expect(m.releaseReservations).toHaveBeenCalledWith([42])
    })

    // A line swapped for one at the same price: the total cannot tell, the
    // digest does, and the order is not placed of a cart the page never showed.
    it('shows a cart that changed at the same total since the click instead of ordering it', async () => {
      q.priced = makeCartQuote({ cartDigest: 'digest-of-another-cart' })
      api.routes({ '/api/cart': makeCart() })
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(api.callsTo('/api/orders')).toEqual([])
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.cart_changed'),
        description: useNuxtApp().$i18n.t('form.submit.error.cart_changed_description', { total: money(63) }),
      })
    })

    // The quote names no lines: the cart is asked again with it, so the
    // page shows the lines the next click orders.
    it.each([
      ['a cart that changed at the same total', makeCartQuote({ cartDigest: 'digest-of-another-cart' })],
      ['a total that changed', NEW_TOTAL],
    ])('asks for the cart and the quote again after %s', async (_case, priced) => {
      q.priced = priced
      api.routes({ '/api/cart': makeCart() })
      const { onSubmit } = setup(COD)

      await onSubmit()

      await vi.waitFor(() => expect(api.callsTo('/api/cart')).toHaveLength(1))
      expect(q.refresh).toHaveBeenCalled()
    })

    it('asks for no cart when the quote is the one the shopper accepted', async () => {
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(api.callsTo('/api/cart')).toEqual([])
    })

    // The order button says that it waits and is never off, so a press or Enter
    // in a field arrives here.
    it.each([
      ['the page shows no total to accept', () => { q.shown = unpricedQuote() }],
      ['the total is being asked for', () => { q.pending = true }],
    ])('does nothing while %s, not even hold stock', async (_case, given) => {
      given()
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit, orderHeld, submitError } = setup(COD)
      expect(orderHeld.value).toBe(true)

      await onSubmit()

      expect(m.reserveStock).not.toHaveBeenCalled()
      expect(api.callsTo('/api/orders')).toEqual([])
      expect(submitError.value).toBeNull()
    })

    // The outcome of a request that got no answer is unknown: Django may
    // have made the order. Its retry must reuse the key, so Django answers
    // with that order, even when the quote moved meanwhile.
    it('reuses the key of an order whose outcome is unknown, though the quote changed since', async () => {
      let orders = 0
      api.routes({
        '/api/orders': () => {
          if (orders++ === 0) throw new TypeError('fetch failed')
          return { uuid: 'order-uuid' }
        },
      })
      vi.mocked(crypto.randomUUID)
        .mockReturnValueOnce('0000-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
        .mockReturnValue('1111-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
      const { onSubmit } = setup(COD)
      await onSubmit()

      q.shown = NEW_TOTAL
      q.priced = NEW_TOTAL
      await onSubmit()

      expect(api.callsTo('/api/orders').map(call => call.options.headers['Idempotency-Key']))
        .toEqual(['0000-idem-key', '0000-idem-key'])
      expect(orderBodies().map(body => body.expectedTotal.amount)).toEqual([6300, 7000])
    })

    it('orders at the new total once the shopper submits again with it on the page', async () => {
      q.priced = NEW_TOTAL
      api.routes({ '/api/orders': orderCreated(), '/api/cart': makeCart() })
      const { onSubmit, quotePending } = setup(COD)
      await onSubmit()
      // The page offers the order again once the cart and the quote are back.
      await vi.waitFor(() => expect(quotePending.value).toBe(false))

      q.shown = NEW_TOTAL
      await onSubmit()

      expect(orderBodies().map(body => body.expectedTotal)).toEqual([{ amount: 7000, currency: 'EUR' }])
    })

    it('orders nothing when the total cannot be quoted, and says why', async () => {
      q.priced = null
      q.error = Object.assign(new Error('400'), {
        status: 400,
        data: { detail: 'Ο τρόπος πληρωμής δεν είναι διαθέσιμος.', reason: 'pay_way_unavailable', code: 'pay_way_unavailable' },
      })
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(api.callsTo('/api/orders')).toEqual([])
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.total_unavailable'),
        description: 'Ο τρόπος πληρωμής δεν είναι διαθέσιμος.',
      })
    })

    describe('refused by Django because the cart changed', () => {
      const NEW_CART = makeCartQuote({ cartDigest: 'digest-of-the-cart-now' })
      const cartChanged = orderRejected(409, {
        detail: 'Your cart has changed since its total was shown.',
        code: 'cart_changed',
        error: { type: 'invalid_order_data', quote: makeCheckoutQuote({ cartDigest: 'digest-of-the-cart-now' }) },
      })

      it('says the cart changed, with the amount due now, and asks Django for the cart and the quote again', async () => {
        api.routes({ '/api/orders': cartChanged, '/api/cart': makeCart() })
        const { onSubmit } = setup(COD)

        await onSubmit()
        await vi.waitFor(() => expect(q.refresh).toHaveBeenCalled())

        expect(lastFailure()).toMatchObject({
          title: t('form.submit.error.cart_changed'),
          description: useNuxtApp().$i18n.t('form.submit.error.cart_changed_description', { total: money(63) }),
          code: 'cart_changed',
        })
        expect(api.callsTo('/api/cart')).toHaveLength(1)
      })

      it.each(['cart_invalid', 'insufficient_stock'])('asks for the cart again when Django refuses one of its lines (%s), so that the cart says which', async (type) => {
        const refused = orderRejected(400, { detail: 'The cart cannot be checked out.', code: type, error: { type }, cart: ['Product is no longer available'] })
        api.routes({ '/api/orders': refused, '/api/cart': makeCart({ items: [{ id: 1, isPurchasable: false, availableQuantity: 0 }] }) })
        const { onSubmit } = setup(COD)

        await onSubmit()

        await vi.waitFor(() => expect(useCartStore().hasProblems).toBe(true))
        expect(lastFailure()?.description).toBe('Product is no longer available')
      })

      // The quote may come back before the cart's lines do: the order
      // button waits for both, so nothing is ordered of lines not shown.
      it('keeps the order button waiting until the cart is back, though the quote came back first', async () => {
        let reloadCart: (cart: unknown) => void = () => {}
        api.routes({
          '/api/orders': cartChanged,
          '/api/cart': () => new Promise((resolve) => {
            reloadCart = resolve
          }),
        })
        const { onSubmit, quotePending } = setup(COD)

        await onSubmit()
        await vi.waitFor(() => expect(q.refresh).toHaveBeenCalled())

        expect(q.pending).toBe(false)
        expect(quotePending.value).toBe(true)
        reloadCart(makeCart())
        await vi.waitFor(() => expect(quotePending.value).toBe(false))
      })

      // A submit by keyboard while the cart is still on its way: nothing
      // to accept yet, so nothing happens and the shopper keeps the notice.
      // Once the cart is back, the next submit orders the cart now.
      it('ignores a submit before the cart is back, and orders the cart now after it', async () => {
        let orders = 0
        let reloadCart: (cart: unknown) => void = () => {}
        api.routes({
          '/api/orders': () => (orders++ === 0 ? cartChanged : orderCreated())(),
          '/api/cart': () => new Promise((resolve) => {
            reloadCart = resolve
          }),
        })
        const { onSubmit, quotePending } = setup(COD)
        await onSubmit()
        q.shown = NEW_CART
        q.priced = NEW_CART

        await onSubmit()
        expect(orderBodies()).toHaveLength(1)
        expect(lastFailure()?.title).toBe(t('form.submit.error.cart_changed'))

        reloadCart(makeCart())
        await vi.waitFor(() => expect(quotePending.value).toBe(false))
        await onSubmit()

        expect(orderBodies().map(body => body.expectedCartDigest)).toEqual([CART_DIGEST, 'digest-of-the-cart-now'])
      })

      it.each([
        ['the session has no cart any more', null],
        ['the cart holds nothing', makeCart({ items: [] })],
      ])('goes to the cart page when another tab emptied it meanwhile: %s', async (_case, cart) => {
        api.routes({ '/api/orders': cartChanged, '/api/cart': () => cart })
        const { onSubmit } = setup(COD)

        await onSubmit()

        await vi.waitFor(() => expect(m.navigateTo.mock.calls).toEqual([['cart']]))
      })

      // The cart could not be read again: the page may show lines the
      // quote is not for, so a click asks again instead of ordering, and
      // the click after the cart is back orders.
      it('orders nothing while the cart could not be read again, and reads it on the next click', async () => {
        let orders = 0
        let carts = 0
        api.routes({
          '/api/orders': () => (orders++ === 0 ? cartChanged : orderCreated())(),
          '/api/cart': () => {
            if (carts++ === 0) throw new Error('502')
            return makeCart()
          },
        })
        const { onSubmit, quotePending } = setup(COD)
        await onSubmit()
        await vi.waitFor(() => expect(quotePending.value).toBe(false))
        q.shown = NEW_CART
        q.priced = NEW_CART

        await onSubmit()

        expect(orderBodies()).toHaveLength(1)
        expect(lastFailure()).toMatchObject({
          title: t('form.submit.error.cart_unread'),
          description: t('form.submit.error.cart_unread_description'),
        })
        await vi.waitFor(() => expect(quotePending.value).toBe(false))
        expect(api.callsTo('/api/cart')).toHaveLength(2)

        await onSubmit()

        expect(orderBodies().map(body => body.expectedCartDigest)).toEqual([CART_DIGEST, 'digest-of-the-cart-now'])
      })

      it('orders the cart now once the shopper submits again with its quote on the page', async () => {
        let orders = 0
        api.routes({
          '/api/orders': () => (orders++ === 0 ? cartChanged : orderCreated())(),
          '/api/cart': makeCart(),
        })
        const { onSubmit, quotePending } = setup(COD)
        await onSubmit()
        // The page offers the order again once the cart and the quote are back.
        await vi.waitFor(() => expect(quotePending.value).toBe(false))

        q.shown = NEW_CART
        q.priced = NEW_CART
        await onSubmit()

        expect(orderBodies().map(body => body.expectedCartDigest)).toEqual([CART_DIGEST, 'digest-of-the-cart-now'])
      })
    })

    describe('refused by Django because the total changed', () => {
      const totalChanged = orderRejected(409, {
        detail: 'The order total changed.',
        code: 'total_changed',
        error: { type: 'invalid_order_data', quote: makeCheckoutQuote({ amountDue: 70, expectedTotal: { amount: 7000, currency: 'EUR' } }) },
      })

      it('shows the new total and asks Django for the cart and the quote again', async () => {
        api.routes({ '/api/orders': totalChanged, '/api/cart': makeCart() })
        const { onSubmit } = setup(COD)

        await onSubmit()
        await vi.waitFor(() => expect(q.refresh).toHaveBeenCalled())

        expect(lastFailure()).toMatchObject({
          title: t('form.submit.error.total_changed'),
          description: useNuxtApp().$i18n.t('form.submit.error.total_changed_description', { total: money(70) }),
          code: 'total_changed',
        })
        expect(api.callsTo('/api/cart')).toHaveLength(1)
      })

      // Not after the cart reload: the quote is pending from the refusal
      // on, so the page's button waits instead of offering the old total.
      it('asks for the quote again at once, so the order button waits while the cart still reloads', async () => {
        let reloadCart: (cart: unknown) => void = () => {}
        let answerQuote: () => void = () => {}
        api.routes({
          '/api/orders': totalChanged,
          '/api/cart': () => new Promise((resolve) => {
            reloadCart = resolve
          }),
        })
        q.refresh.mockImplementation(() => {
          q.pending = true
          return new Promise<void>((resolve) => {
            answerQuote = () => {
              q.pending = false
              resolve()
            }
          })
        })
        const { onSubmit, quotePending } = setup(COD)

        await onSubmit()

        expect(quotePending.value).toBe(true)
        reloadCart(makeCart())
        answerQuote()
        await vi.waitFor(() => expect(quotePending.value).toBe(false))
      })

      it('places the next order at the revised total', async () => {
        let orders = 0
        api.routes({
          '/api/orders': () => (orders++ === 0 ? totalChanged : orderCreated())(),
          '/api/cart': makeCart(),
        })
        const { onSubmit, quotePending } = setup(STRIPE)
        await onSubmit()
        // The page offers the order again once the cart and the quote are back.
        await vi.waitFor(() => expect(quotePending.value).toBe(false))

        q.shown = NEW_TOTAL
        q.priced = NEW_TOTAL
        await onSubmit()

        expect(orderBodies().at(-1)!.expectedTotal).toEqual({ amount: 7000, currency: 'EUR' })
      })
    })
  })

  describe('the legal texts the order is placed under', () => {
    const NEW_TERMS = 'c'.repeat(64)

    it.each([
      ['cash on delivery', COD],
      ['Viva Wallet', VIVA],
      ['Stripe', STRIPE],
    ])('sends the version of each text shown, in the page\'s language, with a %s order', async (_label, payWay) => {
      api.routes({ '/api/orders': orderCreated() })

      await setup(payWay).onSubmit()

      expect(legal.versionsFor).toHaveBeenCalledExactlyOnceWith('el')
      expect(orderBodies()[0].legalDocuments).toEqual(legal.shown.documents)
    })

    // The order's language is the page's (`X-Language`): its version of
    // each text is the one sent.
    it('asks for the version of the page\'s language on an English page', async () => {
      api.routes({ '/api/orders': orderCreated() })
      const { $i18n } = useNuxtApp()
      setTenant({ availableLocales: ['el', 'en'] })
      await $i18n.setLocale('en')
      try {
        await setup(COD).onSubmit()
      }
      finally {
        await $i18n.setLocale('el')
      }

      expect(legal.versionsFor).toHaveBeenCalledExactlyOnceWith('en')
    })

    // Django judges each version in the order's language: a switch of the
    // page's language while the texts are read must not send them as
    // another language's.
    it('places the order in the language its texts were read in, after a language switch meanwhile', async () => {
      api.routes({ '/api/orders': orderCreated() })
      const { $i18n } = useNuxtApp()
      legal.versionsFor.mockImplementationOnce(async () => {
        $i18n.locale.value = 'en'
        return legal.shown
      })
      try {
        await setup(COD).onSubmit()
      }
      finally {
        $i18n.locale.value = 'el'
      }

      expect(legal.versionsFor).toHaveBeenCalledExactlyOnceWith('el')
      expect(api.callsTo('/api/orders').map(call => call.options.headers['X-Language'])).toEqual(['el'])
    })

    it('places no order and holds no stock when a text changed since it was shown, and says so', async () => {
      legal.versionsFor.mockResolvedValueOnce({ outcome: 'changed', documents: ['terms'] })
      const { onSubmit, isSubmitting } = setup(COD)

      await onSubmit()

      expect(orderBodies()).toEqual([])
      expect(m.reserveStock).not.toHaveBeenCalled()
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.legal_document_changed'),
        description: t('form.submit.error.legal_document_changed_description'),
        code: 'legal_document_changed',
      })
      expect(isSubmitting.value).toBe(false)
    })

    it('places no order when the store has no text in the order\'s language, and says so', async () => {
      legal.versionsFor.mockResolvedValueOnce({ outcome: 'unavailable', document: 'privacy' })

      await setup(STRIPE).onSubmit()

      expect(orderBodies()).toEqual([])
      expect(m.reserveStock).not.toHaveBeenCalled()
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.legal_document_unavailable'),
        description: t('form.submit.error.legal_document_unavailable_description'),
        code: 'legal_document_unavailable',
      })
    })

    it('places no order when the texts could not be read, and says why', async () => {
      legal.versionsFor.mockRejectedValueOnce(Object.assign(new Error('Bad Gateway'), { status: 502, data: { detail: 'Bad gateway' } }))

      await setup(COD).onSubmit()

      expect(orderBodies()).toEqual([])
      expect(lastFailure()).toMatchObject({ title: t('form.submit.error.legal_texts_unread') })
    })

    describe('refused by Django because a text changed', () => {
      const legalChanged = orderRejected(409, {
        detail: 'The store\'s terms of use or privacy policy changed after you read them.',
        code: 'legal_document_changed',
        error: { type: 'invalid_order_data', documents: ['terms'] },
      })

      it('says the texts changed, has them read again, and orders nothing more', async () => {
        api.routes({ '/api/orders': legalChanged })

        await setup(COD).onSubmit()

        expect(lastFailure()).toMatchObject({
          title: t('form.submit.error.legal_document_changed'),
          description: t('form.submit.error.legal_document_changed_description'),
          code: 'legal_document_changed',
        })
        expect(legal.refusedAsChanged).toHaveBeenCalledExactlyOnceWith(['terms'])
        expect(orderBodies()).toHaveLength(1)
        expect(m.releaseReservations).toHaveBeenCalledExactlyOnceWith([42])
      })

      it('orders under a new key with the version in force once the shopper submits again', async () => {
        let orders = 0
        api.routes({ '/api/orders': () => (orders++ === 0 ? legalChanged : orderCreated())() })
        vi.mocked(crypto.randomUUID)
          .mockReturnValueOnce('0000-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
          .mockReturnValue('1111-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
        const { onSubmit } = setup(COD)
        await onSubmit()

        const inForce = [{ slug: 'terms' as const, contentHash: NEW_TERMS }, legal.shown.documents[1]!]
        legal.versionsFor.mockResolvedValueOnce({ outcome: 'shown', documents: inForce })
        await onSubmit()

        expect(orderBodies().map(body => body.legalDocuments)).toEqual([legal.shown.documents, inForce])
        expect(api.callsTo('/api/orders').map(call => call.options.headers['Idempotency-Key']))
          .toEqual(['0000-idem-key', '1111-idem-key'])
      })
    })

    it('says a text cannot be shown when Django refuses it so, without retrying', async () => {
      api.routes({
        '/api/orders': orderRejected(409, {
          detail: 'The store\'s terms of use or privacy policy cannot be shown right now.',
          code: 'legal_document_unavailable',
          error: { type: 'legal_document_unavailable', document: 'terms' },
        }),
      })
      vi.useFakeTimers()

      await setup(COD).onSubmit()
      await vi.runAllTimersAsync()

      expect(orderBodies()).toHaveLength(1)
      expect(legal.refusedAsChanged).not.toHaveBeenCalled()
      // The next submit reads it again rather than ask Django for the same
      // refusal.
      expect(legal.refusedAsUnavailable).toHaveBeenCalledExactlyOnceWith(['terms'])
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.legal_document_unavailable'),
        code: 'legal_document_unavailable',
      })
    })

    // The outcome of a request that got no answer is unknown: Django may
    // have made the order. Its retry reuses the key, so Django answers with
    // that order, even when a text was read again meanwhile.
    it('reuses the key of an order whose outcome is unknown, though a text\'s version moved since', async () => {
      let orders = 0
      api.routes({
        '/api/orders': () => {
          if (orders++ === 0) throw new TypeError('fetch failed')
          return { uuid: 'order-uuid' }
        },
      })
      vi.mocked(crypto.randomUUID)
        .mockReturnValueOnce('0000-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
        .mockReturnValue('1111-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
      const { onSubmit } = setup(COD)
      await onSubmit()

      legal.versionsFor.mockResolvedValueOnce({
        outcome: 'shown',
        documents: [{ slug: 'terms', contentHash: NEW_TERMS }, legal.shown.documents[1]!],
      })
      await onSubmit()

      expect(api.callsTo('/api/orders').map(call => call.options.headers['Idempotency-Key']))
        .toEqual(['0000-idem-key', '0000-idem-key'])
    })

    it('hands the texts that changed to the page', () => {
      legal.changed.value = ['privacy']

      expect(setup(COD).legalTextsChanged.value).toEqual(['privacy'])
      legal.changed.value = []
    })
  })

  // A retried region list that no longer holds the accepted region empties
  // it, with the shopper already past the step that asks for it.
  describe('a region dropped after the delivery step', () => {
    const expectAskedAgain = (submit: ReturnType<typeof useCheckoutSubmit>) => {
      expect(submit.currentStep.value).toBe(CHECKOUT_STEP.delivery)
      expect(submit.stepErrors.value).toEqual({
        [CHECKOUT_STEP.delivery]: [{ name: 'region', message: t('validation.required') }],
      })
      expect(lastToast()).toEqual({
        id: 'checkout:region',
        title: t('saved_address_invalid_title'),
        description: t('saved_address_invalid_description'),
        color: 'warning',
      })
    }

    it('sends the shopper back to delivery and says why', async () => {
      const formState = reactive(makeFormState({ region: 'ATTIKI' }))
      const submit = setup(COD, { formState, selectedCountry: makeCountry() })
      submit.currentStep.value = CHECKOUT_STEP.payment

      formState.region = ''
      await nextTick()

      expectAskedAgain(submit)
    })

    it('places no order without it, however the submit got there', async () => {
      const submit = setup(COD, { formState: makeFormState({ region: '' }), selectedCountry: makeCountry() })
      submit.currentStep.value = CHECKOUT_STEP.payment

      await submit.onSubmit()

      expect(api.callsTo('/api/orders')).toEqual([])
      expectAskedAgain(submit)
    })

    it.each<[string, Partial<CheckoutFormState>, Country]>([
      ['a pickup order', { shippingMethod: 'box_now_locker' }, makeCountry()],
      ['a country without regions', {}, makeCountry({ hasRegions: false })],
    ])('asks %s for none', async (_case, overrides, selectedCountry) => {
      api.routes({ '/api/orders': orderCreated() })
      const formState = reactive(makeFormState({ region: 'ATTIKI', ...overrides }))
      const submit = setup(COD, { formState, selectedCountry })
      submit.currentStep.value = CHECKOUT_STEP.payment

      formState.region = ''
      await nextTick()
      expect(submit.currentStep.value).toBe(CHECKOUT_STEP.payment)
      await submit.onSubmit()

      expect(api.callsTo('/api/orders')).toHaveLength(1)
    })
  })

  describe('the product the checkout offers to add', () => {
    const OFFER = makeCheckoutOffer()
    const OFFERED = makeCartQuote({ checkoutOffer: OFFER })
    const WITH_CLIP = makeCartQuote({ itemsSubtotal: 65, amountDue: 68, expectedTotal: { amount: 6800, currency: 'EUR' }, cartDigest: 'digest-with-the-clip' })
    const cartWithClip = () => makeCart({ items: [{ id: 1 }, { id: 2, product: { id: OFFER.product.id } }] })
    const UNANSWERED = () => {
      throw new TypeError('fetch failed')
    }

    beforeEach(() => {
      q.shown = OFFERED
      q.priced = OFFERED
    })

    it('is the quote\'s, and one press adds one unit', async () => {
      api.routes({ '/api/cart/items': cartWithClip() })
      const { offer, offerBusy, addOffer } = setup(COD)
      expect(offer.value).toEqual(OFFER)
      expect(offerBusy.value).toBe(false)
      const add = vi.spyOn(cart, 'createCartItem')

      await addOffer()

      expect(add.mock.calls).toEqual([[{ product: 132, quantity: 1 }, { offerPrice: 5 }]])
      expect(cart.getCartProductIds).toEqual([1, 132])
    })

    it('adds one unit however often it is pressed, and holds every order until its quote is back', async () => {
      let answer!: (cart: unknown) => void
      api.routes({
        '/api/cart/items': () => new Promise((resolve) => {
          answer = resolve
        }),
        '/api/orders': orderCreated(),
      })
      const { addOffer, offerBusy, quotePending, onSubmit } = setup(COD)

      const adding = addOffer()
      expect(offerBusy.value).toBe(true)
      expect(quotePending.value).toBe(true)
      await addOffer()
      // Enter in the payment form, past the waiting button.
      await onSubmit()
      expect(m.reserveStock).not.toHaveBeenCalled()

      await vi.waitFor(() => expect(answer).toBeDefined())
      answer(cartWithClip())
      await adding
      expect(offerBusy.value).toBe(false)
      expect(api.callsTo('/api/cart/items')).toHaveLength(1)
      expect(api.callsTo('/api/orders')).toHaveLength(0)
    })

    it('cannot be added while an order is on its way', async () => {
      let resolveReserve!: (ids: number[]) => void
      m.reserveStock.mockImplementationOnce(() => new Promise((resolve) => {
        resolveReserve = resolve
      }))
      api.routes({ '/api/orders': orderRejected(400, { detail: 'No.' }) })
      const { addOffer, offer, offerBusy, onSubmit } = setup(COD)

      const ordering = onSubmit()
      await vi.waitFor(() => expect(m.reserveStock).toHaveBeenCalledOnce())
      expect(offer.value).toEqual(OFFER)
      expect(offerBusy.value).toBe(true)
      await addOffer()
      expect(api.callsTo('/api/cart/items')).toHaveLength(0)

      resolveReserve([42])
      await ordering
      expect(offerBusy.value).toBe(false)
    })

    // The stock of an order is held for the cart as it is at its own submit,
    // whatever the pay way, and what a refused submit held is let go first.
    it.each([
      ['cash on delivery', COD],
      ['Viva Wallet', VIVA],
      ['Stripe', STRIPE],
    ])('holds the stock again for the cart with it after a refused order, by %s', async (_name, payWay) => {
      const log: string[] = []
      m.reserveStock.mockImplementation(() => {
        log.push(`hold ${cart.getCartProductIds.join('+')}`)
        return Promise.resolve([log.length])
      })
      m.releaseReservations.mockImplementation((...[ids]: unknown[]) => {
        log.push(`release ${ids}`)
        return Promise.resolve()
      })
      const answers = [orderRejected(400, { detail: 'No.' }), orderCreated(makeOrder({ uuid: 'order-2', paymentStatus: 'PENDING' }))]
      api.routes({
        '/api/cart/items': cartWithClip(),
        '/api/orders': () => {
          log.push('order')
          return answers.shift()!()
        },
        '/api/cart/clear-session': null,
      })
      const { addOffer, onSubmit } = setup(payWay)

      await onSubmit()
      await addOffer()
      q.shown = WITH_CLIP
      q.priced = WITH_CLIP
      await onSubmit()

      expect(log).toEqual(['hold 1', 'order', 'release 1', 'hold 1+132', 'order'])
      expect(orderBodies().map(body => [body.expectedTotal.amount, body.expectedCartDigest]))
        .toEqual([[6300, CART_DIGEST], [6800, 'digest-with-the-clip']])
    })

    it('holds the stock again after the payment page, though the release got no answer', async () => {
      api.routes({ '/api/cart/items': cartWithClip(), '/api/cart': null, '/api/orders': orderCreated() })
      const { addOffer, backToForm, onSubmit } = setup(VIVA)
      await onSubmit()
      m.releaseReservations.mockImplementationOnce(UNANSWERED)
      await backToForm()

      await addOffer()
      await onSubmit()

      expect(m.reserveStock).toHaveBeenCalledTimes(2)
    })

    it('is gone once an order waits for its payment, and back with the form', async () => {
      api.routes({ '/api/orders': orderCreated(), '/api/cart': null })
      const { offer, addOffer, backToForm, onSubmit } = setup(VIVA)

      await onSubmit()
      expect(offer.value).toBeNull()
      await addOffer()
      expect(api.callsTo('/api/cart/items')).toHaveLength(0)

      await backToForm()
      expect(offer.value).toEqual(OFFER)
    })

    // Django may hold the order whose answer was lost: a changed cart would
    // send the retry under a new key, as a second order.
    it.each([
      ['no answer', UNANSWERED],
      ['a 503', orderRejected(503, undefined)],
    ])('is gone while an order\'s outcome is unknown (%s), and back once Django refused it', async (_name, unknown) => {
      const answers = [unknown, orderRejected(400, { detail: 'No.' })]
      api.routes({ '/api/orders': () => answers.shift()!() })
      const { offer, onSubmit } = setup(COD)

      await onSubmit()
      expect(offer.value).toBeNull()

      await onSubmit()
      expect(offer.value).toEqual(OFFER)
    })

    it('rejects with Django\'s refusal, once the cart and the quote were asked again', async () => {
      const refusal = { nonFieldErrors: ['Δεν υπάρχει απόθεμα.'], code: 'insufficient_stock' }
      api.routes({ '/api/cart/items': orderRejected(400, refusal), '/api/cart': makeCart() })
      const { addOffer, offerBusy } = setup(COD)

      await expect(addOffer()).rejects.toMatchObject({ data: refusal })

      expect(api.callsTo('/api/cart')).toHaveLength(1)
      expect(q.refresh).toHaveBeenCalledOnce()
      expect(offerBusy.value).toBe(false)
    })

    it('counts as added when only the answer was lost', async () => {
      api.routes({ '/api/cart/items': UNANSWERED, '/api/cart': cartWithClip() })
      const { addOffer } = setup(COD)

      await expect(addOffer()).resolves.toBeUndefined()

      expect(cart.getCartProductIds).toEqual([1, 132])
    })
  })

  describe('a rejected order', () => {
    it('keeps the cart and releases the holds', async () => {
      api.routes({ '/api/orders': orderRejected(400, { error: { type: 'invalid_order_data' }, detail: 'invalid data' }) })
      const { onSubmit, isSubmitting } = setup(COD)

      await onSubmit()

      expect(api.callsTo('/api/cart/clear-session')).toEqual([])
      expect(cart.cart).not.toBeNull()
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.invalid_order_data'),
        description: 'invalid data',
      })
      expect(m.releaseReservations).toHaveBeenCalledExactlyOnceWith([42])
      expect(isSubmitting.value).toBe(false)
    })

    it('mints a new idempotency key for the next attempt', async () => {
      api.routes({ '/api/orders': orderRejected(400, { error: { type: 'invalid_coupon' } }) })
      const { onSubmit } = setup(STRIPE)
      await onSubmit()

      vi.mocked(crypto.randomUUID).mockReturnValue('1111-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
      await onSubmit()

      expect(api.callsTo('/api/orders').map(call => call.options.headers['Idempotency-Key']))
        .toEqual(['0000-idem-key', '1111-idem-key'])
    })

    it('classifies a stock shortfall by error.type, whatever language the message is in', async () => {
      const message = 'Το προϊόν \'Shirt\' έχει ανεπαρκές απόθεμα. Διαθέσιμο: 1, Ζητήθηκε: 3'
      api.routes({ '/api/orders': orderRejected(400, { cart: [message], error: { type: 'insufficient_stock' } }) })

      await setup(COD).onSubmit()

      expect(lastFailure()).toMatchObject({ title: t('form.submit.error.insufficient_stock'), description: message })
    })

    it('sends the shopper back to the first step with a refused field, each under its input', async () => {
      api.routes({
        '/api/orders': orderRejected(400, {
          zipcode: ['Enter a valid postcode, e.g. 151 24.'],
          countryId: ['Select a valid country.'],
        }),
      })
      const { onSubmit, currentStep, stepErrors, nextStep } = setup(COD)
      currentStep.value = 2

      await onSubmit()

      expect(currentStep.value).toBe(0)
      expect(stepErrors.value).toEqual({
        0: [{ name: 'country', message: 'Select a valid country.' }],
        1: [{ name: 'zipcode', message: 'Enter a valid postcode, e.g. 151 24.' }],
      })
      expect(lastFailure().description).toContain('Enter a valid postcode, e.g. 151 24.')

      // Passing each step again answers its own errors, and only those.
      await nextStep(CHECKOUT_STEP.details)
      expect(stepErrors.value).toEqual({ 1: [{ name: 'zipcode', message: 'Enter a valid postcode, e.g. 151 24.' }] })
      await nextStep(CHECKOUT_STEP.delivery)
      expect(stepErrors.value).toEqual({})
    })

    // #767: Django refuses a pickup point on the carrier's own field.
    it('sends a refused pickup point back to the delivery step, under the picker', async () => {
      const message = 'This pickup point is not available.'
      api.routes({
        '/api/orders': orderRejected(400, {
          boxnowLockerId: [message],
          code: 'pickup_point_unknown',
          fields: { boxnowLockerId: [{ message, code: 'pickup_point_unknown' }] },
        }),
      })
      const formState = makeFormState({ shippingMethod: 'box_now_locker', boxnowLockerId: '4', boxnowLocker: makeBoxNowPickedLocker() })
      const { onSubmit, currentStep, stepErrors } = setup(COD, { formState })
      currentStep.value = 2

      await onSubmit()

      expect(currentStep.value).toBe(1)
      // The refused locker is dropped: the shopper chooses another.
      expect(formState).toMatchObject({ boxnowLockerId: '', boxnowLocker: null })
      expect(stepErrors.value).toEqual({ 1: [{ name: 'boxnowLockerId', message: t('form.submit.error.pickup_point_unknown') }] })
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.pickup_point_refused'),
        description: t('form.submit.error.pickup_point_unknown'),
      })
    })

    // The quote itself refuses the locker (it was picked from a list of
    // another size, or BOX NOW dropped it): no order is ever asked for,
    // so the quote's refusal drops it and says why under the picker.
    it('drops a pickup point the quote refuses and sends the shopper back to choose another', async () => {
      const formState = makeFormState({ shippingMethod: 'box_now_locker', boxnowLockerId: '4', boxnowLocker: makeBoxNowPickedLocker() })
      const { currentStep, stepErrors } = setup(COD, { formState })
      currentStep.value = 2

      q.refusalCode = 'pickup_point_too_small'
      await nextTick()

      expect(formState).toMatchObject({ boxnowLockerId: '', boxnowLocker: null })
      expect(currentStep.value).toBe(1)
      expect(stepErrors.value).toEqual({ 1: [{ name: 'boxnowLockerId', message: t('form.submit.error.pickup_point_too_small') }] })
    })

    it('keeps the pickup point when the quote is refused for anything else', async () => {
      const formState = makeFormState({ shippingMethod: 'box_now_locker', boxnowLockerId: '4', boxnowLocker: makeBoxNowPickedLocker() })
      const { currentStep, stepErrors } = setup(COD, { formState })
      currentStep.value = 2

      q.refusalCode = 'shipping_unavailable'
      await nextTick()

      expect(formState).toMatchObject({ boxnowLockerId: '4' })
      expect(currentStep.value).toBe(2)
      expect(stepErrors.value).toEqual({})
    })

    it('leaves the step alone for a field no step shows', async () => {
      api.routes({ '/api/orders': orderRejected(400, { meta: ['Not a valid object.'] }) })
      const { onSubmit, currentStep, stepErrors } = setup(COD)
      currentStep.value = 2

      await onSubmit()

      expect(currentStep.value).toBe(2)
      expect(stepErrors.value).toEqual({})
    })

    // The carrier's catalogue could not be asked (503, Retry-After): the
    // order may be placed as it is shortly, so the attempt's key stays and
    // the shopper is told to try again, on the payment step.
    it('tells the shopper to try again when the pickup point could not be checked, under the same key', async () => {
      let orders = 0
      api.routes({
        '/api/orders': () => (orders++ === 0
          ? orderRejected(503, { detail: 'The pickup point cannot be checked right now.', code: 'pickup_point_check_unavailable' })
          : orderCreated())(),
      })
      vi.mocked(crypto.randomUUID)
        .mockReturnValueOnce('0000-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
        .mockReturnValue('1111-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
      const { onSubmit, currentStep } = setup(COD)
      currentStep.value = 2

      await onSubmit()

      expect(currentStep.value).toBe(2)
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.pickup_point_check_unavailable'),
        description: t('form.submit.error.pickup_point_check_unavailable_description'),
      })

      await onSubmit()

      expect(api.callsTo('/api/orders').map(call => call.options.headers['Idempotency-Key']))
        .toEqual(['0000-idem-key', '0000-idem-key'])
    })
  })

  /**
   * One key per checkout attempt, so a retried submit can never create a
   * second order. Django replays the first outcome for a repeated key —
   * including a cached 4xx — so the key is kept while the outcome is
   * unknown and replaced once it is final or the inputs change.
   */
  describe('the idempotency key of an attempt', () => {
    type Uuid = `${string}-${string}-${string}-${string}-${string}`
    const mintKeys = (...keys: string[]) => {
      const spy = vi.mocked(crypto.randomUUID)
      for (const key of keys) spy.mockReturnValueOnce(key as Uuid)
    }
    const orderKeys = () => api.callsTo('/api/orders').map(call => call.options.headers['Idempotency-Key'])
    const droppedConnection = () => {
      throw new TypeError('fetch failed')
    }
    /** Answers the n-th order request with the n-th step, then keeps repeating the last. */
    const inSequence = (...steps: Array<(url: string, opts: any) => unknown>) => {
      let calls = 0
      return (url: string, opts: any) => steps[Math.min(calls++, steps.length - 1)]!(url, opts)
    }

    beforeEach(() => {
      mintKeys('0000-idem-key', '1111-idem-key', '2222-idem-key')
    })

    it.each([
      ['a dropped connection', droppedConnection],
      ['a server error', orderRejected(503, { detail: 'Service unavailable.' })],
      ['an answer of Django we could not read', orderRejected(UNREADABLE_ANSWER, undefined)],
      ['a duplicate still being processed', orderRejected(409, { detail: 'A duplicate request is already in progress.', code: 'idempotency_in_flight' })],
    ])('is reused when the submit ends in %s, because the order may exist', async (_outcome, failure) => {
      api.routes({ '/api/orders': inSequence(failure, orderCreated()) })
      const { onSubmit } = setup(COD)

      await onSubmit()
      await onSubmit()

      expect(orderKeys()).toEqual(['0000-idem-key', '0000-idem-key'])
    })

    // Loaded again, the page would lose the key, and the order with it.
    it('keeps the page from being loaded again while the order is on its way, unanswered or to be paid, and no longer', async () => {
      const { held } = usePageHold()
      const [first, second] = [Promise.withResolvers<unknown>(), Promise.withResolvers<unknown>()]
      api.routes({ '/api/orders': inSequence(() => first.promise, () => second.promise, orderRejected(400, { detail: 'invalid', code: 'invalid_order_data' }), orderCreated()) })
      const { onSubmit, backToForm } = setup(STRIPE)
      expect(held.value).toBe(false)

      const sending = onSubmit()
      expect(held.value).toBe(true)
      first.reject(new TypeError('fetch failed'))
      await sending
      expect(held.value).toBe(true)

      const again = onSubmit()
      second.reject(new TypeError('fetch failed'))
      await again
      expect(held.value).toBe(true)
      await onSubmit()
      expect(held.value).toBe(false)

      await onSubmit()
      expect(held.value).toBe(true)
      await backToForm()
      expect(held.value).toBe(false)
    })

    it('is kept, and the order told as still being placed, when we stopped waiting for the answer', async () => {
      api.routes({ '/api/orders': inSequence(orderRejected(504, { status: 504 }), orderCreated()) })
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.order_in_progress'),
        description: t('form.submit.error.order_in_progress_description'),
      })
      await onSubmit()
      expect(orderKeys()).toEqual(['0000-idem-key', '0000-idem-key'])
    })

    // Django refused the token before it looked at the key: what the first send did is as unknown as before.
    it.each([401, SESSION_REPLACED])('is kept, with the page held, when the repeat of an unanswered send is refused with a %i', async (status) => {
      const { held } = usePageHold()
      api.routes({ '/api/orders': inSequence(droppedConnection, orderRejected(status, undefined), orderCreated()) })
      const { onSubmit } = setup(COD)

      await onSubmit()
      await onSubmit()
      expect(held.value).toBe(true)
      await onSubmit()

      expect(orderKeys()).toEqual(['0000-idem-key', '0000-idem-key', '0000-idem-key'])
    })

    it.each([401, SESSION_REPLACED])('is let go, and the page with it, when a first send is refused with a %i', async (status) => {
      const { held } = usePageHold()
      api.routes({ '/api/orders': orderRejected(status, undefined) })
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(held.value).toBe(false)
    })

    it('is back to that of the unanswered order when a changed one is refused for its token', async () => {
      api.routes({ '/api/orders': inSequence(droppedConnection, orderRejected(SESSION_REPLACED, undefined), orderCreated()) })
      const formState = makeFormState()
      const { onSubmit } = setup(COD, { formState })
      await onSubmit()

      const { firstName } = formState
      formState.firstName = 'Άννα'
      await onSubmit()
      formState.firstName = firstName
      await onSubmit()

      expect(orderKeys()).toEqual(['0000-idem-key', '1111-idem-key', '0000-idem-key'])
    })

    it('says that the order may have been placed, and to look for its email, when we could not read the answer', async () => {
      api.routes({ '/api/orders': orderRejected(UNREADABLE_ANSWER, undefined) })
      const { onSubmit } = setup(COD)

      await onSubmit()

      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.order_maybe_placed'),
        description: t('form.submit.error.order_maybe_placed_description'),
      })
    })

    it('is replaced once Django has rejected the order, which it would otherwise replay', async () => {
      api.routes({ '/api/orders': inSequence(orderRejected(400, { detail: 'invalid data' }), orderCreated()) })
      const { onSubmit } = setup(COD)

      await onSubmit()
      await onSubmit()

      expect(orderKeys()).toEqual(['0000-idem-key', '1111-idem-key'])
    })

    it('is replaced when the cart changed between the submits', async () => {
      api.routes({ '/api/orders': inSequence(droppedConnection, orderCreated()) })
      const { onSubmit } = setup(COD)
      await onSubmit()

      const [line, ...rest] = cart.cart!.items
      cart.cart = { ...cart.cart!, items: [{ ...line!, quantity: 99 }, ...rest] }
      await onSubmit()

      expect(orderKeys()).toEqual(['0000-idem-key', '1111-idem-key'])
    })

    it('is replaced when the shopper changed the order between the submits', async () => {
      api.routes({ '/api/orders': inSequence(droppedConnection, orderCreated()) })
      const formState = makeFormState()
      const { onSubmit } = setup(COD, { formState })
      await onSubmit()

      formState.email = 'other@example.com'
      await onSubmit()

      expect(orderKeys()).toEqual(['0000-idem-key', '1111-idem-key'])
    })

    it('is kept although every submit mints a fresh Meta Purchase id', async () => {
      m.isConsentGiven.value = true
      m.consent.value = ['ad_storage']
      m.meta.newEventId.mockReturnValueOnce('purchase-1').mockReturnValueOnce('purchase-2')
      api.routes({ '/api/orders': inSequence(droppedConnection, orderCreated()) })
      const { onSubmit } = setup(COD)

      await onSubmit()
      await onSubmit()

      expect(orderBodies().map(body => body.meta.event_ids.purchase)).toEqual(['purchase-1', 'purchase-2'])
      expect(orderKeys()).toEqual(['0000-idem-key', '0000-idem-key'])
    })

    it('is dropped once the order is placed, so the next checkout starts a new attempt', async () => {
      api.routes({ '/api/orders': orderCreated() })
      const { onSubmit } = setup(VIVA)

      await onSubmit()
      await onSubmit()

      expect(orderKeys()).toEqual(['0000-idem-key', '1111-idem-key'])
    })
  })

  /**
   * The path that shipped broken and was fixed in 59355197: a retryable
   * order error (an expired stock hold) schedules an automatic
   * re-submit 500 ms later, and the isSubmitting guard must not
   * deadlock against it.
   */
  describe('retry', () => {
    const EXPIRED_HOLD = { error: { type: 'reservation_unavailable' }, detail: 'Η δέσμευση αποθέματος δεν ισχύει πλέον.' }

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    })

    function rejectFirst(attempts: number) {
      let calls = 0
      api.routes({
        '/api/orders': () => {
          calls++
          return calls <= attempts
            ? orderRejected(400, EXPIRED_HOLD)()
            : orderCreated({ uuid: 'order-after-retry' })()
        },
      })
    }

    it('re-enters after the delay with fresh holds and a new key, and releases the guard', async () => {
      rejectFirst(1)
      // Django caches the refusal under the first key and would replay
      // it, so the retry has to come under another.
      vi.mocked(crypto.randomUUID)
        .mockReturnValueOnce('0000-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
        .mockReturnValue('1111-idem-key' as `${string}-${string}-${string}-${string}-${string}`)
      const { onSubmit, isSubmitting, createdOrder } = setup(STRIPE)

      await onSubmit()
      // The guard stays up through the retry window so a double-click
      // cannot race the timer.
      expect(isSubmitting.value).toBe(true)
      expect(api.callsTo('/api/orders')).toHaveLength(1)

      await vi.advanceTimersByTimeAsync(499)
      expect(api.callsTo('/api/orders')).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(1)
      await vi.waitFor(() => expect(isSubmitting.value).toBe(false))

      expect(createdOrder.value).toEqual({ uuid: 'order-after-retry' })
      // The dead holds were dropped, so the retry reserved again.
      expect(m.reserveStock).toHaveBeenCalledTimes(2)
      expect(api.callsTo('/api/orders').map(call => call.options.headers['Idempotency-Key']))
        .toEqual(['0000-idem-key', '1111-idem-key'])
      expect(lastToast().title).toBe(t('order_created_payment_required'))
    })

    // The retry lets go of the page and holds it again in one step.
    it('is not cut off by the page a consent taken back loads again, which waits for the order', async () => {
      rejectFirst(1)
      const reload = vi.spyOn(window.location, 'reload').mockReturnValue(undefined)
      m.consent.value = ['ad_storage']
      const scope = effectScope()
      scope.run(setupConsentWithdrawal)
      const { onSubmit, createdOrder } = setup(COD)

      const sending = onSubmit()
      m.consent.value = []
      await sending
      await vi.advanceTimersByTimeAsync(500)
      await vi.waitFor(() => expect(createdOrder.value).not.toBeNull())

      expect(api.callsTo('/api/orders')).toHaveLength(2)
      expect(reload).not.toHaveBeenCalled()
      scope.stop()
    })

    // The retry has no click of its own: it may only order at the total
    // the click that started it accepted.
    it('never retries at a total the quote reached since without a click', async () => {
      rejectFirst(1)
      const { onSubmit, isSubmitting } = setup(COD)

      await onSubmit()
      const moved = makeCartQuote({ amountDue: 70, expectedTotal: { amount: 7000, currency: 'EUR' } })
      q.shown = moved
      q.priced = moved
      await vi.advanceTimersByTimeAsync(500)
      await vi.waitFor(() => expect(isSubmitting.value).toBe(false))

      expect(api.callsTo('/api/orders')).toHaveLength(1)
      expect(lastFailure().title).toBe(t('form.submit.error.total_changed'))
    })

    it('retries at the accepted total while the quote still has it', async () => {
      rejectFirst(1)
      const { onSubmit, createdOrder, isSubmitting } = setup(COD)

      await onSubmit()
      await vi.advanceTimersByTimeAsync(500)
      await vi.waitFor(() => expect(isSubmitting.value).toBe(false))

      expect(orderBodies().map(body => body.expectedTotal.amount)).toEqual([6300, 6300])
      expect(createdOrder.value).toEqual({ uuid: 'order-after-retry' })
    })

    it('keeps the accepted total when a duplicate click is refused while the order is placed', async () => {
      let refuse!: () => void
      let calls = 0
      api.routes({
        '/api/orders': () => {
          calls++
          if (calls > 1) return orderCreated({ uuid: 'order-after-retry' })()
          return new Promise((_resolve, reject) => {
            refuse = () => {
              try {
                orderRejected(400, EXPIRED_HOLD)()
              }
              catch (error) {
                reject(error)
              }
            }
          })
        },
      })
      const { onSubmit, createdOrder, isSubmitting } = setup(COD)

      const first = onSubmit()
      await vi.waitFor(() => expect(api.callsTo('/api/orders')).toHaveLength(1))
      await onSubmit()
      refuse()
      await first
      await vi.advanceTimersByTimeAsync(500)
      await vi.waitFor(() => expect(isSubmitting.value).toBe(false))

      expect(orderBodies().map(body => body.expectedTotal.amount)).toEqual([6300, 6300])
      expect(createdOrder.value).toEqual({ uuid: 'order-after-retry' })
    })

    it('gives up after three retries, says so, and leaves the CTA usable', async () => {
      rejectFirst(Infinity)
      const { onSubmit, isSubmitting } = setup(STRIPE)

      await onSubmit()
      await vi.runAllTimersAsync()
      await vi.waitFor(() => expect(isSubmitting.value).toBe(false))

      expect(api.callsTo('/api/orders')).toHaveLength(4)
      expect(vi.getTimerCount()).toBe(0)
      expect(lastFailure()).toMatchObject({
        title: t('form.submit.error.general'),
        description: t('form.submit.error.max_retries'),
      })
      // The last answer's code and request id reach the alert and GA4.
      expect(lastFailure().code).toEqual(expect.any(String))
      expect(m.ga4.trackCheckoutError).toHaveBeenLastCalledWith(
        expect.objectContaining({ error_code: lastFailure().code }),
      )

      // A fresh submit gets a fresh retry budget: its expired hold is
      // retried, not answered with "too many retries".
      rejectFirst(1)
      await onSubmit()
      await vi.runAllTimersAsync()
      await vi.waitFor(() => expect(isSubmitting.value).toBe(false))
      expect(api.callsTo('/api/orders')).toHaveLength(6)
    })

    it('leaves the order to the automatic retry when it is pressed again meanwhile, and is free after it', async () => {
      rejectFirst(1)
      const { onSubmit, isSubmitting, orderHeld } = setup(STRIPE)

      await onSubmit()
      await onSubmit()
      expect(api.callsTo('/api/orders')).toHaveLength(1)
      expect([isSubmitting.value, orderHeld.value]).toEqual([true, true])

      await vi.runAllTimersAsync()
      await vi.waitFor(() => expect(isSubmitting.value).toBe(false))
      expect(api.callsTo('/api/orders')).toHaveLength(2)
      expect(vi.getTimerCount()).toBe(0)
    })

    it('drops the pending retry when the shopper leaves the checkout', async () => {
      rejectFirst(1)
      const { onSubmit } = setup(COD)

      await onSubmit()
      checkoutPage.unmount()
      await vi.advanceTimersByTimeAsync(1000)

      expect(m.reserveStock).toHaveBeenCalledTimes(1)
      expect(api.callsTo('/api/orders')).toHaveLength(1)
    })

    it('schedules no retry for an answer that arrives after the shopper left', async () => {
      let resolveReserve!: (ids: number[]) => void
      m.reserveStock.mockImplementationOnce(() => new Promise((resolve) => {
        resolveReserve = resolve
      }))
      rejectFirst(1)
      const { onSubmit } = setup(COD)

      const submitting = onSubmit()
      await vi.waitFor(() => expect(m.reserveStock).toHaveBeenCalled())
      checkoutPage.unmount()
      resolveReserve([42])
      await submitting
      await vi.advanceTimersByTimeAsync(1000)

      expect(m.reserveStock).toHaveBeenCalledTimes(1)
      expect(api.callsTo('/api/orders')).toHaveLength(1)
    })
  })
})
