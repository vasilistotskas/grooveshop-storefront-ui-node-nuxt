/**
 * What the suggestions of a saved cart are asked with
 * (`product_suggestions`): the basket's products, or for an empty cart the
 * store-wide answer; nothing while the store has them off or the cart is still
 * read. It answers once the first answer is there, so the section comes with
 * the others. One that takes longer than a second is not drawn: it would push
 * down what the visitor reads.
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
  if (!asked.value) return asked
  // It follows the basket, as the strip that reads the same answer does.
  const { answer } = useSuggestionsAnswer(reactive(asked.value.surface === 'cart' ? { surface: 'cart', seedIds: getCartProductIds } : { surface: 'empty_cart' }))
  const inTime = await Promise.race([answer.then(() => true), new Promise<false>(resolve => setTimeout(resolve, PRIVATE_SECTIONS_WITHIN_MS, false))])
  return inTime ? asked : computed(() => undefined)
}
