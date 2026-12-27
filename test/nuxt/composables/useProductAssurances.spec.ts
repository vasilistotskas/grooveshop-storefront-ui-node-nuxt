import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { computed, defineComponent, h, ref, toValue } from 'vue'
import type { MaybeRefOrGetter } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useCartStore } from '~/stores/cart'
import { makeCart, makeFreeShippingProgress } from '~~/test/fixtures/cart'
import { makePublicValues } from '~~/test/fixtures/publicValues'
import { makeRegion, makeShippingPolicyRow } from '~~/test/fixtures/shippingPolicy'
import { setTenant, setTenantFeatures, setTenantPreferences } from '~~/test/helpers/tenant'

/**
 * The purchase assurances under the buy button: three rows, each from data
 * the store already publishes, each hidden when that data is missing, the
 * whole box a store preference. The requests are the ones the footer and the
 * app shell make (`useShippingPolicy`, `useStorePayWays`,
 * `useFreeShippingInfo`), mocked at the composable, and the product's own
 * shipping price (`/api/shipping/product/<id>`), mocked at `useApi`.
 */
const data = vi.hoisted(() => ({
  freeShipping: { minThreshold: 40 as number | null, countryCode: 'GR' as string | null },
  policy: [] as ShippingPolicyRow[],
  payWays: [] as Array<{ key: string, settlement?: string, mainImagePath?: string }>,
  returnWindow: 14 as number | undefined,
  estimate: null as null | { countryCode: string, price: number, currency: string, free: boolean, freeShippingThreshold: number | null, estimatedDelivery: string | null, estimatedDeliveryValidUntil: string | null },
  shippingUrl: '',
  /** What the next `refresh` of the shipping answer brings; the one refetch is counted. */
  refreshed: null as null | { countryCode: string, price: number, currency: string, free: boolean, freeShippingThreshold: number | null, estimatedDelivery: string | null, estimatedDeliveryValidUntil: string | null },
  refreshes: 0,
  published: new Set<string>(),
  requested: 0,
}))

mockNuxtImport('useFreeShippingInfo', () => () => {
  data.requested++
  return Promise.resolve({ data: ref(data.freeShipping) })
})
mockNuxtImport('useShippingPolicy', () => () => {
  data.requested++
  return Promise.resolve({ data: ref(data.policy) })
})
mockNuxtImport('useStorePayWays', () => () => {
  data.requested++
  return Promise.resolve({ data: ref({ results: data.payWays }) })
})
mockNuxtImport('useApi', () => (url: () => string, options: { enabled: MaybeRefOrGetter<boolean> }) => {
  if (toValue(options.enabled) === false) return Promise.resolve({ data: ref(undefined), error: ref() })
  data.requested++
  data.shippingUrl = url()
  const answer = ref({ estimate: data.estimate })
  const refresh = () => {
    data.refreshes++
    answer.value = { estimate: data.refreshed }
    return Promise.resolve()
  }
  return Promise.resolve({ data: answer, error: ref(), refresh })
})
mockNuxtImport('useStoreSettings', () => () => ({ values: computed(() => data.returnWindow === undefined ? null : makePublicValues({ returnWindowDays: data.returnWindow })) }))
mockNuxtImport('useFooterContentPages', () => () => ({ published: computed(() => data.published), links: computed(() => []) }))

type Assurances = Awaited<ReturnType<typeof useProductAssurances>>

async function load() {
  let result!: Assurances
  const Reader = defineComponent({
    async setup() {
      result = await useProductAssurances(7)
      return () => h('div')
    },
  })
  await mountSuspended(Reader, { route: false })
  return result
}

const text = (assurances: Assurances) => assurances.rows.value.map(row => row.text)

/** Django's `ProductShippingEstimate`: no estimated delivery unless a spec names one. */
const estimateOf = (overrides: Partial<NonNullable<typeof data.estimate>>): NonNullable<typeof data.estimate> => ({
  countryCode: 'GR',
  price: 1.99,
  currency: 'EUR',
  free: false,
  freeShippingThreshold: 39.9,
  estimatedDelivery: null,
  estimatedDeliveryValidUntil: null,
  ...overrides,
})

