import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import Suggestions from '~/components/Product/Suggestions.vue'
import WebsideSuggestions from '~/components/variants/webside/Product/Suggestions.vue'
import type { SurfaceEnum } from '~~/shared/openapi/types.gen'
import { makeProduct } from '~~/test/fixtures/product'
import { createViewportMock } from '~~/test/helpers/intersection'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { wholesalePricing } from '~~/test/helpers/wholesale'

// What Django answers the impression with: the id it minted for the showing
// (the suggestions body names none).
const SHOWING_ID = '7c4f1e2a-9b3d-4a5c-8e6f-1a2b3c4d5e6f'

const viewport = createViewportMock()
beforeEach(() => {
  viewport.reset()
  vi.stubGlobal('IntersectionObserver', viewport.Observer)
})
/** Scrolls whatever waits to be seen into the visitor's sight. */
async function scrollToIt() {
  viewport.observed().forEach(viewport.enter)
  await flushPromises()
}

/** The strip's `useApi` key for `{ surface: 'pdp', seedId: 1 }`. */
const PDP_KEY = 'recommendations:pdp:1:'

// The API's parler shape: the name lives under `translations.<locale>`,
// never flat. A flat `name` here hid empty tile titles and alt-less
// images on the live product page (Ahrefs "Missing alt text",
// 2026-09-11).
const named = (id: number, name: string, overrides: Parameters<typeof makeProduct>[0] = {}) =>
  makeProduct({
    id,
    translations: { el: { name, description: '', seoTitle: '', seoDescription: '', seoKeywords: '' } },
    mainImagePath: `media/uploads/products/${id}.png`,
    ...overrides,
  })

// A VAT-bearing discount smaller than the VAT: net 50, 24 % VAT, 10 %
// off makes a final 57 € and a pre-discount gross 62 €. Its NET price
// (50) is below the final one, so a strike-through read off
// `product.price` both missed the discount and would have struck the
// wrong number — a VAT-free fixture had hidden that.
const POT = named(2, 'Γλάστρα', { reviewAverage: 8, reviewCount: 12 })
const SOIL = named(3, 'Χώμα', { price: 50, vatPercent: 24, priorPrice: 80, announcedDiscountPercent: 22 })

const payload = () => ({
  surface: 'pdp',
  items: [
    { product: POT, reason: { strategy: 'curated', relationType: 'complementary', score: 1 } },
    { product: SOIL, reason: { strategy: 'category', relationType: null, score: 0.8 } },
  ],
})

// `useApi` transports through `$fetch` and the feedback POSTs go
// through `$api`: one mock sees both, so `registerEndpoint` is unused.
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const { b2bPrice } = vi.hoisted(() => ({
  b2bPrice: vi.fn((_id: number): { finalPrice: string } | undefined => undefined),
}))
mockNuxtImport('useB2BPricing', () => () => wholesalePricing(b2bPrice))
mockNuxtImport('useUserStore', () => () => ({ getFavouriteIdByProductId: () => null }))

// The favourite and add-to-cart buttons are the store's own components,
// stubbed to the element they hang off; Embla has no layout in
// happy-dom, so the carousel renders every slide through the slot.
const addToCartStub = {
  props: ['product', 'text', 'iconOnly'],
  template: '<button class="add-to-cart" :aria-label="text" />',
}
// Both buttons and the carousel are rendered `Lazy…`, a direct async
// import no `Lazy*` stub key matches; the plain name matches the
// component that import resolves to, once it has loaded (mountStrip
// flushes for it).
const websideStubs = {
  ImgWithFallback: true,
  WebsideButtonProductAddToFavourite: true,
  WebsideButtonProductAddToCart: addToCartStub,
  UCarousel: {
    props: ['items'],
    template: '<div class="carousel"><slot v-for="(item, index) in items" :item="item" :index="index" /></div>',
  },
}

/** The strip's props (`Product/Suggestions.vue` `defineProps`). */
type StripProps = { surface: SurfaceEnum, seedId?: number, seedIds?: number[], limit?: number, hideTitle?: boolean, band?: boolean }

const events = () => api.callsTo('/api/analytics/recommendation-event')
const money = (value: number) => useNuxtApp().$i18n.n(value, 'currency')

