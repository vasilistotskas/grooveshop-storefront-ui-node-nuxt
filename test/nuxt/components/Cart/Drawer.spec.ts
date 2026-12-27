import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport, mockComponent } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { reactive } from 'vue'
import { resolve } from 'node:path'
import YAML from 'yaml'
import Drawer from '~/components/Cart/Drawer.vue'
import Summary from '~/components/Cart/Summary.vue'
import { useCartStore } from '~/stores/cart'
import { makeCart } from '~~/test/fixtures/cart'
import { makeProduct } from '~~/test/fixtures/product'
import { createViewportMock } from '~~/test/helpers/intersection'
import { setTenant, setTenantFeatures, setTenantPreferences } from '~~/test/helpers/tenant'
import { REPO, parseSfc } from '~~/test/helpers/sourceText'
import { wholesalePricing } from '~~/test/helpers/wholesale'

/**
 * The cart drawer: a slideover on a desktop, a bottom sheet on a phone;
 * the line an add just put in, the lines as compact rows, at most two
 * suggestions the engine pairs with the basket (asked for while the drawer
 * is open, when the store has the feature), and the
 * subtotal after offers — saying which offers — with "View cart" and
 * "Checkout". It closes when the shopper navigates away.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
const state = vi.hoisted(() => ({ desktop: true }))
const route = vi.hoisted(() => ({ value: null as unknown as { fullPath: string } }))

const b2bPrice = vi.hoisted(() => vi.fn((_id: number): { finalPrice: string } | undefined => undefined))

mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useB2BPricing', () => () => wholesalePricing(b2bPrice))
mockNuxtImport('useMediaQuery', () => () => ref(state.desktop))
mockNuxtImport('useRoute', () => () => route.value)
// The line row, the add button and the free-delivery meter have their own specs.
mockComponent('CartItemCard', { props: { cartItem: Object, compact: Boolean }, template: '<div data-row :data-compact="compact">{{ cartItem.id }}</div>' })
mockComponent('ButtonProductAddToCart', { props: ['product', 'text'], template: '<button data-add>{{ text }}</button>' })
mockComponent('ShippingFreeShippingNotice', { template: '<p data-meter />' })
mockComponent('CheckoutCouponInput', { template: '<div data-stub="coupon" />' })
mockComponent('CheckoutPointsEarned', { template: '<div data-stub="points" />' })

const messages = YAML.parse(
  parseSfc(resolve(REPO, 'app/components/Cart/Drawer.vue')).customBlocks.find(block => block.type === 'i18n')!.content,
).el

const money = (value: number) => useNuxtApp().$i18n.n(value, 'currency')

/** What the engine answers for the cart surface. */
const suggestions = (products: Array<ReturnType<typeof makeProduct>>) => ({
  surface: 'cart',
  items: products.map(product => ({ product, reason: { strategy: 'co_purchase', relationType: null, score: 1 } })),
})

// What every drawer asks for: the store's shipping policy, for the delivery line,
// and the cart as it is now. A route table replaces the whole table, so each one
// names them.
const ALWAYS_ASKED = { '/api/shipping/policy': () => [], '/api/cart': () => useCartStore().cart }

beforeEach(() => {
  state.desktop = true
  // `useApi` caches the suggestions by key on the one app the whole file shares.
  clearNuxtData()
  route.value = reactive({ fullPath: '/products' })
  setTenant()
  setTenantFeatures({ productSuggestions: true })
  const store = useCartStore()
  store.cart = makeCart({ items: [{ id: 1, quantity: 1, product: { id: 1, price: 40, vatPercent: 0 } }, { id: 2, quantity: 2, product: { id: 2, price: 10, vatPercent: 0 } }] })
  store.loaded = true
  api.routes({ ...ALWAYS_ASKED, '/api/recommendations': () => suggestions([makeProduct({ id: 7, price: 10, vatPercent: 0 }), makeProduct({ id: 8 })]) })
  useCartDrawer().show(null)
})

async function mountDrawer() {
  const wrapper = await mountSuspended(Drawer, { route: false })
  await flushPromises()
  return wrapper
}

/** The open panel is teleported to the body. */
const panel = () => document.body.querySelector('[role="dialog"]') as HTMLElement
const text = () => panel().textContent ?? ''
const link = (label: string) => [...panel().querySelectorAll('a')].find(anchor => anchor.textContent?.trim() === label)

