import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import type { ProductPromotion } from '~~/shared/openapi/types.gen'
import ProductOffers from '~/components/Product/Offers.vue'
import WebsideProductOffers from '~/components/variants/webside/Product/Offers.vue'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'
import { failWith } from '~~/test/helpers/api'
import { makePricePerUnit } from '~~/test/fixtures/product'
import { makeProductPromotion } from '~~/test/fixtures/promotion'
import { pricesPerUnit } from '~~/test/helpers/pricePerUnit'
import { wholesalePricing } from '~~/test/helpers/wholesale'

/**
 * The product page's offer panel.
 *
 * Django decides WHICH offers touch the product and why; this pins what
 * the component itself owns — the two-tier commercial gate (plan flag
 * AND merchant setting, fail CLOSED, on the request as well as the
 * render) and the split that keeps a store-wide offer from burying the
 * one that is actually about this item.
 */

// Both the settings read (`useApi` → `$fetch`) and the offers request
// land on this one mock, so `registerEndpoint` is unused.
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const { clipboardCopy, toastAdd } = vi.hoisted(() => ({
  clipboardCopy: vi.fn((_text: string) => Promise.resolve(true)),
  toastAdd: vi.fn(),
}))
mockNuxtImport('useCopy', () => () => ({ copy: clipboardCopy, isSupported: ref(true) }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))

const OFFERS_URL = '/api/promotions/product/2'

const b2bPrice = vi.hoisted(() => vi.fn((_id: number): { finalPrice: string } | undefined => undefined))
const registerB2BPrice = vi.hoisted(() => vi.fn())
mockNuxtImport('useB2BPricing', () => () => wholesalePricing(b2bPrice, { register: registerB2BPrice }))

const offer = (overrides: Partial<ProductPromotion> = {}) =>
  makeProductPromotion({ name: 'Προσφορά', trigger: 'AUTOMATIC', code: null, relation: 'ORDER', ...overrides })

