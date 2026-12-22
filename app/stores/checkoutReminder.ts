import * as z from 'zod'

/** A request about the guest's tick that did not go through. */
export interface CheckoutReminderFailure {
  kind: 'save' | 'withdraw'
  error: unknown
}

/** What the shopper asks for: the box for one cart, and the address to keep while it is ticked. */
interface Choice {
  cart: string
  ticked: boolean
  address: string | null
}

/**
 * What Django may hold for a cart: the address last sent to it, set as the
 * request starts, `''` when it may hold one this app cannot name (a save
 * that failed), or `null` once a withdrawal went through.
 */
interface Held {
  cart: string
  address: string | null
}

const zAddress = z.email().max(254)
const ENDPOINT = '/api/cart/checkout-reminder'

/**
 * A guest's consent to checkout reminders (`Checkout/ReminderOptIn.vue`),
 * held for as long as the app runs, so it stays while the shopper moves
 * between the steps and pages of one checkout. Until the shopper acts, the
 * box is drawn from the cart, which says whether Django holds a consent for
 * it (`checkoutReminderRequested`): after a reload it shows ticked, a
 * committed address replaces the stored one and an untick withdraws it,
 * though the app no longer knows the address.
 *
 * Django hears of it only with the box ticked and a valid address the
 * shopper committed, and hears at once when the box is unticked. Every
 * request runs in the background: nothing here holds up the order. The
 * actions never reject; they resolve with what failed, for the box to say.
 *
 * What the shopper asks for and what Django may hold are kept apart: an
 * address sent once is withdrawn however the box and the field changed since.
 */
export const useCheckoutReminderStore = defineStore('checkoutReminder', () => {
  const cartStore = useCartStore()
  const choice = shallowRef<Choice | null>(null)
  let held: Held | null = null
  /** What the cart itself says of `cart`: whether Django holds a consent for it. */
  const requested = (cart: string) => cartStore.cart?.uuid === cart && cartStore.cart.checkoutReminderRequested

  // A tick belongs to its cart: the cart of the next order starts unticked.
  const ticked = computed(() => {
    const cart = cartStore.cart?.uuid
    if (!cart) return false
    return choice.value?.cart === cart ? choice.value.ticked : requested(cart)
  })

  const heldFor = (cart: string) => (held?.cart === cart ? held.address : requested(cart) ? '' : null)

  // One request at a time, in the order the shopper acted: a DELETE must
  // never overtake the POST it takes back.
  let queue: Promise<unknown> = Promise.resolve()
  function inTurn<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task)
    queue = result
    return result
  }

  async function withdraw(cart: string): Promise<CheckoutReminderFailure | null> {
    try {
      await $api(ENDPOINT, { method: 'DELETE' })
      held = { cart, address: null }
      return null
    }
    catch (error) {
      return { kind: 'withdraw', error }
    }
  }

  /**
   * Bring Django in line with what the shopper asks for now. A later action
   * takes this turn's place and brings it in line itself.
   */
  function sync(): Promise<CheckoutReminderFailure | null> {
    const asked = choice.value!
    return inTurn(async () => {
      if (choice.value !== asked) return null
      const wanted = asked.ticked ? asked.address : null
      const kept = heldFor(asked.cart)

      if (wanted === null) {
        if (kept === null) return null
        const failure = await withdraw(asked.cart)
        // The box never shows a withdrawal that did not happen.
        if (failure && choice.value === asked) choice.value = { cart: asked.cart, ticked: true, address: kept || null }
        return failure
      }

      if (wanted === kept) return null
      held = { cart: asked.cart, address: wanted }
      try {
        await $api(ENDPOINT, { method: 'POST', body: { email: wanted, consent: true } })
        return null
      }
      catch (error) {
        // It may still have reached Django, or not: a later turn sends again.
        held = { cart: asked.cart, address: '' }
        if (choice.value !== asked) return null
        // Nothing may stay kept for a box that shows unticked.
        const unticked: Choice = { cart: asked.cart, ticked: false, address: null }
        choice.value = unticked
        const failure = await withdraw(asked.cart)
        if (failure) {
          if (kept !== null) {
            if (choice.value === unticked) choice.value = { cart: asked.cart, ticked: true, address: kept || null }
            return failure
          }
          log.warn({ action: 'checkoutReminder:withdraw', error: failure.error })
        }
        return { kind: 'save', error }
      }
    })
  }

  /**
   * The address the shopper committed (the field's `change`, or the one in
   * it when the box is ticked). Nothing is sent without the tick, or for
   * the address already sent; an address that stopped being one takes the
   * sent one back.
   */
  async function commit(email: string): Promise<CheckoutReminderFailure | null> {
    const cart = cartStore.cart?.uuid
    if (!cart || !ticked.value) return null
    const address = zAddress.safeParse(email).success ? email : null
    // The same request again would take the place of the one on its way, and
    // its failure would be nobody's to handle.
    if (address !== null && choice.value?.cart === cart && choice.value.address === address) return null
    choice.value = { cart, ticked: true, address }
    return sync()
  }

  /** The shopper ticked or unticked the box. */
  async function setTicked(value: boolean, email: string): Promise<CheckoutReminderFailure | null> {
    const cart = cartStore.cart?.uuid
    if (!cart) return null
    choice.value = { cart, ticked: value, address: null }
    return value ? commit(email) : sync()
  }

  /**
   * The order exists: Django deleted what it kept, and the next one asks
   * anew. Said of the ordered cart, whose copy here may still say a consent
   * is held.
   */
  function reset() {
    const cart = cartStore.cart?.uuid
    choice.value = cart ? { cart, ticked: false, address: null } : null
    held = cart ? { cart, address: null } : null
  }

  return { ticked, setTicked, commit, reset }
})
