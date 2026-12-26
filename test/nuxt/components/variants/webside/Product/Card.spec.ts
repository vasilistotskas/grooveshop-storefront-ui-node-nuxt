import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import WebsideAccountCard from '~/components/variants/webside/AccountArea/Product/Card.vue'
import WebsideProductCard from '~/components/variants/webside/Product/Card.vue'
import { makePricePerUnit, makeProduct } from '~~/test/fixtures/product'
import { pricesPerUnit } from '~~/test/helpers/pricePerUnit'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { wholesalePricing } from '~~/test/helpers/wholesale'

const b2bPrice = vi.hoisted(() => vi.fn((_id: number): { finalPrice: string } | undefined => undefined))
mockNuxtImport('useB2BPricing', () => () => wholesalePricing(b2bPrice))

/**
 * The webside card names a product through `extractTranslated`, so
 * a product the store has not translated into the page's language shows
 * the store's language rather than a blank title. Its markup is pinned by
 * `test/nuxt/variants/webside/design-render.spec.ts`.
 */
describe('webside Product/Card', () => {
  beforeEach(() => {
    setTenant({ defaultLocale: 'en', availableLocales: ['el', 'en'] })
  })

  const mountCard = (overrides: Parameters<typeof makeProduct>[0]) => mountSuspended(WebsideProductCard, {
    props: { product: makeProduct(overrides) },
    global: { stubs: { ImgWithFallback: true, ButtonProductAddToCart: true } },
    route: false,
  })

  // EU Omnibus: a percentage on a card is an announced reduction, and an
  // announcement states the prior price Django froze when it began
  // (`shared/utils/productPrice.ts: productAnnouncement`).
  it('states the prior price of the reduction its badge announces', async () => {
    const wrapper = await mountCard({ price: 100, priorPrice: 150, announcedDiscountPercent: 17 })

    expect(wrapper.text()).toContain('-17%')
    expect(wrapper.get('s').text()).toBe(useNuxtApp().$i18n.n(150, 'currency'))
    expect(wrapper.text()).toContain('Χαμηλότερη τιμή 30 ημερών πριν την έκπτωση')
  })

  it('announces nothing, and strikes nothing through, for a markdown with no prior price', async () => {
    const wrapper = await mountCard({ price: 100, discountPercent: 10 })

    expect(wrapper.text()).not.toContain('%')
    expect(wrapper.find('s').exists()).toBe(false)
    expect(wrapper.find('span.line-through').exists()).toBe(false)
  })

  it('names a product the store has not translated into the page\'s language in the store\'s', async () => {
    const product = makeProduct({
      id: 7,
      slug: 'glastra',
      translations: { en: { name: 'Planter', description: '', seoTitle: '', seoDescription: '', seoKeywords: '' } },
    })

    const wrapper = await mountSuspended(WebsideProductCard, {
      props: { product },
      global: { stubs: { ImgWithFallback: true, ButtonProductAddToCart: true } },
      route: false,
    })

    expect(wrapper.get('a h3').text()).toBe('Planter')
  })
})

/**
 * The card in a phone's two columns (a container narrower than 16rem):
 * picture, name, price and a 44px icon-only buy button, as the approved
 * phone design draws it. happy-dom lays nothing out and evaluates no
 * container query, so the classes that switch it ARE the contract here.
 */
