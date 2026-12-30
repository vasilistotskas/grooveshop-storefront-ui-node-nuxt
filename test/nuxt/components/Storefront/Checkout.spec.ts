import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mountSuspended, mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { DOMWrapper, VueWrapper } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref } from 'vue'
import Checkout from '~/components/Storefront/Checkout.vue'
import WebsideCheckout from '~/components/variants/webside/Storefront/Checkout.vue'
import { useCartStore } from '~/stores/cart'
import { makeCart } from '~~/test/fixtures/cart'
import { makeCartQuote, unpricedQuote } from '~~/test/fixtures/checkoutQuote'
import { setTenantFeatures } from '~~/test/helpers/tenant'
import { makeOrder } from '~~/test/fixtures/order'
import { makeShippingPolicyRow } from '~~/test/fixtures/shippingPolicy'

/**
 * The checkout page drives its three steps. Every forward move — the
 * primary button or a click on the progress — is a native submit of the
 * active step's form, so the per-step validation gates it; a jump back is
 * free. `submit` counts those events (`CheckoutStepForm.spec.ts` runs the
 * real steps).
 *
 * The checkout composables are replaced by the state the page reads:
 * what happens inside a step is each step component's own suite.
 */
const { state, submit, prevStep, fireInitiateCheckout } = vi.hoisted(() => ({
  state: {
    step: 0,
    payWay: null as number | null,
    online: false,
    orderCreated: false,
    submitting: false,
    loggedIn: false,
    redemption: null as { amount: number, currency: string, points: number } | null,
    quote: null as CheckoutQuote | null,
    quotePending: false,
    quoteRefusal: null as string | null,
    legalTextsChanged: [] as CheckoutLegalDocumentEnum[],
    deliveryUnavailable: false,
  },
  submit: vi.fn(() => Promise.resolve()),
  prevStep: vi.fn(),
  fireInitiateCheckout: vi.fn(),
}))

// The order's newsletter box (`useNewsletterOptIn` has its own spec): the
// page offers it while the store can honour a subscription, and asks for it
// once the order exists.
const newsletter = vi.hoisted(() => ({
  available: true,
  consent: { before: 'Θέλω το ενημερωτικό δελτίο. Διάβασε την ', privacy: 'Πολιτική Απορρήτου', after: '.' },
  wants: null as unknown as Ref<boolean>,
  subscribeIfAsked: vi.fn((_email: string) => Promise.resolve()),
}))
mockNuxtImport('useNewsletterOptIn', () => () => {
  newsletter.wants = ref(false)
  return Promise.resolve({
    available: ref(newsletter.available),
    consent: ref(newsletter.consent),
    wants: newsletter.wants,
    subscribeIfAsked: newsletter.subscribeIfAsked,
  })
})

mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(state.loggedIn),
  user: ref(state.loggedIn ? { id: 7 } : null),
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

// The checkout form of the latest mount, which a test can change.
let form = reactive<Record<string, unknown>>({})
mockNuxtImport('useCheckoutForm', () => () => {
  form = reactive({ shippingMethod: 'home_delivery', country: '', payWay: state.payWay })
  return {
    formState: form,
    selectedPayWay: ref(null),
    selectedCountry: ref(null),
    payWays: ref([]),
    countryOptions: ref([]),
    deliveryUnavailable: computed(() => state.deliveryUnavailable),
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
    b2bInvoicingEnabled: ref(false),
    acsEnabled: ref(false),
    refetchShippingOptions: vi.fn(),
    shippingOptionsError: ref(null),
    shippingOverWeight: ref(false),
    retryShippingOptions: vi.fn(),
    shippingOptions: ref([]),
  }
})

