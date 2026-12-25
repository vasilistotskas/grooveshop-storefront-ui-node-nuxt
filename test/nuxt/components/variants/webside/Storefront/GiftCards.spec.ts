import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import WebsideGiftCards from '~/components/variants/webside/Storefront/GiftCards.vue'
import type { PublicValues } from '~~/shared/openapi/types.gen'
import { makeContentPage } from '~~/test/fixtures/contentPage'
import { makePayWay } from '~~/test/fixtures/payWay'
import { makePublicValues } from '~~/test/fixtures/publicValues'
import { failWith } from '~~/test/helpers/api'
import { setTenant } from '~~/test/helpers/tenant'
import { fillBeforeHydration } from '~~/test/helpers/hydration'

/**
 * Webside's gift-card page offers a card payment through each provider
 * whose pay way settles online and is active; the choice appears once
 * there are two. One `createApiMock` answers `$api` (the pay-way list,
 * the purchase) and `$fetch` (the settings behind the amount bounds).
 * The purchase itself is `useGiftCardPurchase`, the default page's too.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

// Stripe's script is a network load; the card element is not under test.
mockNuxtImport('useScriptStripe', () => () => ({ onLoaded: () => {} }))

const VIVA = makePayWay({ id: 1, providerCode: 'viva_wallet', settlement: 'online' })

/** The legal texts a card is bought under, each with its version (`useCheckoutLegalTexts`). */
const VERSIONS = [{ slug: 'terms', contentHash: 'a'.repeat(64) }, { slug: 'privacy', contentHash: 'b'.repeat(64) }]
const legalPages = Object.fromEntries(VERSIONS.map(({ slug, contentHash }) =>
  [`/api/content-pages/${slug}`, { page: makeContentPage({ slug, contentHashes: { el: contentHash } }) }]))
const CHANGED = failWith(409, { detail: 'x', code: 'legal_document_changed', error: { type: 'invalid_order_data', documents: ['terms'] } })
const NOTICE = 'Με την αγορά της δωροκάρτας αποδέχεστε τους Όρους χρήσης.'

async function mountWith(payWays: ReturnType<typeof makePayWay>[], values?: Partial<PublicValues>) {
  api.routes({
    '/api/settings/public': () => ({ settings: {}, values: values && makePublicValues(values) }),
    '/api/pay-way': { count: payWays.length, results: payWays },
    ...legalPages,
    '/api/giftcard/purchase': {
      purchaseUuid: 'a1b2c3d4-0000-4000-8000-000000000001',
      provider: 'viva_wallet',
      amount: 50,
      currency: 'EUR',
    },
  })
  const wrapper = await mountSuspended(WebsideGiftCards, { route: false })
  await flushPromises()
  return wrapper
}

// The provider choice is the page's only radio group.
const providerRadios = (wrapper: VueWrapper) => wrapper.findAll('[role="radio"]')

async function purchase(wrapper: VueWrapper) {
  const [buyer, recipient] = wrapper.findAll('input[type="email"]')
  await buyer!.setValue('buyer@example.com')
  await recipient!.setValue('eleni@example.com')
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  return api.callsTo('/api/giftcard/purchase').at(-1)?.options.body as Record<string, unknown> | undefined
}

describe('webside gift cards: payment providers', () => {
  beforeEach(() => {
    clearNuxtData('gift-cards:pay-ways')
    setTenant({ stripePublishableKey: 'pk_test_123' })
  })

  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    api.routes({ '/api/settings/public': { settings: {} }, '/api/pay-way': { count: 0, results: [] } })
    const values = { buyerEmail: 'buyer@example.com', recipientEmail: 'eleni@example.com', senderName: 'Maria' }

    expect(await fillBeforeHydration(WebsideGiftCards, values)).toEqual(values)
  })

  it('offers each provider whose pay way settles online', async () => {
    const stripe = makePayWay({ id: 2, providerCode: 'stripe', settlement: 'online' })

    expect(providerRadios(await mountWith([VIVA, stripe]))).toHaveLength(2)
  })

  it('pays through the one provider left when the other does not settle online', async () => {
    const stripe = makePayWay({ id: 2, providerCode: 'stripe', settlement: 'offline_transfer' })
    const wrapper = await mountWith([VIVA, stripe])

    // No choice to make: Stripe is not offered...
    expect(providerRadios(wrapper)).toHaveLength(0)
    // ...and the purchase still goes through Viva Wallet.
    expect(await purchase(wrapper)).toMatchObject({ paymentProvider: 'viva_wallet' })
  })
})

