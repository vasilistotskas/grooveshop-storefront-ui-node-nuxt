import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { failWith } from '~~/test/helpers/api'
import { makeWithdrawal, makeWithdrawalEligibility } from '~~/test/fixtures/withdrawal'

/**
 * The withdrawal flow's state. The `key` is what keeps a partial withdrawal
 * from being recorded twice: made for what the statement says, the same on
 * every retry, double tap and return to the same statement (also from a
 * dialog closed and opened again), a new one once it says something else or
 * once Django answered it.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const LOOKUP = '/api/orders/withdrawal/lookup'
const SEND = '/api/orders/withdrawal'
const ELIGIBILITY = '/api/orders/3/withdrawal-eligibility'

const DETAILS = {
  fullName: 'Μαρία Παπαδοπούλου',
  reason: '',
  lines: [{ item: 11, name: 'Κεραμική κούπα', quantity: 2 }],
}

const sent = () => api.callsTo(SEND).map(call => call.options.body as { key: string })

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

beforeEach(() => {
  clearNuxtState('withdrawal-keys')
  api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: makeWithdrawal() })
})

async function guestAtConfirmation() {
  const flow = useWithdrawal()
  await flow.identify(3, 'maria@example.com')
  flow.review(DETAILS)
  return flow
}

describe('useWithdrawal', () => {
  it('starts a guest on the order\'s identity and an owner on its lines', () => {
    expect(useWithdrawal().step.value).toBe('identify')
    expect(useWithdrawal({ orderId: 3, email: 'owner@example.com', eligibility: makeWithdrawalEligibility() }).step.value).toBe('lines')
  })

  it('sends a guest\'s statement with the email, the key and the chosen units', async () => {
    const flow = await guestAtConfirmation()

    await flow.confirm()

    expect(sent()).toEqual([{
      orderId: 3,
      email: 'maria@example.com',
      key: expect.stringMatching(UUID),
      fullName: 'Μαρία Παπαδοπούλου',
      lines: [{ item: 11, quantity: 2 }],
      reason: '',
    }])
    expect(flow.step.value).toBe('done')
    expect(flow.statement.value).toEqual(makeWithdrawal())
  })

  it('sends an owner\'s statement with no email', async () => {
    const flow = useWithdrawal({ orderId: 3, email: 'owner@example.com', eligibility: makeWithdrawalEligibility() })
    flow.review(DETAILS)

    await flow.confirm()

    expect(sent()[0]).toEqual(expect.objectContaining({ orderId: 3, email: undefined }))
  })

  // Django mails the acknowledgement to the order's own address
  // (`order.withdrawals.service`), which the confirmation names.
  it('names the guest\'s entered email, and the owner\'s order email, as where the acknowledgement goes', async () => {
    const guest = useWithdrawal()
    expect(guest.acknowledgementEmail.value).toBeNull()
    await guest.identify(3, 'maria@example.com')
    expect(guest.acknowledgementEmail.value).toBe('maria@example.com')

    expect(useWithdrawal({ orderId: 3, email: 'owner@example.com', eligibility: makeWithdrawalEligibility() }).acknowledgementEmail.value)
      .toBe('owner@example.com')
  })

  it('makes no key before the confirmation step', async () => {
    const flow = useWithdrawal()
    await flow.identify(3, 'maria@example.com')

    expect(flow.key.value).toBeNull()
    flow.review(DETAILS)
    expect(flow.key.value).toMatch(UUID)
  })

  it('sends one request for a double tap, and the same key when the shopper retries', async () => {
    api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: failWith(502) })
    const flow = await guestAtConfirmation()

    await Promise.all([flow.confirm(), flow.confirm()])
    expect(sent()).toHaveLength(1)
    expect(flow.step.value).toBe('confirm')

    await flow.confirm()

    expect(sent().map(body => body.key)).toEqual([flow.key.value, flow.key.value])
  })

  it('keeps the key when the shopper goes back and sends the same statement after a lost answer', async () => {
    api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: failWith(502) })
    const flow = await guestAtConfirmation()
    await flow.confirm()
    const first = flow.key.value

    flow.back()
    flow.review({ ...DETAILS, lines: DETAILS.lines.map(line => ({ ...line })) })
    await flow.confirm()

    expect(sent().map(body => body.key)).toEqual([first, first])
  })

  it('keeps a statement\'s key when the dialog is closed and opened again after a lost answer', async () => {
    api.routes({ [SEND]: failWith(502) })
    const first = await guestAtConfirmation()
    await first.confirm()

    const reopened = await guestAtConfirmation()

    expect(reopened.key.value).toBe(first.key.value)
  })

  it('keeps a statement\'s key when another statement was reviewed in between', async () => {
    api.routes({ [SEND]: failWith(502) })
    const flow = await guestAtConfirmation()
    const first = flow.key.value
    await flow.confirm()

    flow.back()
    flow.review({ ...DETAILS, lines: [{ ...DETAILS.lines[0]!, quantity: 1 }] })
    flow.back()
    flow.review(DETAILS)

    expect(flow.key.value).toBe(first)
  })

  it('makes a new key for the same statement once Django recorded it', async () => {
    const flow = await guestAtConfirmation()
    await flow.confirm()

    const again = await guestAtConfirmation()

    expect(again.key.value).toMatch(UUID)
    expect(again.key.value).not.toBe(sent()[0]!.key)
  })

  it('makes a new key for a statement that says something else', async () => {
    const flow = await guestAtConfirmation()
    const first = flow.key.value

    flow.back()
    flow.review({ ...DETAILS, lines: [{ ...DETAILS.lines[0]!, quantity: 1 }] })
    await flow.confirm()

    expect(sent()[0]!.key).toMatch(UUID)
    expect(sent()[0]!.key).not.toBe(first)
  })

  it('sends nothing more once the statement is recorded', async () => {
    const flow = await guestAtConfirmation()

    await flow.confirm()
    await flow.confirm()

    expect(sent()).toHaveLength(1)
  })

  it.each(['withdrawal_quantity_exceeded', 'withdrawal_line_unavailable'])('reads the lines again and returns to them on %s', async (code) => {
    const left = makeWithdrawalEligibility({ lines: [{ item: 11, name: 'Κεραμική κούπα', quantity: 1 }] })
    let lookups = 0
    api.routes({
      [LOOKUP]: () => (lookups++ ? left : makeWithdrawalEligibility()),
      [SEND]: failWith(400, { lines: ['Changed.'], code }),
    })
    const flow = await guestAtConfirmation()

    await flow.confirm()

    expect(flow.step.value).toBe('lines')
    expect(flow.eligibility.value).toEqual(left)
    expect(flow.error.value?.code).toBe(code)
    expect(flow.key.value).toBeNull()
    expect(api.callsTo(LOOKUP).at(-1)!.options.body).toEqual({ orderId: 3, email: 'maria@example.com' })
  })

  it('reads an owner\'s lines again from the eligibility of the order', async () => {
    const left = makeWithdrawalEligibility({ lines: [{ item: 12, name: 'Λινή πετσέτα', quantity: 1 }] })
    api.routes({ [SEND]: failWith(400, { code: 'withdrawal_line_unavailable' }), [ELIGIBILITY]: left })
    const flow = useWithdrawal({ orderId: 3, email: 'owner@example.com', eligibility: makeWithdrawalEligibility() })
    flow.review(DETAILS)

    await flow.confirm()

    expect(flow.eligibility.value).toEqual(left)
    expect(flow.step.value).toBe('lines')
  })

  it('stays on the confirmation with the second failure when the lines cannot be read again', async () => {
    api.routes({ [SEND]: failWith(400, { code: 'withdrawal_quantity_exceeded' }), [ELIGIBILITY]: failWith(404, { code: 'withdrawal_not_available' }) })
    const flow = useWithdrawal({ orderId: 3, email: 'owner@example.com', eligibility: makeWithdrawalEligibility() })
    flow.review(DETAILS)

    await flow.confirm()

    expect(flow.step.value).toBe('confirm')
    expect(flow.error.value?.code).toBe('withdrawal_not_available')
  })

  it('keeps a guest on the order\'s identity when the lookup is refused', async () => {
    api.routes({ [LOOKUP]: failWith(404, { code: 'withdrawal_not_available' }) })
    const flow = useWithdrawal()

    await flow.identify(3, 'maria@example.com')

    expect(flow.step.value).toBe('identify')
    expect(flow.error.value?.code).toBe('withdrawal_not_available')
  })
})
