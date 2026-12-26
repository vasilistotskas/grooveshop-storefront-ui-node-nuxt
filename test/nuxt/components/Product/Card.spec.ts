import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { Product } from '~~/shared/openapi/types.gen'
import ProductCard from '~/components/Product/Card.vue'
import type { ProductOverrides } from '~~/test/fixtures/product'
import { makePricePerUnit, makeProduct } from '~~/test/fixtures/product'
import { makeProductSearchHit } from '~~/test/fixtures/productFilters'
import { pricesPerUnit } from '~~/test/helpers/pricePerUnit'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { wholesalePricing } from '~~/test/helpers/wholesale'

/**
 * The default tree's card only: the webside card is a different
 * component (447 lines of diff), pinned by its design-render snapshot.
 */

// The card mounts the alerts dialog on its first open; its own spec
// covers it, this one only what the card hands it.
vi.mock('~/components/Product/NotifyMe.vue', () => ({
  default: {
    props: { productId: Number, productName: String, soldOut: Boolean, priceDrop: Boolean, kind: String, open: Boolean },
    template: '<div data-testid="notify" :data-kind="kind" :data-sold-out="String(soldOut)" :data-price-drop="String(priceDrop)" />',
  },
}))

const { b2bPrice } = vi.hoisted(() => ({
  b2bPrice: vi.fn((_id: number): { finalPrice: string } | undefined => undefined),
}))
mockNuxtImport('useB2BPricing', () => () => wholesalePricing(b2bPrice))

/**
 * A reduction a shopper may be told about: 100 € net at 24 % VAT is 124 €
 * now, the lowest price of the 30 days before it began was 150 €, so Django
 * announces 17 % (floor of 17.33).
 */
const ANNOUNCED = { price: 100, priorPrice: 150, announcedDiscountPercent: 17 } as const

/** `makeProduct`'s `createdAt` is 2026-01-01; "now" is ten days later. */
const NOW = new Date('2026-01-11T00:00:00Z')

const mountCard = (product: Product) =>
  mountSuspended(ProductCard, {
    props: { product },
    global: { stubs: { ImgWithFallback: true, ButtonProductAddToCart: true } },
    route: false,
  })

/** The badge on the photograph, as a shopper reads it: its words and its paint. */
const badgeOf = async (product: Product) => {
  const wrapper = await mountCard(product)
  const badge = wrapper.findComponent({ name: 'UBadge' })
  if (!badge.exists()) return undefined
  const classes = badge.classes()
  const paint = classes.includes('bg-volt') ? 'volt' : `${badge.props('color')}-${badge.props('variant')}`
  return { label: badge.text(), paint }
}

const money = (value: number) => useNuxtApp().$i18n.n(value, 'currency')

/**
 * The prices the card prints, in reading order: the price paid first,
 * then the struck-through one if there is one. Found by their money text
 * rather than by a type-scale class.
 */
function pricesOf(wrapper: Awaited<ReturnType<typeof mountCard>>): string[] {
  return wrapper.findAll('span, s')
    .filter(span => span.element.children.length === 0 && /\d\s*€$/.test(span.text()))
    .map(span => span.text())
}

