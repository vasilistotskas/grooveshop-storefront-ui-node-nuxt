/**
 * Tells the shopper that products were left out of their cart. Django says it
 * in one answer with the cart (`mergeWarning`) and in no other, so every
 * answer goes through `tell` as it arrives (`stores/cart.ts`), used or not.
 *
 * In the browser it is said at once. While the server draws the page the fact is
 * kept in a cookie instead (`CART_NOTICE_COOKIE`), since the page may still turn
 * out to be a redirect; `tellKept` says it on the first page that is live
 * (`plugins/cart-notice.client.ts`).
 *
 * The sentence is the storefront's, not `mergeWarning`'s own: the request that
 * was answered may have been in another language than the page that says it.
 */
export function useCartNotice() {
  const { $i18n } = useNuxtApp()
  const toast = useToast()
  const kept = useCookie<string | null>(CART_NOTICE_COOKIE, CART_NOTICE_COOKIE_OPTIONS)

  function say() {
    showOrUpdateToast(toast, CART_NOTICE_TOAST_ID, {
      // Drawn anew when the page changes language, as it does for a shopper who signs in with another one saved.
      title: () => h('span', $i18n.t('cart.left_out')),
      color: 'warning',
      icon: 'i-lucide-triangle-alert',
      // Until it is closed: what was left out is said nowhere else.
      duration: 0,
    })
  }

  function tell(cart: Pick<Cart, 'mergeWarning'> | null) {
    if (!cart?.mergeWarning) return
    if (import.meta.server) kept.value = CART_NOTICE_LEFT_OUT
    else say()
  }

  function tellKept() {
    if (kept.value !== CART_NOTICE_LEFT_OUT) return
    say()
    kept.value = null
  }

  return { tell, tellKept }
}
