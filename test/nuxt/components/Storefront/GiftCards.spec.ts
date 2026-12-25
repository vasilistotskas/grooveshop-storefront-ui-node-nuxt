import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import GiftCards from '~/components/Storefront/GiftCards.vue'
import type { PublicValues } from '~~/shared/openapi/types.gen'
import { makeContentPage } from '~~/test/fixtures/contentPage'
import { makePayWay } from '~~/test/fixtures/payWay'
import { makePublicValues } from '~~/test/fixtures/publicValues'
import { setTenant } from '~~/test/helpers/tenant'
import { failWith } from '~~/test/helpers/api'

/**
 * The gift-card purchase wizard: Amount → Recipient → Payment. Each
 * step asks only for its own fields before Continue lets the buyer on;
 * the purchase goes to `POST /api/giftcard/purchase` with the chosen
 * delivery date (`deliverAt`), and a card payment (Stripe) finishes in
 * place. One `createApiMock` answers `$api` (the purchase, the pay-way
 * list) and `$fetch` (the settings behind the amount bounds).
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

// Stripe's script is a network load; the card element is not under test.
mockNuxtImport('useScriptStripe', () => () => ({ onLoaded: () => {} }))

// The store's `values`; absent while the lookup "has not landed".
const settings = vi.hoisted(() => ({ values: undefined as PublicValues | undefined }))

const VIVA = makePayWay({ id: 1, providerCode: 'viva_wallet', settlement: 'online' })
const STRIPE = makePayWay({ id: 2, providerCode: 'stripe', settlement: 'online' })

/** The legal texts a card is bought under, each with its version (`useCheckoutLegalTexts`). */
const VERSIONS = [{ slug: 'terms', contentHash: 'a'.repeat(64) }, { slug: 'privacy', contentHash: 'b'.repeat(64) }]
const legalPages = Object.fromEntries(VERSIONS.map(({ slug, contentHash }) =>
  [`/api/content-pages/${slug}`, { page: makeContentPage({ slug, contentHashes: { el: contentHash } }) }]))
const CHANGED = failWith(409, { detail: 'x', code: 'legal_document_changed', error: { type: 'invalid_order_data', documents: ['terms'] } })
const NOTICE = 'Με την αγορά της δωροκάρτας αποδέχεστε τους Όρους χρήσης.'

function routes(extra: Record<string, unknown> = {}) {
  api.routes({
    '/api/settings/public': () => ({ settings: {}, values: settings.values }),
    '/api/pay-way': { count: 1, results: [VIVA] },
    ...legalPages,
    '/api/giftcard/purchase': {
      purchaseUuid: 'a1b2c3d4-0000-4000-8000-000000000001',
      provider: 'viva_wallet',
      clientSecret: 'secret_123',
      amount: 50,
      currency: 'EUR',
    },
    ...extra,
  })
}

const text = (wrapper: Pick<VueWrapper, 'text'>) => wrapper.text().replace(/\u00A0/g, ' ')

beforeEach(() => {
  clearNuxtData()
  settings.values = undefined
  setTenant({ stripePublishableKey: 'pk_test_123' })
  routes()
})

async function mount() {
  const wrapper = await mountSuspended(GiftCards, { route: false })
  await flushPromises()
  return wrapper
}

const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button').find(candidate => candidate.text().replace(/\u00A0/g, ' ') === label)

/** The radio of the card labelled `label` (amount cards, send mode, provider). */
function radio(wrapper: VueWrapper, label: string) {
  const card = wrapper.findAll('[data-slot="item"]').find(item => item.text().replace(/\u00A0/g, ' ').includes(label))
  if (!card) throw new Error(`no card labelled ${label}`)
  return card.find('[role="radio"]')
}

async function press(wrapper: VueWrapper, label: string) {
  await button(wrapper, label)!.trigger('click')
  await flushPromises()
}

async function toRecipient(wrapper: VueWrapper) {
  await press(wrapper, 'Συνέχεια')
}

async function fillRecipient(wrapper: VueWrapper, fields: { recipientEmail?: string, buyerEmail?: string } = {}) {
  const inputs = wrapper.findAll('input[type="email"]')
  await inputs[0]!.setValue(fields.recipientEmail ?? 'eleni@example.com')
  await inputs[1]!.setValue(fields.buyerEmail ?? 'buyer@example.com')
}