describe('webside Product/Card in a narrow container', () => {
  beforeEach(() => {
    setTenant()
  })

  const mountCard = () => mountSuspended(WebsideProductCard, {
    props: { product: makeProduct({ id: 7, translations: { el: { name: 'Κλιπ καλωδίων', description: '', seoTitle: '', seoDescription: '', seoKeywords: '' } } }) },
    global: { stubs: { ImgWithFallback: true } },
    route: false,
  })

  it('names the buy button after what it adds, its visible label kept short', async () => {
    const wrapper = await mountCard()
    const buy = await vi.waitFor(() => {
      const found = wrapper.findAll('button').find(button => button.attributes('aria-label')?.startsWith('Στο καλάθι'))
      expect(found).toBeDefined()
      return found!
    })

    expect(buy.attributes('aria-label')).toBe('Στο καλάθι: Κλιπ καλωδίων')
    expect(buy.find('[data-slot="label"]').text()).toBe('Στο καλάθι')
    // Icon-only and 44px square in a narrow card, the label kept for screen readers.
    expect(buy.classes()).toEqual(expect.arrayContaining(['@max-3xs/card:size-11', '@max-3xs/card:*:data-[slot=label]:sr-only']))
  })

  // A desktop listing beside its filters has cards ~170px wide too: being
  // narrow is not enough. The card is the container named `card` below
  // `sm` only, and every compact class asks THAT container, at one of its
  // two widths (the compact card, and the narrowest one below 138px), so
  // from `sm` up no query matches and the card is the full one, in every
  // list.
  it('is compact only as a phone\'s narrow card: every compact class asks the card container, which exists below sm only', async () => {
    const wrapper = await mountCard()
    await vi.waitFor(() => expect(wrapper.find('button[aria-label^="Στο καλάθι"]').exists()).toBe(true))

    const root = wrapper.find('.product-card').classes()
    expect(root).toContain('max-sm:@container/card')
    expect(root.filter(name => /^@container/.test(name))).toEqual([])
    const queries = wrapper.findAll('*').flatMap(node => node.classes()).filter(name => name.startsWith('@max-') || name.startsWith('@min-'))
    expect(queries.length).toBeGreaterThan(10)
    expect(queries.filter(name => !/^@max-(?:3xs|\[8\.625rem\])\/card:/.test(name))).toEqual([])
  })

  // The price is one unbreakable word («783,66 €»): squeezed beside the
  // buy button it would run under it on a 122px card. The row wraps
  // instead, and the price column keeps its own width (no `min-w-0`), so
  // the price alone decides when the button moves to a line of its own;
  // below a 138px card it always does, the full width of the card.
  it('never runs the price under the buy button: the button takes a line of its own where both do not fit', async () => {
    const wrapper = await mountCard()
    const buy = await vi.waitFor(() => {
      const found = wrapper.find('button[aria-label^="Στο καλάθι"]')
      expect(found.exists()).toBe(true)
      return found
    })

    const row = buy.element.parentElement!
    expect([...row.classList]).toEqual(expect.arrayContaining(['flex', 'flex-wrap', 'justify-between']))
    const price = row.firstElementChild!
    expect(price.textContent).toContain('€')
    expect([...price.classList]).toContain('@max-[8.625rem]/card:basis-full')
    expect([...price.classList]).not.toContain('min-w-0')
    expect(buy.classes()).toEqual(expect.arrayContaining(['shrink-0', 'ml-auto', '@max-[8.625rem]/card:w-full']))
  })

  // The board's card: the rating under the name on a desk, none in a
  // phone's narrow card.
  it('quotes the rating under the name, and leaves it out of a phone\'s narrow card', async () => {
    setTenantFeatures({ productReviews: true })
    const wrapper = await mountSuspended(WebsideProductCard, {
      props: { product: makeProduct({ id: 9, reviewAverage: 5, reviewCount: 1 }) },
      global: { stubs: { ImgWithFallback: true } },
      route: false,
    })

    const rating = wrapper.get('div[role="img"]')
    expect(rating.text()).toContain('2,5 · 1')
    expect(rating.classes()).toContain('@max-3xs/card:hidden')
  })

  // «Μόνο 12 απέμειναν» is 106px at 12px: two lines over the picture's
  // foot on a 122px card. Below 138px it is set at 10px (90px), on one line.
  it('keeps the stock pill on one line on the narrowest card, at the picture\'s foot', async () => {
    const wrapper = await mountSuspended(WebsideProductCard, {
      props: { product: makeProduct({ id: 10, stock: 2, lowStockThreshold: 5 }) },
      global: { stubs: { ImgWithFallback: true } },
      route: false,
    })

    const pill = wrapper.findAll('span').find(span => span.text() === 'Μόνο 2 απέμειναν')!
    expect(pill.classes()).toEqual(expect.arrayContaining(['rounded-full', '@max-[8.625rem]/card:text-[10px]', '@max-[8.625rem]/card:px-1.5']))
    expect(pill.element.parentElement!.classList).toContain('@max-3xs/card:bottom-1.5')
  })

  // Design A (owner, 2026-11-22): the full sentence wrapped to three lines
  // in a 208px card. The restock alert is the buy button's twin instead: a
  // short label and a bell, its size and its narrow-card rules, the
  // sentence kept as its name.
  it('offers the restock alert in the buy button\'s place when sold out, at its size', async () => {
    setTenantFeatures({ productAlerts: true })
    const wrapper = await mountSuspended(WebsideProductCard, {
      props: { product: makeProduct({ id: 8, stock: 0 }) },
      global: { stubs: { ImgWithFallback: true } },
      route: false,
    })

    const restock = await vi.waitFor(() => {
      const found = wrapper.find('button[aria-label="Ειδοποίηση όταν γίνει διαθέσιμο"]')
      expect(found.exists()).toBe(true)
      return found
    })
    expect(restock.find('[data-slot="label"]').text()).toBe('Ειδοποίηση')
    expect(restock.classes()).toEqual(expect.arrayContaining([
      'ml-auto', 'shrink-0', 'min-h-11', 'px-3.5', 'text-sm',
      '@max-3xs/card:size-11', '@max-3xs/card:p-0', '@max-3xs/card:*:data-[slot=label]:sr-only',
      '@max-[8.625rem]/card:w-full',
    ]))
    expect(wrapper.find('button[aria-label^="Στο καλάθι"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Εξαντλήθηκε')
  })

  it('draws no share button and no price caption', async () => {
    const wrapper = await mountCard()

    expect(wrapper.find('button[aria-label="Κοινοποίηση"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Τελική Τιμή')
  })

  // WCAG 2.5.8 and the phone's 44px rule: the heart is a round 36px button
  // (the owner found 44px too big on a desktop card, 2026-12-09), 32px in a
  // phone's narrow card, each with a hit area of at least 44px from a 6px
  // ::after on every side.
  it('draws the heart as a round 36px button, its hit area at least 44px', async () => {
    const wrapper = await mountCard()
    const favourite = await vi.waitFor(() => {
      // The heart is the card's one toggle button: its name is the product's
      // (Button/Product/AddToFavourite), its state `aria-pressed`.
      const found = wrapper.findAll('button').find(button => button.attributes('aria-pressed') !== undefined)
      expect(found).toBeDefined()
      return found!
    })

    expect(favourite.classes()).toEqual(expect.arrayContaining(['size-9', 'rounded-full', '@max-3xs/card:size-8', 'after:absolute', 'after:-inset-1.5']))
  })
})

// One type for both: vue-tsc cannot expand the union of the two components' props.
const cards: [string, Component][] = [
  ['webside Product/Card', WebsideProductCard],
  ['webside AccountArea/Product/Card', WebsideAccountCard],
]

describe.each(cards)('%s for a wholesale customer', (_name, Card) => {
  const money = (value: number) => useNuxtApp().$i18n.n(value, 'currency')
  // Net 50 at 24 % VAT is 62 retail, 55.80 with a promotion that announces 10 %.
  const promoted = () => makeProduct({ id: 1, price: 50, vatPercent: 24, effectivePrice: 55.8, priorPrice: 62, announcedDiscountPercent: 10 })
  const mountCard = () => mountSuspended(Card, {
    props: { product: promoted() },
    global: { stubs: { ImgWithFallback: true, ButtonProductAddToCart: true } },
    route: false,
  })

  it('shows the wholesale price, and no reduction, where a promotion takes retail below it', async () => {
    b2bPrice.mockImplementation(() => ({ finalPrice: '58' }))

    const text = (await mountCard()).text()

    expect(text).toContain(money(58))
    expect(text).not.toContain(money(55.8))
    expect(text).not.toContain(money(62))
    expect(text).not.toContain('-10%')
  })

  it('strikes the retail price above a lower wholesale one', async () => {
    b2bPrice.mockImplementation(() => ({ finalPrice: '40' }))

    const wrapper = await mountCard()

    expect(wrapper.text()).toContain(money(40))
    expect(wrapper.get('.line-through').text()).toBe(money(55.8))
  })
})

describe.each([
  ['the store\'s card', WebsideProductCard],
  ['the favourites\' card', WebsideAccountCard],
])('webside %s, the price per unit', (_name, C: Component) => {
  const mountCard = (product: ReturnType<typeof makeProduct>) => mountSuspended(C, {
    props: { product },
    global: { stubs: { ImgWithFallback: true, ButtonProductAddToCart: true } },
    route: false,
  })

  it('says what a litre costs, before and after the announced reduction', async () => {
    const product = makeProduct({ finalPrice: 6, effectivePrice: 6, priorPrice: 7.5, announcedDiscountPercent: 20, pricePerUnit: makePricePerUnit(6, { priorPrice: 7.5 }) })

    expect(pricesPerUnit(await mountCard(product))).toEqual(['8,00 ευρώ ανά λίτρο', 'αντί για 10,00 ευρώ ανά λίτρο'])
  })

  it('says nothing of it for a product without a quantity', async () => {
    const product = makeProduct()

    expect(pricesPerUnit(await mountCard(product))).toEqual([])
  })
})
