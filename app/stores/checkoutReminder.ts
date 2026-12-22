import * as z from 'zod'

/** A request about the guest's tick that did not go through. */
export interface CheckoutReminderFailure {
  kind: 'save' | 'withdraw'
  error: unknown
}

/** The box of one cart. */
interface Tick {
  cart: string
  ticked: boolean
  /** The address Django was last asked to keep; `null` when this page did not send one. */
  address: string | null
  /** Whether Django holds an address for the cart, or was just asked to. */
  held: boolean
}

function unticked(cart: string): Tick {
  return { cart, ticked: false, address: null, held: false }
}

const zAddress = z.email().max(254)
const ENDPOINT = '/api/cart/checkout-reminder'

/**
 * A guest's consent to checkout reminders (`Checkout/ReminderOptIn.vue`).
 * The box starts unticked. It is ticked on a later visit only when the
 * cart says Django still holds the shopper's consent for it
 * (`checkoutReminderRequested`), so it can be taken back there; until the
 * cart is fetched again, what the shopper did on this page counts.
 *
 * Django hears of it only with the box ticked and a valid address the
 * shopper committed, and hears at once when the box is unticked. Every
 * request runs in the background: nothing here holds up the order. The
 * actions never reject; they resolve with what failed, for the box to say.
 */
export const useCheckoutReminderStore = defineStore('checkoutReminder', () => {
  const cartStore = useCartStore()
  const choice = shallowRef<Tick | null>(null)
  // A tick belongs to its cart: the next order's cart starts from its own.
  const current = computed<Tick | null>(() => {
    const cart = cartStore.cart
    if (!cart) return null
    if (choice.value?.cart === cart.uuid) return choice.value
    const held = cart.checkoutReminderRequested
    return { cart: cart.uuid, ticked: held, address: null, held }
  })
  const ticked = computed(() => current.value?.ticked ?? false)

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
  async function withdraw(kept: Tick | null, replaced: Tick): Promise<CheckoutReminderFailure | null> {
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
      if (choice.value === replaced) choice.value = kept
      return { kind: 'withdraw', error }
    }
  }

  /**
   * The address the shopper committed (the field's `change`, or the one in
   * it when the box is ticked). Nothing is sent without the tick, or for
   * the address already sent; an address that stopped being one takes the
   * held one back.
   */
  async function commit(email: string): Promise<CheckoutReminderFailure | null> {
    const before = current.value
    if (!before?.ticked) return null
    const address = zAddress.safeParse(email).success ? email : null
    if (address === null ? !before.held : address === before.address) return null
    const next: Tick = { cart: before.cart, ticked: true, address, held: address !== null }
    choice.value = next
    const kept = before.held ? before : null
    return inTurn(async () => {
      // A later action took this one's place before its turn.
      if (choice.value !== next) return null
      if (address === null) return withdraw(kept, next)
      try {
        await $api(ENDPOINT, { method: 'POST', body: { email: address, consent: true } })
        return null
      }
      catch (error) {
        if (choice.value !== next) return null
        // Nothing may stay kept for a box that shows unticked.
        const off = unticked(next.cart)
        choice.value = off
        return await withdraw(kept, off) ?? { kind: 'save', error }
      }
    })
  }

  /** The shopper ticked or unticked the box. */
  async function setTicked(value: boolean, email: string): Promise<CheckoutReminderFailure | null> {
    const before = current.value
    if (!before) return null
    if (value) {
      choice.value = { cart: before.cart, ticked: true, address: null, held: before.held }
      return commit(email)
    }
    const off = unticked(before.cart)
    choice.value = off
    return before.held ? inTurn(() => withdraw(before, off)) : null
  }

  /** The order exists: Django deleted what it kept, and the next one asks anew. */
  function reset() {
    const cart = cartStore.cart?.uuid
    choice.value = cart ? unticked(cart) : null
  }

  return { ticked, setTicked, commit, reset }
})
