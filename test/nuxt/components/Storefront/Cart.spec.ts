import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport, mockComponent } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { resolve } from 'node:path'
import YAML from 'yaml'
import Cart from '~/components/Storefront/Cart.vue'
import WebsideCart from '~/components/variants/webside/Storefront/Cart.vue'
import { useCartStore } from '~/stores/cart'
import { makeCart, makeFreeShippingProgress } from '~~/test/fixtures/cart'
import { failWith } from '~~/test/helpers/api'
import { makeShippingPolicyRow } from '~~/test/fixtures/shippingPolicy'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'
import { inlineCopy } from '~~/test/helpers/inlineCopy'
import { REPO, parseSfc } from '~~/test/helpers/sourceText'

/**
 * The cart page: its lines (each with its own stock warning), the banners
 * above them, the summary beside them, emptying the cart behind a
 * confirmation, and the one-shot behaviours around it — GA4 `view_cart`,
 * the recovered-cart welcome, the payment-lookup toast. The line card,
 * the coupon field and the points line have their own specs and are
 * stand-ins here.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const state = vi.hoisted(() => ({ query: {} as Record<string, string> }))
const { trackViewCart, toastAdd } = vi.hoisted(() => ({ trackViewCart: vi.fn(), toastAdd: vi.fn() }))

mockNuxtImport('useRoute', () => () => ({ name: 'cart___el', params: {}, query: state.query, path: '/cart', fullPath: '/cart', hash: '', meta: {}, matched: [] }))
mockNuxtImport('useGA4', () => () => ({ trackViewCart }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

mockComponent('CartItemCard', { props: ['cartItem'], template: '<div data-stub="item" :data-id="cartItem.id" />' })
mockComponent('CheckoutCouponInput', { template: '<div data-stub="coupon" />' })
mockComponent('CheckoutPointsEarned', { template: '<div data-stub="points" />' })
const suggestionsStub = {
  props: ['surface', 'seedIds'],
  template: `<div data-stub="suggestions" :data-surface="surface" :data-seeds="seedIds?.join(',') ?? 'none'" />`,
}
vi.mock('~/components/Product/Suggestions.vue', () => ({ default: suggestionsStub }))
vi.mock('~/components/variants/webside/Product/Suggestions.vue', () => ({ default: suggestionsStub }))

const messages = YAML.parse(
  parseSfc(resolve(REPO, 'app/components/Storefront/Cart.vue')).customBlocks.find(block => block.type === 'i18n')!.content,
).el
const websideMessages = YAML.parse(
  parseSfc(resolve(REPO, 'app/components/variants/webside/Storefront/Cart.vue')).customBlocks.find(block => block.type === 'i18n')!.content,
).el
const barMessages = YAML.parse(
  parseSfc(resolve(REPO, 'app/components/variants/webside/Cart/ActionBar.vue')).customBlocks.find(block => block.type === 'i18n')!.content,
).el
// The store's shipping policy, which both carts read for their delivery line:
// a route table replaces the whole table, so each one names it.
const NO_POLICY = { '/api/shipping/policy': () => [] }
const summaryMessages = YAML.parse(
  parseSfc(resolve(REPO, 'app/components/Cart/Summary.vue')).customBlocks.find(block => block.type === 'i18n')!.content,
).el

const words = (value: string) => value.replace(/\s+/g, '')
const euro = (value: number) => useNuxtApp().$i18n.n(value, 'currency')

beforeEach(async () => {
  await useCartStore().cleanCartState()
  state.query = {}
  setTenant({ recommendationsEnabled: true })
  setTenantFeatures({ productSuggestions: false })
  clearNuxtData(['shipping:free-shipping-info', 'footer-pay-ways'])
  api.routes({ ...NO_POLICY, '/api/shipping/free-shipping-info': () => ({ providers: [], minThreshold: 50, maxThreshold: 50, currency: 'EUR', countryCode: 'GR' }) })
  useCartStore().cart = makeCart({
    items: [
      { id: 1, quantity: 1, product: { id: 1, price: 30, finalPrice: 30 } },
      { id: 2, quantity: 1, product: { id: 2, price: 40, finalPrice: 40 } },
    ],
  })
})

async function mountPage() {
  const wrapper = await mountSuspended(Cart, { route: false })
  await flushPromises()
  return wrapper
}

const itemIds = (wrapper: VueWrapper) => wrapper.findAll('[data-stub="item"]').map(item => item.attributes('data-id'))
const buttonByText = (root: ParentNode, label: string) =>
  [...root.querySelectorAll('button')].find(button => button.textContent?.trim() === label)

describe('Storefront/Cart', () => {
  it('draws the heading, the item count and one row per line in order', async () => {
    const wrapper = await mountPage()

    expect(wrapper.get('h1').text()).toBe(messages.title)
    expect(wrapper.text()).toContain('2 προϊόντα')
    expect(itemIds(wrapper)).toEqual(['1', '2'])
  })

  it('counts a single item in the singular', async () => {
    useCartStore().cart = makeCart({ items: [{ id: 1, quantity: 1 }] })

    const wrapper = await mountPage()

    expect(wrapper.text()).toContain('1 προϊόν')
    expect(wrapper.text()).not.toContain('1 προϊόντα')
  })

  it('shows the summary and a way back to the shop', async () => {
    const wrapper = await mountPage()

    expect(wrapper.text()).toContain(summaryMessages.title)
    expect(wrapper.findAll('a').find(link => link.text() === messages.continue_shopping)!.attributes('href')).toBe('/products')
  })

  it('passes Django\'s payableTotal to the phone checkout bar rather than subtracting promotionDiscount', async () => {
    useCartStore().cart = makeCart({
      items: [{ id: 1, quantity: 1, product: { id: 1, price: 30, finalPrice: 30 } }, { id: 2, quantity: 1, product: { id: 2, price: 40, finalPrice: 40 } }],
      promotionDiscount: 10,
      payableTotal: 54.5,
    })

    const wrapper = await mountPage()

    await vi.waitFor(() => expect(wrapper.find('[data-dock="bar"]').exists()).toBe(true))
    const barText = words(wrapper.get('[data-dock="bar"]').text())
    expect(barText).toContain(words(euro(54.5)))
    expect(barText).not.toContain(words(euro(60)))
  })

  it('says an empty cart is empty, with no summary and a way to keep shopping', async () => {
    useCartStore().cart = makeCart({ items: [] })

    const wrapper = await mountPage()
    await vi.waitFor(() => expect(wrapper.text()).toContain(messages.empty.title))

    expect(wrapper.text()).not.toContain(summaryMessages.title)
    expect(itemIds(wrapper)).toEqual([])
    // The count's placeholder is for a cart still loading, not an empty one.
    expect(wrapper.get('header').findAll('[aria-busy="true"]')).toHaveLength(0)
  })

  it('shows neither lines nor "empty" while the cart is still loading', async () => {
    useCartStore().cart = null
    api.routes({ ...NO_POLICY, '/api/cart': () => new Promise(() => {}) })
    void useCartStore().setupCart()

    const wrapper = await mountPage()

    expect(wrapper.text()).not.toContain(messages.empty.title)
    expect(itemIds(wrapper)).toEqual([])
    expect(wrapper.text()).not.toContain(summaryMessages.title)
    expect(wrapper.get('header').findAll('[aria-busy="true"]')).toHaveLength(1)
  })

  describe('delivery and offers', () => {
    it('says free delivery is unlocked in the banner and, on a phone, beside the count', async () => {
      useCartStore().cart = makeCart({
        items: [{ id: 1, quantity: 1, product: { price: 60, finalPrice: 60 } }],
        freeShippingProgress: makeFreeShippingProgress({ free: true, remainingAmount: null }),
      })

      const wrapper = await mountPage()
      await vi.waitFor(() => expect(wrapper.text()).toContain(`· ${messages.free_delivery_unlocked}`))

      expect(wrapper.text()).toContain('Δωρεάν μεταφορικά')
    })

    // Django decides free delivery (`freeShippingProgress.free`), on the
    // products after discounts, from a threshold or an offer; the page
    // never compares totals itself.
    it.each([
      { name: '0,02 € short of a threshold', progress: makeFreeShippingProgress({ remainingAmount: 0.02, threshold: 40 }), unlocked: false, banner: 'Δωρεάν μεταφορικά' },
      { name: 'a threshold reached', progress: makeFreeShippingProgress({ free: true, remainingAmount: null, threshold: 40 }), unlocked: true, banner: 'Η παραγγελία σου ξεπερνά' },
      { name: 'an offer waiving it', progress: makeFreeShippingProgress({ free: true, source: 'promotion', remainingAmount: null, threshold: null }), unlocked: true, banner: 'Μια προσφορά καλύπτει τα μεταφορικά σου.' },
    ])('says free delivery is unlocked as Django decides it: $name', async ({ progress, unlocked, banner }) => {
      useCartStore().cart = makeCart({ items: [{ id: 1, quantity: 1, product: { price: 1, finalPrice: 1 } }], freeShippingProgress: progress })

      const wrapper = await mountPage()
      await vi.waitFor(() => expect(wrapper.text()).toMatch(/μεταφορικ/))

      expect(wrapper.text().includes(`· ${messages.free_delivery_unlocked}`)).toBe(unlocked)
      // The banner above the lines agrees with it.
      expect(wrapper.text().includes(banner)).toBe(unlocked)
    })

    it('does not say it while the cart is short of free delivery', async () => {
      useCartStore().cart = makeCart({ freeShippingProgress: makeFreeShippingProgress() })

      const wrapper = await mountPage()

      expect(wrapper.text()).not.toContain(`· ${messages.free_delivery_unlocked}`)
    })

    it('nudges toward an offer the cart is short of', async () => {
      useCartStore().cart = makeCart({ promotionNearMiss: [{ promotionId: 4, name: 'POWER8', remainingAmount: 9.44, remainingQuantity: null, rewardProducts: [], freeShipping: false }] })

      const wrapper = await mountPage()

      expect(words(wrapper.text())).toContain(words(`${euro(9.44)}`))
      expect(wrapper.text()).toContain('POWER8')
    })
  })

  describe('analytics', () => {
    it('reports view_cart once, with the cart value and its lines', async () => {
      await mountPage()

      expect(trackViewCart).toHaveBeenCalledOnce()
      expect(trackViewCart).toHaveBeenCalledWith({
        currency: 'EUR',
        value: 70,
        items: [
          { item_id: '1', item_name: 'Προϊόν 1', quantity: 1, price: 30 },
          { item_id: '2', item_name: 'Προϊόν 2', quantity: 1, price: 40 },
        ],
      })

      useCartStore().cart = makeCart({ items: [{ id: 1, product: { id: 1 } }] })
      await flushPromises()

      expect(trackViewCart).toHaveBeenCalledOnce()
    })

    it('reports nothing for an empty cart', async () => {
      useCartStore().cart = makeCart({ items: [] })

      await mountPage()

      expect(trackViewCart).not.toHaveBeenCalled()
    })
  })

  describe('arriving from an email or a payment return', () => {
    it('welcomes a recovered cart back, then takes the flag out of the URL', async () => {
      state.query = { recovered: '1' }
      const replace = vi.spyOn(useRouter(), 'replace').mockResolvedValue(undefined)
      // The welcome appears when the cart arrives, and only then goes from the URL.
      const cart = useCartStore().cart
      useCartStore().cart = null

      const wrapper = await mountPage()
      useCartStore().cart = cart
      await flushPromises()

      expect(wrapper.text()).toContain(messages.recovered.title)
      expect(replace).toHaveBeenCalledWith({ query: { recovered: undefined } })
    })

    it('does not welcome back a recovered link whose cart is empty', async () => {
      state.query = { recovered: '1' }
      useCartStore().cart = makeCart({ items: [] })

      const wrapper = await mountPage()

      expect(wrapper.text()).not.toContain(messages.recovered.title)
    })

    it('does not welcome anyone who did not come from a recovery link', async () => {
      const wrapper = await mountPage()

      expect(wrapper.text()).not.toContain(messages.recovered.title)
    })

    it('tells the shopper the payment could not be looked up, then clears the flag', async () => {
      state.query = { paymentError: 'x' }
      const replace = vi.spyOn(useRouter(), 'replace').mockResolvedValue(undefined)

      await mountPage()

      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: messages.payment_lookup_failed_title, color: 'error' }))
      expect(replace).toHaveBeenCalledWith({ query: { paymentError: undefined } })
    })

    it('shows no payment toast without the flag', async () => {
      await mountPage()

      expect(toastAdd).not.toHaveBeenCalled()
    })
  })

  describe('emptying the cart', () => {
    const openConfirm = async (wrapper: VueWrapper) => {
      await wrapper.findAll('button').find(button => button.text() === messages.clear.cta)!.trigger('click')
      await flushPromises()
    }

    it('asks first and removes nothing until the shopper confirms', async () => {
      const wrapper = await mountPage()

      await openConfirm(wrapper)

      expect(buttonByText(document.body, messages.clear.confirm)).toBeTruthy()
      expect(api.callsTo('/api/cart')).toEqual([])
      expect(itemIds(wrapper)).toHaveLength(2)
    })

    it('empties the cart through the API once confirmed', async () => {
      api.routes({ ...NO_POLICY, '/api/shipping/free-shipping-info': () => ({ minThreshold: 50 }), '/api/cart': () => ({}) })
      const wrapper = await mountPage()
      await openConfirm(wrapper)

      buttonByText(document.body, messages.clear.confirm)!.click()
      await flushPromises()

      expect(api.callsTo('/api/cart')).toEqual([{ url: '/api/cart', options: expect.objectContaining({ method: 'DELETE' }) }])
      await vi.waitFor(() => expect(wrapper.text()).toContain(messages.empty.title))
    })

    it('keeps the cart and says so when emptying fails', async () => {
      api.routes({ ...NO_POLICY, '/api/shipping/free-shipping-info': () => ({ minThreshold: 50 }), '/api/cart': failWith(502) })
      const wrapper = await mountPage()
      await openConfirm(wrapper)

      buttonByText(document.body, messages.clear.confirm)!.click()
      await flushPromises()

      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ title: messages.clear.error_title, color: 'error' }))
      expect(itemIds(wrapper)).toHaveLength(2)
    })
  })

  describe('you might also need', () => {
    it('shows the strip, seeded with the product ids of the cart lines, when the store has the feature', async () => {
      setTenantFeatures({ productSuggestions: true })
      useCartStore().cart = makeCart({ items: [{ id: 1, product: { id: 9 } }, { id: 2, product: { id: 4 } }] })

      const wrapper = await mountPage()
      await vi.waitFor(() => expect(wrapper.find('[data-stub="suggestions"]').exists()).toBe(true))
      expect(wrapper.find('[data-stub="suggestions"]').attributes()).toMatchObject({ 'data-surface': 'cart', 'data-seeds': '9,4' })
    })

    it('shows nothing without the productSuggestions feature, plan flag on', async () => {
      useCartStore().cart = makeCart({ items: [{ id: 1, product: { id: 9 } }] })

      const wrapper = await mountPage()

      expect(wrapper.find('[data-stub="suggestions"]').exists()).toBe(false)
    })

    it('fills an empty cart with the store-wide empty_cart strip, which fetches its own', async () => {
      setTenantFeatures({ productSuggestions: true })
      useCartStore().cart = makeCart({ items: [] })

      const wrapper = await mountPage()

      await vi.waitFor(() => expect(wrapper.find('[data-stub="suggestions"]').exists()).toBe(true))
      const strip = wrapper.get('[data-stub="suggestions"]')
      expect(strip.attributes('data-surface')).toBe('empty_cart')
      expect(strip.attributes('data-seeds')).toBe('none')
      expect(wrapper.text()).toContain(messages.empty.title)
    })

    it('shows no empty-cart strip without the productSuggestions feature', async () => {
      useCartStore().cart = makeCart({ items: [] })

      const wrapper = await mountPage()
      await vi.waitFor(() => expect(wrapper.text()).toContain(messages.empty.title))

      expect(wrapper.find('[data-stub="suggestions"]').exists()).toBe(false)
    })

    it('shows no empty-cart strip while the cart is still loading', async () => {
      setTenantFeatures({ productSuggestions: true })
      useCartStore().cart = null
      api.routes({ ...NO_POLICY, '/api/cart': () => new Promise(() => {}) })
      void useCartStore().setupCart()

      const wrapper = await mountPage()

      expect(wrapper.find('[data-stub="suggestions"]').exists()).toBe(false)
    })
  })
})

/**
 * The webside cart shows the same free-delivery notice, fed the cart's
 * `freeShippingProgress`: Django's distance, never one it computes.
 */
