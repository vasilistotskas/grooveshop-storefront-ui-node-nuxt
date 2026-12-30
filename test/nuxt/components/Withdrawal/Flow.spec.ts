import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import WithdrawalFlow from '~/components/Withdrawal/Flow.vue'
import flowSource from '~/components/Withdrawal/Flow.vue?raw'
import identifySource from '~/components/Withdrawal/Identify.vue?raw'
import WithdrawalIdentify from '~/components/Withdrawal/Identify.vue'
import linesSource from '~/components/Withdrawal/Lines.vue?raw'
import confirmSource from '~/components/Withdrawal/Confirm.vue?raw'
import statementSource from '~/components/Withdrawal/Statement.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { failWith } from '~~/test/helpers/api'
import { makeGiftCardWithdrawal, makeGiftCardWithdrawalOffer, makeWithdrawal, makeWithdrawalEligibility } from '~~/test/fixtures/withdrawal'
import { setTenantFeatures } from '~~/test/helpers/tenant'
import { fillBeforeHydration } from '~~/test/helpers/hydration'

/**
 * The withdrawal function as a shopper meets it, in every design: name the
 * order (a guest), choose what to withdraw, confirm, read the statement.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const session = vi.hoisted(() => ({ loggedIn: null as { value: boolean } | null }))
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: session.loggedIn ?? { value: false },
  user: { value: null },
  session: { value: null },
  ready: { value: true },
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

/** Whether the store takes gift card purchases, as `useStoreSettings` reads it; `null` when it could not. */
const store = vi.hoisted(() => ({ takesGiftCards: true as boolean | null }))
mockNuxtImport('useStoreSettings', () => () => ({
  withdrawalTakesGiftCards: computed(() => store.takesGiftCards),
}))

const LOOKUP = '/api/orders/withdrawal/lookup'
const SEND = '/api/orders/withdrawal'
const CARD_LOOKUP = '/api/giftcard/withdrawal/lookup'
const CARD_SEND = '/api/giftcard/withdrawal'

/** The law's words (art. 11a(3) of Directive 2011/83/EU): pinned as written. */
const CONFIRM_LABEL = 'Επιβεβαίωση υπαναχώρησης'

const flowTexts = componentTexts(flowSource, 'Flow.vue')
const identifyTexts = componentTexts(identifySource, 'Identify.vue')
const linesTexts = componentTexts(linesSource, 'Lines.vue')
const confirmTexts = componentTexts(confirmSource, 'Confirm.vue')
const statementTexts = componentTexts(statementSource, 'Statement.vue')
const ACCOUNT_HINT = flowTexts.t('account_hint')
/** A message of the global catalogue, as the app formats it. */
const message = (key: string) => useNuxtApp().$i18n.t(key)

beforeEach(() => {
  session.loggedIn = ref(false)
  store.takesGiftCards = true
  setTenantFeatures({ customerAccounts: true })
  api.routes({
    [LOOKUP]: makeWithdrawalEligibility(),
    [SEND]: makeWithdrawal(),
    [CARD_LOOKUP]: makeGiftCardWithdrawalOffer(),
    [CARD_SEND]: makeGiftCardWithdrawal(),
  })
})

const button = (wrapper: VueWrapper, label: string) =>
  wrapper.findAll('button').find(candidate => candidate.text() === label)

async function submit(wrapper: VueWrapper) {
  await wrapper.find('form').trigger('submit')
  await flushPromises()
}

async function mountGuest() {
  const wrapper = await mountSuspended(WithdrawalFlow, { route: false })
  await flushPromises()
  return wrapper
}

async function identify(wrapper: VueWrapper, orderNumber = '#3') {
  await wrapper.find('input[inputmode="numeric"]').setValue(orderNumber)
  await wrapper.find('input[type="email"]').setValue('maria@example.com')
  await submit(wrapper)
}

async function choose(wrapper: VueWrapper, name = 'Μαρία Παπαδοπούλου') {
  await wrapper.findAll('button[role="checkbox"]')[0]!.trigger('click')
  await wrapper.find('input[autocomplete="name"]').setValue(name)
  await submit(wrapper)
}