describe.each(trees(ProductOffers, WebsideProductOffers))('$tree Product/Offers', ({ tree, C }) => {
  const money = (value: number) => useNuxtApp().$i18n.n(value, 'currency')
  let offers: ProductPromotion[]
  let settings: () => unknown

  const mountPanel = async () => {
    const wrapper = await mountSuspended(C, { props: { productId: 2 }, route: false })
    await flushPromises()
    return wrapper
  }

  beforeEach(() => {
    // Both the store settings and the offers are cached by key on the
    // shared Nuxt app.
    clearNuxtData()
    // Both trees decide from the feature: the plan flag below is on only
    // to show it plays no part.
    setTenant({ promotionsEnabled: true })
    setTenantFeatures({ promotions: true })
    b2bPrice.mockReset()
    offers = []
    settings = () => ({ settings: { PROMOTIONS_ENABLED: 'true' } })
    api.routes({
      '/api/settings/public': () => settings(),
      [OFFERS_URL]: () => offers,
    })
  })

  // The gate used to apply to the render only, so a promotions-off store
  // still fired one request per product view and Django answered 404 to
  // every one — 58 in six hours on webside.gr.
  it('neither asks for nor renders offers when the store lacks the promotions feature', async () => {
    setTenant({ promotionsEnabled: false })
    setTenantFeatures({ promotions: false })
    offers = [offer({ relation: 'PRODUCT' })]

    const wrapper = await mountPanel()

    expect(api.callsTo(OFFERS_URL)).toHaveLength(0)
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('decides from the feature alone: no plan flag or setting can stop the request', async () => {
    setTenant({ promotionsEnabled: false })
    setTenantFeatures({ promotions: true })
    settings = failWith(502)
    offers = [offer({ relation: 'PRODUCT' })]

    const wrapper = await mountPanel()

    expect(api.callsTo(OFFERS_URL)).toHaveLength(1)
    expect(wrapper.find('section').exists()).toBe(true)
  })

  it('no setting can open it either: off in features, on in the settings', async () => {
    setTenantFeatures({ promotions: false })
    offers = [offer({ relation: 'PRODUCT' })]

    await mountPanel()

    expect(api.callsTo(OFFERS_URL)).toHaveLength(0)
  })

  it('asks in the page language, since Django translates the offers', async () => {
    await mountPanel()

    const calls = api.callsTo(OFFERS_URL)
    expect(calls).toHaveLength(1)
    expect(calls[0]!.options.query).toEqual({ languageCode: 'el' })
  })

  it('renders nothing when no offer touches the product', async () => {
    const wrapper = await mountPanel()

    expect(api.callsTo(OFFERS_URL)).toHaveLength(1)
    expect(wrapper.find('section').exists()).toBe(false)
  })

  // The webside card counts every offer; the default counts what it
  // lists open, as the design's "Offers for this product 3" does.
  it.runIf(tree === 'webside')('counts every offer that applies in the heading', async () => {
    offers = [
      offer({ id: 1, relation: 'PRODUCT' }),
      offer({ id: 2, relation: 'CATEGORY' }),
      offer({ id: 3, relation: 'ORDER' }),
    ]

    const wrapper = await mountPanel()

    expect(wrapper.find('section').attributes('aria-label')).toBe('Προσφορές για αυτό το προϊόν')
    expect(wrapper.find('h2').text()).toBe('Προσφορές για αυτό το προϊόν 3')
  })

  it.runIf(tree === 'default')('counts the offers it lists open in the heading', async () => {
    offers = [
      offer({ id: 1, relation: 'PRODUCT' }),
      offer({ id: 2, relation: 'CATEGORY' }),
      offer({ id: 3, relation: 'ORDER' }),
    ]

    const wrapper = await mountPanel()

    expect(wrapper.find('section').attributes('aria-label')).toBe('Προσφορές για αυτό το προϊόν')
    // The count sits beside the heading, so the heading's name stays the card's.
    expect(wrapper.find('h2').text()).toBe('Προσφορές για αυτό το προϊόν')
    expect(wrapper.get('h2 + span').text()).toBe('2')
  })

  it.runIf(tree === 'default')('counts the store-wide offers when they are all it lists', async () => {
    offers = [offer({ id: 2, relation: 'ORDER' }), offer({ id: 3, relation: 'ORDER' })]

    const wrapper = await mountPanel()

    expect(wrapper.get('h2 + span').text()).toBe('2')
  })

  it('renders product-specific offers openly and store-wide ones behind a toggle', async () => {
    offers = [
      offer({ id: 1, relation: 'PRODUCT', name: 'Μόνο για αυτό' }),
      offer({ id: 2, relation: 'ORDER', name: 'Σε όλο το κατάστημα' }),
      offer({ id: 3, relation: 'ORDER', name: 'Και αυτό παντού' }),
    ]

    const wrapper = await mountPanel()

    expect(wrapper.text()).toContain('Μόνο για αυτό')
    expect(wrapper.text()).not.toContain('Και αυτό παντού')

    // The two cards word the toggle differently.
    const label = tree === 'default' ? 'Προσφορές σε όλο το κατάστημα (2)' : '2 προσφορές σε όλο το κατάστημα'
    const toggle = wrapper.findAll('button').find(b => b.text() === label)
    expect(toggle).toBeDefined()
    await toggle!.trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('Σε όλο το κατάστημα')
    expect(wrapper.text()).toContain('Και αυτό παντού')
  })

  it('opens the store-wide list by default when nothing is specific', async () => {
    // With no product-specific offer the panel would otherwise render a
    // header, a count and an empty body.
    offers = [offer({ id: 2, relation: 'ORDER', name: 'Σε όλο το κατάστημα' })]

    const wrapper = await mountPanel()

    expect(wrapper.text()).toContain('Σε όλο το κατάστημα')
  })

  it('shows the coupon code of a code offer and none for an automatic one', async () => {
    offers = [
      offer({ id: 1, relation: 'PRODUCT', trigger: 'CODE', code: 'PICK20' }),
      offer({ id: 2, relation: 'PRODUCT', trigger: 'AUTOMATIC', code: null }),
    ]

    const wrapper = await mountPanel()

    expect(wrapper.findAll('code').map(code => code.text())).toEqual(['PICK20'])
  })

  it('copies a coupon code and confirms it with a toast', async () => {
    offers = [offer({ id: 1, relation: 'PRODUCT', trigger: 'CODE', code: 'PICK20' })]
    const wrapper = await mountPanel()
    // The default names the code it copies; the webside card says "copy code".
    const label = tree === 'default' ? 'Αντιγραφή του PICK20' : useNuxtApp().$i18n.t('promotion.copy_code')

    await wrapper.get(`button[aria-label="${label}"]`).trigger('click')
    await flushPromises()

    expect(clipboardCopy).toHaveBeenCalledWith('PICK20', { reveal: true })
    expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({
      title: useNuxtApp().$i18n.t('promotion.code_copied'),
      description: 'PICK20',
      color: 'success',
    }))
  })

  it('confirms no copy the browser refused', async () => {
    clipboardCopy.mockResolvedValueOnce(false)
    toastAdd.mockClear()
    offers = [offer({ id: 1, relation: 'PRODUCT', trigger: 'CODE', code: 'PICK20' })]
    const wrapper = await mountPanel()

    await wrapper.get('button[aria-label^="Αντιγραφή"]').trigger('click')
    await flushPromises()

    expect(clipboardCopy).toHaveBeenLastCalledWith('PICK20', { reveal: true })
    expect(toastAdd).not.toHaveBeenCalled()
  })

  /**
   * An offer that asks for nothing more is a price reduction (Directive
   * 98/6/EC, art. 6a): its price stands beside the lowest one of the 30 days
   * before it, and both beside their price per unit.
   */
  describe('an offer that is a price of one piece', () => {
    const LABEL = 'Ένα τεμάχιο με την προσφορά'
    const EARLIER = 'Χαμηλότερη τιμή 30 ημερών πριν την έκπτωση'
    /** 25% off by its terms, 6% below the earlier price. */
    const priced = (overrides: Partial<ProductPromotion> = {}) => offer({
      relation: 'PRODUCT',
      trigger: 'CODE',
      code: 'SUMMER',
      benefitValue: 25,
      name: '25% σε όλους τους φορτιστές',
      minQuantity: null,
      standing: 'PRICE',
      price: 9.3,
      priorPrice: 9.92,
      announcedDiscountPercent: 6,
      ...overrides,
    })
    const textOf = async () => (await mountPanel()).get('li').text()

    it('says the price, the earlier one struck and named, and the percent between them', async () => {
      offers = [priced()]

      const row = (await mountPanel()).get('li')

      expect(row.get('strong').text()).toBe(money(9.3))
      expect(row.findAll('s').map(struck => struck.text())).toEqual([money(9.92)])
      expect(row.text()).toContain(LABEL)
      expect(row.text()).toContain(EARLIER)
      expect(row.text()).toContain('-6%')
      // The merchant's own percentage, in the name or of the terms.
      expect(row.text()).not.toContain('25%')
    })

    it('claims the percent for an amount off too', async () => {
      offers = [priced({ trigger: 'AUTOMATIC', code: null, benefitType: 'FIXED_AMOUNT', benefitValue: 5, price: 7.4, priorPrice: 12.4, announcedDiscountPercent: 40 })]

      const text = await textOf()

      expect(text).toContain('-40%')
      expect(text).toContain(money(7.4))
      expect(text).not.toContain(money(5))
    })

    it('says the price alone where no reduction may be announced: no percent, no amount off', async () => {
      offers = [priced({ priorPrice: null, announcedDiscountPercent: null })]

      const row = (await mountPanel()).get('li')

      expect(row.get('strong').text()).toBe(money(9.3))
      expect(row.find('s').exists()).toBe(false)
      expect(row.text()).not.toContain(EARLIER)
      expect(row.text()).not.toContain('%')
    })

    it('says no percent that rounds down to nothing', async () => {
      offers = [priced({ price: 9.9, announcedDiscountPercent: 0 })]

      const text = await textOf()

      expect(text).toContain(money(9.92))
      expect(text).not.toContain('%')
    })

    it('has the price per unit beside both prices, for a pack that says what it holds', async () => {
      offers = [priced({ pricePerUnit: makePricePerUnit(9.3, { priorPrice: 9.92, quantity: 500 }) })]

      const wrapper = await mountPanel()

      expect(pricesPerUnit(wrapper)).toEqual(['18,60 ευρώ ανά λίτρο', 'αντί για 19,84 ευρώ ανά λίτρο'])
    })

    it('strikes no price per unit without an earlier price', async () => {
      offers = [priced({ priorPrice: null, announcedDiscountPercent: null, pricePerUnit: makePricePerUnit(9.3, { quantity: 500 }) })]

      expect(pricesPerUnit(await mountPanel())).toEqual(['18,60 ευρώ ανά λίτρο'])
    })

    it('leaves out the name of an automatic one, since it may claim a reduction', async () => {
      offers = [priced({ trigger: 'AUTOMATIC', code: null, name: '8€ έκπτωση', priorPrice: null, announcedDiscountPercent: null })]

      const text = await textOf()

      expect(text).not.toContain('8€')
      expect(text).toContain(money(9.3))
    })

    // The default row leads with a name, webside's with the claim or the price.
    it.runIf(tree === 'default')('leads with what it is, where an automatic one has no name to say', async () => {
      offers = [priced({ trigger: 'AUTOMATIC', code: null })]

      expect(await textOf()).toContain('Προσφορά στο καλάθι')
    })

    it.each([
      ['a code', { trigger: 'CODE', code: 'SUMMER' }],
      ['an automatic one', { trigger: 'AUTOMATIC', code: null }],
    ] as const)('claims nothing for %s that another offer beats, and says why', async (_name, kind) => {
      offers = [priced({ ...kind, standing: 'OUTDONE', price: null, priorPrice: null, announcedDiscountPercent: null })]

      const row = (await mountPanel()).get('li')

      expect(row.text()).toContain('Μια άλλη προσφορά δίνει το ίδιο ή περισσότερο σε ένα τεμάχιο')
      expect(row.text()).not.toMatch(/\d+\s?%|€/)
    })

    it('claims nothing while the product cannot be bought', async () => {
      offers = [priced({ standing: 'UNAVAILABLE', price: null, priorPrice: null, announcedDiscountPercent: null, maxDiscountAmount: 3 })]

      const text = await textOf()

      expect(text).toContain('SUMMER')
      expect(text).not.toMatch(/\d+\s?%|€/)
    })

    it.each([[1, 'Μία φορά για κάθε πελάτη'], [3, 'Έως 3 φορές για κάθε πελάτη']])('says how often a customer may use it: %i', async (usageLimitPerCustomer, words) => {
      offers = [priced({ usageLimitPerCustomer })]

      expect(await textOf()).toContain(words)
    })

    it('has no price where the offer asks for more, and says its terms as they are', async () => {
      offers = [offer({ relation: 'PRODUCT', benefitValue: 25, minQuantity: 2 })]

      const row = (await mountPanel()).get('li')

      expect(row.find('strong').exists()).toBe(false)
      expect(row.text()).not.toContain(LABEL)
      expect(row.text()).toContain('-25%')
    })

    it('leaves the consumer\'s prices out for a shopper with a wholesale price of the product', async () => {
      b2bPrice.mockImplementation(id => id === 2 ? { finalPrice: '3.00' } : undefined)
      offers = [priced({ pricePerUnit: makePricePerUnit(9.3, { priorPrice: 9.92 }) })]

      const wrapper = await mountPanel()
      const row = wrapper.get('li')

      expect(registerB2BPrice).toHaveBeenCalledWith(2)
      expect(row.find('strong').exists()).toBe(false)
      expect(row.find('s').exists()).toBe(false)
      expect(row.text()).not.toContain('-6%')
      expect(pricesPerUnit(wrapper)).toEqual([])
      expect(row.get('code').text()).toBe('SUMMER')
      // No reduction of the consumer's price is claimed, so the offer's own terms may be said.
      expect(row.text()).toContain('25% σε όλους τους φορτιστές')
    })
  })

  /** A row holds until its `validUntil` (Django), whatever its own `endsAt` says. */
  describe('a row that stops holding while the page is open', () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: new Date('2026-12-27T09:59:00Z') })
    })
    afterEach(() => {
      vi.useRealTimers()
    })
    const ending = () => offer({ id: 1, relation: 'PRODUCT', name: 'Ως τις δέκα', endsAt: '2026-12-27T10:00:00Z', validUntil: '2026-12-27T10:00:00Z' })
    const lasting = () => offer({ id: 2, relation: 'PRODUCT', name: 'Μένει', endsAt: '2099-12-31T00:00:00Z', validUntil: '2099-12-31T00:00:00Z' })

    it('leaves with its offer at that moment, and the others are asked for again', async () => {
      offers = [ending(), lasting()]
      const wrapper = await mountPanel()
      await vi.advanceTimersByTimeAsync(59_999)
      expect(wrapper.findAll('li')).toHaveLength(2)

      offers = [lasting()]
      await vi.advanceTimersByTimeAsync(1)
      await flushPromises()

      expect(wrapper.findAll('li').map(row => row.text())).toEqual([expect.stringContaining('Μένει')])
      expect(api.callsTo(OFFERS_URL)).toHaveLength(2)
    })

    // "10% off everything" is in the page's price and has no row; the code combines with it.
    it('says its new price when another promotion in it ends', async () => {
      const code = (price: number, validUntil: string | null) => offer({
        trigger: 'CODE', code: 'SUMMER', relation: 'PRODUCT', minQuantity: null, standing: 'PRICE', price, endsAt: null, validUntil,
      })
      offers = [code(8.68, '2026-12-27T10:00:00Z')]
      const wrapper = await mountPanel()
      expect(wrapper.get('li strong').text()).toBe(money(8.68))

      offers = [code(9.92, null)]
      await vi.advanceTimersByTimeAsync(60_000)
      await flushPromises()

      expect(wrapper.get('li strong').text()).toBe(money(9.92))
    })

    it('stays gone when the answer still has it', async () => {
      offers = [ending(), lasting()]
      const wrapper = await mountPanel()

      await vi.advanceTimersByTimeAsync(120_000)
      await flushPromises()

      expect(wrapper.findAll('li')).toHaveLength(1)
    })

    it('is not on a page that was kept past it', async () => {
      offers = [{ ...ending(), validUntil: '2026-12-27T09:00:00Z' }]

      const wrapper = await mountPanel()

      expect(wrapper.find('section').exists()).toBe(false)
    })
  })
})
