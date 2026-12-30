import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, ref } from 'vue'
import type { EffectScope } from 'vue'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { NavColumn } from '~~/shared/types/navigation'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The default footer's links in its two weights: the primary columns a
 * shopper scans (Shop, Help) and the secondary company and legal links.
 *
 * - An operator's footer menu wins: its first two columns are primary,
 *   the rest are secondary — the demo's Shop/Help/Company/Legal land as
 *   the design draws them.
 * - Without one, the code columns carry only pages that exist, behind
 *   the same gates as the pages.
 * - A published content page no column links is still reachable.
 */
const { state } = vi.hoisted(() => ({
  state: {
    footer: null as NavColumn[] | null,
    pages: [] as { slug: string, title: string }[],
  },
}))

mockNuxtImport('useNavigation', () => () => ({
  headerItems: computed(() => null),
  footerColumns: computed(() => state.footer),
  mobileLinks: computed(() => null),
}))
mockNuxtImport('useFooterContentPages', () => () => ({
  links: computed(() => state.pages.map(page => ({ label: page.title, to: `/info/${page.slug}` }))),
}))
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(false),
  user: ref(null),
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

let scope: EffectScope | undefined

function navigation() {
  scope = effectScope()
  let result!: ReturnType<typeof useFooterNavigation>
  scope.run(() => useNuxtApp().runWithContext(() => {
    result = useFooterNavigation()
  }))
  return { primary: result.primary.value, secondary: result.secondary.value }
}

const t = (key: string) => useNuxtApp().$i18n.t(key)
const paths = (links: { to: string }[]) => links.map(link => link.to)

describe('useFooterNavigation', () => {
  beforeEach(() => {
    state.footer = null
    state.pages = []
    setTenant()
  })

  afterEach(() => {
    scope?.stop()
  })

  it('splits an operator\'s menu: the first two columns primary, the rest secondary', () => {
    state.footer = [
      { label: 'Κατάστημα', children: [{ label: 'Όλα', to: '/products' }] },
      { label: 'Εξυπηρέτηση', children: [{ label: 'Επικοινωνία', to: '/contact' }] },
      { label: 'Η εταιρεία', children: [{ label: 'Σχετικά', to: '/about' }] },
      { label: 'Όροι', children: [{ label: 'Όροι χρήσης', to: '/terms-of-use' }, { label: 'Εξωτερικό', href: 'https://example.test' }] },
    ]

    const { primary, secondary } = navigation()

    expect(primary.map(column => column.label)).toEqual(['Κατάστημα', 'Εξυπηρέτηση'])
    expect(paths(secondary)).toEqual(['/about', '/terms-of-use', 'https://example.test', '/privacy-policy', '/cookies-policy'])
  })

  it('carries the icon a link was given, in the primary and the secondary links', () => {
    state.footer = [
      { label: 'Κατάστημα', children: [{ label: 'Όλα', to: '/products', icon: 'i-heroicons-shopping-bag' }] },
      { label: 'Εξυπηρέτηση', children: [{ label: 'Επικοινωνία', to: '/contact' }] },
      { label: 'Όροι', children: [{ label: 'Όροι χρήσης', to: '/terms-of-use', icon: 'i-heroicons-lock-closed' }] },
    ]

    const { primary, secondary } = navigation()

    expect(primary[0]!.children[0]!.icon).toBe('i-heroicons-shopping-bag')
    expect(primary[1]!.children[0]!.icon).toBeUndefined()
    expect(secondary[0]!.icon).toBe('i-heroicons-lock-closed')
  })

  it('builds Shop and Help from the pages a store has', () => {
    const { primary } = navigation()

    expect(primary.map(column => column.label)).toEqual([t('footer.shop'), t('footer.help')])
    expect(paths(primary[0]!.children)).toEqual(['/products'])
    expect(paths(primary[1]!.children)).toEqual(['/contact', '/feedback'])
  })

  it('links offers, gift cards and rewards only for the features the store has', () => {
    // Plan flags on: only `features` counts.
    setTenant({ promotionsEnabled: true, giftCardsEnabled: true, loyaltyEnabled: true })
    const none = navigation()
    expect(paths(none.primary[0]!.children)).toEqual(['/products'])

    setTenantFeatures({ promotions: true, giftCards: true, loyalty: true })
    const all = navigation()
    expect(paths(all.primary[0]!.children)).toEqual(['/products', '/offers', '/gift-cards', '/loyalty-program'])
  })

  it('does not link gift cards on a store without the catalogue they are bought from', () => {
    setTenantFeatures({ giftCards: true, catalogue: false })

    expect(navigation().primary.flatMap(column => paths(column.children))).not.toContain('/gift-cards')
  })

  it('drops a column with nothing to link', () => {
    setTenantFeatures({ catalogue: false })

    expect(navigation().primary.map(column => column.label)).toEqual([t('footer.help')])
  })

  it('puts the legal documents, and the blog when there is one, in the secondary links', () => {
    expect(paths(navigation().secondary)).toEqual(['/terms-of-use', '/privacy-policy', '/cookies-policy'])

    setTenantFeatures({ blog: true })
    expect(paths(navigation().secondary)[0]).toBe('/blog')
  })

  it('adds a published page no column links, once', () => {
    state.footer = [
      { label: 'Κατάστημα', children: [{ label: 'Όλα', to: '/products' }] },
      { label: 'Εξυπηρέτηση', children: [{ label: 'FAQ', to: '/info/faq' }] },
    ]
    state.pages = [
      { slug: 'faq', title: 'FAQ' },
      { slug: 'shipping-info', title: 'Αποστολές' },
    ]

    expect(paths(navigation().secondary)).toEqual(['/info/shipping-info', '/terms-of-use', '/privacy-policy', '/cookies-policy'])
  })

  it('keeps a column in its weight when one before it is not drawn', () => {
    state.footer = [
      { label: 'Εξυπηρέτηση', place: 1, children: [{ label: 'Επικοινωνία', to: '/contact' }] },
      { label: 'Η εταιρεία', place: 2, children: [{ label: 'Σχετικά', to: '/about' }] },
    ]

    const { primary, secondary } = navigation()

    expect(primary.map(({ label }) => label)).toEqual(['Εξυπηρέτηση'])
    expect(paths(secondary)[0]).toBe('/about')
  })
})