/** The webside copy, pinned as it renders on webside.gr: a carousel strip. */
describe('webside Product/Suggestions', () => {
  const mountStrip = async (props: StripProps = { surface: 'pdp', seedId: 1 }, inSight = true) => {
    const wrapper = await mountSuspended(WebsideSuggestions, { props, global: { stubs: websideStubs }, route: false })
    await flushPromises()
    if (inSight) await scrollToIt()
    return wrapper
  }

  /**
   * Mount the strip the way the server-rendered product page hands it
   * over: the payload already carries the answer for its key. `hydrating`
   * is whether the app is still hydrating when the strip's setup runs.
   */
  const mountOverServerPayload = async (hydrating: boolean) => {
    const nuxtApp = useNuxtApp()
    nuxtApp.payload.data[PDP_KEY] = payload()
    const wasHydrating = nuxtApp.isHydrating
    nuxtApp.isHydrating = hydrating
    try {
      return await mountStrip()
    }
    finally {
      nuxtApp.isHydrating = wasHydrating
    }
  }

  beforeEach(() => {
    clearNuxtData()
    // A store with product reviews: a tile shows its rating.
    setTenant()
    api.routes({
      '/api/products/1/recommendations': () => payload(),
      '/api/products/9/recommendations': () => ({ surface: 'pdp', items: [] }),
      '/api/recommendations': () => ({ ...payload(), surface: 'empty_cart' }),
      '/api/analytics/recommendation-event': () => ({ detail: 'ok', impressionId: SHOWING_ID }),
    })
  })

  it('renders the Greek title and one tile per item: name, reason, rating', async () => {
    const wrapper = await mountStrip()

    expect(wrapper.find('h2').text()).toBe('Μπορεί να σου αρέσουν')
    const tiles = wrapper.findAll('article')
    expect(tiles).toHaveLength(2)
    expect(tiles[0]!.find('h3').text()).toBe('Γλάστρα')
    expect(tiles[0]!.find('p').text()).toBe('Ταιριάζει με')
    expect(tiles[0]!.text()).toContain('4,0 · 12')
    expect(tiles[1]!.find('h3').text()).toBe('Χώμα')
    expect(tiles[1]!.find('p').text()).toBe('Ίδια κατηγορία')
  })

  it('strikes the prior price beside the price of a tile with an announced reduction only', async () => {
    const wrapper = await mountStrip()

    const [pot, soil] = wrapper.findAll('article')
    expect(soil!.find('s').text()).toBe(money(80))
    expect(soil!.text()).toContain('Χαμηλότερη τιμή 30 ημερών πριν την έκπτωση')
    expect(soil!.find('.font-bold').text()).toBe(money(62))
    expect(pot!.find('s').exists()).toBe(false)
    expect(pot!.find('.font-bold').text()).toBe(money(POT.finalPrice))
  })

  it('shows a lower wholesale price with the retail price struck through', async () => {
    b2bPrice.mockImplementation(id => (id === 2 ? { finalPrice: '20' } : undefined))

    const wrapper = await mountStrip()

    const pot = wrapper.findAll('article')[0]!
    expect(pot.find('.font-bold').text()).toBe(money(20))
    expect(pot.find('.line-through').text()).toBe(money(POT.finalPrice))
  })

  it('shows the wholesale price, and no reduction, where a promotion takes retail below it', async () => {
    // The soil is announced at 62, from its prior price.
    b2bPrice.mockImplementation(id => (id === 3 ? { finalPrice: '64' } : undefined))

    const wrapper = await mountStrip()

    const soil = wrapper.findAll('article')[1]!
    expect(soil.find('.font-bold').text()).toBe(money(64))
    expect(soil.find('.line-through').exists()).toBe(false)
    expect(soil.find('s').exists()).toBe(false)
  })

  // The phone's 44px rule: the 36px icon-only buy button and the 28px
  // favourite get their hit area from an ::after (the class is the
  // contract: happy-dom lays nothing out).
  it('gives each card\'s small buttons a 44px hit area', async () => {
    const wrapper = await mountStrip()

    const buy = wrapper.findAll('button.add-to-cart')[0]!
    expect(buy.classes()).toEqual(expect.arrayContaining(['relative', 'after:absolute', 'after:-top-2', 'after:-left-2', 'after:right-0', 'after:bottom-0']))
    const favourite = wrapper.findAll('webside-button-product-add-to-favourite-stub')[0]!
    expect(favourite.classes()).toEqual(expect.arrayContaining(['relative', 'after:absolute', 'after:-inset-2']))
  })

  it('names each image and the add-to-cart control after the product', async () => {
    const wrapper = await mountStrip()

    const alts = wrapper.findAll('img-with-fallback-stub').map(img => img.attributes('alt'))
    expect(alts).toEqual(['Γλάστρα', 'Χώμα'])
    const buttons = wrapper.findAll('button.add-to-cart')
    expect(buttons).toHaveLength(2)
    expect(buttons[0]!.attributes('aria-label')).toBe('Στο καλάθι')
  })

  it('draws no add-to-cart button, nor its corner, on a store without a cart', async () => {
    setTenantFeatures({ cart: false })

    const wrapper = await mountStrip()

    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(wrapper.findAll('button.add-to-cart')).toHaveLength(0)
    expect(wrapper.findAll('article div.absolute.right-0.bottom-0')).toHaveLength(0)
  })

  it('asks the engine for nothing on a store without the catalogue', async () => {
    setTenantFeatures({ catalogue: false })

    await mountStrip({ surface: 'pdp', seedId: 1, limit: 4 })

    expect(api.callsTo('/api/products/1/recommendations')).toEqual([])
    expect(api.callsTo('/api/recommendations')).toEqual([])
  })

  it('asks for the surface and the limit, and labels the section itself when the title is hidden', async () => {
    const wrapper = await mountStrip({ surface: 'pdp', seedId: 1, limit: 4, hideTitle: true })

    expect(api.callsTo('/api/products/1/recommendations')).toEqual([
      { url: '/api/products/1/recommendations', options: expect.objectContaining({ query: { surface: 'pdp', limit: 4 } }) },
    ])
    expect(wrapper.find('h2').exists()).toBe(false)
    expect(wrapper.find('section').attributes('aria-label')).toBe('Μπορεί να σου αρέσουν')
    expect(wrapper.find('section').attributes('aria-labelledby')).toBeUndefined()
  })

  it('reports one impression for the whole strip when mounted over the server payload', async () => {
    await mountOverServerPayload(true)

    const calls = events()
    expect(calls).toHaveLength(1)
    expect(calls[0]!.options).toMatchObject({ method: 'POST', keepalive: true })
    expect(calls[0]!.options.body).toEqual({
      surface: 'pdp',
      kind: 'impression',
      seedId: 1,
      items: [
        { productId: 2, strategy: 'curated', position: 0 },
        { productId: 3, strategy: 'category', position: 1 },
      ],
    })
    // The payload answered the key: the strip did not ask again.
    expect(api.callsTo('/api/products/1/recommendations')).toHaveLength(0)
  })

  // `hydrate-on-visible` runs the strip's setup after the app finished
  // hydrating; only `getCachedData: payloadCachedData` still reads the
  // server payload then.
  it('still reads the server payload when set up after hydration (hydrate-on-visible)', async () => {
    const wrapper = await mountOverServerPayload(false)

    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(events()).toHaveLength(1)
    expect(api.callsTo('/api/products/1/recommendations')).toHaveLength(0)
  })

  it('reports a click on a tile with its position, under the showing its impression was recorded as', async () => {
    const wrapper = await mountStrip()
    api.mockClear()

    await wrapper.findAll('article h3')[1]!.trigger('click')
    await flushPromises()

    const calls = events()
    expect(calls).toHaveLength(1)
    expect(calls[0]!.options.body).toMatchObject({ impressionId: SHOWING_ID, kind: 'click' })
    expect(calls[0]!.options.body.items).toEqual([{ productId: 3, strategy: 'category', position: 1 }])
  })

  it('renders nothing and reports nothing when the store has nothing to show', async () => {
    const wrapper = await mountStrip({ surface: 'pdp', seedId: 9 })

    expect(api.callsTo('/api/products/9/recommendations')).toHaveLength(1)
    expect(wrapper.find('section').exists()).toBe(false)
    expect(events()).toHaveLength(0)
  })

  it('reports nothing while it is drawn out of sight, and one impression once it is seen', async () => {
    const wrapper = await mountStrip({ surface: 'cart', seedIds: [4] }, false)
    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(events()).toEqual([])

    await scrollToIt()
    expect(events()).toHaveLength(1)
  })

  it('reports the impression when its own fetch answers after mount (a client-side navigation)', async () => {
    await mountStrip()

    expect(api.callsTo('/api/products/1/recommendations')).toHaveLength(1)
    expect(events()).toHaveLength(1)
    expect(events()[0]!.options.body).toMatchObject({ kind: 'impression', seedId: 1 })
  })

  it('asks the store-wide route without a seed and reports without one (the empty cart)', async () => {
    const wrapper = await mountStrip({ surface: 'empty_cart' })

    expect(api.callsTo('/api/recommendations')).toEqual([
      { url: '/api/recommendations', options: expect.objectContaining({ query: { surface: 'empty_cart' } }) },
    ])
    expect(api.callsTo('/api/products/*')).toHaveLength(0)
    expect(wrapper.find('h2').text()).toBe('Δημοφιλή προϊόντα')
    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(events()).toHaveLength(1)
    expect(events()[0]!.options.body).toEqual({
      surface: 'empty_cart',
      kind: 'impression',
      items: [
        { productId: 2, strategy: 'curated', position: 0 },
        { productId: 3, strategy: 'category', position: 1 },
      ],
    })
  })

  it('asks the store-wide route for the basket, seeded with its sorted product ids, and reports it (the cart)', async () => {
    const wrapper = await mountStrip({ surface: 'cart', seedIds: [9, 4] })

    expect(api.callsTo('/api/recommendations')).toEqual([
      { url: '/api/recommendations', options: expect.objectContaining({ query: { surface: 'cart', seeds: '4,9' } }) },
    ])
    expect(wrapper.find('h2').text()).toBe('Πρόσθεσε στην παραγγελία σου')
    expect(wrapper.findAll('article')).toHaveLength(2)
    expect(events()).toHaveLength(1)
    expect(events()[0]!.options.body).toMatchObject({ surface: 'cart', kind: 'impression' })
  })

  it('asks nothing for an empty basket: Django refuses a cart surface with no seed', async () => {
    const wrapper = await mountStrip({ surface: 'cart', seedIds: [] })

    expect(api.callsTo('/api/recommendations')).toHaveLength(0)
    expect(wrapper.find('section').exists()).toBe(false)
  })
})

