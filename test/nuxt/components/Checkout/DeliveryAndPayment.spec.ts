import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import DeliveryAndPayment from '~/components/Checkout/DeliveryAndPayment.vue'
import { failWith } from '~~/test/helpers/api'
import { makePayWay } from '~~/test/fixtures/payWay'
import { makeRegion, makeShippingPolicyRow } from '~~/test/fixtures/shippingPolicy'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

/** The no-break space between a weight and its unit. */
const NBSP = String.fromCharCode(160)
const attica = makeRegion()
const inAttica = { regionCodes: [attica.alpha], regions: [attica] }
const crete = makeRegion({ alpha: 'GR-M', sortOrder: 3, translations: { el: { name: 'Κρήτη' }, en: { name: 'Crete' } } })
const exceptCrete = { excludedRegionCodes: [crete.alpha], excludedRegions: [crete] }
const PAY_WAYS = [makePayWay({ key: 'CREDIT_CARD' }), makePayWay({ key: 'PAY_ON_DELIVERY' })]
const PAID = 'Τρόποι πληρωμής: Πληρωμή με Κάρτα, Αντικαταβολή.'

/** The lines the page says, with the store's shipping policy answering `policy`. */
async function lines(policy: ShippingPolicyRow[] | ReturnType<typeof failWith>) {
  api.routes({
    '/api/pay-way': () => ({ results: PAY_WAYS }),
    '/api/shipping/policy': typeof policy === 'function' ? policy : () => policy,
  })
  const wrapper = await mountSuspended(DeliveryAndPayment, { route: false })
  await flushPromises()
  return wrapper.findAll('p').map(line => line.text())
}

