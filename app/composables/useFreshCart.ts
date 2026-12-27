/**
 * Keeps the cart a page shows as Django has it now. What the store holds is the
 * answer to the last read or change, and units another cart holds come back by
 * themselves: the cart is read again whenever it comes on screen (its page is
 * opened, its drawer slides in) and when the tab is shown again meanwhile.
 *
 * Not for the first page of a visit, whose cart came with it and is read again
 * once the page is live (`plugins/setup.ts`), nor in the editor's preview, whose
 * cart is a sample.
 */
export function useFreshCart(options: {
  /** Whether the cart is on screen; a page that shows nothing else leaves it out. */
  shown?: Readonly<Ref<boolean>>
  /** Whether a change of the cart brought it on screen: its answer is the cart as it is now. */
  justChanged?: () => boolean
} = {}) {
  if (import.meta.server || usePrivatePreview()) return

  const { shown = ref(true), justChanged = () => false } = options
  const { refreshCart } = useCartStore()
  const visibility = useDocumentVisibility()

  watch([shown, visibility], ([isShown, tab], [wasShown]) => {
    if (!isShown || tab !== 'visible') return
    if (!wasShown && justChanged()) return
    void refreshCart()
  }, { immediate: !useNuxtApp().isHydrating })
}
