import type { RouteMapI18n } from 'vue-router'

export type AccountNavKey
  = | 'overview' | 'orders' | 'addresses' | 'favourites' | 'reviews'
    | 'notifications' | 'rewards' | 'gift_cards' | 'business' | 'newsletter'
    | 'profile' | 'security' | 'privacy'

export interface AccountNavItem {
  key: AccountNavKey
  label: string
  icon: string
  to: string
  /** This item's page, or one of the pages under it, is on screen. */
  active: boolean
  /** Its `aria-current`: `page` on its own page, `location` under it (`currentMark`). */
  current?: 'page' | 'location'
  /** A count to show beside the label (unseen notifications). */
  badge?: number
}

interface AccountNavEntry {
  key: AccountNavKey
  icon: string
  route: keyof RouteMapI18n
  /** Route base names this entry is active for, besides its own. */
  owns?: (name: string) => boolean
}

/**
 * The signed-in account area's navigation, in the boards' order: the
 * shell's sidebar on desktop and the overview's tiles on a phone.
 *
 * Each entry is offered only while its page serves: the same plan flag
 * and merchant switch its route middleware checks (and that webside's
 * menu, `useAccountMenus`, keeps checking for its own tree), so
 * the navigation never advertises a dead page.
 *
 * An entry stays active on the pages under it — an order on Orders, an
 * address form on Addresses, the email, password, connected-account,
 * session and two-step pages on Security.
 */
export function useAccountNavigation() {
  const { $i18n, $routeBaseName } = useNuxtApp()
  const t = $i18n.t.bind($i18n)
  const localePath = useLocalePath()
  const route = useRoute()

  // `accountReviews` already needs `productReviews` on.
  const reviewsEnabled = useStoreFeature('accountReviews')
  const favouritesEnabled = useStoreFeature('favourites')
  const newsletterEnabled = useStoreFeature('newsletter')
  const loyaltyEnabled = useStoreFeature('loyalty')
  const giftCardsServing = useGatedRoute('/account/gift-cards')
  const wholesaleEnabled = useStoreFeature('wholesale')
  const { count: unseenNotifications } = useUnseenNotificationsCount()

  const under = (prefix: string) => (name: string) => name === prefix || name.startsWith(`${prefix}-`)

  const entries = computed<AccountNavEntry[]>(() => [
    { key: 'overview', icon: 'i-lucide-house', route: 'account' },
    { key: 'orders', icon: 'i-lucide-shopping-bag', route: 'account-orders', owns: under('account-orders') },
    { key: 'addresses', icon: 'i-lucide-map-pin', route: 'account-addresses', owns: under('account-addresses') },
    ...(favouritesEnabled.value
      ? [{ key: 'favourites', icon: 'i-lucide-heart', route: 'account-favourites-products', owns: under('account-favourites') } as const]
      : []),
    ...(reviewsEnabled.value
      ? [{ key: 'reviews', icon: 'i-lucide-thumbs-up', route: 'account-reviews' } as const]
      : []),
    { key: 'notifications', icon: 'i-lucide-bell', route: 'account-notifications' },
    ...(loyaltyEnabled.value
      ? [{ key: 'rewards', icon: 'i-lucide-hourglass', route: 'account-loyalty' } as const]
      : []),
    ...(giftCardsServing.value
      ? [{ key: 'gift_cards', icon: 'i-lucide-gift', route: 'account-gift-cards' } as const]
      : []),
    ...(wholesaleEnabled.value
      ? [{ key: 'business', icon: 'i-lucide-building-2', route: 'account-business' } as const]
      : []),
    ...(newsletterEnabled.value
      ? [{ key: 'newsletter', icon: 'i-lucide-mail', route: 'account-subscriptions' } as const]
      : []),
    { key: 'profile', icon: 'i-lucide-user', route: 'account-settings' },
    {
      key: 'security',
      icon: 'i-lucide-shield-check',
      route: 'account-security',
      owns: isSecurityPage,
    },
    { key: 'privacy', icon: 'i-lucide-lock', route: 'account-settings-privacy' },
  ])

  const routeName = computed(() => {
    const name = $routeBaseName(route)
    return typeof name === 'string' ? name : ''
  })

  const items = computed<AccountNavItem[]>(() => entries.value.map((entry) => {
    const to = localePath(entry.route)
    const active = routeName.value === entry.route || Boolean(entry.owns?.(routeName.value))
    return {
      key: entry.key,
      label: t(`account_nav.${entry.key}`),
      icon: entry.icon,
      to,
      active,
      current: currentMark(active, to, route.path),
      ...(entry.key === 'notifications' && unseenNotifications.value > 0
        ? { badge: unseenNotifications.value }
        : {}),
    }
  }))

  return { items }
}

/** Whether the account's overview is on screen: a phone shows the account's pages there, and its sections are a template of their own. */
export function useOnAccountOverview(): ComputedRef<boolean> {
  const { $routeBaseName } = useNuxtApp()
  const route = useRoute()
  return computed(() => $routeBaseName(route) === 'account')
}
