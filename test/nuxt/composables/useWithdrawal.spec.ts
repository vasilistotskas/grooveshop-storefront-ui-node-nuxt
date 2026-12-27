import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { failWith } from '~~/test/helpers/api'
import { makeGiftCardWithdrawal, makeGiftCardWithdrawalOffer, makeWithdrawal, makeWithdrawalEligibility } from '~~/test/fixtures/withdrawal'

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
const CARD_LOOKUP = '/api/giftcard/withdrawal/lookup'
const CARD_SEND = '/api/giftcard/withdrawal'
const ELIGIBILITY = '/api/orders/3/withdrawal-eligibility'

const ORDER: WithdrawalSubject = { kind: 'order', number: 3, email: 'maria@example.com' }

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
  await flow.identify(ORDER)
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

  describe('keeps the page from being loaded again', () => {
    // As `app.vue` calls it.
    const app = effectScope()
    beforeAll(() => app.run(useWithdrawalHold))
    afterAll(() => app.stop())

    it('from the send until Django answered it', async () => {
      const { held } = usePageHold()
      api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: failWith(504) })
      const flow = await guestAtConfirmation()
      expect(held.value).toBe(false)

      const sending = flow.confirm()
      expect(held.value).toBe(true)
      await sending
      expect(held.value).toBe(true)

      api.routes({ [SEND]: makeWithdrawal() })
      await flow.confirm()
      expect([flow.step.value, held.value]).toEqual(['done', false])
    })

    it('no longer once Django refused it', async () => {
      const { held } = usePageHold()
      api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: failWith(400, { detail: 'x', code: 'invalid' }) })
      const flow = await guestAtConfirmation()
      await flow.confirm()
      expect([flow.step.value, held.value]).toEqual(['confirm', false])
    })

    // The shopper's right by law: Django refused the old token and recorded nothing, so the statement goes again at once.
    it('no longer once it was refused for a token replaced meanwhile, and it is sent again at once', async () => {
      const { held } = usePageHold()
      api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: failWith(SESSION_REPLACED) })
      const flow = await guestAtConfirmation()
      await flow.confirm()
      expect([flow.step.value, flow.pending.value, held.value]).toEqual(['confirm', false, false])

      api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: makeWithdrawal() })
      await flow.confirm()
      expect([flow.step.value, held.value, sent()[1]]).toEqual(['done', false, sent()[0]])
    })

    // Django refused the token before it looked at the statement: the first send may still be recorded.
    it.each([401, SESSION_REPLACED])('still when the repeat of an unanswered one is refused with a %i', async (status) => {
      const { held } = usePageHold()
      api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: failWith(502) })
      const flow = await guestAtConfirmation()
      await flow.confirm()

      api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: failWith(status) })
      await flow.confirm()
      expect(held.value).toBe(true)

      api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: makeWithdrawal() })
      await flow.confirm()
      expect([flow.step.value, held.value, new Set(sent().map(({ key }) => key)).size]).toEqual(['done', false, 1])
    })

    it('still when Django\'s answer could not be read: it may be recorded', async () => {
      const { held } = usePageHold()
      api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: failWith(UNREADABLE_ANSWER) })
      const flow = await guestAtConfirmation()
      await flow.confirm()
      expect(held.value).toBe(true)
    })

    it('also after the dialog of a statement without an answer is closed, until it is sent again and answered', async () => {
      const { held } = usePageHold()
      api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: failWith(502) })
      const dialog = effectScope()
      const first = await dialog.run(guestAtConfirmation)!
      await first.confirm()
      dialog.stop()
      expect(held.value).toBe(true)

      api.routes({ [LOOKUP]: makeWithdrawalEligibility(), [SEND]: makeWithdrawal() })
      await (await guestAtConfirmation()).confirm()
      expect(held.value).toBe(false)
    })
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
    await guest.identify(ORDER)
    expect(guest.acknowledgementEmail.value).toBe('maria@example.com')

    expect(useWithdrawal({ orderId: 3, email: 'owner@example.com', eligibility: makeWithdrawalEligibility() }).acknowledgementEmail.value)
      .toBe('owner@example.com')
  })

  it('makes no key before the confirmation step', async () => {
    const flow = useWithdrawal()
    await flow.identify(ORDER)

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
    expect(flow.offer.value).toEqual(left)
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

    expect(flow.offer.value).toEqual(left)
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

  describe('for a gift card purchase', () => {
    const GIFT_CARD: WithdrawalSubject = { kind: 'gift_card', number: 3, email: 'maria@example.com' }
    const WHOLE = { ...DETAILS, lines: [] }

    beforeEach(() => {
      api.routes({ [CARD_LOOKUP]: makeGiftCardWithdrawalOffer(), [CARD_SEND]: makeGiftCardWithdrawal(), [LOOKUP]: makeWithdrawalEligibility(), [SEND]: failWith(502) })
    })

    it('reads and sends it by its own number, never as an order', async () => {
      const flow = useWithdrawal()
      await flow.identify(GIFT_CARD)
      expect(flow.offer.value).toEqual(makeGiftCardWithdrawalOffer())
      flow.review(WHOLE)
      await flow.confirm()

      expect(api.callsTo(CARD_LOOKUP).map(call => call.options.body)).toEqual([{ purchaseId: 3, email: 'maria@example.com' }])
      expect(api.callsTo(CARD_SEND).map(call => call.options.body)).toEqual([{
        purchaseId: 3,
        email: 'maria@example.com',
        key: expect.stringMatching(UUID),
        fullName: 'Μαρία Παπαδοπούλου',
        reason: '',
      }])
      expect(api.callsTo(LOOKUP)).toEqual([])
      expect(api.callsTo(SEND)).toEqual([])
      expect(flow.statement.value).toEqual(makeGiftCardWithdrawal())
      expect(flow.step.value).toBe('done')
    })

    it('names no address for the acknowledgement of one bought signed in', async () => {
      const flow = useWithdrawal()
      await flow.identify({ kind: 'gift_card', number: 3 })

      expect(flow.step.value).toBe('lines')
      expect(flow.acknowledgementEmail.value).toBeNull()
    })

    it('keeps the key for a retry after a lost answer, and shares none with the order of the same number', async () => {
      api.routes({ [CARD_LOOKUP]: makeGiftCardWithdrawalOffer(), [CARD_SEND]: failWith(502), [LOOKUP]: makeWithdrawalEligibility(), [SEND]: failWith(502) })
      const card = useWithdrawal()
      await card.identify(GIFT_CARD)
      card.review(WHOLE)
      await card.confirm()
      await card.confirm()

      const order = useWithdrawal()
      await order.identify(ORDER)
      order.review(WHOLE)

      const keys = api.callsTo(CARD_SEND).map(call => (call.options.body as { key: string }).key)
      expect(keys).toEqual([card.key.value, card.key.value])
      expect(order.key.value).not.toBe(card.key.value)
    })
  })

  it('keeps a guest on the order\'s identity when the lookup is refused', async () => {
    api.routes({ [LOOKUP]: failWith(404, { code: 'withdrawal_not_available' }) })
    const flow = useWithdrawal()

    await flow.identify(ORDER)

    expect(flow.step.value).toBe('identify')
    expect(flow.error.value?.code).toBe('withdrawal_not_available')
  })
})
