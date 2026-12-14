import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import OrderWithdrawal from '~/components/Order/Withdrawal.vue'
import { failWith } from '~~/test/helpers/api'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { makeOrder } from '~~/test/fixtures/order'
import { makeWithdrawal, makeWithdrawalEligibility } from '~~/test/fixtures/withdrawal'
import source from '~/components/Order/Withdrawal.vue?raw'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())

mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const ELIGIBILITY = '/api/orders/3/withdrawal-eligibility'
const STATEMENTS = '/api/orders/3/withdrawals'
const ENTRY = 'Υπαναχώρηση από τη σύμβαση εδώ'
const copy = componentTexts(source, 'Withdrawal.vue')

/** What Django answers: each test changes it, the routes read it per call. */
const django = { eligibility: null as unknown, statements: null as unknown }

beforeEach(() => {
  django.eligibility = makeWithdrawalEligibility()
  django.statements = []
  api.routes({
    [ELIGIBILITY]: () => django.eligibility,
    [STATEMENTS]: () => django.statements,
  })
  clearNuxtData(['order-withdrawal-eligibility:3', 'order-withdrawals:3'])
})

const notAvailable = () => failWith(404, { code: 'withdrawal_not_available' })()

async function mount() {
  const wrapper = await mountSuspended(OrderWithdrawal, { route: false, props: { order: makeOrder({ id: 3, status: 'PROCESSING' }) } })
  await flushPromises()
  return wrapper
}

const entryOf = (wrapper: Awaited<ReturnType<typeof mount>>) =>
  wrapper.findAll('button').find(button => button.text() === ENTRY)

/** The dialog is teleported to the body. */
const dialog = () => document.body.querySelector<HTMLElement>('[role="dialog"]')

describe('Order/Withdrawal', () => {
  it('offers the entry while something is open, and opens the flow on its lines', async () => {
    const wrapper = await mount()
    expect(dialog()).toBeNull()

    await entryOf(wrapper)!.trigger('click')

    await vi.waitFor(() => expect(dialog()?.textContent).toContain('Κεραμική κούπα'))
    // The owner is not asked who they are.
    expect(dialog()!.querySelector('input[type="email"]')).toBeNull()
    expect(wrapper.text()).not.toContain(copy.t('statements'))
  })

  it('draws nothing when nothing is open and nothing was sent', async () => {
    api.routes({ [ELIGIBILITY]: notAvailable, [STATEMENTS]: () => [] })

    const wrapper = await mount()

    expect(api.callsTo(ELIGIBILITY)).toHaveLength(1)
    expect(api.callsTo(STATEMENTS)).toHaveLength(1)
    expect(wrapper.text()).toBe('')
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('lists the statements already sent once nothing is left to withdraw', async () => {
    api.routes({ [ELIGIBILITY]: notAvailable, [STATEMENTS]: () => [makeWithdrawal()] })

    const wrapper = await mount()

    const statement = makeWithdrawal()
    expect(wrapper.text()).toContain(copy.t('statements'))
    expect(wrapper.text()).toContain(statement.statusDisplay)
    for (const line of statement.lines) {
      expect(wrapper.text()).toContain(`${line.quantity} × ${line.name}`)
    }
    expect(entryOf(wrapper)).toBeUndefined()
  })

  it('says a read that failed, rather than hiding the function, and reads again on retry', async () => {
    api.routes({ [ELIGIBILITY]: failWith(503), [STATEMENTS]: () => [] })

    const wrapper = await mount()

    expect(wrapper.get('[role="alert"]').text()).toContain(copy.t('error_title'))

    api.routes({ [ELIGIBILITY]: () => makeWithdrawalEligibility(), [STATEMENTS]: () => [] })
    await wrapper.findAll('button').find(button => button.text() === copy.t('retry'))!.trigger('click')
    await flushPromises()

    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(entryOf(wrapper)).toBeDefined()
  })

  it('reads both again when the dialog closes, so what was withdrawn moves to the list', async () => {
    const wrapper = await mount()
    await entryOf(wrapper)!.trigger('click')
    await vi.waitFor(() => expect(dialog()).not.toBeNull())

    api.routes({ [ELIGIBILITY]: notAvailable, [STATEMENTS]: () => [makeWithdrawal()] })
    dialog()!.querySelector<HTMLButtonElement>('[data-slot="close"]')!.click()

    await vi.waitFor(() => expect(wrapper.text()).toContain(copy.t('statements')))
    expect(entryOf(wrapper)).toBeUndefined()
  })

  it('reads again when the order changes on the page', async () => {
    const wrapper = await mount()

    api.routes({ [ELIGIBILITY]: notAvailable, [STATEMENTS]: () => [] })
    await wrapper.setProps({ order: makeOrder({ id: 3, status: 'CANCELED' }) })
    await flushPromises()

    expect(entryOf(wrapper)).toBeUndefined()
  })
})
