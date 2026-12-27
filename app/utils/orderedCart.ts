/** Whether this browser has yet to let go of the order's cart; it has, from here on. */
function isFirst(orderUuid: string): boolean {
  const key = `checkout_cleaned_${orderUuid}`
  try {
    if (localStorage.getItem(key) !== null) return false
    localStorage.setItem(key, '1')
  }
  catch {
    // A browser that keeps nothing: the cart that was ordered goes all the same.
  }
  return true
}

/**
 * Lets go of the cart an order was made of, ONCE per order: at the checkout for an
 * order that is placed there and then, else as the shopper arrives at its
 * confirmation (Viva's page unloads the checkout, and placing the order does not
 * clear the cart's session). Once, because the confirmation is read again and a
 * provider's return address stays in the history: the cart of then is another
 * purchase. It is noted by the order in `localStorage`, for every tab.
 */
export async function letOrderedCartGo(orderUuid: string): Promise<void> {
  if (isFirst(orderUuid)) await useCartStore().cleanCartState()
}
