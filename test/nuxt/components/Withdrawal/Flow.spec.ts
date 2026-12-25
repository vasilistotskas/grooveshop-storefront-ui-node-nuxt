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
import { makeWithdrawal, makeWithdrawalEligibility } from '~~/test/fixtures/withdrawal'
import { setTenantFeatures } from '~~/test/helpers/tenant'
import { fillBeforeHydration } from '~~/test/helpers/hydration'

/**
 * The withdrawal function as a shopper meets it, in every design: name the
 * order (a guest), choose what to withdraw, confirm, read the statement.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const LOOKUP = '/api/orders/withdrawal/lookup'
const SEND = '/api/orders/withdrawal'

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
  setTenantFeatures({ customerAccounts: true })
  api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: makeWithdrawal() })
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
    const values = { orderNumber: '1042', email: 'early@example.com' }

    expect(await fillBeforeHydration(WithdrawalIdentify, values)).toEqual(values)
  })

  // Solid `primary` on webside is neutral-500 (#737373), which drops to 2.99:1
  // when pressed or disabled (`opacity-75`); `neutral` (`bg-inverted` / `text-inverted`)
  // stays above 4.5:1 across light, dark and high-contrast modes.
  it('paints the continue and confirm buttons with inverted tokens for pressed/disabled contrast', async () => {
    const wrapper = await mountGuest()
    const identifySubmit = button(wrapper, identifyTexts.t('continue'))!
    expect(identifySubmit.classes()).toContain('bg-inverted')
    expect(identifySubmit.classes()).not.toContain('bg-primary')

    await identify(wrapper)
    await vi.waitFor(() => expect(button(wrapper, linesTexts.t('continue'))).toBeDefined())
    const linesSubmit = button(wrapper, linesTexts.t('continue'))!
    expect(linesSubmit.classes()).toContain('bg-inverted')
    expect(linesSubmit.classes()).not.toContain('bg-primary')

    await choose(wrapper)
    await vi.waitFor(() => expect(button(wrapper, CONFIRM_LABEL)).toBeDefined())
    const confirmSubmit = button(wrapper, CONFIRM_LABEL)!
    expect(confirmSubmit.classes()).toContain('bg-inverted')
    expect(confirmSubmit.classes()).not.toContain('bg-primary')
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
