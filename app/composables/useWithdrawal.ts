/** Django's 400 codes for lines that changed since they were read. */
const STALE_LINES_CODES: readonly string[] = ['withdrawal_line_unavailable', 'withdrawal_quantity_exceeded']

export type WithdrawalStep = 'identify' | 'lines' | 'confirm' | 'done'

/** What the shopper filled in on the first step: the statement's content. */
export interface WithdrawalDetails {
  fullName: string
  reason: string
  lines: Array<{ item: number, name: string, quantity: number }>
}

/** A signed-in owner's order, with what is open on it as the caller read it. */
export interface WithdrawalOwner {
  orderId: number
  eligibility: OrderWithdrawalEligibility
}

/**
 * The withdrawal function's flow (art. 11a of Directive 2011/83/EU), apart
 * from its drawing (`Withdrawal/*`): who the order is, what can be withdrawn
 * from, the statement being written and its confirmation.
 *
 * A guest starts by naming the order (`identify`); a signed-in owner starts
 * on its lines. Opening the confirmation step (`review`) makes the
 * statement's `key` for what it says: every retry and double tap sends the
 * same one, so Django records and mails the statement once. Going `back`
 * keeps it, and reviewing the same statement again reuses it: a send whose
 * answer was lost may have been recorded, and sending it again under a new
 * key would record it twice. Changed details make a new key. Lines Django no longer
 * offers are read again and shown with its reason.
 */
export function useWithdrawal(owner?: WithdrawalOwner) {
  const step = ref<WithdrawalStep>(owner ? 'lines' : 'identify')
  const order = shallowRef<{ orderId: number, email?: string } | null>(owner ? { orderId: owner.orderId } : null)
  const eligibility = shallowRef<OrderWithdrawalEligibility | null>(owner?.eligibility ?? null)
  const details = shallowRef<WithdrawalDetails | null>(null)
  const statement = shallowRef<OrderWithdrawal | null>(null)
  const key = ref<string | null>(null)
  /** The details `key` was made for, as sent. */
  let keyFor: string | null = null
  const pending = ref(false)
  const error = shallowRef<DescribedApiError | null>(null)

  function readLines({ orderId, email }: { orderId: number, email?: string }) {
    return email === undefined
      ? $api<OrderWithdrawalEligibility>(`/api/orders/${orderId}/withdrawal-eligibility`)
      : $api<OrderWithdrawalEligibility>('/api/orders/withdrawal/lookup', { method: 'POST', body: { orderId, email } })
  }

  function fail(action: string, cause: unknown): DescribedApiError {
    const described = describeApiError(cause)
    log.error({ action, code: described.code, error: cause })
    return described
  }

  async function identify(orderId: number, email: string) {
    if (pending.value) return
    pending.value = true
    error.value = null
    try {
      eligibility.value = await readLines({ orderId, email })
      order.value = { orderId, email }
      details.value = null
      step.value = 'lines'
    }
    catch (cause) {
      error.value = fail('withdrawal:lookup', cause)
    }
    finally {
      pending.value = false
    }
  }

  function review(next: WithdrawalDetails) {
    details.value = next
    const said = JSON.stringify({ orderId: order.value?.orderId, ...next })
    if (!key.value || keyFor !== said) {
      key.value = crypto.randomUUID()
      keyFor = said
    }
    error.value = null
    step.value = 'confirm'
  }

  function back() {
    error.value = null
    step.value = 'lines'
  }

  async function confirm() {
    const target = order.value
    const written = details.value
    if (pending.value || step.value !== 'confirm' || !target || !written || !key.value) return
    pending.value = true
    error.value = null
    try {
      statement.value = await $api<OrderWithdrawal>('/api/orders/withdrawal', {
        method: 'POST',
        body: {
          orderId: target.orderId,
          email: target.email,
          key: key.value,
          fullName: written.fullName,
          lines: written.lines.map(({ item, quantity }) => ({ item, quantity })),
          reason: written.reason,
        },
      })
      step.value = 'done'
    }
    catch (cause) {
      const refused = fail('withdrawal:confirm', cause)
      if (!refused.code || !STALE_LINES_CODES.includes(refused.code)) {
        error.value = refused
        return
      }
      try {
        eligibility.value = await readLines(target)
        // Django wrote nothing: the next statement is a new one.
        key.value = null
        keyFor = null
        step.value = 'lines'
        error.value = refused
      }
      catch (rereadCause) {
        error.value = fail('withdrawal:reread', rereadCause)
      }
    }
    finally {
      pending.value = false
    }
  }

  return { step, order, eligibility, details, statement, key, pending, error, identify, review, back, confirm }
}
