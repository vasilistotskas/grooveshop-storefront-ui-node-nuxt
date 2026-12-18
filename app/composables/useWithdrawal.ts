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
  /** The order's email: where Django sends the acknowledgement of receipt. */
  email: string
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
 * same one, so Django records and mails the statement once. A send whose
 * answer was lost may have been recorded, and sending it again under a new
 * key would record it twice, so the keys live in app state (`useState`), one
 * per statement as written: going `back`, reviewing another statement first,
 * or closing and reopening the order page's dialog all reuse the key of a
 * statement already tried. Changed details make a new key; a key is dropped
 * once Django answered (recorded, or refused having written nothing). Lines Django no longer
 * offers are read again and shown with its reason.
 */
export function useWithdrawal(owner?: WithdrawalOwner) {
  const step = ref<WithdrawalStep>(owner ? 'lines' : 'identify')
  const order = shallowRef<{ orderId: number, email?: string } | null>(owner ? { orderId: owner.orderId } : null)
  /**
   * The address the acknowledgement of receipt goes to: what a guest typed
   * for the order, or the signed-in owner's order's own email (Django mails
   * the order's address in both cases, `order.withdrawals.service`).
   */
  const acknowledgementEmail = computed(() => owner?.email ?? order.value?.email ?? null)
  const eligibility = shallowRef<OrderWithdrawalEligibility | null>(owner?.eligibility ?? null)
  const details = shallowRef<WithdrawalDetails | null>(null)
  const statement = shallowRef<OrderWithdrawal | null>(null)
  const key = ref<string | null>(null)
  /** Each statement tried and not yet answered, as written, to its key. */
  const keys = useState<Record<string, string>>('withdrawal-keys', () => ({}))
  let said: string | null = null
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
    said = JSON.stringify({ orderId: order.value?.orderId, ...next })
    const made = keys.value[said] ?? crypto.randomUUID()
    keys.value[said] = made
    key.value = made
    error.value = null
    step.value = 'confirm'
  }

  /** Django answered the statement: its key is spent. */
  function forget() {
    const spent = said
    if (spent) keys.value = Object.fromEntries(Object.entries(keys.value).filter(([written]) => written !== spent))
    key.value = null
    said = null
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
      forget()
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
        forget()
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

  return { step, order, acknowledgementEmail, eligibility, details, statement, key, pending, error, identify, review, back, confirm }
}
