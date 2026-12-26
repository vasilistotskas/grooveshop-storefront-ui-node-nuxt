/**
 * Per-tenant chrome navigation from the store's published menus (the
 * header, mobile and footer group documents of the current release,
 * `/api/builder/navigation`).
 *
 * The route has already hidden what leads nowhere (`navigationItems`: a
 * page, a record or a feature the store no longer has), so these are drawn
 * as they come. The payload only carries slots an operator has CONFIGURED — missing
 * slots resolve to ``null`` here, and each chrome consumer falls back
 * to its code-level menu (``useFooterLinks``, BurgerMenu's
 * ``primaryItems``), so an unconfigured tenant keeps the platform
 * chrome exactly as it is today.
 *
 * A read that FAILED draws the same standard header and footer: their links
 * lead only where every store has a page, and no page may be without its
 * legal ones. The route's cache serves the last good menus while a
 * revalidation fails (``staleMaxAge``), so this is a cold failure only; the
 * page it is drawn on is kept in no cache, and the failed request is logged as
 * an error by the request log (``server/api/builder/navigation.get.ts``
 * throws, and evlog logs an errored request at ``error`` level).
 */
export function useNavigation() {
  // Menu labels are operator content, so a multilingual store supplies
  // one menu per language and Django resolves which. The locale must be
  // in the key as well as the query — otherwise /en renders the Greek
  // header from the payload cached on the default-locale route.
  //
  // `useI18n()`, for the same reason as `useBuilderPage` — see the note
  // there on why `useNuxtApp().$i18n` is not the context-free
  // alternative it appears to be.
  const { locale } = useI18n({ useScope: 'global' })
  const nuxtApp = useNuxtApp()
  const event = useRequestEvent()
  const { data, error } = useApi<NavigationItems>(
    '/api/builder/navigation',
    {
      key: () => `${BUILDER_NAVIGATION_DATA}${locale.value}`,
      // Read by the header, the burger menu and the footer in the same
      // render: with the default 'cancel' each reader re-issued the
      // request (3x per page in the crawl logs). See useStoreSettings.
      dedupe: 'defer',
      transform: (menus) => {
        keepIconDrawings(nuxtApp, menus.icons)
        // A section around the header or the footer without what it shows: no cache keeps the page, as with one of its own.
        if (event && menus.readFailed) markDegradedRender(event)
        return menus
      },
    },
  )

  // On the editor's preview the menus are the ones being edited
  // (`useBuilderCanvasPreview`), once the preview has drawn them.
  const preview = useBuilderCanvasPreview()
  const items = computed(() => preview.value?.navigation ?? (error.value ? undefined : data.value))

  const flatSlot = (slot: 'header' | 'mobile') =>
    computed<NavLink[] | null>(() => {
      const links = items.value?.[slot] ?? []
      return links.length > 0 ? links : null
    })

  const headerItems = flatSlot('header')
  const mobileItems = flatSlot('mobile')
  // What a phone's menu lists: the store's Mobile menu when it set one,
  // else the Header menu, in a design whose phone menu follows it. Every
  // phone menu reads this and none reads the slot alone, so the slot cannot
  // be saved and then shown by none of them.
  const tenantStore = useTenantStore()
  const mobileLinks = computed<NavLink[] | null>(
    () => mobileItems.value ?? (phoneMenuFollowsHeader(tenantStore.schemaName) ? headerItems.value : null),
  )

  const footerColumns = computed<NavColumn[] | null>(() => {
    const columns = items.value?.footer ?? []
    return columns.length > 0 ? columns : null
  })

  /** A group's region: what the store leaves out of its working part or chooses for it, and its own sections over and under it. */
  const regionOf = (group: AnchoredGroup) => ({
    settings: computed<HeaderSettings & FooterSettings>(() => items.value?.[`${group}Settings`] ?? {}),
    above: computed(() => items.value?.[`${group}Above`] ?? []),
    below: computed(() => items.value?.[`${group}Below`] ?? []),
  })

  return { headerItems, mobileLinks, footerColumns, regions: { header: regionOf('header'), footer: regionOf('footer') } }
}
