/**
 * Opens the checkout for a cart it takes (`cartStore.canCheckOut`). Any other goes
 * to the cart page, which says what is wrong with it, in every design. While the
 * checkout is open the same rule holds (`useCheckoutSubmit`).
 *
 * The cart is judged as it is now: the browser reads it as the shopper comes in,
 * since another tab may have emptied it, and units another cart held may be free
 * again. One that cannot be read is judged as the store holds it. The server has
 * only just read it, for the page it draws too.
 */
export default defineNuxtRouteMiddleware(async (to, from) => {
  const nuxtApp = useNuxtApp()
  // Already in: a change of the address is no new way in.
  if (import.meta.client && (nuxtApp.isHydrating || to.path === from.path)) return

  const { t } = nuxtApp.$i18n
  const cartStore = useCartStore()
  const localePath = useLocalePath()
  const toast = useToast()
  const stillHeadedTo = useStillHeadedTo()

  if (import.meta.client) {
    await cartStore.refreshCart()
    if (!stillHeadedTo(to)) return
  }

  if (cartStore.canCheckOut) return

  // Back from a payment that was canceled or failed, that is what to say
  // (`usePaymentReturnNotice`), not that there is nothing to pay for.
  const { canceled, error } = to.query
  if (cartStore.getCartItems.length === 0 && !canceled && !error) {
    toast.add({ title: t(cartStore.readFailed ? 'form.submit.error.cart_unread' : 'cart_empty'), color: 'error' })
  }
  return navigateTo({ path: localePath('cart'), query: { canceled, error } })
})
