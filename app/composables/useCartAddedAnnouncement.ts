/**
 * How every design announces a line just added to the cart, as the boards
 * draw it: on a desktop the cart drawer opens with it; on a phone a toast
 * shows the product's photograph and "View", which opens the drawer
 * (`useCartDrawer`). Where no drawer can open (`ready` is false: a layout
 * without one, such as checkout, reached while the add was in flight) the
 * toast shows on a desktop too, and its "View" leads to the cart page.
 * Each design's add-to-cart button calls `announce` as `useAddToCart`'s
 * `onAdded`, so the two never disagree on what an add does.
 *
 * One toast, updated in place: a new toast per tap stacked up to five over
 * half a phone screen (owner review, 2026-10-16). Updating it restarts its
 * timer, so it closes a few seconds after the LAST add, and counts the adds
 * while it is open.
 *
 * The toast words (`toast.added_title`, `toast.added_many`, `toast.view`)
 * are the drawing's, passed as its `t`, like `useAddToCart`'s.
 */
export function useCartAddedAnnouncement(options: {
  t: ReturnType<typeof useI18n>['t']
  product: Ref<Product | ProductCard>
  /** The product's name: the drawer's "Added: …" and the toast's line. */
  name: Ref<string | undefined>
}) {
  const { t, product, name } = options
  const toast = useToast()
  const drawer = useCartDrawer()
  const img = useMediaStreamImage()
  const localePath = useLocalePath()

  // Adds since the toast last opened, across every add-to-cart button.
  const addedWhileOpen = useState('cart-added-toast-count', () => 0)

  function announce() {
    const added = name.value ?? ''
    if (drawer.desktop.value && drawer.ready.value) {
      // The drawer is the confirmation: the "Adding…" toast has done its part.
      toast.remove(CART_ADD_TOAST_ID)
      drawer.show(added)
      return
    }
    addedWhileOpen.value += 1
    const imagePath = 'mainImagePath' in product.value ? product.value.mainImagePath : undefined
    showOrUpdateToast(toast, CART_ADD_TOAST_ID, {
      'title': addedWhileOpen.value > 1
        ? t('toast.added_many', { count: addedWhileOpen.value })
        : t('toast.added_title'),
      'description': added,
      'icon': imagePath ? undefined : 'i-lucide-circle-check',
      'avatar': imagePath
        ? { src: img(imagePath, { width: 96, height: 96, fit: 'cover' }, { provider: 'mediaStream' }), alt: added }
        : undefined,
      'color': 'success' as const,
      'actions': [{
        label: t('toast.view'),
        color: 'neutral' as const,
        variant: 'solid' as const,
        ...(drawer.ready.value
          ? { onClick: () => drawer.show(added) }
          : { to: localePath('cart') }),
      }],
      'onUpdate:open': (open: boolean) => {
        if (!open) addedWhileOpen.value = 0
      },
    })
  }

  return { announce }
}