describe('Storefront/Cart (webside)', () => {
  // Both trees decide from the productSuggestions feature.
  const showSuggestions = (on: boolean) => {
    clearNuxtData()
    setTenantFeatures({ productSuggestions: on })
  }
  const mountWebside = async () => {
    const wrapper = await mountSuspended(WebsideCart, { route: false })
    await flushPromises()
    return wrapper
  }

  // Its words are `Checkout/DeliveryAndPayment`'s own spec; the default
  // page's copy is in `Cart/Summary.spec.ts`.
  it('says under the summary\'s checkout button where the store delivers', async () => {
    clearNuxtData(['shipping-policy', 'footer-pay-ways'])
    api.routes({ '/api/shipping/policy': () => [makeShippingPolicyRow()] })
    useCartStore().cart = makeCart({ items: [{ id: 1, quantity: 1, product: { price: 5, finalPrice: 5 } }] })

    const wrapper = await mountWebside()

    const stated = wrapper.get('[data-testid="delivery-and-payment"]')
    expect(stated.text()).toBe('Χώρες παράδοσης: Ελλάδα.')
    const checkout = wrapper.findAll('a').find(link => link.text() === websideMessages.proceed_to_checkout)!
    expect(checkout.element.compareDocumentPosition(stated.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it.each([
    { name: 'from what its cheapest delivery costs', estimate: { countryCode: 'GR', price: 1.99, currency: 'EUR', free: false }, says: () => websideMessages.shipping_from.replace('{price}', euro(1.99)) },
    { name: 'free when its cheapest delivery costs nothing', estimate: { countryCode: 'GR', price: 0, currency: 'EUR', free: true }, says: () => websideMessages.shipping_free },
  ])('says what delivery costs, $name', async ({ estimate, says }) => {
    clearNuxtData(key => key.startsWith('shipping:cart:'))
    api.routes({ ...NO_POLICY, '/api/shipping/cart': () => ({ estimate }) })
    useCartStore().cart = makeCart({ items: [{ id: 1, quantity: 1, product: { price: 5, finalPrice: 5 } }] })

    const wrapper = await mountWebside()

    await vi.waitFor(() => expect(wrapper.text()).toContain(`${websideMessages.shipping}${says()}`))
  })

  describe('the checkout button and the phone bar', () => {
    const bar = (wrapper: VueWrapper) => wrapper.find('[data-dock="bar"]')
    const summaryButton = (wrapper: VueWrapper, label: string) => {
      const dock = bar(wrapper)
      return wrapper.findAll('a').find(link =>
        link.text() === label && !(dock.exists() && dock.element.contains(link.element)))
    }

    it('fills the summary\'s checkout button with the store\'s accent', async () => {
      const wrapper = await mountWebside()

      const button = summaryButton(wrapper, websideMessages.proceed_to_checkout)!
      expect(button.attributes('href')).toBe('/checkout')
      // The class is the contract: app.config paints a solid secondary
      // button with the accent token, where the subtle one only tinted it.
      expect(button.classes()).toContain('bg-(--ui-secondary)')
    })

    it('docks a checkout bar edge to edge below lg, with the total and the way to checkout', async () => {
      const wrapper = await mountWebside()

      await vi.waitFor(() => expect(bar(wrapper).exists()).toBe(true))
      const dock = bar(wrapper)
      expect(dock.attributes('data-dock-flush')).toBeDefined()
      expect(dock.attributes('data-dock-until-lg')).toBeDefined()
      expect(words(dock.text())).toContain(words(euro(70)))
      expect(dock.get('a').attributes('href')).toBe('/checkout')
      expect(dock.get('a').text()).toBe(barMessages.checkout)
    })

    it('shows Django\'s payableTotal in the summary and the phone bar rather than subtracting promotionDiscount', async () => {
      useCartStore().cart = makeCart({
        items: [{ id: 1, quantity: 1, product: { price: 30, finalPrice: 30 } }, { id: 2, quantity: 1, product: { price: 40, finalPrice: 40 } }],
        promotionDiscount: 10,
        payableTotal: 54.5,
      })

      const wrapper = await mountWebside()

      await vi.waitFor(() => expect(bar(wrapper).exists()).toBe(true))
      expect(words(bar(wrapper).text())).toContain(words(euro(54.5)))
      expect(words(bar(wrapper).text())).not.toContain(words(euro(60)))
      expect(words(wrapper.text())).toContain(words(`${websideMessages.total}${euro(54.5)}`))
      expect(words(wrapper.text())).not.toContain(words(`${websideMessages.total}${euro(60)}`))
    })

    it('asks to fix the stock problems instead, and holds checkout back', async () => {
      useCartStore().cart = makeCart({
        items: [{ id: 1, quantity: 5, availableQuantity: 1, product: { id: 1, price: 30, finalPrice: 30 } }],
      })

      const wrapper = await mountWebside()

      await vi.waitFor(() => expect(bar(wrapper).exists()).toBe(true))
      expect(bar(wrapper).text()).toContain(barMessages.fix)
      expect(bar(wrapper).find('[aria-disabled="true"]').exists()).toBe(true)
    })

    it('draws no bar for an empty cart', async () => {
      useCartStore().cart = makeCart({ items: [] })

      const wrapper = await mountWebside()
      await vi.waitFor(() => expect(wrapper.text()).toContain(websideMessages.empty.title))

      expect(bar(wrapper).exists()).toBe(false)
    })
  })

  it('fills an empty cart with the store-wide empty_cart strip', async () => {
    showSuggestions(true)
    useCartStore().cart = makeCart({ items: [] })

    const wrapper = await mountWebside()

    await vi.waitFor(() => expect(wrapper.find('[data-stub="suggestions"]').exists()).toBe(true))
    expect(wrapper.get('[data-stub="suggestions"]').attributes('data-surface')).toBe('empty_cart')
  })

  it('shows no empty-cart strip while the store has suggestions off', async () => {
    showSuggestions(false)
    useCartStore().cart = makeCart({ items: [] })

    const wrapper = await mountWebside()
    await vi.waitFor(() => expect(wrapper.text()).toContain('Το καλάθι σου είναι άδειο'))

    expect(wrapper.find('[data-stub="suggestions"]').exists()).toBe(false)
    // The count's and the summary's placeholders are for a cart still
    // loading, not an empty one.
    expect(wrapper.findAll('[aria-busy="true"]')).toHaveLength(0)
  })

  it('keeps the cross-sell strip, not the empty-cart one, on a cart with lines', async () => {
    showSuggestions(true)
    useCartStore().cart = makeCart({ items: [{ id: 1, quantity: 1 }] })

    const wrapper = await mountWebside()

    await vi.waitFor(() => expect(wrapper.find('[data-stub="suggestions"]').exists()).toBe(true))
    expect(wrapper.findAll('[data-stub="suggestions"]').map(s => s.attributes('data-surface'))).toEqual(['cart'])
  })

  it.each([
    { name: '0,02 € short', progress: makeFreeShippingProgress({ remainingAmount: 0.02, threshold: 40 }), notice: () => `Πρόσθεσε ακόμα ${euro(0.02)} για δωρεάν μεταφορικά` },
    { name: 'free', progress: makeFreeShippingProgress({ free: true, remainingAmount: null, threshold: 40 }), notice: () => 'Έχεις δωρεάν μεταφορικά' },
    { name: '2 items short of an offer', progress: makeFreeShippingProgress({ source: 'promotion', remainingAmount: null, remainingQuantity: 2, threshold: null }), notice: () => 'Πρόσθεσε ακόμα 2 τεμάχια για δωρεάν μεταφορικά' },
  ])('tells the cart\'s free-delivery progress: $name', async ({ progress, notice }) => {
    useCartStore().cart = makeCart({ items: [{ id: 1, quantity: 1, product: { price: 1, finalPrice: 1 } }], freeShippingProgress: progress })

    const wrapper = await mountSuspended(WebsideCart, { route: false })
    await flushPromises()

    await vi.waitFor(() => expect(wrapper.text()).toContain(notice()))
  })

  describe('the teasers for an offer the cart is just short of', () => {
    const protector: PromotionProductRef = { id: 34, name: 'Τζαμάκι οθόνης', slug: 'tzamaki', mainImagePath: '' }
    const glass: PromotionProductRef = { id: 35, name: 'Τζαμάκι privacy', slug: 'privacy', mainImagePath: '' }
    const forms = (key: string): [string, string] => websideMessages[key].split('|').map((form: string) => form.trim())

    it('says how many euros more', async () => {
      useCartStore().cart = makeCart({ promotionNearMiss: [{ promotionId: 4, name: 'POWER8', remainingAmount: 9.44, remainingQuantity: null, rewardProducts: [], freeShipping: false }] })

      const wrapper = await mountWebside()

      expect(words(wrapper.text())).toContain(words(websideMessages.near_miss.replace('{amount}', euro(9.44)).replace('{name}', 'POWER8')))
    })

    it('says how many more items, in the singular and the plural', async () => {
      const [one, many] = forms('near_miss_quantity')
      useCartStore().cart = makeCart({
        promotionNearMiss: [
          { promotionId: 3, name: '2+1', remainingAmount: null, remainingQuantity: 1, rewardProducts: [], freeShipping: false },
          { promotionId: 4, name: '-5%', remainingAmount: null, remainingQuantity: 2, rewardProducts: [], freeShipping: false },
        ],
      })

      const wrapper = await mountWebside()

      const text = words(wrapper.text())
      expect(text).toContain(words(one.replace('{count}', '1').replace('{name}', '2+1')))
      expect(text).toContain(words(many.replace('{count}', '2').replace('{name}', '-5%')))
    })

    it('names the rewards to add, linked, when what is missing is the offers reward', async () => {
      const [one, many] = forms('near_miss_reward')
      useCartStore().cart = makeCart({
        promotionNearMiss: [
          { promotionId: 7, name: 'Θήκη + τζαμάκι -50%', remainingAmount: null, remainingQuantity: 1, rewardProducts: [protector], freeShipping: false },
          { promotionId: 8, name: 'Δεύτερο τζαμάκι', remainingAmount: null, remainingQuantity: 1, rewardProducts: [protector, glass], freeShipping: false },
        ],
      })

      const wrapper = await mountWebside()

      const text = words(wrapper.text())
      expect(text).toContain(words(one.replace('{name}', 'Θήκη + τζαμάκι -50%')))
      expect(text).toContain(words(many.replace('{name}', 'Δεύτερο τζαμάκι')))
      expect(wrapper.findAll('a').map(link => link.attributes('href')).filter(href => /tzamaki$|privacy$/.test(href ?? '')))
        .toEqual(['/products/34/tzamaki', '/products/34/tzamaki', '/products/35/privacy'])
    })

    it('lists at most three reward products per teaser', async () => {
      const rewards: PromotionProductRef[] = [1, 2, 3, 4].map(id => ({ id, name: `Τζαμάκι ${id}`, slug: `tzamaki-${id}`, mainImagePath: '' }))
      useCartStore().cart = makeCart({ promotionNearMiss: [{ promotionId: 7, name: 'Offer', remainingAmount: null, remainingQuantity: 1, rewardProducts: rewards, freeShipping: false }] })

      const wrapper = await mountWebside()

      expect(wrapper.findAll('a').map(link => link.attributes('href')).filter(href => /tzamaki-\d$/.test(href ?? '')))
        .toEqual(['/products/1/tzamaki-1', '/products/2/tzamaki-2', '/products/3/tzamaki-3'])
    })
  })
})

/**
 * Staging webside, 2026-10-28, a cart of one 19,99 € item: the teaser of
 * a free-shipping offer from 39 € said "add 19,01 €" while the store's
 * free-delivery line said "add 30,01 €" (its carrier's 50 € threshold).
 * Django now sends ONE distance, `freeShippingProgress`, and flags the
 * offer's teaser `freeShipping`: every design tells free delivery once,
 * with Django's amount, and still tells the other offers.
 */
describe.each(trees(Cart, WebsideCart))('$tree Storefront/Cart: after a recovery link', ({ tree, C }) => {
  const recovered = () => (tree === 'webside' ? websideMessages : messages).recovered

  it.each([
    ['1', 'description', 'merged_description'],
    ['merged', 'merged_description', 'description'],
  ] as const)('says for recovered=%s what became of the cart', async (flag, said, unsaid) => {
    state.query = { recovered: flag }
    const replace = vi.spyOn(useRouter(), 'replace').mockResolvedValue(undefined)

    // The cart is there before the page is, as after a link followed from an email.
    const wrapper = await mountSuspended(C, { route: false })
    await flushPromises()

    expect(wrapper.text()).toContain(recovered()[said])
    expect(wrapper.text()).not.toContain(recovered()[unsaid])
    // Said once: a reload must not welcome them again.
    expect(replace).toHaveBeenCalledExactlyOnceWith({ query: { recovered: undefined } })
  })
})

describe.each(trees(Cart, WebsideCart))('$tree Storefront/Cart: one free-delivery message', ({ C }) => {
  const OFFER = 'Δωρεάν αποστολή από 39€'

  beforeEach(() => {
    useCartStore().cart = makeCart({
      items: [{ id: 1, quantity: 1, product: { price: 19.99, finalPrice: 19.99 } }],
      freeShippingProgress: makeFreeShippingProgress({ source: 'promotion', remainingAmount: 19.01, threshold: 39 }),
      promotionNearMiss: [
        { promotionId: 1, name: OFFER, remainingAmount: 19.01, remainingQuantity: null, rewardProducts: [], freeShipping: true },
        { promotionId: 2, name: 'POWER8', remainingAmount: 9.44, remainingQuantity: null, rewardProducts: [], freeShipping: false },
      ],
    })
  })

  const mount = async () => {
    const wrapper = await mountSuspended(C, { route: false })
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.text()).toMatch(/μεταφορικ/))
    return wrapper
  }

  it('tells free delivery once, with the distance Django sent', async () => {
    const wrapper = await mount()
    const text = words(wrapper.text())

    expect(text.split(words(euro(19.01))).length - 1).toBe(1)
    expect(wrapper.text().match(/για δωρεάν μεταφορικά/g)).toHaveLength(1)
    // Not the store's own 50 € threshold, which free-shipping-info carries.
    expect(text).not.toContain(words(euro(30.01)))
    expect(text).not.toContain(words(euro(50)))
  })

  it('does not tell the free-shipping offer again as a teaser', async () => {
    const wrapper = await mount()

    expect(wrapper.text()).not.toContain(OFFER)
  })

  it('still tells every other offer the cart is short of', async () => {
    const wrapper = await mount()

    expect(wrapper.text()).toContain('POWER8')
    expect(words(wrapper.text())).toContain(words(euro(9.44)))
  })

  it('tells nothing of free delivery when the cart has no route to it', async () => {
    useCartStore().cart = makeCart({ freeShippingProgress: null })

    const wrapper = await mountSuspended(C, { route: false })
    await flushPromises()

    expect(wrapper.text()).not.toMatch(/δωρεάν μεταφορικά/i)
  })
})

describe.each(trees(Cart, WebsideCart))('$tree cart with lines the checkout would refuse', ({ C }) => {
  const line = inlineCopy('app/components/Cart/LineProblem.vue')
  const mount = async () => {
    const wrapper = await mountSuspended(C, { route: false })
    await flushPromises()
    return wrapper
  }
  /** The checkout's buttons while they ask for a change instead. */
  const heldBack = (wrapper: VueWrapper) => wrapper.findAll('a, button').filter(button => button.text().includes('Διόρθωσε τα προβλήματα'))

  it('says it on the line, names it over them all, and holds the checkout back', async () => {
    useCartStore().cart = makeCart({ items: [
      { id: 1, product: { id: 1 }, isPurchasable: false, availableQuantity: 0 },
      { id: 2, product: { id: 2 }, availableQuantity: 0 },
      { id: 3, product: { id: 3 } },
    ] })

    const wrapper = await mount()

    const problems = wrapper.getComponent({ name: 'CartProblems' })
    expect(problems.findAll('li').map(item => item.text())).toEqual(['Δεν πωλείται πια: Προϊόν 1', 'Δεν είναι διαθέσιμο αυτή τη στιγμή: Προϊόν 2'])
    expect(wrapper.findAllComponents({ name: 'CartLineProblem' }).map(item => item.text()))
      .toEqual([`${line.not_sold.title}${line.not_sold.description}`, `${line.none_available.title}${line.none_available.description}`, ''])
    expect(heldBack(wrapper).length).toBeGreaterThan(0)
  })

  // The checkout replaces that order, so its units are the cart's again.
  it('takes a cart whose own unpaid order holds the last units to the checkout', async () => {
    useCartStore().cart = makeCart({ items: [{ id: 1, quantity: 3, availableQuantity: 3, product: { id: 1, stock: 0 } }] })

    const wrapper = await mount()

    expect(wrapper.findComponent({ name: 'CartProblems' }).exists()).toBe(false)
    expect(heldBack(wrapper)).toEqual([])
  })

  it('says nothing of a cart the checkout takes', async () => {
    const wrapper = await mount()

    expect(wrapper.findComponent({ name: 'CartProblems' }).exists()).toBe(false)
    expect(wrapper.findAllComponents({ name: 'CartLineProblem' }).map(item => item.text())).toEqual(['', ''])
    expect(heldBack(wrapper)).toEqual([])
  })
})
