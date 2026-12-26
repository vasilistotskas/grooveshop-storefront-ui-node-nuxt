import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { clearNuxtData } from '#app'
import FreeShippingNotice from '~/components/Shipping/FreeShippingNotice.vue'
import WebsideFreeShippingNotice from '~/components/variants/webside/Shipping/FreeShippingNotice.vue'
import { failWith } from '~~/test/helpers/api'
import { trees } from '~~/test/helpers/trees'
import { makeCart, makeFreeShippingProgress } from '~~/test/fixtures/cart'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const INFO_URL = '/api/shipping/free-shipping-info'

/**
 * `useFreeShippingInfo` caches under this fixed key with a custom
 * `getCachedData` that serves ANY payload already stored there, so
 * without clearing it every test after the first would render the
 * first test's threshold and never hit the route it registered.
 */
const INFO_KEY = 'shipping:free-shipping-info'

const buildResponse = (overrides: Record<string, unknown> = {}) => ({
  providers: [
    { providerCode: 'boxnow', providerName: 'BOX NOW', kind: 'pickup_point', threshold: 30, priority: 20 },
  ],
  minThreshold: 30,
  maxThreshold: 30,
  currency: 'EUR',
  countryCode: 'GR',
  ...overrides,
})

const euro = (value: number) => useNuxtApp().$i18n.n(value, 'currency')

/** Each tree's own `<i18n>` copy (el). */
const COPY = {
  default: {
    progress: (amount: number) => `Σου λείπουν ${euro(amount)} για δωρεάν μεταφορικά`,
    quantity: (count: number) => count === 1 ? 'Σου λείπει 1 τεμάχιο για δωρεάν μεταφορικά' : `Σου λείπουν ${count} τεμάχια για δωρεάν μεταφορικά`,
    qualified: 'Τα μεταφορικά σου είναι δωρεάν',
  },
  webside: {
    progress: (amount: number) => `Πρόσθεσε ακόμα ${euro(amount)} για δωρεάν μεταφορικά`,
    quantity: (count: number) => count === 1 ? 'Πρόσθεσε ακόμα 1 τεμάχιο για δωρεάν μεταφορικά' : `Πρόσθεσε ακόμα ${count} τεμάχια για δωρεάν μεταφορικά`,
    qualified: 'Έχεις δωρεάν μεταφορικά',
  },
}

/**
 * The cart's distance to free delivery, told from the cart's
 * `freeShippingProgress` in both trees: the default reads it from the
 * cart store (the cart page, the drawer and the product page share the
 * meter), webside's cart page passes it in. Never from the store's own
 * threshold: on staging webside, 2026-10-28, that said "30,01 €" while a
 * free-shipping offer from 39 € made it 19,01 €.
 */
describe.each(trees(FreeShippingNotice, WebsideFreeShippingNotice))('$tree FreeShippingNotice on a cart', ({ tree, C }) => {
  const copy = COPY[tree]

  beforeEach(() => {
    clearNuxtData(INFO_KEY)
    // The store's own threshold says 50 €: no case below may show it.
    api.routes({ [INFO_URL]: buildResponse({ minThreshold: 50 }) })
    useCartStore().cart = null
  })

  /** What the meter is, as a screen reader names it: on the element with the role, never a bare percentage. */
  const METER = 'Πρόοδος προς τα δωρεάν μεταφορικά'
  /** The one meter both trees draw: Django's `progress` ratio as it came, on a 0..1 scale. */
  const meterOf = (wrapper: Awaited<ReturnType<typeof mountSuspended>>) => {
    const bar = wrapper.get('[role="progressbar"]')
    return { name: bar.attributes('aria-label'), now: bar.attributes('aria-valuenow'), max: bar.attributes('aria-valuemax') }
  }

  const mountFor = (progress: Cart['freeShippingProgress']) => {
    if (tree === 'webside') return mountSuspended(C, { route: false, props: { progress } })
    useCartStore().cart = makeCart({ freeShippingProgress: progress })
    return mountSuspended(C, { route: false })
  }

  // Django's `progress` is (threshold - remaining) / threshold to four places, half up.
  it.each([
    { name: 'a carrier\'s threshold', progress: makeFreeShippingProgress({ remainingAmount: 30.01, threshold: 50, progress: 0.3998 }), amount: 30.01, ratio: '0.3998' },
    { name: 'a cheaper free-shipping offer', progress: makeFreeShippingProgress({ source: 'promotion', remainingAmount: 19.01, threshold: 39, progress: 0.5126 }), amount: 19.01, ratio: '0.5126' },
    // A promotion's minimum subtotal that is not the carrier's threshold: the ratio is Django's, whatever the amounts say.
    { name: 'a promotion\'s minimum subtotal', progress: makeFreeShippingProgress({ source: 'promotion', remainingAmount: 5, threshold: 20, progress: 0.75 }), amount: 5, ratio: '0.75' },
  ])('says what Django says is left, and fills the meter to its ratio, by $name', async ({ progress, amount, ratio }) => {
    const wrapper = await mountFor(progress)

    expect(wrapper.text()).toBe(copy.progress(amount))
    expect(meterOf(wrapper)).toEqual({ name: METER, now: ratio, max: '1' })
  })

  it.each([
    { count: 1, ratio: '0.6667' },
    { count: 2, ratio: '0.3333' },
  ])('says how many items are left when an offer counts units, and draws its meter ($count left)', async ({ count, ratio }) => {
    const wrapper = await mountFor(makeFreeShippingProgress({ source: 'promotion', remainingAmount: null, remainingQuantity: count, threshold: null, progress: Number(ratio) }))

    expect(wrapper.text()).toBe(copy.quantity(count))
    expect(meterOf(wrapper)).toEqual({ name: METER, now: ratio, max: '1' })
  })

  it.each([
    { name: 'a threshold reached', progress: makeFreeShippingProgress({ free: true, remainingAmount: null, progress: 1 }) },
    // Demo store, 2026-10-11: with SHIPFREE applied the meter still asked
    // for 17,63 € more, while checkout charged nothing for delivery.
    { name: 'an offer waiving it', progress: makeFreeShippingProgress({ free: true, source: 'promotion', remainingAmount: null, threshold: null, progress: 1 }) },
  ])('says delivery is free once Django says so, with a full meter: $name', async ({ progress }) => {
    const wrapper = await mountFor(progress)

    expect(wrapper.text()).toBe(copy.qualified)
    expect(meterOf(wrapper)).toEqual({ name: METER, now: '1', max: '1' })
  })

  it('renders nothing when the cart has no route to free delivery', async () => {
    const wrapper = await mountFor(null)

    expect(wrapper.text()).toBe('')
    expect(wrapper.find('[role="progressbar"]').exists()).toBe(false)
  })

  it('does not depend on the store\'s threshold lookup', async () => {
    clearNuxtData(INFO_KEY)
    api.routes({ [INFO_URL]: failWith(502) })

    const wrapper = await mountFor(makeFreeShippingProgress({ remainingAmount: 8, threshold: 30, progress: 0.7333 }))

    expect(wrapper.text()).toBe(copy.progress(8))
  })
})

