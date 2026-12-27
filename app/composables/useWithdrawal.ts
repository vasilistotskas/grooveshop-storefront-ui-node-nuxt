/** Django's 400 codes for lines that changed since they were read. */
const STALE_LINES_CODES: readonly string[] = ['withdrawal_line_unavailable', 'withdrawal_quantity_exceeded']

export type WithdrawalStep = 'identify' | 'lines' | 'confirm' | 'done'

/** The purchase a statement is about, as its buyer names it. */
export interface WithdrawalSubject {
  kind: PurchaseKind
  /** The order's number, or the gift card purchase's: two different numbers. */
  number: number
  /** What it was bought with; left out by the signed-in buyer it belongs to. */
  email?: string
}

/** What is still open on it: an order's lines, or what a gift card's buyer would get back. */
export type WithdrawalOffer = OrderWithdrawalEligibility | GiftCardWithdrawalOffer

/** The statement as Django recorded it. */
export type WithdrawalStatement = OrderWithdrawal | GiftCardWithdrawal

/** What the shopper filled in on the first step: the statement's content. */
export interface WithdrawalDetails {
  fullName: string
  reason: string
  /** Empty for a gift card, which is withdrawn from whole. */
  lines: Array<{ item: number, name: string, quantity: number }>
}

/** A signed-in owner's order, with what is open on it as the caller read it. */
export interface WithdrawalOwner {
  orderId: number
  /** The order's email: where Django sends the acknowledgement of receipt. */
  email: string
  eligibility: OrderWithdrawalEligibility
}

/** Each statement reviewed and not yet recorded, as written: its key, and whether it was sent and no answer came. */
const useStatementKeys = () => useState<Record<string, { key: string, unanswered: boolean }>>('withdrawal-keys', () => ({}))

/**
 * Keeps the page from being loaded again while Django may hold a statement it has
 * not answered (`usePageHold`): the key that lets it be sent again without being
 * recorded twice is in this page alone. For the whole app (`app.vue`), as the keys
 * outlive the dialog the statement was written in.
 */
export function useWithdrawalHold(): void {
  const keys = useStatementKeys()
  usePageHold().holdWhile(() => Object.values(keys.value).some(({ unanswered }) => unanswered))
}

/** Reads what `subject` can still be withdrawn from. */
function readOffer({ kind, number, email }: WithdrawalSubject): Promise<WithdrawalOffer> {
  if (kind === 'gift_card') {
    return $api<GiftCardWithdrawalOffer>('/api/giftcard/withdrawal/lookup', { method: 'POST', body: { purchaseId: number, email } })
  }
  return email === undefined
    ? $api<OrderWithdrawalEligibility>(`/api/orders/${number}/withdrawal-eligibility`)
    : $api<OrderWithdrawalEligibility>('/api/orders/withdrawal/lookup', { method: 'POST', body: { orderId: number, email } })
}

/** Sends the statement `written` about `subject`, under its `key`. */
function sendStatement({ kind, number, email }: WithdrawalSubject, { fullName, reason, lines }: WithdrawalDetails, key: string): Promise<WithdrawalStatement> {
  return kind === 'gift_card'
    ? $api<GiftCardWithdrawal>('/api/giftcard/withdrawal', {
        method: 'POST',
        body: { purchaseId: number, email, key, fullName, reason },
      })
    : $api<OrderWithdrawal>('/api/orders/withdrawal', {
        method: 'POST',
        body: { orderId: number, email, key, fullName, lines: lines.map(({ item, quantity }) => ({ item, quantity })), reason },
      })
}

/**
 * The withdrawal function's flow (art. 11a of Directive 2011/83/EU), apart
 * from its drawing (`Withdrawal/*`): what the statement is about (an order or
 * a gift card purchase), what can be withdrawn from, the statement being
 * written and its confirmation.
 *
 * The page's form starts by naming the purchase (`identify`); a signed-in
 * owner's order page starts on its lines. Opening the confirmation step
 * (`review`) makes the statement's `key` for what it says: every retry and
 * double tap sends the same one, so Django records and mails the statement once. A send whose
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
  const subject = shallowRef<WithdrawalSubject | null>(owner ? { kind: 'order', number: owner.orderId } : null)
  /**
   * The address the acknowledgement of receipt goes to: what was typed for
   * the purchase, or the signed-in owner's order's own email (Django mails
   * the purchase's address in every case, `order.withdrawals.service` and
   * `giftcard.withdrawals`). `null` for a gift card bought signed in, whose
   * address Django does not tell before the statement.
   */
  const acknowledgementEmail = computed(() => owner?.email ?? subject.value?.email ?? null)
  const offer = shallowRef<WithdrawalOffer | null>(owner?.eligibility ?? null)
  const details = shallowRef<WithdrawalDetails | null>(null)
  const statement = shallowRef<WithdrawalStatement | null>(null)
  const key = ref<string | null>(null)
  const keys = useStatementKeys()
  let said: string | null = null
  const pending = ref(false)
  const error = shallowRef<DescribedApiError | null>(null)

  function fail(action: string, cause: unknown): DescribedApiError {
    const described = describeApiError(cause)
    log.error({ action, code: described.code, error: cause })
    return described
  }

  async function identify(named: WithdrawalSubject) {
    if (pending.value) return
    pending.value = true
    error.value = null
    try {
      offer.value = await readOffer(named)
      subject.value = named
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
    said = JSON.stringify({ kind: subject.value?.kind, number: subject.value?.number, ...next })
    keys.value[said] ??= { key: crypto.randomUUID(), unanswered: false }
    key.value = keys.value[said]!.key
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
    const target = subject.value
    const written = details.value
    if (pending.value || step.value !== 'confirm' || !target || !written || !key.value) return
    pending.value = true
    const attempt = keys.value[said!]!
    const before = attempt.unanswered
    attempt.unanswered = true
    error.value = null
    try {
      statement.value = await sendStatement(target, written, key.value)
      forget()
      step.value = 'done'
    }
    catch (cause) {
      attempt.unanswered = openAfter(cause, { before, sent: true }) ?? false
      const refused = fail('withdrawal:confirm', cause)
      if (!refused.code || !STALE_LINES_CODES.includes(refused.code)) {
        error.value = refused
        return
      }
      try {
        offer.value = await readOffer(target)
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

  return { step, subject, acknowledgementEmail, offer, details, statement, key, pending, error, identify, review, back, confirm }
}