// A real ref, created per mount so each test starts on its own step.
let step = ref(0)
// The lines a stock hold was refused for.
const stockError = ref<{ show: boolean, failedItems: FailedStockItem[] } | null>(null)
// What the page handed the checkout to run once the order exists.
let onOrderCreated: (order: OrderDetail) => Promise<void>
mockNuxtImport('useCheckoutSubmit', () => (options: { onOrderCreated: (order: OrderDetail) => Promise<void> }) => {
  step = ref(state.step)
  onOrderCreated = options.onOrderCreated
  return {
    currentStep: step,
    stepErrors: ref({}),
    quote: ref(state.quote),
    quotePending: ref(state.quotePending),
    quoteRefusal: ref(state.quoteRefusal),
    quotedFor: ref(null),
    retryQuote: vi.fn(),
    createdOrder: ref(state.orderCreated ? { id: 7 } : null),
    isSubmitting: ref(state.submitting),
    submitError: ref(null),
    retryWait: ref(0),
    loyaltyDiscount: ref(state.redemption),
    giftCards: ref([]),
    stockError,
    orderHeld: ref(state.submitting || state.quotePending || !state.quote?.expectedTotal),
    paymentProvider: ref(state.online ? 'viva_wallet' : null),
    isOnlinePayment: ref(state.online),
    awaitsOnlinePayment: ref(state.online && state.orderCreated),
    onSubmit: vi.fn(),
    nextStep: vi.fn(),
    prevStep,
    backToForm: vi.fn(),
    onPaymentError: vi.fn(),
    onLoyaltyRedeemed: vi.fn(),
    onLoyaltyCleared: vi.fn(),
    onGiftCardApplied: vi.fn(),
    onGiftCardRemoved: vi.fn(),
    fireInitiateCheckout,
    legalTextsChanged: ref(state.legalTextsChanged),
  }
})

/** A step's form, which the page submits by its id. */
const stepForm = (name: string) => ({
  id: CHECKOUT_STEP_FORM_ID[STEPS.indexOf(name) as CheckoutStep],
  onSubmit: (event: Event) => {
    event.preventDefault()
    submit()
  },
})

/** A step body drawing its form, the contract the page drives. */
const StepStub = (name: string) => defineComponent({
  name,
  setup: () => () => h('form', { 'data-step': name, ...stepForm(name) }),
})

/** A part of the order summary, marked so a test can tell which are shown. */
const Part = (name: string) => defineComponent({
  name,
  setup: () => () => h('div', { 'data-part': name }),
})

/** The payment step, showing the legal texts and the newsletter sentence the page hands it. */
const PaymentStepStub = defineComponent({
  name: 'CheckoutStepPayment',
  props: {
    legalTextsChanged: { type: Array, default: () => [] },
    newsletterConsent: { type: Object, default: null },
    newsletterWanted: { type: Boolean, default: false },
  },
  emits: ['update:newsletterWanted'],
  setup(props, { emit }) {
    return () => h('form', {
      ...stepForm('CheckoutStepPayment'),
      'data-step': 'CheckoutStepPayment',
      'data-legal-changed': props.legalTextsChanged.join(','),
      'data-newsletter': props.newsletterConsent ? props.newsletterConsent.privacy : '',
      'data-newsletter-wanted': String(props.newsletterWanted),
      'onClick': () => emit('update:newsletterWanted', true),
    })
  },
})

const STEPS = ['CheckoutStepPersonalInfo', 'CheckoutStepShipping', 'CheckoutStepPayment']
const PARTS = ['CheckoutItems', 'CheckoutCouponInput', 'CheckoutGiftCardInput', 'CheckoutPointsEarned', 'CheckoutGuestLoyaltyCTA', 'CheckoutPointsPanel', 'LoyaltyRedemption']

/** The order button says that it waits and keeps the focus: it is never off, so the submit refuses the press (`useCheckoutSubmit.spec.ts`). */
function expectHeld(button: Pick<DOMWrapper<Element>, 'attributes'>) {
  expect([button.attributes('aria-disabled'), button.attributes('disabled')]).toEqual(['true', undefined])
}

const shownStep = (wrapper: VueWrapper) => wrapper.find('[data-step]').attributes('data-step')

beforeEach(() => {
  newsletter.available = true
  Object.assign(state, { step: 0, payWay: null, online: false, orderCreated: false, submitting: false, loggedIn: false, redemption: null, quote: makeCartQuote(), quotePending: false, quoteRefusal: null, legalTextsChanged: [], deliveryUnavailable: false })
  stockError.value = null
})