describe('webside gift cards: the amount and the purchase', () => {
  beforeEach(() => {
    clearNuxtData(['gift-cards:pay-ways', 'store-settings'])
    setTenant({ stripePublishableKey: 'pk_test_123' })
  })

  const money = (value: number) => useNuxtApp().$i18n.n(value, 'currency')
  // Prices are printed with a no-break space before the €.
  const text = (wrapper: VueWrapper) => wrapper.text().replace(/\u00A0/g, ' ')

  it('states the store\'s range, beside the amount and among the benefits', async () => {
    const wrapper = await mountWith([VIVA], { giftCardMinAmount: 10, giftCardMaxAmount: 500 })

    const range = `Από ${money(10)} έως ${money(500)}`.replace(/\u00A0/g, ' ')
    expect(text(wrapper)).toContain(range)
    expect(text(wrapper)).toContain('Εσύ επιλέγεις το ποσό')
  })

  it('claims no range it could not read, and leaves the amount to Django', async () => {
    const wrapper = await mountWith([VIVA])

    expect(text(wrapper)).not.toContain('Από ')
    expect(text(wrapper)).not.toContain('Εσύ επιλέγεις το ποσό')
    const typed = wrapper.get('input[inputmode]')
    await typed.setValue('2000')
    // The number field commits what was typed when it loses focus.
    await typed.trigger('blur')

    expect(await purchase(wrapper)).toMatchObject({ amount: 2000 })
  })

  it('does not start a purchase over the store\'s maximum', async () => {
    const wrapper = await mountWith([VIVA], { giftCardMaxAmount: 40 })

    expect(await purchase(wrapper)).toBeUndefined()
    expect(text(wrapper)).toContain('Μέγιστο ποσό 40 €')
  })

  it('sends what the buyer typed, with the provider', async () => {
    const wrapper = await mountWith([VIVA])

    expect(await purchase(wrapper)).toEqual({
      amount: 50,
      buyerEmail: 'buyer@example.com',
      recipientEmail: 'eleni@example.com',
      recipientName: undefined,
      senderName: undefined,
      message: undefined,
      deliverAt: undefined,
      paymentProvider: 'viva_wallet',
      legalDocuments: VERSIONS,
    })
  })

  /** The rows above the pay button: the amount and who gets the card. */
  const summary = (wrapper: VueWrapper) => wrapper.findAll('dl > div').map(row => row.text().replace(/\u00A0/g, ' '))
  const lastButton = (wrapper: VueWrapper) => wrapper.findAll('button').at(-1)!

  it('states the amount, the recipient, the terms and the withdrawal right above a button that says it means paying', async () => {
    const wrapper = await mountWith([VIVA], {})
    expect(summary(wrapper)).toEqual(['Ποσό50,00 €'])

    await wrapper.findAll('input[type="email"]')[1]!.setValue('eleni@example.com')

    expect(summary(wrapper)).toEqual(['Ποσό50,00 €', 'Παραλήπτηςeleni@example.com'])
    expect(lastButton(wrapper).text().replace(/\u00A0/g, ' ')).toBe('Πληρωμή 50,00 €')
    const notice = wrapper.findAll('p').find(paragraph => paragraph.text().startsWith(NOTICE))!
    expect(notice.text()).toContain('Η δωροκάρτα δεσμεύεται μόλις υπαναχωρήσετε')
    expect(notice.element.compareDocumentPosition(lastButton(wrapper).element)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  it('states them again above the button of a card paid on this page', async () => {
    const wrapper = await mountWith([VIVA])
    api.routes({ ...legalPages, '/api/giftcard/purchase': { purchaseUuid: 'a1b2c3d4-0000-4000-8000-000000000001', provider: 'stripe', clientSecret: 'secret_123', amount: 50, currency: 'EUR' } })

    await purchase(wrapper)

    expect(wrapper.find('form').exists()).toBe(false)
    expect(summary(wrapper)).toEqual(['Ποσό50,00 €', 'Παραλήπτηςeleni@example.com'])
    expect(text(wrapper)).toContain(NOTICE)
    expect(lastButton(wrapper).text().replace(/\u00A0/g, ' ')).toBe('Πληρωμή 50,00 €')
  })

  it('links a legal text that changed and starts no payment', async () => {
    const wrapper = await mountWith([VIVA])
    api.routes({ ...legalPages, '/api/giftcard/purchase': CHANGED })

    await purchase(wrapper)

    expect(wrapper.get('[data-testid="checkout-legal-changed"] a').attributes('href')).toBe('/terms-of-use')
    expect(wrapper.get('p[role="alert"]').text()).toBe('Οι όροι χρήσης ή η πολιτική απορρήτου άλλαξαν, οπότε δεν έγινε χρέωση. Διαβάστε τα από τους συνδέσμους πάνω από το κουμπί και πατήστε ξανά την πληρωμή.')
    expect(wrapper.find('form').exists()).toBe(true)
  })

  it('tells the buyer why the purchase did not start', async () => {
    const wrapper = await mountWith([VIVA])
    api.routes({ ...legalPages, '/api/giftcard/purchase': failWith(400, { detail: 'Το ποσό δεν είναι έγκυρο' }) })

    await purchase(wrapper)

    expect(text(wrapper)).toContain('Το ποσό δεν είναι έγκυρο')
  })

  it('says, in its own words, that no online payment is offered', async () => {
    const wrapper = await mountWith([])

    expect(await purchase(wrapper)).toBeUndefined()
    expect(text(wrapper)).toContain('Δεν υπάρχει διαθέσιμος τρόπος online πληρωμής')
  })
})
