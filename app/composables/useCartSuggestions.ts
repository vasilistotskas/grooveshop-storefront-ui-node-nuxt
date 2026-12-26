/**
 * What the suggestions of a saved cart are asked with
 * (`product_suggestions`): the basket's products, or for an empty cart the
 * store-wide answer; nothing while the store has them off. It answers once the
 * cart is read and the first answer is there, so the section comes with the
 * others. When both take longer than a second it is not drawn at all: it would
 * push down what the visitor reads.
 */
export async function useCartSuggestions() {
  const enabled = useStoreFeature('productSuggestions')
  const { cart, initialLoading, getCartProductIds } = storeToRefs(useCartStore())
  const asked = computed(() => {
    if (!enabled.value || initialLoading.value) return undefined
    return cart.value?.items?.length
      ? { surface: 'cart' as const, seedIds: getCartProductIds.value }
      : { surface: 'empty_cart' as const }
  })

  const inPageScope = useSetupScope()
  const { isPending: waiting, stop } = useTimeoutFn(() => {}, PRIVATE_SECTIONS_WITHIN_MS)
  const late = until(waiting).toBe(false)
  await Promise.race([until(initialLoading).toBe(false), late])
  const surface = asked.value?.surface
  if (waiting.value && surface) {
    // It follows the basket, as the strip that reads the same answer does.
    const { answer } = inPageScope(() => useSuggestionsAnswer(reactive(surface === 'cart' ? { surface, seedIds: getCartProductIds } : { surface })))
    await Promise.race([answer, late])
  }
  const inTime = waiting.value
  stop()
  return inTime ? asked : computed(() => undefined)
}
