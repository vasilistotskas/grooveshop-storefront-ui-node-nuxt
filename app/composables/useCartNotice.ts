/**
 * Tells the shopper what an answer with their cart says once
 * (`mergeWarning`, in Django's words). Every such answer goes through `tell`
 * as it arrives (`stores/cart.ts`), used or not: Django does not say it again.
 *
 * In the browser it is shown at once. While the server draws the page it is
 * kept in a cookie instead (`CART_NOTICE_COOKIE`), since the page may still turn
 * out to be a redirect; `tellKept` shows it on the first page that is live
 * (`plugins/cart-notice.client.ts`).
 */
export function useCartNotice() {
  const toast = useToast()
  const kept = useCookie<string | null>(CART_NOTICE_COOKIE, CART_NOTICE_COOKIE_OPTIONS)

  function show(notice: string) {
    // Until it is closed: what was left out is said nowhere else.
    showOrUpdateToast(toast, CART_NOTICE_TOAST_ID, {
      title: notice,
      color: 'warning',
      icon: 'i-lucide-triangle-alert',
      duration: 0,
    })
  }

  function tell(cart: Pick<Cart, 'mergeWarning'> | null) {
    if (!cart?.mergeWarning) return
    if (import.meta.server) kept.value = cart.mergeWarning
    else show(cart.mergeWarning)
  }

  function tellKept() {
    if (!kept.value) return
    show(kept.value)
    kept.value = null
  }

  return { tell, tellKept }
}
