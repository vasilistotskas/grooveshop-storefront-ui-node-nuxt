import * as z from 'zod'

/** A request about the guest's tick that did not go through. */
export interface CheckoutReminderFailure {
  kind: 'save' | 'withdraw'
  error: unknown
}

/** The tick: the cart it was given for, and the address Django was last asked to keep. */
interface Tick {
  cart: string
  address: string | null
}

const zAddress = z.email().max(254)
const ENDPOINT = '/api/cart/checkout-reminder'

/**
 * A guest's consent to checkout reminders (`Checkout/ReminderOptIn.vue`),
 * held for as long as the app runs, so it stays while the shopper moves
 * between the steps and pages of one checkout. It is never restored from
 * anywhere: the box starts unticked.
 *
 * Django hears of it only with the box ticked and a valid address the
 * shopper committed, and hears at once when the box is unticked. Every
 * request runs in the background: nothing here holds up the order. The
 * actions never reject; they resolve with what failed, for the box to say.
 */
export const useCheckoutReminderStore = defineStore('checkoutReminder', () => {
  const cartStore = useCartStore()
  const tick = shallowRef<Tick | null>(null)
  // A tick belongs to its cart: the cart of the next order starts unticked.
  const ticked = computed(() => tick.value !== null && tick.value.cart === cartStore.cart?.uuid)

  // One request at a time, in the order the shopper acted: a DELETE must
  // never overtake the POST it takes back.
  let queue: Promise<unknown> = Promise.resolve()
  function inTurn<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task)
    queue = result
    return result
  }

  /**
   * Ask Django to forget the address. When that fails while it holds one
   * (`kept`), the box goes back to ticked, unless the shopper has acted
   * since (`replaced`), so it never shows a withdrawal that did not happen.
   */
  async function withdraw(kept: Tick | null, replaced: Tick | null): Promise<CheckoutReminderFailure | null> {
    try {
      await $api(ENDPOINT, { method: 'DELETE' })
      return null
    }
    catch (error) {
      // A cart Django no longer has took the address with it.
      if (apiErrorBodyOf(error)?.code === 'cart_not_found') return null
      if (!kept) {
        log.warn({ action: 'checkoutReminder:withdraw', error })
        return null
      }
      if (tick.value === replaced) tick.value = kept
      return { kind: 'withdraw', error }
    }
  }

  /**
   * The address the shopper committed (the field's `change`, or the one in
   * it when the box is ticked). Nothing is sent without the tick, or for
   * the address already sent; an address that stopped being one takes the
   * sent one back.
   */
  async function commit(email: string): Promise<CheckoutReminderFailure | null> {
    const current = tick.value
    if (!current || !ticked.value) return null
    const address = zAddress.safeParse(email).success ? email : null
    if (address === current.address) return null
    const kept = current.address === null ? null : current
    const next: Tick = { cart: current.cart, address }
    tick.value = next
    return inTurn(async () => {
      // A later action took this one's place before its turn.
      if (tick.value !== next) return null
      if (address === null) return withdraw(kept, next)
      try {
        await $api(ENDPOINT, { method: 'POST', body: { email: address, consent: true } })
        return null
      }
      catch (error) {
        if (tick.value !== next) return null
        // Nothing may stay kept for a box that shows unticked.
        tick.value = null
        return await withdraw(kept, null) ?? { kind: 'save', error }
      }
    })
  }

  /** The shopper ticked or unticked the box. */
  async function setTicked(value: boolean, email: string): Promise<CheckoutReminderFailure | null> {
    const cart = cartStore.cart?.uuid
    if (value) {
      if (!cart) return null
      tick.value = { cart, address: null }
      return commit(email)
    }
    const kept = ticked.value && tick.value?.address ? tick.value : null
    tick.value = null
    return kept ? inTurn(() => withdraw(kept, null)) : null
  }

  /** The order exists: Django deleted what it kept, and the next one asks anew. */
  function reset() {
    tick.value = null
  }

  return { ticked, setTicked, commit, reset }
})