/**
 * The default: the store's product cards in a grid. The card is its own
 * component with its own spec; here it is a stub that shows which
 * product it was handed.
 */
describe('default Product/Suggestions', () => {
  const CardStub = {
    props: ['product', 'as'],
    template: '<li class="card"><h3>{{ product.translations.el.name }}</h3></li>',
  }

  const mountGrid = async (props: StripProps = { surface: 'pdp', seedId: 1 }, inSight = true) => {
    const wrapper = await mountSuspended(Suggestions, { props, global: { stubs: { ProductCard: CardStub } }, route: false })
    await flushPromises()
    if (inSight) await scrollToIt()
    return wrapper
  }
  const names = (wrapper: Awaited<ReturnType<typeof mountGrid>>) => wrapper.findAll('ul > li.card h3').map(h3 => h3.text())

  beforeEach(() => {
    clearNuxtData()
    api.routes({
      '/api/products/1/recommendations': () => payload(),
      '/api/products/9/recommendations': () => ({ surface: 'pdp', items: [] }),
      '/api/recommendations': () => ({ ...payload(), surface: 'empty_cart' }),
      '/api/analytics/recommendation-event': () => ({ detail: 'ok', impressionId: SHOWING_ID }),
    })
  })

  it('titles the grid and hands each suggested product to a card, in order', async () => {
    const wrapper = await mountGrid()

    expect(wrapper.find('h2').text()).toBe('Μπορεί να σου αρέσουν')
    expect(wrapper.find('section').attributes('aria-labelledby')).toBe(wrapper.find('h2').attributes('id'))
    expect(names(wrapper)).toEqual(['Γλάστρα', 'Χώμα'])
  })

  it('draws a page band of its own, titled, when asked to', async () => {
    const wrapper = await mountGrid({ surface: 'pdp', seedId: 1, band: true })

    expect(wrapper.findComponent({ name: 'PageSectionBand' }).props('heading')).toBe('Μπορεί να σου αρέσουν')
    expect(names(wrapper)).toEqual(['Γλάστρα', 'Χώμα'])
  })

  it('leaves no band, and reports nothing, when the engine has nothing to show', async () => {
    const wrapper = await mountGrid({ surface: 'pdp', seedId: 9, band: true })

    expect(api.callsTo('/api/products/9/recommendations')).toHaveLength(1)
    expect(wrapper.find('section').exists()).toBe(false)
    expect(events()).toHaveLength(0)
  })

  it('asks for the surface and the limit, and labels the section itself when the title is hidden', async () => {
    const wrapper = await mountGrid({ surface: 'pdp', seedId: 1, limit: 4, hideTitle: true })

    expect(api.callsTo('/api/products/1/recommendations')).toEqual([
      { url: '/api/products/1/recommendations', options: expect.objectContaining({ query: { surface: 'pdp', limit: 4 } }) },
    ])
    expect(wrapper.find('h2').exists()).toBe(false)
    expect(wrapper.find('section').attributes('aria-label')).toBe('Μπορεί να σου αρέσουν')
  })

  it('reports one impression for the grid when set up after hydration over the server payload', async () => {
    const nuxtApp = useNuxtApp()
    nuxtApp.payload.data[PDP_KEY] = payload()
    const wasHydrating = nuxtApp.isHydrating
    nuxtApp.isHydrating = false
    try {
      const wrapper = await mountGrid()

      expect(names(wrapper)).toEqual(['Γλάστρα', 'Χώμα'])
      expect(api.callsTo('/api/products/1/recommendations')).toHaveLength(0)
      expect(events()).toHaveLength(1)
      expect(events()[0]!.options.body).toMatchObject({ kind: 'impression', seedId: 1 })
    }
    finally {
      nuxtApp.isHydrating = wasHydrating
    }
  })

  it('reports a click on a card with its position, under the showing its impression was recorded as', async () => {
    const wrapper = await mountGrid()
    api.mockClear()

    await wrapper.findAll('li.card h3')[1]!.trigger('click')
    await flushPromises()

    expect(events()).toHaveLength(1)
    expect(events()[0]!.options.body).toMatchObject({ impressionId: SHOWING_ID, kind: 'click' })
    expect(events()[0]!.options.body.items).toEqual([{ productId: 3, strategy: 'category', position: 1 }])
  })

  it.each([true, false])('reports nothing while it is drawn out of sight, and one impression once it is seen (a band: %s)', async (band) => {
    const wrapper = await mountGrid({ surface: 'cart', seedIds: [4], band }, false)
    expect(names(wrapper)).toEqual(['Γλάστρα', 'Χώμα'])
    expect(events()).toEqual([])

    await scrollToIt()
    expect(events()).toHaveLength(1)
  })

  it('reports the impression when its own fetch answers after mount (a client-side navigation)', async () => {
    await mountGrid()

    expect(api.callsTo('/api/products/1/recommendations')).toHaveLength(1)
    expect(events()).toHaveLength(1)
    expect(events()[0]!.options.body).toMatchObject({ kind: 'impression', seedId: 1 })
  })

  it('asks the store-wide route without a seed and reports without one (the empty cart)', async () => {
    const wrapper = await mountGrid({ surface: 'empty_cart' })

    expect(api.callsTo('/api/recommendations')).toEqual([
      { url: '/api/recommendations', options: expect.objectContaining({ query: { surface: 'empty_cart' } }) },
    ])
    expect(api.callsTo('/api/products/*')).toHaveLength(0)
    expect(wrapper.find('h2').text()).toBe('Δημοφιλή προϊόντα')
    expect(names(wrapper)).toEqual(['Γλάστρα', 'Χώμα'])
    expect(events()).toHaveLength(1)
    expect(events()[0]!.options.body).not.toHaveProperty('seedId')
    expect(events()[0]!.options.body).toMatchObject({ surface: 'empty_cart', kind: 'impression' })
  })

  it('asks the store-wide route for the basket, seeded with its sorted product ids, and reports it (the cart)', async () => {
    const wrapper = await mountGrid({ surface: 'cart', seedIds: [9, 4] })

    expect(api.callsTo('/api/recommendations')).toEqual([
      { url: '/api/recommendations', options: expect.objectContaining({ query: { surface: 'cart', seeds: '4,9' } }) },
    ])
    expect(wrapper.find('h2').text()).toBe('Πρόσθεσε στην παραγγελία σου')
    expect(names(wrapper)).toEqual(['Γλάστρα', 'Χώμα'])
    expect(events()).toHaveLength(1)
    expect(events()[0]!.options.body).toMatchObject({ surface: 'cart', kind: 'impression' })
  })

  it('asks again when the basket changes, and nothing for an empty one', async () => {
    const wrapper = await mountGrid({ surface: 'cart', seedIds: [4] })

    await wrapper.setProps({ seedIds: [4, 9] })
    await flushPromises()
    expect(api.callsTo('/api/recommendations').map(call => call.options.query.seeds)).toEqual(['4', '4,9'])

    await wrapper.setProps({ seedIds: [] })
    await flushPromises()
    expect(api.callsTo('/api/recommendations')).toHaveLength(2)
  })
})
