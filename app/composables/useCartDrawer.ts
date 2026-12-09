/**
 * The cart drawer's state: whether it is open, and the line that was just
 * added when an add opened it (its "Added: …" banner). Kept apart from
 * the cart store, which the webside tree shares and which holds
 * the cart itself, not how one page shows it.
 *
 * The cart button opens it plain; an add-to-cart opens it with the line
 * (`useCartAddedAnnouncement`). `desktop` is what it draws: a slideover
 * from 1024px, a bottom sheet below.
 *
 * `ready` is whether a drawer can open here: true while the layout's
 * `Cart/DrawerHost` is mounted, so never in the server render, while the
 * page hydrates, or under a layout without one (checkout). Until then a cart
 * control is a link to the cart page.
 */
export function useCartDrawer() {
  const open = useState<boolean>('cart-drawer:open', () => false)
  const added = useState<string | null>('cart-drawer:added', () => null)
  const ready = useState<boolean>('cart-drawer:ready', () => false)
  const desktop = useMediaQuery('(min-width: 1024px)')

  function show(addedName: string | null = null) {
    added.value = addedName
    open.value = true
  }

  function close() {
    open.value = false
  }

  return { open, added, ready, desktop, show, close }
}