/** Webside's product page: the store's standing promise, no cart. */
describe('webside FreeShippingNotice on the product page', () => {
  const C = WebsideFreeShippingNotice
  beforeEach(() => {
    clearNuxtData(INFO_KEY)
    api.routes({ [INFO_URL]: buildResponse() })
  })

  it('advertises the lowest threshold when no progress is given', async () => {
    const wrapper = await mountSuspended(C, { route: false })

    expect(wrapper.text()).toBe(`Δωρεάν μεταφορικά σε αγορές άνω των ${euro(30)}`)
    // A standing promise has no route, so no ratio to draw.
    expect(wrapper.find('[role="progressbar"]').exists()).toBe(false)
    expect(api.callsTo(INFO_URL)).toHaveLength(1)
  })

  it.each([
    { name: 'no carrier advertises a threshold', reply: () => buildResponse({ providers: [], minThreshold: null, maxThreshold: null }) },
    // A zero threshold means "always free" — there is nothing to advertise.
    { name: 'the threshold is 0', reply: () => buildResponse({ minThreshold: 0 }) },
    { name: 'the threshold lookup fails', reply: failWith(502) },
  ])('renders nothing when $name', async ({ reply }) => {
    api.routes({ [INFO_URL]: reply })

    const wrapper = await mountSuspended(C, { route: false })

    expect(wrapper.text()).toBe('')
    expect(wrapper.find('[data-slot="root"]').exists()).toBe(false)
  })
})

/**
 * The default meter: a line over a progress bar. A visitor with no cart
 * (the product page) is told the store's own threshold, which is what
 * Django's progress says of an empty cart.
 */
describe('default FreeShippingNotice', () => {
  beforeEach(() => {
    clearNuxtData(INFO_KEY)
    api.routes({ [INFO_URL]: buildResponse() })
    useCartStore().cart = null
  })

  const meter = (wrapper: Awaited<ReturnType<typeof mountSuspended>>) =>
    wrapper.get('[role="progressbar"]')

  it('counts a visitor without a cart as 0 € into the store\'s threshold', async () => {
    const wrapper = await mountSuspended(FreeShippingNotice, { route: false })

    expect(wrapper.text()).toBe(`Σου λείπουν ${euro(30)} για δωρεάν μεταφορικά`)
    expect(meter(wrapper).attributes('aria-valuenow')).toBe('0')
    expect(meter(wrapper).attributes('aria-valuemax')).toBe('1')
  })

  it.each([
    { name: 'no carrier advertises a threshold', reply: () => buildResponse({ providers: [], minThreshold: null, maxThreshold: null }) },
    { name: 'the threshold is 0', reply: () => buildResponse({ minThreshold: 0 }) },
    { name: 'the threshold lookup fails', reply: failWith(502) },
  ])('renders nothing for a visitor without a cart when $name', async ({ reply }) => {
    api.routes({ [INFO_URL]: reply })

    const wrapper = await mountSuspended(FreeShippingNotice, { route: false })

    expect(wrapper.text()).toBe('')
    expect(wrapper.find('[role="progressbar"]').exists()).toBe(false)
  })

  it('says nothing of a cart with no route to free delivery, and leaves its place empty where the page asks for it', async () => {
    useCartStore().cart = makeCart({ freeShippingProgress: null })

    expect((await mountSuspended(FreeShippingNotice, { route: false })).find('[role="progressbar"]').exists()).toBe(false)

    const kept = await mountSuspended(FreeShippingNotice, { props: { keepRoom: true }, route: false })
    // The place is the class: hidden from sight and from a screen reader, and still as tall.
    expect(kept.get('div').classes()).toContain('invisible')
    expect(meter(kept).exists()).toBe(true)
  })
})
