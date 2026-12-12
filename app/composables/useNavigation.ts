/**
 * Per-tenant chrome navigation from the store's published menus (the
 * header, mobile and footer group documents of the current release,
 * `/api/builder/navigation`).
 *
 * The payload only carries slots an operator has CONFIGURED — missing
 * slots resolve to ``null`` here, and each chrome consumer falls back
 * to its code-level menu (``useFooterLinks``, BurgerMenu's
 * ``primaryItems``), so an unconfigured tenant keeps the platform
 * chrome exactly as it is today.
 *
 * A read that FAILED is not an unconfigured slot. Showing the generic
 * code menus in place of a store's own on a transient error is wrong
 * content, so every slot is then an empty menu (the chrome without
 * navigation links) and never ``null``. The route's cache serves the last
 * good menus while a revalidation fails (``staleMaxAge``), so this is a
 * cold failure only, and the failed request is logged as an error by the
 * request log (``server/api/builder/navigation.get.ts`` throws, and evlog
 * logs an errored request at ``error`` level).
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
  // Operator links are gated exactly as the pages gate themselves
  // (shared/utils/gatedRoutes.ts): a link to /offers on a store with
  // promotions off, or to /products with the catalogue switched off, is
  // a 404 the store would advertise on every page. The rows are not
  // touched — the operator's menu stays as they built it, and the link
  // reappears the moment the feature is switched on.
  const tenantStore = useTenantStore()
  const blocked = computed(() => blockedFeaturePaths(tenantStore.config))
  const serving = (link: NavLink) =>
    !link.to || !isFeaturePathBlocked(link.to, blocked.value)

  const { data, error } = useApi<NavigationItems>(
    '/api/builder/navigation',
    {
      key: () => `builder-navigation-${locale.value}`,
      // Read by the header, the burger menu and the footer in the same
      // render: with the default 'cancel' each reader re-issued the
      // request (3x per page in the crawl logs). See useStoreSettings.
      dedupe: 'defer',
    },
  )

  // On the editor's preview the menus are the ones being edited
  // (`useBuilderCanvasPreview`), once the preview has drawn them.
  const preview = useBuilderCanvasPreview()
  const items = computed(() => preview.value?.navigation ?? data.value)
  const failed = computed(() => !preview.value && Boolean(error.value))

  const flatSlot = (slot: 'header' | 'mobile') =>
    computed<NavLink[] | null>(() => {
      if (failed.value) return []
      const kept = (items.value?.[slot] ?? []).filter(serving)
      return kept.length > 0 ? kept : null
    })

  const headerItems = flatSlot('header')
  const mobileItems = flatSlot('mobile')
  // What a phone's menu lists: the store's Mobile menu when it set one,
  // else the Header menu it already follows. Every phone menu reads this
  // and none reads the slot alone, so the slot cannot be saved and then
  // shown by none of them.
  const mobileLinks = computed<NavLink[] | null>(
    () => mobileItems.value ?? headerItems.value,
  )

  const footerColumns = computed<NavColumn[] | null>(() => {
    if (failed.value) return []
    // A column emptied by the gate goes with its links: a bare heading
    // is noise, and the storefront's own contract requires children.
    const kept = (items.value?.footer ?? [])
      .map(column => ({
        ...column,
        children: column.children.filter(serving),
      }))
      .filter(column => column.children.length > 0)
    return kept.length > 0 ? kept : null
  })

  // The node of each menu, for the editor's preview to pick it: nothing on a
  // store's own page, where nothing is marked.
  const menuNodes = computed(() => items.value?.nodes ?? {})

  return { headerItems, footerColumns, mobileLinks, menuNodes }
}