describe('Checkout/DeliveryAndPayment', () => {
  beforeEach(() => {
    setTenant({ availableLocales: ['el', 'en'] })
    setTenantFeatures({ cart: true, giftCards: false })
    clearNuxtData(['shipping-policy', 'footer-pay-ways'])
  })

  it.each<[string, ShippingPolicyRow[], string]>([
    ['one country without a limit', [makeShippingPolicyRow()], 'Χώρες παράδοσης: Ελλάδα.'],
    [
      'two countries, one served at pickup points up to a weight',
      [makeShippingPolicyRow(), makeShippingPolicyRow({ countryCode: 'CY', kind: 'pickup_point', maxWeightGrams: 4000 })],
      `Χώρες παράδοσης: Ελλάδα και Κύπρος. Κύπρος: μόνο σε σημείο παραλαβής, έως 4${NBSP}kg.`,
    ],
    [
      'home delivery in some regions only',
      [makeShippingPolicyRow(inAttica)],
      'Χώρες παράδοσης: Ελλάδα. Ελλάδα: μόνο σε ορισμένες περιοχές (Αττική).',
    ],
    [
      'some regions at home and pickup points elsewhere',
      [makeShippingPolicyRow(inAttica), makeShippingPolicyRow({ kind: 'pickup_point' })],
      'Χώρες παράδοσης: Ελλάδα. Ελλάδα: παράδοση στη διεύθυνση μόνο σε ορισμένες περιοχές (Αττική), αλλού σε σημείο παραλαβής.',
    ],
    [
      'a different weight limit at home and at pickup points',
      [makeShippingPolicyRow({ maxWeightGrams: 2000 }), makeShippingPolicyRow({ kind: 'pickup_point', maxWeightGrams: 20000 })],
      `Χώρες παράδοσης: Ελλάδα. Ελλάδα: στη διεύθυνση έως 2${NBSP}kg, σε σημείο παραλαβής έως 20${NBSP}kg.`,
    ],
    [
      'a weight limit at home where pickup points have none',
      [makeShippingPolicyRow({ maxWeightGrams: 2000 }), makeShippingPolicyRow({ kind: 'pickup_point' })],
      `Χώρες παράδοσης: Ελλάδα. Ελλάδα: στη διεύθυνση έως 2${NBSP}kg.`,
    ],
    [
      'a region home delivery does not reach',
      [makeShippingPolicyRow(exceptCrete)],
      'Χώρες παράδοσης: Ελλάδα. Ελλάδα: εκτός από ορισμένες περιοχές (Κρήτη).',
    ],
    [
      'a region only pickup points reach',
      [makeShippingPolicyRow(exceptCrete), makeShippingPolicyRow({ kind: 'pickup_point' })],
      'Χώρες παράδοσης: Ελλάδα. Ελλάδα: παράδοση στη διεύθυνση εκτός από ορισμένες περιοχές (Κρήτη), όπου μόνο σε σημείο παραλαβής.',
    ],
    [
      'a region that carries less',
      [makeShippingPolicyRow({ maxWeightGrams: 20000 }), makeShippingPolicyRow({ maxWeightGrams: 2000, regionCodes: [crete.alpha], regions: [crete] })],
      `Χώρες παράδοσης: Ελλάδα. Ελλάδα: έως 20${NBSP}kg, στη διεύθυνση σε ορισμένες περιοχές (Κρήτη) έως 2${NBSP}kg.`,
    ],
  ])('says %s, and how it takes payment', async (_case, policy, delivery) => {
    expect(await lines(policy)).toEqual([delivery, PAID])
  })

  it('says it in English on the English page', async () => {
    const { locale } = useNuxtApp().$i18n
    locale.value = 'en'
    onTestFinished(() => {
      locale.value = 'el'
    })
    const policy = [makeShippingPolicyRow(), makeShippingPolicyRow({ countryCode: 'CY', kind: 'pickup_point', maxWeightGrams: 500 })]

    expect((await lines(policy))[0]).toBe(`We deliver to: Greece and Cyprus. Cyprus: pickup points only, up to 0.5${NBSP}kg.`)
  })

  // Webside's policy on 24 December 2026: cash is taken for no delivery to
  // Cyprus, so naming it for the whole store promised it there (art. 8(3)).
  it('names the ways some delivery takes, and each country that takes fewer', async () => {
    api.routes({
      '/api/pay-way': () => ({ results: (['PAY_ON_DELIVERY', 'BOX_NOW_PAY_ON_THE_GO', 'CREDIT_CARD', 'BANK_TRANSFER'] as const).map(key => makePayWay({ key })) }),
      '/api/shipping/policy': () => [
        makeShippingPolicyRow({ kind: 'pickup_point', providerCode: 'boxnow', payWayKeys: ['BOX_NOW_PAY_ON_THE_GO', 'CREDIT_CARD'] }),
        makeShippingPolicyRow({ payWayKeys: ['PAY_ON_DELIVERY', 'CREDIT_CARD'] }),
        makeShippingPolicyRow({ countryCode: 'CY', kind: 'pickup_point', providerCode: 'boxnow', maxWeightGrams: 4000, payWayKeys: ['CREDIT_CARD'] }),
      ],
    })
    const wrapper = await mountSuspended(DeliveryAndPayment, { route: false })
    await flushPromises()
    const { t } = useNuxtApp().$i18n
    const ways = ['PAY_ON_DELIVERY', 'BOX_NOW_PAY_ON_THE_GO', 'CREDIT_CARD'].map(key => t(`payment_methods.${key}`)).join(', ')

    expect(wrapper.findAll('p')[1]!.text()).toBe(`Τρόποι πληρωμής: ${ways}. Κύπρος: μόνο Πληρωμή με Κάρτα.`)
  })

  it('names the gift card of a store that sells them', async () => {
    setTenantFeatures({ giftCards: true })

    expect((await lines([makeShippingPolicyRow()]))[1]).toBe('Τρόποι πληρωμής: Πληρωμή με Κάρτα, Αντικαταβολή, Δωροκάρτα.')
  })

  it('still says how it takes payment when the shipping policy cannot be read', async () => {
    expect(await lines(failWith(502))).toEqual(['Οι επιλογές παράδοσης εμφανίζονται κατά την ολοκλήρωση της παραγγελίας.', PAID])
  })

  it('still says where it delivers when the pay ways cannot be read', async () => {
    api.routes({ '/api/pay-way': failWith(502), '/api/shipping/policy': () => [makeShippingPolicyRow()] })
    const wrapper = await mountSuspended(DeliveryAndPayment, { route: false })
    await flushPromises()

    expect(wrapper.findAll('p').map(line => line.text())).toEqual([
      'Χώρες παράδοσης: Ελλάδα.',
      'Οι τρόποι πληρωμής εμφανίζονται κατά την ολοκλήρωση της παραγγελίας.',
    ])
  })

  it('says nothing about delivery for a store that ships nowhere yet', async () => {
    expect(await lines([])).toEqual([PAID])
  })

  it('says nothing on a store that takes no orders', async () => {
    setTenantFeatures({ cart: false })

    expect(await lines([makeShippingPolicyRow()])).toEqual([])
  })
})
