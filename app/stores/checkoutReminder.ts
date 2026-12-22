import * as z from 'zod'

/** A request about the guest's tick that did not go through. */
export interface CheckoutReminderFailure {
  kind: 'save' | 'withdraw'
  error: unknown
}

/**
 * What the shopper asks for: the box for one cart, and the address to keep
 * while it is ticked. `tick` numbers the tick given in this tab, `null` for
 * a box ticked only because the cart says it was.
 */
interface Choice {
  cart: string
  ticked: boolean
  address: string | null
  tick: number | null
}

/**
 * What Django may hold for a cart: the address last sent to it, set as the
 * request starts, `''` when it may hold one this app cannot name (a request
 * that failed), or `null` once it holds none.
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
 * box is drawn from the cart, which says whether the guest ticked it and did
 * not take it back (`checkoutReminderRequested`), never whether an email will
 * go out: after a reload it shows ticked, a committed address replaces the
 * one sent before and an untick withdraws it, though the app no longer knows
 * the address.
 *
 * Django hears of it only with the box ticked and a valid address the
 * shopper committed, and hears at once when the box is unticked. Every
 * request runs in the background: nothing here holds up the order. The
 * actions never reject; they resolve with what failed, for the box to say.
 *
 * What the shopper asks for and what Django may hold are kept apart: an
 * address sent once is withdrawn however the box and the field changed since.
 *
 * Another tab can take the consent back, and an answer can be lost on its
 * way, so Django is asked again (`stands`) where this tab cannot know: before
 * an address change relies on a consent already given, and after a withdrawal
 * that failed. Only a tick gives a consent, never an address change.
 */
export const useCheckoutReminderStore = defineStore('checkoutReminder', () => {
  const cartStore = useCartStore()
  const choice = shallowRef<Choice | null>(null)
  let held: Held | null = null
  let ticks = 0
  /** The last tick of this tab Django took: from then on another tab can take it back. */
  let taken: number | null = null
  /** What the cart itself says of `cart`: whether its guest ticked the box and did not take it back. */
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

  /** Whether the tick given for `cart` stands at Django now. Rejects when it cannot be asked. */
  async function stands(cart: string): Promise<boolean> {
    const now = await $api<RetrieveCartResponse | null>('/api/cart')
    return now?.uuid === cart && now.checkoutReminderRequested
  }

  /**
   * Take the consent back. A request that failed may still have reached
   * Django, so the failure says whether the consent `stands`, or `null` when
   * that cannot be read either; one that no longer stands is no failure.
   */
  async function withdraw(cart: string): Promise<{ error: unknown, stands: true | null } | null> {
    try {
      await $api(ENDPOINT, { method: 'DELETE' })
    }
    catch (error) {
      const standing = await stands(cart).catch(() => null)
      if (standing !== false) {
        held = { cart, address: '' }
        return { error, stands: standing }
      }
    }
    held = { cart, address: null }
    return null
  }

  /**
   * Bring Django in line with what the shopper asks for now. A later action
   * takes this turn's place and brings it in line itself.
   */
  function sync(): Promise<CheckoutReminderFailure | null> {
    const asked = choice.value!
    return inTurn(async () => {
      if (choice.value !== asked) return null
      const { cart } = asked
      const wanted = asked.ticked ? asked.address : null
      const kept = heldFor(cart)
      // The box as the cart shows it, its address unknown here: the next
      // address committed is sent.
      const asHeld: Choice = { cart, ticked: true, address: null, tick: null }
      const unticked: Choice = { cart, ticked: false, address: null, tick: null }
      if (wanted === kept) {
        if (wanted !== null) taken = asked.tick
        return null
      }

      // The consent this relies on was given earlier: another tab may have
      // taken it back since, and only a new tick may give it again.
      if (asked.ticked && kept !== null && (asked.tick === null || asked.tick === taken)) {
        try {
          if (!await stands(cart)) {
            held = { cart, address: null }
            if (choice.value === asked) choice.value = unticked
            return null
          }
        }
        catch (error) {
          if (choice.value === asked) choice.value = asHeld
          return { kind: 'save', error }
        }
        if (choice.value !== asked) return null
      }

      if (wanted === null) {
        const failure = await withdraw(cart)
        if (!failure) return null
        // The box never shows a withdrawal that did not happen.
        if (choice.value === asked) choice.value = asHeld
        return { kind: 'withdraw', error: failure.error }
      }

      held = { cart, address: wanted }
      try {
        await $api(ENDPOINT, { method: 'POST', body: { email: wanted, consent: true } })
        taken = asked.tick
        return null
      }
      catch (error) {
        // It may still have reached Django, or not: a later turn sends again.
        held = { cart, address: '' }
        if (choice.value !== asked) return null
        // Nothing may stay kept for a box that shows unticked.
        choice.value = unticked
        const failure = await withdraw(cart)
        if (!failure) return { kind: 'save', error }
        if (kept === null && failure.stands === null) {
          log.warn({ action: 'checkoutReminder:withdraw', error: failure.error })
          return { kind: 'save', error }
        }
        if (choice.value === unticked) choice.value = asHeld
        // With none held before, the consent that stands is the one just asked for.
        return kept === null ? null : { kind: 'withdraw', error: failure.error }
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
    choice.value = { cart, ticked: true, address, tick: choice.value?.cart === cart ? choice.value.tick : null }
    return sync()
  }

  /** The shopper ticked or unticked the box. */
  async function setTicked(value: boolean, email: string): Promise<CheckoutReminderFailure | null> {
    const cart = cartStore.cart?.uuid
    if (!cart) return null
    choice.value = { cart, ticked: value, address: null, tick: value ? ++ticks : null }
    return value ? commit(email) : sync()
  }

  /**
   * The order exists: Django deleted what it kept, and the next one asks
   * anew. Said of the ordered cart, whose copy here may still say a consent
   * is held.
   */
  function reset() {
    const cart = cartStore.cart?.uuid
    choice.value = cart ? { cart, ticked: false, address: null, tick: null } : null
    held = cart ? { cart, address: null } : null
  }

  return { ticked, setTicked, commit, reset }
})
