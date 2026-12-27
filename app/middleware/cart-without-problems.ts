/**
 * Opens the checkout for a cart it would take. One with a line it refuses
 * (`cartStore.hasProblems`) goes to the cart page, which says what is wrong with
 * it, in every design.
 *
 * What the store holds may be old by now, and units another cart held may be
 * free again: the browser reads the cart once more before it turns anyone back.
 * The server has only just read it.
 */
export default defineNuxtRouteMiddleware(async () => {
  const cartStore = useCartStore()
  const localePath = useLocalePath()
  if (import.meta.client && cartStore.hasProblems) await cartStore.refreshCart()
  if (cartStore.hasProblems) return navigateTo(localePath('cart'))
})
