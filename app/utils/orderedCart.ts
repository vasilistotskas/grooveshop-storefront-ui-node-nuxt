const keyOf = (orderUuid: string) => `checkout_cleaned_${orderUuid}`

function isLetGo(orderUuid: string): boolean {
  try {
    return localStorage.getItem(keyOf(orderUuid)) !== null
  }
  catch {
    // A browser that keeps nothing: the cart that was ordered goes all the same.
    return false
  }
}

function noteLetGo(orderUuid: string): void {
  try {
    localStorage.setItem(keyOf(orderUuid), '1')
  }
  catch {
    // As above.
  }
}

/**
 * Lets go of the cart an order was made of, ONCE per order: at the checkout for an
 * order that is placed there and then, else as the shopper arrives at its
 * confirmation (Viva's page unloads the checkout, and placing the order does not
 * clear the cart's session). Once, because the confirmation is read again and a
 * provider's return address stays in the history: the cart of then is another
 * purchase. It is noted by the order in `localStorage`, for every tab, once the
 * session has let go: until then the confirmation tries again.
 */
export async function letOrderedCartGo(orderUuid: string): Promise<void> {
  if (isLetGo(orderUuid)) return
  if (await useCartStore().cleanCartState()) noteLetGo(orderUuid)
}