describe('Product/Card', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    setTenant()
    setTenantFeatures({ productAlerts: false, productReviews: true })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  // One badge, most urgent first: cannot buy it, cheaper than usual,
  // new. Every product below is also new (ten days old).
  it.each<[string, ProductOverrides, { label: string, paint: string }]>([
    ['sold out beats everything', { stock: 0, ...ANNOUNCED }, { label: 'Εξαντλήθηκε', paint: 'neutral-soft' }],
    ['an announced reduction beats newness, in volt, with the percentage Django computed', { stock: 50, ...ANNOUNCED }, { label: '−17%', paint: 'volt' }],
    ['a markdown with no prior price is not announced, so newness shows', { stock: 50, discountPercent: 20 }, { label: 'Νέο', paint: 'primary-solid' }],
    ['a promotion with no prior price says no "Offer"', { stock: 50, offerKind: 'PROMOTION' }, { label: 'Νέο', paint: 'primary-solid' }],
    ['sold out beats a promotion', { stock: 0, offerKind: 'PROMOTION' }, { label: 'Εξαντλήθηκε', paint: 'neutral-soft' }],
    ['a new product says so in ink', { stock: 50 }, { label: 'Νέο', paint: 'primary-solid' }],
  ])('badge: %s', async (_case, overrides, expected) => {
    expect(await badgeOf(makeProduct(overrides))).toEqual(expected)
  })

  it('shows no percentage for a markdown that has no prior price', async () => {
    const product = makeProduct({ stock: 50, discountPercent: 20, createdAt: '2025-12-20T23:59:59Z' })

    expect(await badgeOf(product)).toBeUndefined()
  })

  it('shows no badge on an ordinary product older than three weeks', async () => {
    const product = makeProduct({ stock: 50, createdAt: '2025-12-20T23:59:59Z' })

    expect(await badgeOf(product)).toBeUndefined()
  })

  it.each([
    ['at the product\'s own threshold', { stock: 5, lowStockThreshold: 5 }, 'Μόνο 5 απέμειναν'],
    ['one left, in the singular', { stock: 1, lowStockThreshold: 5 }, 'Μόνο 1 απέμεινε'],
  ])('says how few are left under the price %s', async (_case, overrides, line) => {
    const wrapper = await mountCard(makeProduct(overrides))

    expect(wrapper.text()).toContain(line)
  })

  it('says nothing about stock while there is plenty', async () => {
    const wrapper = await mountCard(makeProduct({ stock: 11, lowStockThreshold: 10 }))

    expect(wrapper.text()).not.toContain('Μόνο')
  })

  /** The restock buttons by their accessible name, and the add-to-cart buttons (stubbed). */
  const restockButtons = (wrapper: Awaited<ReturnType<typeof mountCard>>) => wrapper.findAll('button[aria-label="Ειδοποίηση όταν ξαναέρθει"]')
  const addToCartButtons = (wrapper: Awaited<ReturnType<typeof mountCard>>) => wrapper.findAll('button-product-add-to-cart-stub')

  it('offers a restock alert on a sold-out product only when the store sends them', async () => {
    const withoutAlerts = await mountCard(makeProduct({ stock: 0 }))
    expect(restockButtons(withoutAlerts)).toHaveLength(0)
    // No alerts to offer: the unavailable add-to-cart button stays.
    expect(addToCartButtons(withoutAlerts)).toHaveLength(2)

    setTenantFeatures({ productAlerts: true })
    expect(restockButtons(await mountCard(makeProduct({ stock: 9 })))).toHaveLength(0)
  })

  // The add-to-cart button's two places: the pill on the photograph from
  // `sm` up, the 44px icon beside the price on a phone.
  it('puts the restock alert in the add-to-cart button\'s places on a sold-out product', async () => {
    setTenantFeatures({ productAlerts: true })
    const wrapper = await mountCard(makeProduct({ stock: 0 }))

    expect(addToCartButtons(wrapper)).toHaveLength(0)
    const [pill, icon] = restockButtons(wrapper)
    expect(pill!.text()).toBe('Ειδοποίηση')
    expect(pill!.classes()).toEqual(expect.arrayContaining(['absolute', 'hidden', 'sm:inline-flex']))
    expect(icon!.text()).toBe('')
    expect(icon!.classes()).toEqual(expect.arrayContaining(['min-h-11', 'min-w-11', 'sm:hidden']))
  })

  it('opens the restock alert in place from a sold-out card', async () => {
    setTenantFeatures({ productAlerts: true })
    const wrapper = await mountCard(makeProduct({ id: 4, stock: 0 }))
    expect(wrapper.find('[data-testid="notify"]').exists()).toBe(false)

    await restockButtons(wrapper)[0]!.trigger('click')
    await vi.waitFor(() => expect(wrapper.find('[data-testid="notify"]').exists()).toBe(true))

    // A listing payload carries no price-alert flag: restock only.
    const notify = wrapper.get('[data-testid="notify"]')
    expect(notify.attributes('data-kind')).toBe('restock')
    expect(notify.attributes('data-sold-out')).toBe('true')
    expect(notify.attributes('data-price-drop')).toBe('false')
  })

  it('strikes through the prior price, named as the lowest of the last 30 days', async () => {
    const wrapper = await mountCard(makeProduct(ANNOUNCED))

    expect(pricesOf(wrapper)).toEqual([money(124), money(150)])
    // The strike-through IS the contract: it is what says "was".
    expect(wrapper.get('s').text()).toBe(money(150))
    expect(wrapper.text()).toContain('Χαμηλότερη τιμή 30 ημερών πριν την έκπτωση')
  })

  it('shows the effective price, which counts an unconditional promotion finalPrice ignores', async () => {
    const wrapper = await mountCard(makeProduct({ ...ANNOUNCED, effectivePrice: 110, announcedDiscountPercent: 26 }))

    expect(pricesOf(wrapper)).toEqual([money(110), money(150)])
  })

  it('strikes nothing through on a markdown that has no prior price', async () => {
    // 10 % off the list price is a markdown, not an announcement.
    const wrapper = await mountCard(makeProduct({ price: 100, discountPercent: 10 }))

    expect(pricesOf(wrapper)).toEqual([money(114)])
    expect(wrapper.find('s').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Χαμηλότερη τιμή 30 ημερών πριν την έκπτωση')
  })

  it('strikes nothing through on an undiscounted product', async () => {
    const wrapper = await mountCard(makeProduct({ price: 50 }))

    expect(pricesOf(wrapper)).toEqual([money(62)])
    expect(wrapper.find('s').exists()).toBe(false)
  })

  it('swaps in a lower wholesale price with the retail price struck through', async () => {
    b2bPrice.mockImplementation(id => (id === 1 ? { finalPrice: '40' } : undefined))

    const wrapper = await mountCard(makeProduct({ price: 50 }))

    expect(pricesOf(wrapper)).toEqual([money(40), money(62)])
    expect(wrapper.get('s').text()).toBe(money(62))
    expect(wrapper.text()).not.toContain('Χαμηλότερη τιμή 30 ημερών πριν την έκπτωση')
  })

  it('shows the wholesale price, and no reduction, where a promotion takes retail below it', async () => {
    b2bPrice.mockImplementation(() => ({ finalPrice: '58' }))

    const wrapper = await mountCard(makeProduct({ price: 50, effectivePrice: 55.8, priorPrice: 62, announcedDiscountPercent: 10 }))

    expect(pricesOf(wrapper)).toEqual([money(58)])
    expect(wrapper.find('s').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('10%')
  })

  it('links the whole card to the product page, named after the product', async () => {
    const wrapper = await mountCard(makeProduct({ id: 7, slug: 'glastra' }))

    const link = wrapper.get('a')
    expect(link.attributes('href')).toBe('/products/7/glastra')
    expect(link.attributes('aria-label')).toBe('Προβολή προϊόντος: Προϊόν 7')
    expect(link.find('h3').text()).toBe('Προϊόν 7')
  })

  it('names a product the store has not translated into the page\'s language in the store\'s', async () => {
    setTenant({ defaultLocale: 'en', availableLocales: ['el', 'en'] })
    const product = makeProduct({
      id: 7,
      slug: 'glastra',
      translations: { en: { name: 'Planter', description: '', seoTitle: '', seoDescription: '', seoKeywords: '' } },
    })

    const wrapper = await mountCard(product)

    expect(wrapper.get('a h3').text()).toBe('Planter')
  })

  it('links a search result by its master product id', async () => {
    const hit = { ...makeProduct({ id: 900, slug: 'glastra' }), master: 7 } as Product

    const wrapper = await mountCard(hit)

    expect(wrapper.get('a').attributes('href')).toBe('/products/7/glastra')
  })

  it('shows the rating out of five and the review count only once the product has reviews', async () => {
    const reviewed = await mountCard(makeProduct({ reviewAverage: 7, reviewCount: 12 }))
    const unreviewed = await mountCard(makeProduct({ reviewCount: 0 }))

    expect(reviewed.text()).toContain('3,5 · 12')
    expect(reviewed.find('[aria-label="Βαθμολογία 3,5 στα 5"]').exists()).toBe(true)
    expect(unreviewed.find('[aria-label^="Βαθμολογία"]').exists()).toBe(false)
  })

  it('shows no rating when the store has reviews off, however reviewed the product', async () => {
    setTenantFeatures({ productReviews: false })

    const card = await mountCard(makeProduct({ reviewAverage: 7, reviewCount: 12 }))

    expect(card.find('[aria-label^="Βαθμολογία"]').exists()).toBe(false)
    expect(card.text()).not.toContain('· 12')
  })

  // A search hit is handed to the card as it came, with no mapping step:
  // the hit's field names ARE the card's, so these four lines only appear
  // while the engine's payload keeps them.
  it('shows the brand, reviews, new badge and low stock of a search hit as the home card does', async () => {
    const hit = makeProductSearchHit({
      brandName: 'Voltra',
      reviewAverage: 8,
      reviewCount: 14,
      createdAt: '2026-01-05T00:00:00Z',
      stock: 3,
      lowStockThreshold: 5,
    })

    const wrapper = await mountCard(hit as unknown as Product)

    expect(wrapper.text()).toContain('Voltra')
    expect(wrapper.text()).toContain('4,0 · 14')
    expect(wrapper.text()).toContain('Νέο')
    expect(wrapper.text()).toContain('Μόνο 3 απέμειναν')
  })

  it.each([
    ['an announced reduction', { priorPrice: 80, effectivePrice: 62, announcedDiscountPercent: 22 }, '−22%'],
  ])('badges a search hit that is %s as the home card does', async (_case, overrides, label) => {
    const hit = makeProductSearchHit({ createdAt: null, ...overrides })

    expect(await badgeOf(hit as unknown as Product)).toEqual({ label, paint: 'volt' })
  })

  it('badges nothing on a search hit whose markdown or promotion has no prior price', async () => {
    const hit = makeProductSearchHit({ createdAt: null, offerKind: 'MARKDOWN' })

    expect(await badgeOf(hit as unknown as Product)).toBeUndefined()
  })
})

describe('Product/Card, the price per unit', () => {
  it('says what a litre costs, before and after the announced reduction', async () => {
    const product = makeProduct({ finalPrice: 6, effectivePrice: 6, priorPrice: 7.5, announcedDiscountPercent: 20, pricePerUnit: makePricePerUnit(6, { priorPrice: 7.5 }) })

    expect(pricesPerUnit(await mountCard(product))).toEqual(['8,00 ευρώ ανά λίτρο', 'αντί για 10,00 ευρώ ανά λίτρο'])
  })

  it('says nothing of it for a product without a quantity', async () => {
    const product = makeProduct()

    expect(pricesPerUnit(await mountCard(product))).toEqual([])
  })
})
