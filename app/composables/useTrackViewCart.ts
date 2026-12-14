/**
 * GA4 `view_cart` fired once when the cart page mounts and the cart has
 * finished loading with at least one item. Browser-only event with no
 * Meta equivalent in the standard funnel — Meta uses PageView for cart
 * attribution and reserves explicit cart events for AddToCart only.
 *
 * Shared by every drawing of the cart page (`Storefront/Cart.vue` and
 * `variants/webside/Storefront/Cart.vue`).
 */
export function useTrackViewCart() {
  const { cart, pending } = storeToRefs(useCartStore())
  const { locale } = useI18n({ useScope: 'global' })
  const ga4 = useGA4()
  const fired = ref(false)

  watch(
    [pending, () => cart.value?.items?.length ?? 0],
    ([isPending, count]) => {
      if (import.meta.server) return
      if (isPending || count === 0 || fired.value) return
      try {
        ga4.trackViewCart({
          currency: cart.value?.currency ?? 'EUR',
          value: Number(cart.value?.totalPrice ?? 0),
          items: cartGa4Items(cart.value, locale.value),
        })
        fired.value = true
      }
      catch (pixelErr) {
        log.warn(
          'cart:ga4ViewCart',
          String((pixelErr as Error)?.message ?? pixelErr),
        )
      }
    },
    { immediate: true },
  )
}