beforeEach(() => {
  setTenant()
  useCartStore().cart = null
  data.freeShipping = { minThreshold: 40, countryCode: 'GR' }
  data.policy = [
    makeShippingPolicyRow({ countryCode: 'GR', deliveryDaysMin: 1, deliveryDaysMax: 3 }),
    makeShippingPolicyRow({ countryCode: 'CY', deliveryDaysMin: 5, deliveryDaysMax: 9 }),
  ]
  data.payWays = [{ key: 'CREDIT_CARD', settlement: 'online' }, { key: 'PAY_ON_DELIVERY', settlement: 'courier_cash' }]
  data.returnWindow = 14
  data.estimate = estimateOf({})
  data.shippingUrl = ''
  data.refreshed = null
  data.refreshes = 0
  data.published = new Set()
  data.requested = 0
  // 12:00 in Athens: the dates below are valid until 14:00 that day.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-14T10:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useProductAssurances', () => {
  it('states delivery, how to pay and the return window', async () => {
    const assurances = await load()

    expect(text(assurances)).toEqual([
      'Παράδοση σε 1–3 εργάσιμες ημέρες από την αποστολή',
      'Ασφαλής πληρωμή',
      'Επιστροφή εντός 14 ημερών',
    ])
  })

  // The delivery row of today, untouched, while Django states no date.
  it('draws no estimated date while Django has none', async () => {
    const delivery = (await load()).rows.value[0]!

    expect(delivery.estimate).toBeUndefined()
    expect(delivery.text).toBe('Παράδοση σε 1–3 εργάσιμες ημέρες από την αποστολή')
  })

  // 2026-12-17 is a Thursday.
  it('words Django\'s estimated date as an estimate, weekday and day/month, under the delivery days', async () => {
    data.estimate = estimateOf({ estimatedDelivery: '2026-12-17', estimatedDeliveryValidUntil: '2026-12-14T14:00:00+02:00' })

    const delivery = (await load()).rows.value[0]!

    expect(delivery).toMatchObject({
      text: 'Παράδοση σε 1–3 εργάσιμες ημέρες από την αποστολή',
      estimate: 'Εκτιμώμενη παράδοση έως Πέμ 17/12',
      note: 'Μεταφορικά από 1,99\u00A0€ · δωρεάν άνω των 39,90\u00A0€',
    })
  })

  it('words the estimated date in the page\'s language', async () => {
    setTenant({ availableLocales: ['el', 'en'] })
    data.estimate = estimateOf({ estimatedDelivery: '2026-12-17', estimatedDeliveryValidUntil: '2026-12-14T14:00:00+02:00' })
    const i18n = useNuxtApp().$i18n
    await i18n.setLocale('en')
    try {
      expect((await load()).rows.value[0]!.estimate).toBe('Estimated delivery by Thu 17/12')
    }
    finally {
      await i18n.setLocale('el')
    }
  })

  // Most stores enter no delivery days, yet Django can still date the rate.
  it('makes the estimate the row itself when no delivery days are entered, with the shipping line under it', async () => {
    data.policy = [makeShippingPolicyRow({ countryCode: 'GR', deliveryDaysMin: null, deliveryDaysMax: null })]
    data.estimate = estimateOf({ estimatedDelivery: '2026-12-17', estimatedDeliveryValidUntil: '2026-12-14T14:00:00+02:00' })

    const delivery = (await load()).rows.value[0]!

    expect(delivery).toEqual({
      kind: 'delivery',
      icon: 'i-lucide-truck',
      text: 'Εκτιμώμενη παράδοση έως Πέμ 17/12',
      estimate: undefined,
      note: 'Μεταφορικά από 1,99\u00A0€ · δωρεάν άνω των 39,90\u00A0€',
      room: { standing: 'Μεταφορικά από 1,99\u00A0€ · δωρεάν άνω των 39,90\u00A0€', cart: 'Σου λείπουν 39,90\u00A0€ για δωρεάν μεταφορικά' },
    })
  })

  // Django: "a copy of the answer is shown only before estimatedDeliveryValidUntil".
  describe('an estimated date past its validity', () => {
    const valid = (validUntil: string | null, date = '2026-12-17') =>
      estimateOf({ estimatedDelivery: date, estimatedDeliveryValidUntil: validUntil })
    const estimateText = (assurances: Assurances) => assurances.rows.value[0]!.estimate

    // The expiry is a timer; the other specs leave timers real (a locale switch waits on one).
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
      vi.setSystemTime(new Date('2026-12-14T10:00:00Z'))
    })

    it('shows a date that is still valid, and asks nothing more', async () => {
      data.estimate = valid('2026-12-14T14:00:00+02:00')

      const assurances = await load()
      await vi.advanceTimersByTimeAsync(60_000)

      expect(estimateText(assurances)).toBe('Εκτιμώμενη παράδοση έως Πέμ 17/12')
      expect(data.refreshes).toBe(0)
    })

    it('hides it once the clock passes its validity after mount, and asks Django twice at most', async () => {
      data.estimate = valid('2026-12-14T14:00:00+02:00')
      // Should both refetches still bring a date past its validity, it stays hidden and is not asked for again.
      data.refreshed = valid('2026-12-14T14:00:00+02:00')
      const assurances = await load()

      // 13:59 in Athens: still valid.
      await vi.advanceTimersByTimeAsync(2 * 60 * 60_000 - 60_000)
      expect(estimateText(assurances)).toBe('Εκτιμώμενη παράδοση έως Πέμ 17/12')
      expect(data.refreshes).toBe(0)

      // 14:00 exactly: valid until is no longer in the future.
      await vi.advanceTimersByTimeAsync(60_000)
      expect(estimateText(assurances)).toBeUndefined()
      expect(data.refreshes).toBe(1)

      // One more request after the pause, then nothing while the clock goes on.
      await vi.advanceTimersByTimeAsync(9_999)
      expect(data.refreshes).toBe(1)
      await vi.advanceTimersByTimeAsync(1)
      expect(data.refreshes).toBe(2)
      await vi.advanceTimersByTimeAsync(10 * 60_000)
      expect(data.refreshes).toBe(2)
      expect(estimateText(assurances)).toBeUndefined()
    })

    // A clock ahead of the server's asks before Django's cutoff and gets the old date once more.
    it('shows the new date the second request brings to a clock that runs fast', async () => {
      data.estimate = valid('2026-12-14T14:00:00+02:00')
      data.refreshed = valid('2026-12-14T14:00:00+02:00')
      const assurances = await load()

      await vi.advanceTimersByTimeAsync(2 * 60 * 60_000)
      expect(data.refreshes).toBe(1)
      data.refreshed = valid('2026-12-15T14:00:00+02:00', '2026-12-18')
      await vi.advanceTimersByTimeAsync(10_000)

      expect(data.refreshes).toBe(2)
      expect(estimateText(assurances)).toBe('Εκτιμώμενη παράδοση έως Παρ 18/12')
    })

    // A clock that ticks would hide it up to a tick late: the date turns at its second.
    it('hides it at the very second its validity ends', async () => {
      data.estimate = valid('2026-12-14T14:00:30+02:00')
      data.refreshed = valid('2026-12-15T14:00:00+02:00', '2026-12-18')
      const assurances = await load()

      await vi.advanceTimersByTimeAsync(2 * 60 * 60_000 + 29_999)
      expect(estimateText(assurances)).toBe('Εκτιμώμενη παράδοση έως Πέμ 17/12')
      expect(data.refreshes).toBe(0)

      await vi.advanceTimersByTimeAsync(1)
      expect(data.refreshes).toBe(1)
      expect(estimateText(assurances)).toBe('Εκτιμώμενη παράδοση έως Παρ 18/12')

      // A fresh date ends it: no second request follows.
      await vi.advanceTimersByTimeAsync(60_000)
      expect(data.refreshes).toBe(1)
    })

    // 30 days is past setTimeout's limit (about 24.8 days), which would fire at once.
    it('keeps a date valid for longer than one timer can wait until its end', async () => {
      data.estimate = valid('2027-01-13T12:00:00+02:00')
      const assurances = await load()

      await vi.advanceTimersByTimeAsync(30 * 24 * 60 * 60_000 - 1)
      expect(estimateText(assurances)).toBe('Εκτιμώμενη παράδοση έως Πέμ 17/12')
      expect(data.refreshes).toBe(0)

      await vi.advanceTimersByTimeAsync(1)
      expect(estimateText(assurances)).toBeUndefined()
      expect(data.refreshes).toBe(1)
    })

    it('shows the refetched date when the fresh answer is valid', async () => {
      data.estimate = valid('2026-12-14T14:00:00+02:00')
      data.refreshed = valid('2026-12-15T14:00:00+02:00', '2026-12-18')
      const assurances = await load()

      await vi.advanceTimersByTimeAsync(2 * 60 * 60_000)

      expect(data.refreshes).toBe(1)
      expect(estimateText(assurances)).toBe('Εκτιμώμενη παράδοση έως Παρ 18/12')
    })

    it('shows a date that states no validity', async () => {
      data.estimate = valid(null)
      const assurances = await load()

      await vi.advanceTimersByTimeAsync(24 * 60 * 60_000)

      expect(estimateText(assurances)).toBe('Εκτιμώμενη παράδοση έως Πέμ 17/12')
      expect(data.refreshes).toBe(0)
    })

    it('judges nothing before the page has mounted: the first render keeps the line', async () => {
      // Already past at mount time (a cached page served after the cutoff): the
      // server-rendered line is what hydration must agree with.
      data.estimate = valid('2026-12-14T10:00:00+02:00')
      let atSetup: string | undefined
      const Reader = defineComponent({
        async setup() {
          const assurances = await useProductAssurances(7)
          atSetup = assurances.rows.value[0]!.estimate
          return () => h('div')
        },
      })
      await mountSuspended(Reader, { route: false })

      expect(atSetup).toBe('Εκτιμώμενη παράδοση έως Πέμ 17/12')
    })
  })

  it('keeps the estimate beside the cart\'s own distance', async () => {
    useCartStore().cart = makeCart({ freeShippingProgress: makeFreeShippingProgress() })
    data.estimate = estimateOf({ estimatedDelivery: '2026-12-17', estimatedDeliveryValidUntil: '2026-12-14T14:00:00+02:00' })

    const delivery = (await load()).rows.value[0]!

    expect(delivery.estimate).toBe('Εκτιμώμενη παράδοση έως Πέμ 17/12')
    expect(delivery.note).toBe('Σου λείπουν 30,01\u00A0€ για δωρεάν μεταφορικά')
  })

  it('marks the payment row with the store\'s active pay ways, each once, by name', async () => {
    data.payWays = [
      { key: 'CREDIT_CARD', settlement: 'online', mainImagePath: '/media/uploads/pay_way/card.svg' },
      { key: 'CREDIT_CARD', settlement: 'online' },
      { key: 'PAY_ON_DELIVERY', settlement: 'courier_cash' },
      { key: 'BANK_TRANSFER', settlement: 'offline_transfer' },
      { key: 'BOX_NOW_PAY_ON_THE_GO', settlement: 'carrier_terminal' },
    ]

    const payment = (await load()).rows.value[1]!

    expect(payment.text).toBe('Ασφαλής πληρωμή')
    expect(payment.marks).toEqual([
      { key: 'CREDIT_CARD', name: 'Πληρωμή με Κάρτα', image: '/media/uploads/pay_way/card.svg', icon: 'i-lucide-credit-card' },
      { key: 'PAY_ON_DELIVERY', name: 'Αντικαταβολή', image: null, icon: 'i-lucide-banknote' },
      { key: 'BANK_TRANSFER', name: 'Τραπεζική Κατάθεση', image: null, icon: 'i-lucide-landmark' },
      { key: 'BOX_NOW_PAY_ON_THE_GO', name: 'BOX NOW PAY ON THE GO!', image: null, icon: 'i-lucide-package' },
    ])
  })

  it('reads the delivery days of the country the store ships to first, with what shipping this product costs under them', async () => {
    const assurances = await load()

    const delivery = assurances.rows.value[0]!
    expect(delivery.kind).toBe('delivery')
    expect(delivery.note).toBe('Μεταφορικά από 1,99\u00A0€ · δωρεάν άνω των 39,90\u00A0€')
    expect(assurances.coversFreeShipping.value).toBe(true)
    expect(data.shippingUrl).toBe('/api/shipping/product/7')
  })

  // A product no carrier that takes it ships free above a threshold.
  it('states the price alone when no carrier that takes the product ever ships it free', async () => {
    data.estimate = estimateOf({ price: 2.99, freeShippingThreshold: null })

    const assurances = await load()

    expect(assurances.rows.value[0]!.note).toBe('Μεταφορικά από 2,99\u00A0€')
    expect(assurances.coversFreeShipping.value).toBe(true)
  })

  // The amounts are Django's money: they carry their own currency.
  it('states the amounts in the currency Django priced them in', async () => {
    data.estimate = estimateOf({ countryCode: 'GB', price: 4.5, currency: 'GBP', freeShippingThreshold: 60 })

    const assurances = await load()

    expect(assurances.rows.value[0]!.note).toBe('Μεταφορικά από 4,50\u00A0£ · δωρεάν άνω των 60,00\u00A0£')
  })

  it('says the product ships free when it does on its own', async () => {
    data.estimate = estimateOf({ price: 0, free: true })

    const assurances = await load()

    expect(assurances.rows.value[0]!.note).toBe('Δωρεάν μεταφορικά')
    expect(assurances.coversFreeShipping.value).toBe(true)
  })

  it('says nothing of shipping when Django has no price for the product', async () => {
    data.estimate = null

    const assurances = await load()

    expect(assurances.rows.value[0]!.kind).toBe('delivery')
    expect(assurances.rows.value[0]!.note).toBeUndefined()
    expect(assurances.coversFreeShipping.value).toBe(false)
  })

  it('words the note in the page\'s language', async () => {
    setTenant({ availableLocales: ['el', 'en'] })
    const i18n = useNuxtApp().$i18n
    await i18n.setLocale('en')
    try {
      expect((await load()).rows.value[0]!.note).toBe('Shipping from €1.99 · free over €39.90')
    }
    finally {
      await i18n.setLocale('el')
    }
  })

  // The page is cached and the cart arrives in the browser: the line stays,
  // and says the more useful thing.
  it.each([
    ['an amount to go', makeFreeShippingProgress({ remainingAmount: 12 }), 'Σου λείπουν 12,00\u00A0€ για δωρεάν μεταφορικά'],
    ['one item to go', makeFreeShippingProgress({ source: 'promotion', remainingAmount: null, remainingQuantity: 1 }), 'Σου λείπει 1 τεμάχιο για δωρεάν μεταφορικά'],
    ['items to go', makeFreeShippingProgress({ source: 'promotion', remainingAmount: null, remainingQuantity: 3 }), 'Σου λείπουν 3 τεμάχια για δωρεάν μεταφορικά'],
    ['free shipping', makeFreeShippingProgress({ free: true, remainingAmount: null }), 'Τα μεταφορικά σου είναι δωρεάν'],
  ])('changes only the words of the line when the cart that arrives has %s', async (_what, freeShippingProgress, words) => {
    const assurances = await load()
    const before = assurances.rows.value[0]!
    expect(before.note).toBe('Μεταφορικά από 1,99\u00A0€ · δωρεάν άνω των 39,90\u00A0€')

    useCartStore().cart = makeCart({ freeShippingProgress })

    expect(assurances.rows.value[0]).toEqual({ ...before, note: words })
    expect(before.room).toEqual({ standing: before.note, cart: 'Σου λείπουν 39,90\u00A0€ για δωρεάν μεταφορικά' })
    expect(assurances.coversFreeShipping.value).toBe(true)
  })

  it('says the same to an empty cart as to no cart', async () => {
    useCartStore().cart = makeCart({ items: [], freeShippingProgress: makeFreeShippingProgress({ remainingAmount: 50, progress: 0 }) })

    expect((await load()).rows.value[0]!.note).toBe('Μεταφορικά από 1,99\u00A0€ · δωρεάν άνω των 39,90\u00A0€')
  })

  it('goes on saying a product ships free by itself, whatever the cart is short of', async () => {
    data.estimate = estimateOf({ price: 0, free: true })
    useCartStore().cart = makeCart({ freeShippingProgress: makeFreeShippingProgress() })

    const delivery = (await load()).rows.value[0]!

    expect(delivery.note).toBe('Δωρεάν μεταφορικά')
    expect(delivery.room).toBeUndefined()
  })

  it('keeps the product\'s shipping for a cart with no route to free shipping', async () => {
    useCartStore().cart = makeCart({ freeShippingProgress: null })

    const assurances = await load()

    expect(assurances.rows.value[0]!.note).toBeDefined()
    expect(assurances.coversFreeShipping.value).toBe(true)
  })

  it('says one number when the shortest and longest delivery are the same', async () => {
    data.policy = [makeShippingPolicyRow({ countryCode: 'GR', deliveryDaysMin: 2, deliveryDaysMax: 2 })]

    expect(text(await load())[0]).toBe('Παράδοση σε 2 εργάσιμες ημέρες από την αποστολή')
  })

  // A store that delivers home only to some regions (Django's region zones):
  // the days hold there alone, so the row says where. A country-wide rate
  // beside them is what the promise rests on, and it names no region.
  it('names the regions a delivery promise holds in when the country is served only there', async () => {
    const { $i18n } = useNuxtApp()
    const attica = makeRegion()
    const crete = makeRegion({ alpha: 'GR-M', sortOrder: 2, translations: { el: { name: 'Κρήτη' }, en: { name: 'Crete' } } })
    data.policy = [
      makeShippingPolicyRow({ deliveryDaysMin: 1, deliveryDaysMax: 2, regionCodes: [attica.alpha], regions: [attica] }),
      makeShippingPolicyRow({ deliveryDaysMin: 2, deliveryDaysMax: 3, regionCodes: [crete.alpha], regions: [crete] }),
    ]

    expect(text(await load())[0]).toBe($i18n.t('product_assurances.delivery_range_in', {
      min: 1,
      max: 3,
      regions: new Intl.ListFormat($i18n.locale.value, { type: 'conjunction' }).format(['Αττική', 'Κρήτη']),
    }))

    data.policy = [...data.policy, makeShippingPolicyRow({ kind: 'pickup_point', deliveryDaysMin: 2, deliveryDaysMax: 2 })]

    expect(text(await load())[0]).toBe('Παράδοση σε 2 εργάσιμες ημέρες από την αποστολή')
  })

  // Most stores enter no delivery days: the row then states the price alone.
  it('states what shipping costs as the row itself when no delivery days are entered', async () => {
    data.policy = [makeShippingPolicyRow({ countryCode: 'GR', deliveryDaysMin: null, deliveryDaysMax: null })]

    const assurances = await load()

    const delivery = assurances.rows.value[0]!
    expect(delivery.kind).toBe('delivery')
    expect(delivery.text).toBe('Μεταφορικά από 1,99\u00A0€ · δωρεάν άνω των 39,90\u00A0€')
    expect(delivery.note).toBeUndefined()
    expect(assurances.coversFreeShipping.value).toBe(true)
  })

  it('hides the delivery row, and does not claim the free-shipping line, with neither delivery days nor a price', async () => {
    data.policy = [makeShippingPolicyRow({ countryCode: 'GR', deliveryDaysMin: null, deliveryDaysMax: null })]
    data.estimate = null

    const assurances = await load()

    expect(assurances.rows.value.map(row => row.kind)).toEqual(['payment', 'returns'])
    expect(assurances.coversFreeShipping.value).toBe(false)
  })

  it('keeps the row that states shipping alone once the cart has a route to free shipping', async () => {
    data.policy = [makeShippingPolicyRow({ countryCode: 'GR', deliveryDaysMin: null, deliveryDaysMax: null })]
    useCartStore().cart = makeCart({ freeShippingProgress: makeFreeShippingProgress() })

    const assurances = await load()

    expect(assurances.rows.value.map(row => row.kind)).toEqual(['delivery', 'payment', 'returns'])
    expect(assurances.rows.value[0]!.text).toBe('Σου λείπουν 30,01\u00A0€ για δωρεάν μεταφορικά')
    expect(assurances.coversFreeShipping.value).toBe(true)
  })

  it('hides the payment row when no pay way is active', async () => {
    data.payWays = []

    expect((await load()).rows.value.map(row => row.kind)).toEqual(['delivery', 'returns'])
  })

  it.each([undefined, 0])('hides the returns row when the window is %j', async (days) => {
    data.returnWindow = days

    expect((await load()).rows.value.map(row => row.kind)).toEqual(['delivery', 'payment'])
  })

  it('says a one-day return window in the singular', async () => {
    data.returnWindow = 1

    expect(text(await load())[2]).toBe('Επιστροφή εντός 1 ημέρας')
  })

  it('links the return window to the return policy once the store has published it', async () => {
    expect((await load()).rows.value[2]!.to).toBeUndefined()

    data.published = new Set(['return-policy'])

    expect((await load()).rows.value[2]!.to).toBe(useLocalePath()('return-policy'))
  })

  it('shows nothing, and asks for nothing, when the store turned the box off', async () => {
    setTenantPreferences({ productAssurances: false })

    const assurances = await load()

    expect(assurances.rows.value).toEqual([])
    expect(data.requested).toBe(0)
  })

  it('shows nothing, and asks for nothing, for a store without a cart', async () => {
    setTenantFeatures({ cart: false })

    const assurances = await load()

    expect(assurances.rows.value).toEqual([])
    expect(data.requested).toBe(0)
  })
})
