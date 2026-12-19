import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref } from 'vue'
import Checkout from '~/components/Storefront/Checkout.vue'
import WebsideCheckout from '~/components/variants/webside/Storefront/Checkout.vue'
import { useCartStore } from '~/stores/cart'
import { makeCart } from '~~/test/fixtures/cart'
import { makeContentPage } from '~~/test/fixtures/contentPage'
import { makeCartQuote, makeCheckoutQuote } from '~~/test/fixtures/checkoutQuote'
import { makePayWay } from '~~/test/fixtures/payWay'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * A checkout that Django refuses is explained ON the page, in both trees:
 * the server's reason in an alert that stays until the shopper acts again,
 * and the stable code and request id behind «Λεπτομέρειες» (what the shopper
 * quotes to support). The submit is the REAL `useCheckoutSubmit`, driven
 * through the page; Django's answer is a coded 400 from the `$api` mock,
 * rejected the way ofetch rejects it: the body at `error.data`, the response
 * headers at `error.response`.
 *
 * Its own file because `Checkout.spec.ts` replaces `useCheckoutSubmit`,
 * and a file mocks an auto-import once.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const m = vi.hoisted(() => ({
  toastAdd: vi.fn(),
  navigateTo: vi.fn(() => Promise.resolve()),
  reserveStock: vi.fn(() => Promise.resolve([42])),
  releaseReservations: vi.fn(() => Promise.resolve()),
  consent: { value: [] as string[] },
}))

mockNuxtImport('useToast', () => () => ({ add: m.toastAdd, update: vi.fn() }))
mockNuxtImport('navigateTo', () => m.navigateTo)
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(false),
  user: ref(null),
  session: ref({}),
  ready: ref(true),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))
mockNuxtImport('useCheckout', () => () => ({
  reserveStock: m.reserveStock,
  releaseReservations: m.releaseReservations,
}))
mockNuxtImport('useCookieControl', () => () => ({ cookiesEnabledIds: m.consent, isConsentGiven: ref(false) }))
mockNuxtImport('useMetaPixel', () => () => ({ newEventId: () => 'e', trackInitiateCheckout: () => 'e', trackAddPaymentInfo: () => 'e' }))
mockNuxtImport('useTikTokPixel', () => () => ({ trackInitiateCheckout: vi.fn(), trackAddPaymentInfo: vi.fn() }))
mockNuxtImport('useOpenAIPixel', () => () => ({ trackCheckoutStarted: vi.fn() }))
mockNuxtImport('useGoogleAds', () => () => ({ trackBeginCheckout: vi.fn(), trackAddPaymentInfo: vi.fn() }))
const ga4Spies = vi.hoisted(() => ({
  getClientContext: vi.fn(() => Promise.resolve(undefined)),
  trackBeginCheckout: vi.fn(),
  trackAddShippingInfo: vi.fn(),
  trackAddPaymentInfo: vi.fn(),
  trackCheckoutError: vi.fn(),
}))
mockNuxtImport('useGA4', () => () => ga4Spies)
// The quote the page shows and the order is placed at (its own spec is
// `useCheckoutQuote.spec.ts`).
const QUOTE = await vi.hoisted(async () => (await import('~~/test/fixtures/checkoutQuote')).makeCartQuote())
mockNuxtImport('useCheckoutQuote', () => () => ({
  quote: computed(() => QUOTE),
  quotedFor: computed(() => null),
  pending: computed(() => false),
  refusal: computed(() => null),
  current: () => Promise.resolve({ quote: QUOTE, error: null }),
  refresh: () => Promise.resolve(),
}))

const COD = makePayWay({ id: 1 })

mockNuxtImport('useCheckoutForm', () => () => ({
  formState: reactive({
    payWayId: 1,
    payWay: 1,
    countryId: 1,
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
  }),
  selectedPayWay: ref(COD),
  selectedCountry: ref(undefined),
  payWays: ref({ count: 1, results: [COD] }),
  countryOptions: ref([]),
  postcodeExample: ref(''),
  regionOptions: ref([]),
  payWayOptions: ref([]),
  step1Schema: {},
  step2Schema: {},
  step3Schema: {},
  savedAddresses: ref([]),
  selectedSavedAddressId: ref(null),
  selectSavedAddress: vi.fn(),
  addressEntryMode: ref('new'),
  useNewAddress: vi.fn(),
  editSelectedAddress: vi.fn(),
  addressIdsNeedingUpdate: ref([]),
  b2bInvoicingEnabled: ref(false),
  acsEnabled: ref(false),
  refetchShippingOptions: vi.fn(() => Promise.resolve(true)),
  shippingOptionsError: ref(null),
  shippingOverWeight: ref(false),
  retryShippingOptions: vi.fn(),
  shippingOptions: ref([]),
}))

/** The payment step, reduced to the button that submits the order. */
const PaymentStep = defineComponent({
  name: 'CheckoutStepPayment',
  emits: ['submit'],
  setup(_props, { emit, expose }) {
    expose({ submit: () => emit('submit') })
    return () => h('button', { 'data-testid': 'place-order', 'onClick': () => emit('submit') }, 'order')
  },
})
/** An earlier step, reduced to the button that moves the shopper on. */
const NextStep = (name: string) => defineComponent({
  name,
  emits: ['next'],
  setup(_props, { emit, expose }) {
    expose({ submit: () => emit('next') })
    return () => h('button', { 'data-testid': 'next', 'onClick': () => emit('next') }, 'next')
  },
})
const Quiet = (name: string) => defineComponent({ name, setup: () => () => h('div') })
const QUIET = ['CheckoutItems', 'CheckoutCouponInput', 'CheckoutGiftCardInput', 'CheckoutPointsEarned', 'CheckoutGuestLoyaltyCTA', 'CheckoutPointsPanel', 'LoyaltyRedemption', 'CheckoutOnlinePaymentView', 'CheckoutLegalFooter', 'CheckoutSidebar']

