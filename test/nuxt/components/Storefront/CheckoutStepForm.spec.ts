import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { computed, defineComponent, h, reactive, ref } from 'vue'
import * as z from 'zod'
import Checkout from '~/components/Storefront/Checkout.vue'
import WebsideCheckout from '~/components/variants/webside/Storefront/Checkout.vue'
import { useCartStore } from '~/stores/cart'
import { makeCart } from '~~/test/fixtures/cart'
import { makeContentPage } from '~~/test/fixtures/contentPage'
import { makeCountry } from '~~/test/fixtures/country'
import { makeOrder } from '~~/test/fixtures/order'
import { makePayWay } from '~~/test/fixtures/payWay'
import { acsHomeDeliveryOption, boxNowLockerOption } from '~~/test/fixtures/shippingOptions'
import { setTenant } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'

/**
 * Every way forward in the checkout is ONE native `submit` of the step on
 * screen, in both trees: the page's button and the stepper, through the REAL
 * steps, their validation and the REAL `useCheckoutSubmit`. Facebook's and
 * Instagram's in-app browsers save what a shopper typed only when they see
 * that event, so a listener like theirs stands on the document here.
 *
 * Enter in a field is the browser's own click on the form's submit button
 * (happy-dom has none), so what makes it work is asserted: the button is the
 * form's. It was also pressed in a real browser, on the pull request.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const m = vi.hoisted(() => ({
  navigateTo: vi.fn(() => Promise.resolve()),
  consent: { value: [] as string[] },
}))
mockNuxtImport('navigateTo', () => m.navigateTo)
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(false),
  user: ref(null),
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))
mockNuxtImport('useCheckout', () => () => ({
  reserveStock: () => Promise.resolve([42]),
  releaseReservations: () => Promise.resolve(),
}))
mockNuxtImport('useCookieControl', () => () => ({ cookiesEnabledIds: m.consent, isConsentGiven: ref(false) }))

const QUOTE = await vi.hoisted(async () => (await import('~~/test/fixtures/checkoutQuote')).makeCartQuote())
mockNuxtImport('useCheckoutQuote', () => () => ({
  quote: computed(() => QUOTE),
  quotedFor: computed(() => null),
  pending: computed(() => false),
  refusal: computed(() => null),
  refusalCode: computed(() => null),
  current: () => Promise.resolve({ quote: QUOTE, error: null }),
  refresh: () => Promise.resolve(),
}))

const COD = makePayWay({ id: 1 })
const REQUIRED = 'Required'

/** Counts each step's validations, by the step's name. */
const validated: string[] = []
const schemaOf = (step: string, shape: Record<string, z.ZodType>) =>
  z.object(shape).superRefine(() => {
    validated.push(step)
  })

/** The checkout form of the mounted page, which a test sets up first. */
let form: Record<string, unknown>
mockNuxtImport('useCheckoutForm', () => () => ({
  formState: form,
  selectedPayWay: ref(COD),
  selectedCountry: ref(makeCountry()),
  payWays: ref({ count: 1, results: [COD] }),
  countryOptions: ref([{ label: 'Ελλάδα', value: 'GR' }]),
  deliveryUnavailable: ref(false),
  postcodeExample: ref(''),
  regionOptions: ref([]),
  payWayOptions: ref([{ label: 'Αντικαταβολή', name: 'Αντικαταβολή', value: 1, freeThreshold: 0 }]),
  step1Schema: schemaOf('details', { email: z.email({ error: REQUIRED }), phone: z.string().min(1, { error: REQUIRED }) }),
  step2Schema: schemaOf('delivery', {
    boxnowLockerId: form.shippingMethod === 'box_now_locker' ? z.string().min(1, { error: REQUIRED }) : z.string(),
  }),
  step3Schema: schemaOf('payment', { payWay: z.number() }),
  savedAddresses: ref([]),
  selectedSavedAddressId: ref(null),
  selectSavedAddress: vi.fn(),
  addressEntryMode: ref('new'),
  useNewAddress: vi.fn(),
  editSelectedAddress: vi.fn(),
  addressIdsNeedingUpdate: ref([]),
  b2bInvoicingEnabled: ref(false),
  acsEnabled: ref(false),
  refetchShippingOptions: () => Promise.resolve(true),
  shippingOptionsError: ref(false),
  shippingOverWeight: ref(null),
  retryShippingOptions: vi.fn(),
  shippingOptions: ref([acsHomeDeliveryOption(), boxNowLockerOption()]),
}))