/** The card step's heading, "Πληρωμή 50,00 €" — only there once the intent exists. */
const cardTitle = (wrapper: VueWrapper) =>
  wrapper.findAll('h2').find(heading => text(heading) === 'Πληρωμή 50,00 €')

const purchases = () => api.callsTo('/api/giftcard/purchase')
const lastBody = () => purchases().at(-1)!.options.body as Record<string, unknown>

describe('Storefront/GiftCards', () => {
  it('calls each step by the number it shows and its title', async () => {
    const wrapper = await mount()

    expect(wrapper.findAll('[data-slot="trigger"]').map(trigger => [trigger.text(), wrapper.get(`#${trigger.attributes('aria-labelledby')}`).text()]))
      .toEqual([['1', '1. Ποσό'], ['2', '2. Παραλήπτης'], ['3', '3. Πληρωμή']])
  })

  describe('step 1: the amount', () => {
    it('offers the suggested amounts and a typed one, 50 € chosen', async () => {
      const wrapper = await mount()

      expect(['25 €', '50 €', '100 €', 'Άλλο'].map(label => radio(wrapper, label).exists())).toEqual([true, true, true, true])
      expect(radio(wrapper, '50 €').attributes('aria-checked')).toBe('true')
    })

    it('names the amount group once, by its legend', async () => {
      const wrapper = await mount()

      expect(wrapper.get('fieldset legend').text()).toBe('Ποσό')
      expect(wrapper.findAll('label').filter(label => label.text() === 'Ποσό')).toHaveLength(0)
    })

    it('says how many days a card is valid, as the store sets it (never rounded to years)', async () => {
      settings.values = makePublicValues({ giftCardValidityDays: 1825 })
      const wrapper = await mount()

      expect(wrapper.get('ul').text()).toContain('Ισχύει για 1.825 ημέρες')
    })

    it('makes no validity claim when the store sets none', async () => {
      const wrapper = await mount()

      expect(wrapper.text()).not.toContain('Ισχύει για')
    })

    it('draws the chosen amount on the card preview', async () => {
      const wrapper = await mount()

      await radio(wrapper, '100 €').trigger('click')

      expect(wrapper.find('figure').text().replace(/\u00A0/g, ' ')).toContain('100 €')
    })

    it('leaves out a suggested amount the store does not allow', async () => {
      settings.values = makePublicValues({ giftCardMinAmount: 30 })
      const wrapper = await mount()

      expect(wrapper.get('fieldset').findAll('[data-slot="item"]').map(item => item.text().replace(/\u00A0/g, ' '))).toEqual(['50 €', '100 €', 'Άλλο'])
    })

    it('stays on the step when the amount is over the store\'s maximum', async () => {
      // 50 € is no longer a suggestion, so it opens as a typed amount.
      settings.values = makePublicValues({ giftCardMaxAmount: 40 })
      const wrapper = await mount()

      await toRecipient(wrapper)

      expect(text(wrapper)).toContain('Μέγιστο ποσό 40 €')
      expect(wrapper.findAll('input[type="email"]')).toHaveLength(0)
    })

    it('states the store\'s range', async () => {
      settings.values = makePublicValues({ giftCardMinAmount: 10, giftCardMaxAmount: 500 })
      const wrapper = await mount()

      expect(text(wrapper)).toContain('Οποιοδήποτε ποσό από 10,00 € έως 500,00 €')
    })

    it('claims no range it could not read, and leaves the amount to Django', async () => {
      // Django sends every public setting, so empty settings mean the
      // fetch failed: no invented bounds, no amount refused here.
      const wrapper = await mount()

      expect(text(wrapper)).not.toContain('Οποιοδήποτε ποσό')
      await radio(wrapper, 'Άλλο').trigger('click')
      await flushPromises()
      await wrapper.get('input[inputmode]').setValue('2000')
      await toRecipient(wrapper)

      expect(wrapper.findAll('input[type="email"]')).toHaveLength(2)
    })

    it('moves on to the recipient with Continue', async () => {
      const wrapper = await mount()

      await toRecipient(wrapper)

      expect(wrapper.findAll('input[type="email"]')).toHaveLength(2)
    })
  })

  describe('step 2: the recipient', () => {
    it('asks for a valid recipient email before going on', async () => {
      const wrapper = await mount()
      await toRecipient(wrapper)

      await press(wrapper, 'Συνέχεια στην πληρωμή · 50,00 €')

      expect(text(wrapper)).toContain('Μη έγκυρο email')
      expect(button(wrapper, 'Πληρωμή 50,00 €')).toBeUndefined()
    })

    it('still asks for the recipient\'s email when only the buyer\'s is given', async () => {
      const wrapper = await mount()
      await toRecipient(wrapper)
      await wrapper.findAll('input[type="email"]')[1]!.setValue('buyer@example.com')

      await press(wrapper, 'Συνέχεια στην πληρωμή · 50,00 €')

      expect(button(wrapper, 'Πληρωμή 50,00 €')).toBeUndefined()
    })

    it('goes on to payment once the emails are valid', async () => {
      const wrapper = await mount()
      await toRecipient(wrapper)
      await fillRecipient(wrapper)

      await press(wrapper, 'Συνέχεια στην πληρωμή · 50,00 €')

      expect(button(wrapper, 'Πληρωμή 50,00 €')).toBeDefined()
    })

    it('draws the names and the message on the card as they are typed', async () => {
      const wrapper = await mount()
      await toRecipient(wrapper)

      const [recipientName, senderName] = wrapper.findAll('input[type="text"]')
      await recipientName!.setValue('Ελένη')
      await senderName!.setValue('Δήμος')
      await wrapper.find('textarea').setValue('Χρόνια πολλά!')

      const card = wrapper.find('figure').text()
      expect(card).toContain('Για Ελένη, από Δήμος')
      expect(card).toContain('“Χρόνια πολλά!”')
    })

    it('shows a date field only for "on a date", and refuses a date in the past', async () => {
      const wrapper = await mount()
      await toRecipient(wrapper)
      await fillRecipient(wrapper)
      expect(wrapper.find('input[type="date"]').exists()).toBe(false)

      await radio(wrapper, 'Σε συγκεκριμένη ημερομηνία').trigger('click')
      await wrapper.find('input[type="date"]').setValue('2000-01-01')
      await press(wrapper, 'Συνέχεια στην πληρωμή · 50,00 €')

      expect(text(wrapper)).toContain('Διάλεξε ημερομηνία από αύριο και μετά')
      expect(button(wrapper, 'Πληρωμή 50,00 €')).toBeUndefined()
    })

    describe('on a store whose cards expire', () => {
      // Only the date: the page's own timers go on.
      beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 25, 10) }))
      afterEach(() => vi.useRealTimers())

      async function onADate(days: number) {
        settings.values = makePublicValues({ giftCardValidityDays: days })
        const wrapper = await mount()
        await toRecipient(wrapper)
        await fillRecipient(wrapper)
        await radio(wrapper, 'Σε συγκεκριμένη ημερομηνία').trigger('click')
        return wrapper
      }

      async function pick(wrapper: VueWrapper, date: string) {
        await wrapper.find('input[type="date"]').setValue(date)
        await press(wrapper, 'Συνέχεια στην πληρωμή · 50,00 €')
      }

      it('takes a delivery up to one day before the card expires', async () => {
        const wrapper = await onADate(30)
        await pick(wrapper, '2027-01-23')

        expect(button(wrapper, 'Πληρωμή 50,00 €')).toBeDefined()
      })

      it('refuses a later one, naming the last day', async () => {
        const wrapper = await onADate(30)
        await pick(wrapper, '2027-01-24')

        const field = wrapper.get('input[type="date"]')
        expect([field.attributes('min'), field.attributes('max')]).toEqual(['2026-12-26', '2027-01-23'])
        expect(text(wrapper)).toContain('Η δωροκάρτα θα έληγε πριν παραδοθεί. Διάλεξε ημερομηνία έως 23 Ιανουαρίου 2027.')
        expect(button(wrapper, 'Πληρωμή 50,00 €')).toBeUndefined()
      })

      it('offers the shop\'s days just after its midnight, when it is still the day before in UTC', async () => {
        // Half past midnight on 6 December in the shop.
        vi.setSystemTime(new Date('2026-12-05T22:30:00Z'))
        const field = (await onADate(30)).get('input[type="date"]')

        // From tomorrow, to 29 days on.
        expect([field.attributes('min'), field.attributes('max')]).toEqual(['2026-12-07', '2027-01-04'])
      })

      it('sets no last day for cards that never expire', async () => {
        const wrapper = await onADate(0)
        expect(wrapper.get('input[type="date"]').attributes('max')).toBeUndefined()
        await pick(wrapper, '2099-01-15')

        expect(button(wrapper, 'Πληρωμή 50,00 €')).toBeDefined()
      })

      it.each([
        { days: 1, offered: false },
        { days: 2, offered: true },
      ])('offers a date only when a later day is left (validity in days: $days)', async ({ days, offered }) => {
        const wrapper = await onADate(days)

        expect(wrapper.find('input[type="date"]').exists()).toBe(offered)
      })
    })
  })

  describe('jumping ahead with the step strip', () => {
    // The strip's own component picks a step on mousedown, not click.
    const pick = async (wrapper: VueWrapper, index: number) => {
      await wrapper.findAll('[data-slot="trigger"]')[index]!.trigger('mousedown', { button: 0 })
      await flushPromises()
    }

    it('lands on the recipient step, with its messages, when Payment is picked from the amount step', async () => {
      const wrapper = await mount()

      await pick(wrapper, 2)

      expect(wrapper.findAll('input[type="email"]')).toHaveLength(2)
      expect(text(wrapper)).toContain('Μη έγκυρο email')
      expect(purchases()).toEqual([])
    })

    it('lets the buyer on to payment once every step before it is fit', async () => {
      const wrapper = await mount()
      await toRecipient(wrapper)
      await fillRecipient(wrapper)

      await pick(wrapper, 2)

      expect(button(wrapper, 'Πληρωμή 50,00 €')).toBeDefined()
    })

    it('stops on the recipient step when "on a date" has no date, instead of sending it right away', async () => {
      const wrapper = await mount()
      await toRecipient(wrapper)
      await fillRecipient(wrapper)
      await radio(wrapper, 'Σε συγκεκριμένη ημερομηνία').trigger('click')

      await pick(wrapper, 2)

      expect(text(wrapper)).toContain('Διάλεξε ημερομηνία από αύριο και μετά')
      expect(button(wrapper, 'Πληρωμή 50,00 €')).toBeUndefined()
    })
  })

  describe('labelling', () => {
    /** What each `<label for>` points at: the tag of its target, `null` when nothing has that id. */
    const labelTargets = (wrapper: VueWrapper) => wrapper.findAll('label[for]').map((label) => {
      const target = wrapper.element.querySelector(`[id="${label.attributes('for')}"]`)
      return target?.tagName.toLowerCase() ?? null
    })

    it('points every label of the amount step at a form control, the typed amount included', async () => {
      const wrapper = await mount()
      await radio(wrapper, 'Άλλο').trigger('click')

      expect(wrapper.find('input[aria-label="Άλλο"]').exists()).toBe(true)
      expect(labelTargets(wrapper).filter(target => target !== 'input')).toEqual([])
    })

    it('points every label of the recipient step at a form control, the date field included', async () => {
      const wrapper = await mount()
      await toRecipient(wrapper)
      await radio(wrapper, 'Σε συγκεκριμένη ημερομηνία').trigger('click')

      expect(wrapper.find('input[type="date"]').attributes('aria-label')).toBe('Σε συγκεκριμένη ημερομηνία')
      expect(labelTargets(wrapper).filter(target => target !== 'input' && target !== 'textarea')).toEqual([])
    })

    it('names the send choice once, by its legend', async () => {
      const wrapper = await mount()
      await toRecipient(wrapper)

      expect(wrapper.findAll('legend').map(legend => legend.text())).toEqual(['Αποστολή'])
      expect(wrapper.findAll('label').filter(label => label.text() === 'Αποστολή')).toHaveLength(0)
    })
  })

  describe('step 3: the payment', () => {
    async function toPayment(wrapper: VueWrapper) {
      await toRecipient(wrapper)
      await fillRecipient(wrapper)
      await press(wrapper, 'Συνέχεια στην πληρωμή · 50,00 €')
    }

    it('buys the card now: no delivery date is sent', async () => {
      const wrapper = await mount()
      await toPayment(wrapper)

      await press(wrapper, 'Πληρωμή 50,00 €')

      expect(purchases()).toHaveLength(1)
      expect(lastBody()).toMatchObject({
        amount: 50,
        recipientEmail: 'eleni@example.com',
        buyerEmail: 'buyer@example.com',
        paymentProvider: 'viva_wallet',
      })
      expect(lastBody().deliverAt).toBeUndefined()
    })

    it('shows the terms and the right of withdrawal above the pay button, and sends the versions shown', async () => {
      settings.values = makePublicValues()
      const wrapper = await mount()
      expect(wrapper.text()).not.toContain(NOTICE)
      await toPayment(wrapper)

      const notice = wrapper.findAll('p').find(paragraph => paragraph.text().startsWith(NOTICE))!
      expect(notice.text()).toContain('Η δωροκάρτα δεσμεύεται μόλις υπαναχωρήσετε')
      const pay = button(wrapper, 'Πληρωμή 50,00 €')!
      expect(notice.element.compareDocumentPosition(pay.element)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

      await press(wrapper, 'Πληρωμή 50,00 €')

      expect(lastBody().legalDocuments).toEqual(VERSIONS)
      // The card is paid on this page: the notice stands above that button too.
      expect(cardTitle(wrapper)).toBeDefined()
      expect(wrapper.text()).toContain(NOTICE)
    })

    it('links a legal text that changed and starts no payment', async () => {
      routes({ '/api/giftcard/purchase': CHANGED })
      const wrapper = await mount()
      await toPayment(wrapper)

      await press(wrapper, 'Πληρωμή 50,00 €')

      expect(wrapper.get('[data-testid="checkout-legal-changed"] a').attributes('href')).toBe('/terms-of-use')
      expect(wrapper.get('p[role="alert"]').text()).toBe('Οι όροι χρήσης ή η πολιτική απορρήτου άλλαξαν, οπότε δεν έγινε χρέωση. Διάβασέ τα από τους συνδέσμους πάνω από το κουμπί και πάτησε ξανά την πληρωμή.')
      expect(cardTitle(wrapper)).toBeUndefined()
    })

    it('schedules the delivery for midnight of the chosen day in the shop', async () => {
      const wrapper = await mount()
      await toRecipient(wrapper)
      await fillRecipient(wrapper)
      await radio(wrapper, 'Σε συγκεκριμένη ημερομηνία').trigger('click')
      await wrapper.find('input[type="date"]').setValue('2099-01-15')
      await press(wrapper, 'Συνέχεια στην πληρωμή · 50,00 €')

      await press(wrapper, 'Πληρωμή 50,00 €')

      expect(lastBody().deliverAt).toBe('2099-01-14T22:00:00.000Z')
    })

    it('sends the provider the buyer picks when the store offers two', async () => {
      routes({ '/api/pay-way': { count: 2, results: [VIVA, STRIPE] } })
      const wrapper = await mount()
      await toPayment(wrapper)

      await radio(wrapper, 'Κάρτα (Stripe)').trigger('click')
      await press(wrapper, 'Πληρωμή 50,00 €')

      expect(lastBody()).toMatchObject({ paymentProvider: 'stripe' })
    })

    it('tells the buyer why the purchase did not start', async () => {
      routes({ '/api/giftcard/purchase': failWith(400, { detail: 'Το ποσό δεν είναι έγκυρο' }) })
      const wrapper = await mount()
      await toPayment(wrapper)

      await press(wrapper, 'Πληρωμή 50,00 €')

      expect(text(wrapper)).toContain('Το ποσό δεν είναι έγκυρο')
    })

    it('tells the buyer that the payment page is slow when the answer did not come in time', async () => {
      routes({ '/api/giftcard/purchase': () => {
        throw Object.assign(new Error('Gateway Timeout'), { status: 504, options: { method: 'POST' } })
      } })
      const wrapper = await mount()
      await toPayment(wrapper)

      await press(wrapper, 'Πληρωμή 50,00 €')

      expect(text(wrapper)).toContain('Η σελίδα πληρωμής αργεί να ανοίξει.')
    })

    it('asks for the card in place when the provider answers with a client secret', async () => {
      const wrapper = await mount()
      await toPayment(wrapper)
      expect(cardTitle(wrapper)).toBeUndefined()

      await press(wrapper, 'Πληρωμή 50,00 €')

      expect(cardTitle(wrapper)).toBeDefined()
      // The card is not complete yet, so paying is not offered.
      expect(button(wrapper, 'Πληρωμή 50,00 €')!.attributes('disabled')).toBeDefined()
    })

    it('locks the steps once the card payment is under way, so the intent keeps its amount and recipient', async () => {
      const wrapper = await mount()
      await toPayment(wrapper)
      await press(wrapper, 'Πληρωμή 50,00 €')

      const triggers = wrapper.findAll('[data-slot="trigger"]')
      expect(triggers.map(trigger => trigger.attributes('disabled') !== undefined)).toEqual([true, true, true])
      await triggers[0]!.trigger('mousedown', { button: 0 })
      await flushPromises()

      expect(cardTitle(wrapper)).toBeDefined()
      expect(wrapper.find('input[type="email"]').exists()).toBe(false)
    })
  })
})