async function confirm(wrapper: VueWrapper) {
  await button(wrapper, CONFIRM_LABEL)!.trigger('click')
  await flushPromises()
}

describe('WithdrawalFlow', () => {
  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values = { number: '1042', email: 'early@example.com' }

    expect(await fillBeforeHydration(WithdrawalIdentify, values, { kind: 'order' })).toEqual(values)
  })

  it('takes a guest from the order to the recorded statement, with no reason asked', async () => {
    const wrapper = await mountGuest()

    await identify(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('Κεραμική κούπα'))
    await choose(wrapper)
    await vi.waitFor(() => expect(button(wrapper, CONFIRM_LABEL)).toBeDefined())
    expect(api.callsTo(SEND)).toEqual([])
    await confirm(wrapper)

    await vi.waitFor(() => expect(wrapper.text()).toContain(statementTexts.t('title')))
    expect(wrapper.text()).toContain(statementTexts.t('emailed', { email: 'maria@example.com' }))
    expect(wrapper.text()).toContain('1 × Κεραμική κούπα')
    expect(api.callsTo(LOOKUP)[0]!.options.body).toEqual({ orderId: 3, email: 'maria@example.com' })
    expect(api.callsTo(SEND)[0]!.options.body).toEqual({
      orderId: 3,
      email: 'maria@example.com',
      key: expect.any(String),
      fullName: 'Μαρία Παπαδοπούλου',
      // Both units of the line were left chosen.
      lines: [{ item: 11, quantity: 2 }],
      reason: '',
    })
  })

  it('names the address the acknowledgement goes to on the confirmation, the one the guest entered', async () => {
    const wrapper = await mountGuest()
    await identify(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('Κεραμική κούπα'))

    await choose(wrapper)

    await vi.waitFor(() => expect(button(wrapper, CONFIRM_LABEL)).toBeDefined())
    expect(wrapper.text()).toContain('Θα σας στείλουμε βεβαίωση παραλαβής στο maria@example.com.')
    expect(wrapper.text()).toContain(confirmTexts.t('acknowledgement', { email: 'maria@example.com' }))
  })

  it('asks for nothing from Django until the order number is one', async () => {
    const wrapper = await mountGuest()

    await identify(wrapper, 'abc')

    await vi.waitFor(() => expect(wrapper.text()).toContain(identifyTexts.t('order_number_invalid')))
    expect(api.callsTo(LOOKUP)).toEqual([])
  })

  it('says the one refusal, and where an account\'s order is withdrawn from, to a guest', async () => {
    api.routes({ [LOOKUP]: failWith(404, { detail: 'x', code: 'withdrawal_not_available' }) })
    const wrapper = await mountGuest()

    await identify(wrapper)

    await vi.waitFor(() => expect(wrapper.find('[role="alert"]').text()).toContain(message('errors.codes.withdrawal_not_available')))
    expect(wrapper.text()).toContain(ACCOUNT_HINT)
    expect(wrapper.find('input[inputmode="numeric"]').exists()).toBe(true)
  })

  it('points nobody to a sign-in on a store without customer accounts', async () => {
    setTenantFeatures({ customerAccounts: false })
    api.routes({ [LOOKUP]: failWith(404, { detail: 'x', code: 'withdrawal_not_available' }) })
    const wrapper = await mountGuest()

    await identify(wrapper)

    await vi.waitFor(() => expect(wrapper.find('[role="alert"]').text()).toContain(message('errors.codes.withdrawal_not_available')))
    expect(wrapper.text()).not.toContain(ACCOUNT_HINT)
  })

  it('moves the focus to a group named after each new step', async () => {
    const wrapper = await mountSuspended(WithdrawalFlow, { route: false, attachTo: document.body })

    await identify(wrapper)

    await vi.waitFor(() => expect(document.activeElement?.getAttribute('aria-label')).toBe(flowTexts.t('step.lines')))
    expect(document.activeElement?.getAttribute('role')).toBe('group')
    wrapper.unmount()
  })

  it('asks for at least one item', async () => {
    const wrapper = await mountGuest()
    await identify(wrapper)
    await vi.waitFor(() => expect(wrapper.find('input[autocomplete="name"]').exists()).toBe(true))

    await wrapper.find('input[autocomplete="name"]').setValue('Μαρία')
    await submit(wrapper)

    await vi.waitFor(() => expect(wrapper.text()).toContain(linesTexts.t('choose_item')))
    expect(button(wrapper, CONFIRM_LABEL)).toBeUndefined()
  })

  it('says when the period starts while the order is not delivered', async () => {
    api.routes({ [LOOKUP]: makeWithdrawalEligibility({ deadline: null }) })
    const wrapper = await mountGuest()

    await identify(wrapper)

    await vi.waitFor(() => expect(wrapper.text()).toContain(linesTexts.t('not_delivered')))
  })

  it('returns to the lines, read again, when fewer units are left, keeping what was written', async () => {
    let lookups = 0
    api.routes({
      [LOOKUP]: () => lookups++
        ? makeWithdrawalEligibility({ lines: [{ item: 11, name: 'Κεραμική κούπα', quantity: 1 }] })
        : makeWithdrawalEligibility(),
      [SEND]: failWith(400, { lines: ['x'], code: 'withdrawal_quantity_exceeded' }),
    })
    const wrapper = await mountGuest()
    await identify(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('Λινή πετσέτα'))
    await choose(wrapper)
    await vi.waitFor(() => expect(button(wrapper, CONFIRM_LABEL)).toBeDefined())

    await confirm(wrapper)

    await vi.waitFor(() => expect(wrapper.find('[role="alert"]').text())
      .toContain(message('errors.codes.withdrawal_quantity_exceeded')))
    expect(wrapper.text()).not.toContain('Λινή πετσέτα')
    expect(wrapper.find<HTMLInputElement>('input[autocomplete="name"]').element.value).toBe('Μαρία Παπαδοπούλου')
    expect(wrapper.find('button[role="checkbox"]').attributes('aria-checked')).toBe('true')
    // The quantity was brought down to what is left.
    await submit(wrapper)
    await vi.waitFor(() => expect(wrapper.text()).toContain('1 × Κεραμική κούπα'))
  })

  it('starts a signed-in owner on the lines, with no account hint on a refusal', async () => {
    api.routes({ [SEND]: failWith(404, { code: 'withdrawal_not_available' }) })
    const wrapper = await mountSuspended(WithdrawalFlow, {
      route: false,
      props: { owner: { orderId: 3, email: 'owner@example.com', eligibility: makeWithdrawalEligibility() } },
    })

    await choose(wrapper)
    await vi.waitFor(() => expect(button(wrapper, CONFIRM_LABEL)).toBeDefined())
    // No email was typed: the order's own is the address named.
    expect(wrapper.text()).toContain('Θα σας στείλουμε βεβαίωση παραλαβής στο owner@example.com.')
    await confirm(wrapper)

    await vi.waitFor(() => expect(wrapper.find('[role="alert"]').text()).toContain(message('errors.codes.withdrawal_not_available')))
    expect(wrapper.text()).not.toContain(ACCOUNT_HINT)
    expect(api.callsTo(LOOKUP)).toEqual([])
  })
})