const quiet = (name: string) => defineComponent({ name, setup: () => () => h('div') })
const QUIET = ['CheckoutItems', 'CheckoutCouponInput', 'CheckoutGiftCardInput', 'CheckoutPointsEarned', 'CheckoutGuestLoyaltyCTA', 'CheckoutPointsPanel', 'LoyaltyRedemption', 'CheckoutLegalFooter', 'CheckoutReviewSummary', 'CheckoutDeliveryAddress']
/** The sidebar, reduced to webside's order button, which it holds in a slot. */
const Sidebar = defineComponent({ name: 'CheckoutSidebar', setup: (_props, { slots }) => () => h('div', slots.button?.()) })

// The store's shipping policy, which the delivery line reads: a route table
// replaces the whole table, so each one names it.
const NO_POLICY = { '/api/shipping/policy': () => [] }

describe.each(trees(Checkout, WebsideCheckout))('$tree checkout page, moving forward', ({ tree, C, own }) => {
  const [DETAILS, DELIVERY, PAYMENT] = ['checkout-details-form', 'checkout-delivery-form', 'checkout-payment-form']

  /** What the in-app browser's script sees: each submit, with the fields as they are at that moment. */
  const seen: Array<{ form: string, phone: string | undefined }> = []
  function onSubmit(event: Event) {
    const target = event.target as HTMLFormElement
    seen.push({ form: target.id, phone: target.querySelector<HTMLInputElement>('input[type="tel"]')?.value })
  }

  beforeEach(() => {
    setTenant()
    useCartStore().cart = makeCart()
    m.consent.value = []
    window.sessionStorage.clear()
    seen.length = 0
    validated.length = 0
    form = reactive({
      firstName: 'Μαρία',
      lastName: 'Παπαδοπούλου',
      email: 'maria@example.gr',
      phone: '+306912345678',
      phoneCountry: '',
      country: 'GR',
      countryId: 'GR',
      region: 'ATTIKI',
      street: 'Ερμού',
      streetNumber: '12',
      city: 'Αθήνα',
      zipcode: '10563',
      customerNotes: '',
      marketingOptOut: false,
      documentType: 'RECEIPT',
      billingVatId: '',
      billingCountry: '',
      shippingMethod: 'home_delivery',
      boxnowLockerId: '',
      boxnowLocker: null,
      saveAddress: false,
      payWay: 1,
      payWayId: 1,
    })
    const legal = (id: number, slug: string) => () => ({ page: makeContentPage({ id, slug, contentHashes: { el: slug[0]!.repeat(64) } }) })
    api.routes({
      ...NO_POLICY,
      '/api/countries': () => ({ count: 1, results: [makeCountry()] }),
      '/api/content-pages/terms': legal(1, 'terms'),
      '/api/content-pages/privacy': legal(2, 'privacy'),
      '/api/orders': () => makeOrder({ uuid: 'placed' }),
      '/api/*': () => ({}),
    })
    document.addEventListener('submit', onSubmit)
  })
  afterEach(() => {
    document.removeEventListener('submit', onSubmit)
  })

  async function mountPage() {
    const wrapper = await mountSuspended(C, {
      route: false,
      attachTo: document.body,
      global: {
        stubs: {
          ...Object.fromEntries(QUIET.flatMap(name => [[name, quiet(name)], [own(name), quiet(name)]])),
          [own('CheckoutSidebar')]: Sidebar,
        },
      },
    })
    await flushPromises()
    return wrapper
  }

  const cta = (wrapper: VueWrapper) =>
    wrapper.get<HTMLButtonElement>(`[data-testid="${tree === 'webside' ? 'checkout-sidebar-cta' : 'checkout-cta'}"]`)
  const shownForm = (wrapper: VueWrapper) => wrapper.get('form').attributes('id')

  /** A real click: happy-dom submits the button's form, as a browser does. */
  async function press(wrapper: VueWrapper) {
    cta(wrapper).element.click()
    await flushPromises()
  }

  /** A click on the next step of the stepper. */
  async function jumpAhead(wrapper: VueWrapper, step: number) {
    const headers = tree === 'webside' ? wrapper.findAll('[data-slot="trigger"]') : wrapper.findAll('nav ol li').map(item => item.get('button, div'))
    await headers[step]!.trigger('mousedown', { button: 0 })
    await headers[step]!.trigger('click')
    await flushPromises()
  }

  it.each([
    ['the button', (wrapper: VueWrapper) => press(wrapper), (wrapper: VueWrapper) => press(wrapper)],
    ['the stepper', (wrapper: VueWrapper) => jumpAhead(wrapper, 1), (wrapper: VueWrapper) => jumpAhead(wrapper, 2)],
  ])('submits each step once, natively, and validates it once, from %s', async (_from, leaveDetails, leaveDelivery) => {
    const wrapper = await mountPage()

    await leaveDetails(wrapper)
    expect(seen).toEqual([{ form: DETAILS, phone: '6912345678' }])
    expect(shownForm(wrapper)).toBe(DELIVERY)

    await leaveDelivery(wrapper)
    expect(seen.map(submit => submit.form)).toEqual([DETAILS, DELIVERY])
    expect(shownForm(wrapper)).toBe(PAYMENT)
    expect(validated).toEqual(['details', 'delivery'])
  })

  // What Enter in a field presses: the form's own submit button.
  it('makes the page\'s button the submit button of the step on screen', async () => {
    const wrapper = await mountPage()

    for (const id of [DETAILS, DELIVERY, PAYMENT]) {
      expect(cta(wrapper).element.type).toBe('submit')
      expect(cta(wrapper).element.form?.id).toBe(id)
      await press(wrapper)
    }
  })

  it('stays on a step its rules refuse, with the error under the field', async () => {
    form.phone = ''
    const wrapper = await mountPage()

    await press(wrapper)

    expect(seen).toHaveLength(1)
    expect(shownForm(wrapper)).toBe(DETAILS)
    expect(wrapper.get('[data-slot="error"]').text()).toBe(REQUIRED)
  })

  it.each([
    ['the button', (wrapper: VueWrapper) => press(wrapper)],
    ['the stepper', (wrapper: VueWrapper) => jumpAhead(wrapper, 2)],
  ])('opens the pickup points when none is picked, from %s', async (_from, leaveDelivery) => {
    form.shippingMethod = 'box_now_locker'
    const wrapper = await mountPage()
    await press(wrapper)

    await leaveDelivery(wrapper)

    expect(shownForm(wrapper)).toBe(DELIVERY)
    expect(wrapper.getComponent({ name: own('CheckoutSelectedGenericLocker') }).props('open')).toBe(true)
  })

  it('stays on delivery while its method is not one the store offers any more', async () => {
    form.shippingMethod = 'acs_smartpoint'
    form.acsStationExternalId = '7'
    const wrapper = await mountPage()
    await press(wrapper)

    await press(wrapper)

    expect(seen.map(submit => submit.form)).toEqual([DETAILS, DELIVERY])
    expect(shownForm(wrapper)).toBe(DELIVERY)
  })

  // Both validate before the page can draw the next step.
  it('leaves one step for two submits of it in one task', async () => {
    form.shippingMethod = 'box_now_locker'
    const wrapper = await mountPage()
    const details = wrapper.get<HTMLFormElement>('form').element

    details.requestSubmit()
    details.requestSubmit()
    await flushPromises()

    expect(seen.map(submit => submit.form)).toEqual([DETAILS, DETAILS])
    expect(shownForm(wrapper)).toBe(DELIVERY)
  })

  it('places one order, however many times the payment step is submitted while it is on its way', async () => {
    let answer: () => void = () => {}
    const placed = new Promise<void>((resolve) => {
      answer = resolve
    })
    api.routes({
      ...NO_POLICY,
      '/api/orders': () => placed.then(() => makeOrder({ uuid: 'placed' })),
      '/api/content-pages/terms': () => ({ page: makeContentPage({ id: 1, slug: 'terms', contentHashes: { el: 't'.repeat(64) } }) }),
      '/api/content-pages/privacy': () => ({ page: makeContentPage({ id: 2, slug: 'privacy', contentHashes: { el: 'p'.repeat(64) } }) }),
      '/api/*': () => ({}),
    })
    const wrapper = await mountPage()
    await press(wrapper)
    await press(wrapper)
    const payment = wrapper.get<HTMLFormElement>('form').element

    // Two clicks before the page can redraw the button, then a script's own.
    cta(wrapper).element.click()
    cta(wrapper).element.click()
    await flushPromises()
    payment.requestSubmit()
    await flushPromises()
    // Off, it would drop the focus and stop the presses by itself: the submit does.
    expect([cta(wrapper).attributes('aria-disabled'), cta(wrapper).attributes('disabled')]).toEqual(['true', undefined])
    cta(wrapper).element.click()
    await flushPromises()
    answer()
    await flushPromises()

    expect(api.callsTo('/api/orders')).toHaveLength(1)
  })
})