describe('Cart/Drawer', () => {
  it('reads the cart again each time the shopper opens it, and not when an add does, which answered with it', async () => {
    const reads = () => api.callsTo('/api/cart').length
    await mountDrawer()
    expect(reads()).toBe(1)

    for (const [added, total] of [['Προϊόν 1', 1], [null, 2]] as const) {
      useCartDrawer().close()
      await flushPromises()
      useCartDrawer().show(null, added)
      await flushPromises()
      expect(reads()).toBe(total)
    }
  })

  it('says what delivery costs from, as Django prices the cart, while it does not ship free', async () => {
    api.routes({
      ...ALWAYS_ASKED,
      '/api/recommendations': () => suggestions([]),
      '/api/shipping/cart': () => ({ estimate: { countryCode: 'GR', price: 2.99, currency: 'EUR', free: false } }),
    })

    await mountDrawer()

    expect(text()).toContain(messages.shipping_from.replace('{price}', money(2.99)))
  })

  it('shows the new cart\'s delivery price when an add opens it after it was closed', async () => {
    const prices = [2.99, 3.99]
    api.routes({
      ...ALWAYS_ASKED,
      '/api/recommendations': () => suggestions([]),
      '/api/shipping/cart': () => ({ estimate: { countryCode: 'GR', price: prices.shift() ?? 0, currency: 'EUR', free: false } }),
    })
    await mountDrawer()
    expect(text()).toContain(messages.shipping_from.replace('{price}', money(2.99)))

    useCartDrawer().close()
    await flushPromises()
    const store = useCartStore()
    store.cart = makeCart({ items: [...store.cart!.items, { id: 3, quantity: 1, product: { id: 3, price: 5, vatPercent: 0 } }] })
    useCartDrawer().show(null)
    await flushPromises()

    expect(api.callsTo('/api/shipping/cart')).toHaveLength(2)
    expect(text()).toContain(messages.shipping_from.replace('{price}', money(3.99)))
  })

  it('keeps the cart page\'s delivery price current while the drawer, closed, reads the same price', async () => {
    // Django's answer for the cart as it is when asked: heavier, dearer.
    const store = useCartStore()
    api.routes({
      ...ALWAYS_ASKED,
      '/api/recommendations': () => suggestions([]),
      '/api/pay-way': () => ({ results: [] }),
      '/api/shipping/cart': () => ({ estimate: { countryCode: 'GR', price: store.cart!.totalWeightGrams > 4000 ? 3.99 : 2.99, currency: 'EUR', free: false } }),
    })
    await mountDrawer()
    useCartDrawer().close()
    const summary = await mountSuspended(Summary, { route: false })
    await flushPromises()
    expect(summary.text()).toContain(money(2.99))

    store.cart = makeCart({ items: store.cart!.items, totalWeightGrams: 4200 })
    await flushPromises()

    expect(summary.text()).toContain(money(3.99))
  })

  it('slides in from the side on a desktop and from the bottom on a phone', async () => {
    const desktop: VueWrapper = await mountDrawer()
    expect(desktop.findComponent({ name: 'USlideover' }).exists()).toBe(true)
    desktop.unmount()

    state.desktop = false
    const phone = await mountDrawer()
    expect(phone.findComponent({ name: 'UDrawer' }).exists()).toBe(true)
  })

  it('lists every line as a compact row, with the count beside the title', async () => {
    await mountDrawer()

    expect([...panel().querySelectorAll('[data-row]')].map(row => [row.textContent, row.getAttribute('data-compact')])).toEqual([['1', 'true'], ['2', 'true']])
    expect(panel().querySelector('h2')!.textContent).toBe('Καλάθι, 3 προϊόντα')
    expect(panel().querySelector('p[aria-hidden="true"]')!.textContent).toMatch(/Καλάθι\s*3/)
  })

  it('names the line an add just put in, and nothing when the header opened it', async () => {
    useCartDrawer().show(null, 'Καλώδιο USB-C')
    await mountDrawer()

    expect(text()).toContain('Προστέθηκε: Καλώδιο USB-C')

    useCartDrawer().show(null)
    await flushPromises()
    expect(text()).not.toContain('Προστέθηκε:')
  })

  it('shows Django\'s payableTotal rather than subtracting promotionDiscount, and leads on to the cart and checkout', async () => {
    useCartStore().cart = makeCart({
      items: [{ id: 1, quantity: 1, product: { id: 1, price: 100, vatPercent: 0 } }],
      promotionDiscount: 20,
      payableTotal: 73.5,
    })
    await mountDrawer()

    expect(text()).toContain(money(73.5))
    expect(text()).not.toContain(money(80))
    expect(link(messages.view_cart)!.getAttribute('href')).toBe('/cart')
    expect(link(messages.checkout)!.getAttribute('href')).toBe('/checkout')
  })

  // Checkout sends a cart with a stock problem straight back to the cart.
  it.each([
    ['too few of it', { quantity: 3, availableQuantity: 2 }, 'Δεν υπάρχουν τόσα τεμάχια'],
    ['not sold any more', { quantity: 1, isPurchasable: false, availableQuantity: 0 }, 'Δεν πωλείται πια'],
  ])('says on the line what is wrong with it, and blocks checkout, as the cart page does: %s', async (_problem, line, words) => {
    useCartStore().cart = makeCart({ items: [{ id: 1, ...line }] })

    await mountDrawer()

    expect(panel().querySelector('li')!.textContent).toContain(words)

    expect(link(messages.checkout)).toBeUndefined()
    const blocked = [...panel().querySelectorAll('a, button')].find(control => control.textContent?.trim() === messages.fix_stock_issues_first)!
    expect(blocked.matches('[disabled], [aria-disabled="true"]')).toBe(true)
  })

  it.each([
    ['a code and a gift', { appliedCouponCodes: ['GAN20'], promotionGiftItems: [{ productName: 'Καλώδιο' }], promotionDiscount: 5 }, 'Εφαρμόστηκαν το κουπόνι GAN20 και το δώρο'],
    ['a code', { appliedCouponCodes: ['GAN20'], promotionDiscount: 5 }, 'Εφαρμόστηκε το κουπόνι GAN20'],
    ['a gift', { promotionGiftItems: [{ productName: 'Καλώδιο' }] }, messages.applied.gift],
    ['an automatic offer', { promotionDiscount: 5 }, messages.applied.offers],
  ])('says which offers the subtotal includes: %s', async (_case, overrides, note) => {
    useCartStore().cart = makeCart({ items: [{ id: 1, quantity: 1, product: { id: 1, price: 100, vatPercent: 0 } }], ...overrides })

    await mountDrawer()

    expect(text()).toContain(note)
  })

  it('asks the engine for two suggestions for the basket, and offers what it answers', async () => {
    await mountDrawer()

    expect(api.callsTo('/api/recommendations')).toEqual([
      { url: '/api/recommendations', options: expect.objectContaining({ query: { surface: 'cart', limit: 2, seeds: '1,2' } }) },
    ])
    expect(text()).toContain(messages.finishing_touch)
    expect([...panel().querySelectorAll('[data-add]')].map(button => button.textContent)).toEqual([
      'Προσθήκη του «Προϊόν 7» στο καλάθι',
      'Προσθήκη του «Προϊόν 8» στο καλάθι',
    ])
  })

  it('counts them as shown once they are in sight in the drawer', async () => {
    const viewport = createViewportMock()
    vi.stubGlobal('IntersectionObserver', viewport.Observer)
    api.routes({ ...ALWAYS_ASKED, '/api/recommendations': () => suggestions([makeProduct({ id: 7 })]), '/api/analytics/recommendation-event': () => ({ detail: 'ok', impressionId: '7c4f1e2a-9b3d-4a5c-8e6f-1a2b3c4d5e6f' }) })
    await mountDrawer()
    expect(api.callsTo('/api/analytics/recommendation-event')).toEqual([])

    viewport.enter(panel().querySelector('[data-add]')!.closest('section')!)
    await flushPromises()
    expect(api.callsTo('/api/analytics/recommendation-event')).toHaveLength(1)
    vi.unstubAllGlobals()
  })

  it('does not ask while the drawer is closed, and asks once it opens', async () => {
    useCartDrawer().close()
    await mountDrawer()
    expect(api.callsTo('/api/recommendations')).toHaveLength(0)

    useCartDrawer().show(null)
    await flushPromises()

    expect(api.callsTo('/api/recommendations')).toHaveLength(1)
    expect(text()).toContain(messages.finishing_touch)
  })

  it('prices a suggestion at the shopper\'s wholesale price when they have one', async () => {
    b2bPrice.mockImplementation(id => (id === 7 ? { finalPrice: '6' } : undefined))

    await mountDrawer()

    const [first, second] = [...panel().querySelectorAll('[data-add]')].map(button => button.closest('li')!.textContent)
    expect(first).toContain(money(6))
    expect(second).toContain(money(makeProduct({ id: 8 }).finalPrice))
  })

  it('prices a suggestion with its promotions, as its card does', async () => {
    api.routes({ ...ALWAYS_ASKED, '/api/recommendations': { surface: 'cart', items: [{ product: makeProduct({ id: 7, price: 50, effectivePrice: 55.8 }), reason: { strategy: 'curated', relationType: null, score: 1 } }] } })

    await mountDrawer()

    expect(panel().querySelector('[data-add]')!.closest('li')!.textContent).toContain(money(55.8))
  })

  it('suggests nothing, and asks nothing, when the store lacks the productSuggestions feature, plan flag or not', async () => {
    // The plan flag stays on: only the feature decides.
    setTenant({ recommendationsEnabled: true })
    setTenantFeatures({ productSuggestions: false })

    await mountDrawer()

    expect(text()).not.toContain(messages.finishing_touch)
    expect(api.callsTo('/api/recommendations')).toHaveLength(0)
  })

  it('suggests nothing, and asks nothing, when the store keeps its drawer to the cart\'s own lines', async () => {
    setTenantPreferences({ cartDrawerSuggestions: false })

    await mountDrawer()

    expect(text()).not.toContain(messages.finishing_touch)
    expect(api.callsTo('/api/recommendations')).toHaveLength(0)
  })

  it('suggests nothing for an empty cart: no seed, no request', async () => {
    useCartStore().cart = makeCart({ items: [] })

    await mountDrawer()

    expect(api.callsTo('/api/recommendations')).toHaveLength(0)
  })

  it('says an empty cart is empty, with no checkout', async () => {
    useCartStore().cart = makeCart({ items: [] })

    await mountDrawer()

    expect(text()).toContain(messages.empty)
    expect(link(messages.continue)!.getAttribute('href')).toBe('/products')
    expect(link(messages.checkout)).toBeUndefined()
  })

  it('closes when the shopper navigates', async () => {
    await mountDrawer()

    route.value.fullPath = '/cart'
    await flushPromises()

    expect(useCartDrawer().open.value).toBe(false)
  })
})
