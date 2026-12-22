/**
 * What a link to the cart page has it say once, in every design:
 * `?merged=1`, the shopper's own cart was added to the link's one, or else
 * `?recovered=1`, the reminded cart was kept (stock is not held for it, so
 * the cart's own stock alert still applies).
 *
 * Said only once the cart has loaded with something in it: "we kept your
 * cart" over an empty one would be wrong. The flags then leave the address,
 * so a reload or a step back does not say it again.
 */
export function useCartArrival() {
  const { cart, pending } = storeToRefs(useCartStore())
  const route = useRoute()
  const router = useRouter()

  const flagged = ref<'merged' | 'recovered' | null>(
    route.query.merged === '1' ? 'merged' : route.query.recovered === '1' ? 'recovered' : null,
  )
  const arrival = computed(() =>
    !pending.value && (cart.value?.items?.length ?? 0) > 0 ? flagged.value : null,
  )

  // Once mounted, the cart may already be there (a server render) or still
  // be on its way.
  onMounted(() => {
    watch(arrival, (shown) => {
      if (!shown) return
      // Not awaited: the banner does not wait for the address bar.
      router.replace({ query: { ...route.query, merged: undefined, recovered: undefined } })
        .catch(() => {})
    }, { immediate: true })
  })

  return {
    arrival,
    dismiss: () => { flagged.value = null },
  }
}
