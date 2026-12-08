/**
 * The cart drawer's state: whether it is open, and the line that was just
 * added when an add opened it (its "Added: …" banner). Kept apart from
 * the cart store, which the webside tree shares and which holds
 * the cart itself, not how one page shows it.
 *
 * The cart button opens it plain; an add-to-cart opens it with the line
 * on a desktop, and on a phone shows a toast whose "View" does
 * (`useCartAddedAnnouncement`). `desktop` is that split — the drawer
 * itself is a slideover there and a bottom sheet below it.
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