describe('Checkout page (default)', () => {
  /** The points panel, showing the redemption the page hands it. */
  const PointsPanelStub = defineComponent({
    name: 'CheckoutPointsPanel',
    props: { redemption: { type: Object, default: null }, maxDiscountAmount: { type: Number, default: null } },
    setup: props => () => h('div', {
      'data-part': 'CheckoutPointsPanel',
      'data-points': props.redemption?.points ?? '',
      'data-max-discount': props.maxDiscountAmount ?? '',
    }),
  })

  /** The summary renders its slots, so the page's choice of fields shows. */
  const SidebarStub = defineComponent({
    name: 'CheckoutSidebar',
    setup: (_props, { slots }) => () => h('div', { 'data-sidebar': '' }, Object.values(slots).map(slot => slot?.())),
  })

  async function mountOnStep(index: number, overrides: Partial<typeof state> = {}) {
    Object.assign(state, { step: index, ...overrides })
    const wrapper = await mountSuspended(Checkout, {
      route: false,
      // A button submits a form by id only in the document.
      attachTo: document.body,
      global: {
        stubs: {
          ...Object.fromEntries(STEPS.map(name => [name, StepStub(name)])),
          CheckoutStepPayment: PaymentStepStub,
          ...Object.fromEntries(PARTS.map(name => [name, Part(name)])),
          CheckoutSidebar: SidebarStub,
          CheckoutPointsPanel: PointsPanelStub,
          CheckoutOnlinePaymentView: Part('CheckoutOnlinePaymentView'),
          CheckoutLegalFooter: Part('CheckoutLegalFooter'),
        },
      },
    })
    await flushPromises()
    return wrapper
  }

  const progress = (wrapper: VueWrapper) => wrapper.find('nav ol').findAll('li')
  const cta = (wrapper: VueWrapper) => wrapper.get('[data-testid="checkout-cta"]')
  const t = (key: string, params: Record<string, unknown> = {}) => useNuxtApp().$i18n.t(key, params)

  describe('progress', () => {
    it('goes back to an earlier step without validating the current one', async () => {
      const wrapper = await mountOnStep(2)

      await progress(wrapper)[0]!.get('button').trigger('click')

      expect(step.value).toBe(0)
      expect(shownStep(wrapper)).toBe('CheckoutStepPersonalInfo')
      expect(submit).not.toHaveBeenCalled()
    })

    it('advances only through the current step\'s own submit', async () => {
      const wrapper = await mountOnStep(0)

      await progress(wrapper)[1]!.get('button').trigger('click')
      await flushPromises()

      expect(submit).toHaveBeenCalledTimes(1)
      // The step's submit decides whether to advance; the click alone does not.
      expect(step.value).toBe(0)
    })

    it('offers no control for the step already shown', async () => {
      const wrapper = await mountOnStep(1)

      expect(progress(wrapper)[1]!.find('button').exists()).toBe(false)
      expect(progress(wrapper)[1]!.find('[aria-current="step"]').exists()).toBe(true)
    })

    it('lights Review once a payment method is chosen', async () => {
      const wrapper = await mountOnStep(2, { payWay: 3 })

      expect(progress(wrapper)[3]!.find('.bg-secondary').exists()).toBe(true)
    })
  })

  describe('primary button', () => {
    it.each([
      { step: 0, label: 'continue_to_delivery' },
      { step: 1, label: 'continue_to_payment' },
    ])('names the next step on step $step', async ({ step: index, label }) => {
      const wrapper = await mountOnStep(index)

      expect(cta(wrapper).text()).toBe(t(label))
    })

    it('says buy now when payment happens off-line', async () => {
      const wrapper = await mountOnStep(2, { payWay: 3, online: false })

      expect(t('place_order')).toBe('Αγορά τώρα')
      expect(cta(wrapper).text()).toBe(t('place_order'))
    })

    it('names the amount it will charge when payment happens online: the quote\'s amount due', async () => {
      useCartStore().cart = makeCart({ totalPrice: 60 })

      const wrapper = await mountOnStep(2, { payWay: 3, online: true, quote: makeCartQuote({ amountDue: 63.5 }) })

      expect(cta(wrapper).text()).toBe(t('pay', { total: useNuxtApp().$i18n.n(63.5, 'currency') }))
    })

    // A click before the payment step's quote lands would accept a total
    // the page never showed.
    it('waits, loading, while the quote is being asked for', async () => {
      const wrapper = await mountOnStep(2, { payWay: 3, online: true, quote: makeCartQuote(), quotePending: true })

      expectHeld(cta(wrapper))
      expect(cta(wrapper).attributes('aria-busy')).toBe('true')
    })

    // No order without a total to accept: a refused or missing quote
    // leaves the button off, saying why beside it.
    it('waits for a total to accept, saying why there is none', async () => {
      const wrapper = await mountOnStep(2, { payWay: 3, quote: null, quoteRefusal: 'Ο τρόπος πληρωμής δεν είναι διαθέσιμος.' })

      expectHeld(cta(wrapper))
      expect(wrapper.get('[data-testid="checkout-cta-reason"]').text()).toBe('Ο τρόπος πληρωμής δεν είναι διαθέσιμος.')
      expect(cta(wrapper).attributes('aria-busy')).toBe('false')
    })

    it('says the total is still to come when no quote answered and none was refused', async () => {
      const wrapper = await mountOnStep(2, { payWay: 3, quote: null })

      expect(wrapper.get('[data-testid="checkout-cta-reason"]').text()).toBe(t('form.submit.error.quote_unavailable_cta'))
    })

    it('names no amount while the quote has none to charge', async () => {
      const wrapper = await mountOnStep(2, { payWay: 3, online: true, quote: null })

      expect(cta(wrapper).text()).toBe(t('place_order'))
    })

    // Below `lg` the summary with the total sits after the button, so a
    // buy-now button shows no amount; the total is stated above it
    // (art. 8(2) of Directive 2011/83/EU).
    describe('total to pay', () => {
      it('states the total, with what it includes, above the button when payment happens off-line', async () => {
        const wrapper = await mountOnStep(2, { payWay: 3, online: false, quote: makeCartQuote({ amountDue: 63.5 }) })

        const line = wrapper.get('[data-testid="checkout-total-to-pay"]')
        expect(line.text()).toBe(`Σύνολο προς πληρωμή: ${useNuxtApp().$i18n.n(63.5, 'currency')} (με ΦΠΑ, μεταφορικά και τυχόν έξοδα αντικαταβολής)`)
        expect(line.element.compareDocumentPosition(cta(wrapper).element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
        // The sticky summary sits beside the button from `lg`: no second total there.
        expect(line.classes()).toContain('lg:hidden')
      })

      it('states it for an online payment too', async () => {
        const wrapper = await mountOnStep(2, { payWay: 3, online: true, quote: makeCartQuote({ amountDue: 63.5 }) })

        expect(wrapper.get('[data-testid="checkout-total-to-pay"]').text()).toContain(useNuxtApp().$i18n.n(63.5, 'currency'))
      })

      it('states none before the payment step, where the button only moves on', async () => {
        const wrapper = await mountOnStep(1, { quote: makeCartQuote({ amountDue: 63.5 }) })

        expect(wrapper.find('[data-testid="checkout-total-to-pay"]').exists()).toBe(false)
      })

      it('states none while no total was quoted', async () => {
        const wrapper = await mountOnStep(2, { payWay: 3, quote: null })

        expect(wrapper.find('[data-testid="checkout-total-to-pay"]').exists()).toBe(false)
      })

      it('states none once the order exists and the online payment view owns the column', async () => {
        const wrapper = await mountOnStep(2, { payWay: 3, online: true, orderCreated: true, quote: makeCartQuote({ amountDue: 63.5 }) })

        expect(wrapper.find('[data-testid="checkout-total-to-pay"]').exists()).toBe(false)
      })
    })

    it('submits the active step', async () => {
      const wrapper = await mountOnStep(1)

      await cta(wrapper).trigger('click')
      await flushPromises()

      expect(submit).toHaveBeenCalledTimes(1)
    })

    it('waits for a payment method on the payment step', async () => {
      const wrapper = await mountOnStep(2, { payWay: null, quote: unpricedQuote() })

      expectHeld(cta(wrapper))
    })

    it.each([
      ['submits the payment step\'s form, and leaves the alert to it', {}, 1],
      ['submits nothing while no order can be sent', { quotePending: true }, 0],
    ])('the stock alert\'s retry %s', async (_, overrides, submits) => {
      stockError.value = { show: true, failedItems: [{ productId: 1, productName: 'Φορτιστής', available: 0, requested: 1 }] }
      const wrapper = await mountOnStep(2, overrides)

      await wrapper.findAll('button').find(button => button.text() === 'Δοκιμή Ξανά')!.trigger('click')

      expect([submit.mock.calls.length, stockError.value?.show]).toEqual([submits, true])
    })

    it('gives way to the online payment once the order exists', async () => {
      const wrapper = await mountOnStep(2, { payWay: 3, online: true, orderCreated: true })

      expect(wrapper.find('[data-testid="checkout-cta"]').exists()).toBe(false)
      expect(wrapper.find('[data-part="CheckoutOnlinePaymentView"]').exists()).toBe(true)
    })
  })

  describe('back', () => {
    it('steps back from a later step', async () => {
      const wrapper = await mountOnStep(1)

      const back = wrapper.findAll('button').find(button => button.text() === t('back'))
      await back!.trigger('click')

      expect(prevStep).toHaveBeenCalledTimes(1)
    })

    it('is not offered on the first step', async () => {
      const wrapper = await mountOnStep(0)

      expect(wrapper.findAll('button').some(button => button.text() === t('back'))).toBe(false)
    })
  })

  const parts = (wrapper: VueWrapper) =>
    wrapper.find('[data-sidebar]').findAll('[data-part]').map(part => part.attributes('data-part')).sort()

  it.each([0, 1])('offers codes and gift cards while the order is filled in (step %i)', async (index) => {
    const wrapper = await mountOnStep(index)

    expect(parts(wrapper)).toEqual(['CheckoutCouponInput', 'CheckoutGiftCardInput', 'CheckoutItems', 'CheckoutPointsEarned'])
  })

  it('tells the payment step which legal texts changed, for its terms notice', async () => {
    const wrapper = await mountOnStep(2, { legalTextsChanged: ['terms', 'privacy'] })

    expect(wrapper.get('[data-step="CheckoutStepPayment"]').attributes('data-legal-changed')).toBe('terms,privacy')
  })

  describe('newsletter', () => {
    it('hands the payment step the consent sentence while the store can honour a subscription, and keeps its tick', async () => {
      const wrapper = await mountOnStep(2)
      const paymentStep = () => wrapper.get('[data-step="CheckoutStepPayment"]')

      expect(paymentStep().attributes('data-newsletter')).toBe(newsletter.consent.privacy)
      expect(paymentStep().attributes('data-newsletter-wanted')).toBe('false')
      await paymentStep().trigger('click')

      expect(newsletter.wants.value).toBe(true)
      expect(paymentStep().attributes('data-newsletter-wanted')).toBe('true')
    })

    it('hands it none when the store cannot', async () => {
      newsletter.available = false
      const wrapper = await mountOnStep(2)

      expect(wrapper.get('[data-step="CheckoutStepPayment"]').attributes('data-newsletter')).toBe('')
    })

    it('asks for the newsletter with the order\'s email once the order exists', async () => {
      await mountOnStep(2)

      await onOrderCreated(makeOrder({ email: 'buyer@example.com' }))

      expect(newsletter.subscribeIfAsked.mock.calls).toEqual([['buyer@example.com']])
    })
  })

  it('invites a guest to the points on the payment step instead', async () => {
    const wrapper = await mountOnStep(2)

    expect(parts(wrapper)).toEqual(['CheckoutGuestLoyaltyCTA', 'CheckoutItems', 'CheckoutPointsEarned'])
  })

  it('hands a signed-in shopper\'s points panel the redemption the order holds', async () => {
    const wrapper = await mountOnStep(2, { loggedIn: true, redemption: { amount: 5, currency: 'EUR', points: 500 } })

    expect(parts(wrapper)).toEqual(['CheckoutItems', 'CheckoutPointsEarned', 'CheckoutPointsPanel'])
    expect(wrapper.get('[data-part="CheckoutPointsPanel"]').attributes('data-points')).toBe('500')
  })

  // Django caps a redemption at the goods after promotions (the quote's
  // freeThresholdValue), not at the cart's gross total.
  it('caps the points at what the quote says the goods cost after the offers', async () => {
    useCartStore().cart = makeCart({ totalPrice: 100 })

    const wrapper = await mountOnStep(2, { loggedIn: true, quote: makeCartQuote({ itemsSubtotal: 100, discountTotal: 20, freeThresholdValue: 80 }) })

    expect(wrapper.get('[data-part="CheckoutPointsPanel"]').attributes('data-max-discount')).toBe('80')
  })
})

/**
 * Where the store delivers and any limit is said before the first step's
 * form, the one place every order passes (Directive 2011/83 art. 8(3)), in
 * both designs; its words are `Checkout/DeliveryAndPayment`'s own spec.
 */
describe.each([
  ['default', Checkout],
  ['webside', WebsideCheckout],
])('Checkout delivery limits (%s tree)', (tree, Page) => {
  registerEndpoint('/api/shipping/policy', () => [makeShippingPolicyRow()])
  registerEndpoint('/api/pay-way', () => ({ results: [] }))

  async function mountOnStep(index: number) {
    state.step = index
    clearNuxtData(['shipping-policy', 'footer-pay-ways'])
    setTenantFeatures({ cart: true })
    const prefix = tree === 'webside' ? 'Webside' : ''
    const wrapper = await mountSuspended(Page, {
      route: false,
      global: {
        stubs: {
          ...Object.fromEntries(STEPS.map(name => [`${prefix}${name}`, StepStub(name)])),
          ...Object.fromEntries(['CheckoutSidebar', ...PARTS].flatMap(name => [[name, true], [`Webside${name}`, true]])),
        },
      },
    })
    await flushPromises()
    return wrapper
  }

  it('says where the store delivers above the first step\'s form, and on no later step', async () => {
    const first = await mountOnStep(0)

    await vi.waitFor(() => expect(first.find('[data-testid="delivery-and-payment"]').text()).toBe('Χώρες παράδοσης: Ελλάδα.'))
    const stated = first.get('[data-testid="delivery-and-payment"]')
    expect(stated.element.compareDocumentPosition(first.get('[data-step]').element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    const second = await mountOnStep(1)
    expect(second.find('[data-testid="delivery-and-payment"]').exists()).toBe(false)
  })
})

describe('Checkout stepper headers (webside)', () => {
  async function mountOnStep(index: number) {
    state.step = index
    const stubs = Object.fromEntries(STEPS.map(name => [`Webside${name}`, StepStub(name)]))
    const wrapper = await mountSuspended(WebsideCheckout, {
      route: false,
      attachTo: document.body,
      global: {
        stubs: {
          ...stubs,
          // The webside tree reuses the shared LoyaltyRedemption, so both spellings.
          ...Object.fromEntries(['CheckoutSidebar', ...PARTS].flatMap(name => [[name, true], [`Webside${name}`, true]])),
        },
      },
    })
    await flushPromises()
    return wrapper
  }

  async function clickHeader(wrapper: VueWrapper, index: number) {
    const headers = wrapper.findAll('[data-slot="trigger"]')
    expect(headers).toHaveLength(3)
    await headers[index]!.trigger('mousedown', { button: 0 })
    await headers[index]!.trigger('click')
    await flushPromises()
  }

  it('goes back to an earlier step without validating the current one', async () => {
    const wrapper = await mountOnStep(2)

    await clickHeader(wrapper, 0)

    expect(step.value).toBe(0)
    expect(shownStep(wrapper)).toBe('CheckoutStepPersonalInfo')
    expect(submit).not.toHaveBeenCalled()
  })

  it('advances only through the current step\'s own submit', async () => {
    const wrapper = await mountOnStep(0)

    await clickHeader(wrapper, 1)

    expect(submit).toHaveBeenCalledTimes(1)
    // The step's submit decides whether to advance; the header alone does not.
    expect(step.value).toBe(0)
  })

  it('ignores a click on the step already shown', async () => {
    const wrapper = await mountOnStep(1)

    await clickHeader(wrapper, 1)
    // Reka does not emit for the active step on a click, so the page's
    // own guard is driven with the event the stepper would send.
    wrapper.findComponent({ name: 'UStepper' }).vm.$emit('update:modelValue', 1)
    await flushPromises()

    expect(submit).not.toHaveBeenCalled()
    expect(step.value).toBe(1)
  })
})

/**
 * Webside places the order from its sidebar, and the terms notice sits
 * right above that button. The button follows the same EU wording rule
 * as the default design: `pay` with the quote's amount due for online
 * payment, `place_order` otherwise.
 */
describe('Place order (webside)', () => {
  /** The summary renders its slots, so the button and the notice show. */
  const SidebarStub = defineComponent({
    name: 'WebsideCheckoutSidebar',
    props: { includeShipping: { type: Boolean, default: false } },
    setup: (props, { slots }) => () => h('div', {
      'data-sidebar': '',
      'data-include-shipping': String(props.includeShipping),
    }, slots.button?.()),
  })

  async function mountOnStep(index: number, overrides: Partial<typeof state> = {}) {
    Object.assign(state, { step: index, payWay: 3, ...overrides })
    const wrapper = await mountSuspended(WebsideCheckout, {
      route: false,
      attachTo: document.body,
      global: {
        stubs: {
          ...Object.fromEntries(STEPS.map(name => [`Webside${name}`, StepStub(name)])),
          ...Object.fromEntries(PARTS.flatMap(name => [[name, true], [`Webside${name}`, true]])),
          WebsideCheckoutSidebar: SidebarStub,
        },
      },
    })
    await flushPromises()
    return wrapper
  }

  const cta = (wrapper: VueWrapper) => wrapper.get('[data-testid="checkout-sidebar-cta"]')
  const t = (key: string, params: Record<string, unknown> = {}) => useNuxtApp().$i18n.t(key, params)

  it('hands includeShipping to the sidebar from step 1, where the form\'s delivery method is priced', async () => {
    // The form always holds a method (home delivery until the shopper or
    // the store's options pick another), so step 0 shows the estimate
    // and step 1 onwards the quote's price for that method.
    const step0 = await mountOnStep(0)
    expect(step0.get('[data-sidebar]').attributes('data-include-shipping')).toBe('false')

    const step1 = await mountOnStep(1)
    expect(step1.get('[data-sidebar]').attributes('data-include-shipping')).toBe('true')
  })

  it('draws the terms notice with its two links right above the order button, with no checkbox', async () => {
    setTenantFeatures({ customerAccounts: true })
    // The terms need no box; the newsletter's is the only one there is.
    newsletter.available = false
    const wrapper = await mountOnStep(2)

    const sidebar = wrapper.get('[data-sidebar]')
    expect(sidebar.find('[role="checkbox"]').exists()).toBe(false)
    const notice = sidebar.get('p')
    expect(notice.text()).toBe(`Με την παραγγελία αποδέχεστε τους Όρους χρήσης. Για το πώς επεξεργαζόμαστε τα στοιχεία σας, δείτε την Πολιτική απορρήτου. ${t('withdrawal.notice')}`)
    const links = notice.findAll('a').map(link => [link.text(), link.attributes('href'), link.attributes('target')])
    expect(links).toEqual([
      ['Όρους χρήσης', '/terms-of-use', '_blank'],
      ['Πολιτική απορρήτου', '/privacy-policy', '_blank'],
    ])
    // The notice comes before the button in the document.
    expect(notice.element.compareDocumentPosition(cta(wrapper).element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('reminds of the legal guarantee above the order button, on the payment step only', async () => {
    setTenantFeatures({ cart: true })
    const wrapper = await mountOnStep(2)

    const reminder = wrapper.get('[data-sidebar] [data-testid="legal-guarantee-reminder"]')
    expect(reminder.element.compareDocumentPosition(cta(wrapper).element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    const earlier = await mountOnStep(1)
    expect(earlier.find('[data-testid="legal-guarantee-reminder"]').exists()).toBe(false)
  })

  it('offers the newsletter box above the terms notice on the payment step, unticked, while the store can honour it', async () => {
    const wrapper = await mountOnStep(2)

    const sidebar = wrapper.get('[data-sidebar]')
    const box = sidebar.get('[role="checkbox"]')
    expect(box.attributes('aria-checked')).toBe('false')
    expect(sidebar.get('label').text()).toContain(`${newsletter.consent.before}${newsletter.consent.privacy}${newsletter.consent.after}`)
    await box.trigger('click')

    expect(newsletter.wants.value).toBe(true)
  })

  it.each([
    ['before the payment step', 1, true],
    ['when the store cannot honour a subscription', 2, false],
  ])('offers no newsletter box %s', async (_when, index, available) => {
    newsletter.available = available
    const wrapper = await mountOnStep(index)

    expect(wrapper.get('[data-sidebar]').find('[role="checkbox"]').exists()).toBe(false)
  })

  it('asks for the newsletter with the order\'s email once the order exists', async () => {
    await mountOnStep(2)

    await onOrderCreated(makeOrder({ email: 'buyer@example.com' }))

    expect(newsletter.subscribeIfAsked.mock.calls).toEqual([['buyer@example.com']])
  })

  it('links a legal text that changed above the notice, in the sidebar', async () => {
    const wrapper = await mountOnStep(2, { legalTextsChanged: ['terms'] })

    const alert = wrapper.get('[data-sidebar]').get('[data-testid="checkout-legal-changed"]')
    expect(alert.findAll('a').map(link => [link.text(), link.attributes('href')])).toEqual([['Όροι χρήσης', '/terms-of-use']])
  })

  it('says buy now when payment happens off-line', async () => {
    const wrapper = await mountOnStep(2, { online: false })

    expect(cta(wrapper).text()).toBe(t('place_order'))
  })

  it('names the amount it will charge when payment happens online: the quote\'s amount due', async () => {
    const wrapper = await mountOnStep(2, { online: true, quote: makeCartQuote({ amountDue: 63.5 }) })

    expect(cta(wrapper).text()).toBe(t('pay', { total: useNuxtApp().$i18n.n(63.5, 'currency') }))
  })

  it('names no amount while the quote has none to charge', async () => {
    const wrapper = await mountOnStep(2, { online: true, quote: null })

    expect(cta(wrapper).text()).toBe(t('place_order'))
  })

  it('waits, loading, while the quote is being asked for', async () => {
    const wrapper = await mountOnStep(2, { quotePending: true })

    expectHeld(cta(wrapper))
  })

  it('waits for a total to accept, saying why when no quote answered', async () => {
    const wrapper = await mountOnStep(2, { quote: null })

    expectHeld(cta(wrapper))
    expect(wrapper.get('[data-testid="checkout-sidebar-cta-reason"]').text()).toBe(t('form.submit.error.quote_unavailable_cta'))
  })

  it.each([0, 1])('shows no terms notice before the payment step (step %i)', async (index) => {
    const wrapper = await mountOnStep(index)

    expect(wrapper.find('[data-sidebar] a[href="/terms-of-use"]').exists()).toBe(false)
  })

  it('places the order through the payment step without a terms checkbox', async () => {
    const wrapper = await mountOnStep(2)

    await cta(wrapper).trigger('click')
    await flushPromises()

    expect(submit).toHaveBeenCalledTimes(1)
  })

  it('locks the order button while an order is already being placed', async () => {
    const wrapper = await mountOnStep(2, { submitting: true })

    expectHeld(cta(wrapper))
  })

  it.each([
    ['submits the payment step\'s form, and leaves the alert to it', {}, 1],
    ['submits nothing while no order can be sent', { quotePending: true }, 0],
  ])('the stock alert\'s retry %s', async (_, overrides, submits) => {
    stockError.value = { show: true, failedItems: [{ productId: 1, productName: 'Φορτιστής', available: 0, requested: 1 }] }
    const wrapper = await mountOnStep(2, overrides)

    await wrapper.findAll('button').find(button => button.text() === 'Δοκιμή Ξανά')!.trigger('click')

    expect([submit.mock.calls.length, stockError.value?.show]).toEqual([submits, true])
  })
})

/**
 * Django caps a points redemption at the goods after promotions (the
 * quote's freeThresholdValue): the webside redemption field is capped
 * there too, not at the cart's gross total.
 */
describe('Points cap (webside)', () => {
  it('caps the points at what the quote says the goods cost after the offers', async () => {
    Object.assign(state, { step: 2, loggedIn: true, quote: makeCartQuote({ itemsSubtotal: 100, discountTotal: 20, freeThresholdValue: 80 }) })
    useCartStore().cart = makeCart({ totalPrice: 100 })
    const SidebarStub = defineComponent({
      name: 'WebsideCheckoutSidebar',
      setup: (_props, { slots }) => () => h('div', slots.loyalty?.()),
    })
    const RedemptionStub = defineComponent({
      name: 'LoyaltyRedemption',
      props: { maxDiscountAmount: { type: Number, default: null } },
      setup: props => () => h('div', { 'data-max-discount': props.maxDiscountAmount ?? '' }),
    })

    const wrapper = await mountSuspended(WebsideCheckout, {
      route: false,
      attachTo: document.body,
      global: {
        stubs: {
          ...Object.fromEntries(STEPS.map(name => [`Webside${name}`, StepStub(name)])),
          ...Object.fromEntries(PARTS.flatMap(name => [[name, true], [`Webside${name}`, true]])),
          WebsideCheckoutSidebar: SidebarStub,
          LoyaltyRedemption: RedemptionStub,
        },
      },
    })
    await flushPromises()

    expect(wrapper.get('[data-max-discount]').attributes('data-max-discount')).toBe('80')
  })
})

describe.each([['default', Checkout], ['webside', WebsideCheckout]] as const)('A store that delivers nowhere (%s)', (_design, component) => {
  const mount = () => mountSuspended(component, {
    route: false,
    global: { stubs: { OrderAwaitingPaymentReminder: true, CheckoutSidebar: true } },
  })

  it('says so in place of the steps, under the order that still waits for its payment', async () => {
    state.deliveryUnavailable = true
    const wrapper = await mount()

    const notice = wrapper.get('[data-testid="checkout-no-delivery"]')
    const reminder = wrapper.get('order-awaiting-payment-reminder-stub')
    expect(reminder.element.compareDocumentPosition(notice.element)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('button[form]').exists()).toBe(false)
  })

  it.each([[true, 0], [false, 1]])('counts a checkout as started only where one can be (delivers nowhere: %s)', async (deliveryUnavailable, times) => {
    fireInitiateCheckout.mockClear()
    state.deliveryUnavailable = deliveryUnavailable
    await mount()

    expect(fireInitiateCheckout).toHaveBeenCalledTimes(times)
  })
})