describe('WithdrawalFlow, a gift card purchase', () => {
  const CONDITIONS = 'Υπαναχωρεί μόνο όποιος αγόρασε τη δωροκάρτα, μέσα στην προθεσμία, όσο έχει υπόλοιπο και αν δεν έχει στείλει ήδη δήλωση.'
  const HINT = `Έλεγξε τον αριθμό και το email στην απόδειξη της αγοράς. ${CONDITIONS}`
  // An account's purchase opens only without the email.
  const HINT_SIGNED_IN = `Έλεγξε τον αριθμό στην απόδειξη της αγοράς. Αν αγόρασες τη δωροκάρτα με τον λογαριασμό σου, άφησε το email κενό. Αν την αγόρασες χωρίς σύνδεση, γράψε το email της απόδειξης. ${CONDITIONS}`
  const plain = (wrapper: VueWrapper) => wrapper.text().replace(/\u00A0/g, ' ')

  async function chooseGiftCard(wrapper: VueWrapper) {
    await wrapper.findAll('[role="radio"]')[1]!.trigger('click')
    await flushPromises()
  }

  async function identifyCard(wrapper: VueWrapper, email: string | null = 'maria@example.com') {
    await chooseGiftCard(wrapper)
    await wrapper.find('input[inputmode="numeric"]').setValue('12')
    if (email !== null) await wrapper.find('input[type="email"]').setValue(email)
    await submit(wrapper)
  }

  async function sign(wrapper: VueWrapper) {
    await vi.waitFor(() => expect(wrapper.find('input[autocomplete="name"]').exists()).toBe(true))
    await wrapper.find('input[autocomplete="name"]').setValue('Μαρία Παπαδοπούλου')
    await submit(wrapper)
    await vi.waitFor(() => expect(button(wrapper, CONFIRM_LABEL)).toBeDefined())
  }

  it('asks which purchase it is, an order until the shopper says otherwise', async () => {
    const wrapper = await mountGuest()

    expect(wrapper.get('fieldset legend').text()).toBe('Από τι υπαναχωρείς;')
    expect(wrapper.findAll('[role="radio"]').map(radio => radio.attributes('aria-checked'))).toEqual(['true', 'false'])
    expect(wrapper.find('label[for]').exists()).toBe(true)
    expect(wrapper.text()).toContain(identifyTexts.t('order_number'))

    await wrapper.find('input[inputmode="numeric"]').setValue('3')
    await chooseGiftCard(wrapper)

    expect(wrapper.text()).toContain(identifyTexts.t('purchase_number_help'))
    // An order's number is not kept as a purchase's.
    expect(wrapper.find<HTMLInputElement>('input[inputmode="numeric"]').element.value).toBe('')
  })

  it('asks for the order at once on a store that never sold a gift card', async () => {
    store.takesGiftCards = false
    const wrapper = await mountGuest()

    expect(wrapper.find('fieldset').exists()).toBe(false)
    expect(wrapper.text()).toContain(identifyTexts.t('order_number'))
    await identify(wrapper)
    expect(api.callsTo(LOOKUP).map(call => call.options.body)).toEqual([{ orderId: 3, email: 'maria@example.com' }])
  })

  it('asks which purchase it is when the store\'s settings could not be read', async () => {
    store.takesGiftCards = null
    const wrapper = await mountGuest()

    expect(wrapper.findAll('[role="radio"]')).toHaveLength(2)
  })

  it('takes a guest from the purchase to the recorded statement, saying what is refunded and that the card is blocked', async () => {
    const wrapper = await mountGuest()
    await identifyCard(wrapper)
    await vi.waitFor(() => expect(plain(wrapper)).toContain('Θα σου επιστραφεί η αξία που δεν χρησιμοποιήθηκε: 30,00 €.'))
    expect(wrapper.text()).toContain('Μπορείς να στείλεις τη δήλωση έως και 7 Ιανουαρίου 2027.')
    expect(wrapper.find('[role="checkbox"]').exists()).toBe(false)

    await sign(wrapper)
    expect(wrapper.findAll('dt').map(term => term.text())).toEqual(['Αγορά δωροκάρτας', 'Ονοματεπώνυμο', 'Προς επιστροφή'])
    expect(wrapper.findAll('dd').map(value => value.text().replace(/\u00A0/g, ' '))).toEqual(['#12', 'Μαρία Παπαδοπούλου', '30,00 €'])
    expect(wrapper.text()).toContain('Θα σας στείλουμε βεβαίωση παραλαβής στο maria@example.com.')
    await confirm(wrapper)

    await vi.waitFor(() => expect(plain(wrapper)).toContain('Η δωροκάρτα δεσμεύτηκε και δεν μπορεί πια να χρησιμοποιηθεί. Θα σου επιστραφούν 30,00 €.'))
    expect(wrapper.text()).toContain(statementTexts.t('emailed', { email: 'maria@example.com' }))
    expect(api.callsTo(CARD_SEND)).toHaveLength(1)
    expect(api.callsTo(SEND)).toEqual([])
  })

  // The same key sent again answers with the statement as it stands now.
  it('says how a statement staff already closed ended, not that the card is blocked', async () => {
    api.routes({ [CARD_LOOKUP]: makeGiftCardWithdrawalOffer(), [CARD_SEND]: makeGiftCardWithdrawal({ status: 'REJECTED', statusDisplay: 'Απορρίφθηκε' }) })
    const wrapper = await mountGuest()
    await identifyCard(wrapper)
    await sign(wrapper)
    await confirm(wrapper)

    await vi.waitFor(() => expect(wrapper.text()).toContain('Απορρίφθηκε'))
    expect(wrapper.text()).not.toContain('δεσμεύτηκε')
  })

  it('asks a signed-out buyer for the email', async () => {
    const wrapper = await mountGuest()

    await identifyCard(wrapper, null)

    await vi.waitFor(() => expect(wrapper.text()).toContain(message('validation.required')))
    expect(api.callsTo(CARD_LOOKUP)).toEqual([])
  })

  it.each([
    ['nothing', null],
    ['an address typed and taken out again', ''],
  ])('sends no email for a signed-in buyer who leaves %s in the field', async (_label, email) => {
    session.loggedIn!.value = true
    const wrapper = await mountGuest()

    await identifyCard(wrapper, email)
    await sign(wrapper)

    expect(api.callsTo(CARD_LOOKUP).map(call => call.options.body)).toEqual([{ purchaseId: 12, email: undefined }])
    expect(wrapper.text()).toContain('Θα σας στείλουμε βεβαίωση παραλαβής στο email με το οποίο έγινε η αγορά.')
  })

  it('sends the email a signed-in shopper gives for a card bought signed out', async () => {
    session.loggedIn!.value = true
    const wrapper = await mountGuest()

    await identifyCard(wrapper)

    expect(api.callsTo(CARD_LOOKUP).map(call => call.options.body)).toEqual([{ purchaseId: 12, email: 'maria@example.com' }])
  })

  it.each([
    { who: 'a signed-out buyer', loggedIn: false, customerAccounts: true, hint: HINT, signIn: true },
    { who: 'a signed-in one', loggedIn: true, customerAccounts: true, hint: HINT_SIGNED_IN, signIn: false },
    { who: 'a buyer of a store without accounts', loggedIn: false, customerAccounts: false, hint: HINT, signIn: false },
  ])('tells $who what to check when nothing opens, and to sign in only where it helps', async ({ loggedIn, customerAccounts, hint, signIn }) => {
    session.loggedIn!.value = loggedIn
    setTenantFeatures({ customerAccounts })
    api.routes({ [CARD_LOOKUP]: failWith(404, { detail: 'x', code: 'withdrawal_not_available' }) })
    const wrapper = await mountGuest()

    await identifyCard(wrapper)

    await vi.waitFor(() => expect(wrapper.find('[role="alert"]').text()).toContain('Δεν υπάρχει αγορά με αυτά τα στοιχεία από την οποία μπορεί να γίνει υπαναχώρηση.'))
    expect(wrapper.findAll('p').map(text => text.text().replace(/\s+/g, ' ')).some(text => text.startsWith(hint))).toBe(true)
    expect(wrapper.text()).not.toContain(ACCOUNT_HINT)
    expect(wrapper.findAll('a').some(link => link.text() === 'Συνδέσου' && link.attributes('href')?.startsWith('/account/login'))).toBe(signIn)

    // The refusal was about the other purchase.
    await wrapper.findAll('[role="radio"]')[0]!.trigger('click')
    await flushPromises()
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  })
})