/**
 * Django refused the order: ofetch rejects with a FetchError whose `data` is
 * the body and whose response carries the request id (the checkout reads
 * the refusal from it).
 */
const refused = (body: Record<string, unknown>, status = 400, requestId = 'req-checkout-42') => () => {
  const response = { ok: false, status, _data: body, headers: new Headers({ 'x-request-id': requestId }) }
  throw Object.assign(new Error(`${status}`), { status, response, data: body })
}

const t = (key: string, params: Record<string, unknown> = {}) => useNuxtApp().$i18n.t(key, params)

/**
 * The legal texts the order is placed under, as Django serves them: each
 * with its version in the order's language (`useCheckoutLegalTexts`).
 */
const TERMS_VERSION = 'a'.repeat(64)
const PRIVACY_VERSION = 'b'.repeat(64)
const legalPages = {
  '/api/content-pages/terms': () => ({ page: makeContentPage({ id: 1, slug: 'terms', contentHashes: { el: TERMS_VERSION } }) }),
  '/api/content-pages/privacy': () => ({ page: makeContentPage({ id: 2, slug: 'privacy', contentHashes: { el: PRIVACY_VERSION } }) }),
}

describe.each([
  ['default', Checkout, ''],
  ['webside', WebsideCheckout, 'Webside'],
])('the %s checkout page, when Django refuses the order', (_tree, Page, prefix) => {
  beforeEach(() => {
    setTenant()
    useCartStore().cart = makeCart()
    m.consent.value = []
    window.sessionStorage.clear()
  })

  async function placeOrder(body: Record<string, unknown>, status = 400): Promise<VueWrapper> {
    api.routes({ '/api/orders': refused(body, status), ...legalPages })
    const wrapper = await mountSuspended(Page, {
      route: false,
      global: {
        stubs: {
          // The webside tree has its own copy of each part, named with a prefix.
          ...Object.fromEntries(QUIET.flatMap(name => [[name, Quiet(name)], [`${prefix}${name}`, Quiet(name)]])),
          [`${prefix}CheckoutStepPersonalInfo`]: NextStep('CheckoutStepPersonalInfo'),
          [`${prefix}CheckoutStepShipping`]: NextStep('CheckoutStepShipping'),
          [`${prefix}CheckoutStepPayment`]: PaymentStep,
        },
      },
    })
    await flushPromises()
    // Personal info, then shipping, then payment.
    for (let step = 0; step < 2; step++) {
      await wrapper.get('[data-testid="next"]').trigger('click')
      await flushPromises()
    }
    await wrapper.get('[data-testid="place-order"]').trigger('click')
    await flushPromises()
    return wrapper
  }

  it('shows the reason Django gave in an alert, and the code and request id behind the details', async () => {
    const wrapper = await placeOrder({
      detail: 'Το προϊόν «Μπλούζα» δεν διατίθεται πια.',
      code: 'product_unavailable',
    })

    const alert = wrapper.get('[role="alert"]')
    expect(alert.text()).toContain('Το προϊόν «Μπλούζα» δεν διατίθεται πια.')
    expect(alert.text()).not.toContain('product_unavailable')

    const details = wrapper.findAll('button').filter(button => button.text() === t('error.details'))
    expect(details).toHaveLength(1)
    await details[0]!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain(`${t('error.code_label')}: product_unavailable`)
    expect(wrapper.text()).toContain(`${t('error.request_id_label')}: req-checkout-42`)
    // The alert is the explanation: no toast repeats it.
    expect(m.toastAdd).not.toHaveBeenCalledWith(expect.objectContaining({ color: 'error' }))
  })

  it('sends the total on the page, and shows the new one when Django priced the order at another', async () => {
    const wrapper = await placeOrder({
      detail: 'Το σύνολο της παραγγελίας άλλαξε.',
      code: 'total_changed',
      error: { type: 'invalid_order_data', quote: makeCheckoutQuote({ amountDue: 71.4, expectedTotal: { amount: 7140, currency: 'EUR' } }) },
    }, 409)

    expect(api.callsTo('/api/orders')[0]!.options.body.expectedTotal).toEqual(makeCartQuote().expectedTotal)
    expect(api.callsTo('/api/orders')[0]!.options.body.legalDocuments).toEqual([
      { slug: 'terms', contentHash: TERMS_VERSION },
      { slug: 'privacy', contentHash: PRIVACY_VERSION },
    ])
    const alert = wrapper.get('[role="alert"]')
    expect(alert.text()).toContain(t('form.submit.error.total_changed'))
    expect(alert.text()).toContain(t('form.submit.error.total_changed_description', { total: useNuxtApp().$i18n.n(71.4, 'currency') }))
  })

  it('reports add_shipping_info on leaving delivery, add_payment_info on submit, and checkout_error on refusal', async () => {
    await placeOrder({
      detail: 'Το προϊόν «Μπλούζα» δεν διατίθεται πια.',
      code: 'product_unavailable',
    })

    expect(ga4Spies.trackAddShippingInfo).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      shipping_tier: t('shipping.method.home_delivery.label'),
    }))
    expect(ga4Spies.trackAddPaymentInfo).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      payment_type: t('payment_methods.PAY_ON_DELIVERY'),
    }))
    expect(ga4Spies.trackCheckoutError).toHaveBeenCalledExactlyOnceWith({
      error_code: 'product_unavailable',
      step: 'payment',
    })
  })
})
