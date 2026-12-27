import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { PageKey } from '~/utils/variantRegistry'
import { STATIC_LAYOUT_ROUTES } from '~~/shared/utils/staticLayoutRoutes'
import type { StaticLayoutPageType } from '~~/shared/utils/staticLayoutRoutes'
import { APP, appLabel, readSource, vueFiles } from '../../helpers/sourceText'

/**
 * Every page of every store is built in the page builder: each page body
 * (`variantRegistry.ts`) is drawn from one of the templates, or waits here
 * (`NOT_MOVED`) for the pull request that moves it. A new page body does not
 * compile until it says which, and the ones that wait may only get fewer.
 */
const NOT_MOVED = false
/** The page body of any page a store makes itself. */
const OWN_PAGES: readonly StaticLayoutPageType[] = []

const TEMPLATES: Record<PageKey, readonly StaticLayoutPageType[] | typeof NOT_MOVED> = {
  'home': ['home'],
  'products': ['products'],
  'products-category': ['products-category'],
  'product': ['product'],
  'search': ['search'],
  'blog': ['blog'],
  'blog-post': ['blog-post', 'blog-post-middle'],
  'blog-category': ['blog-category'],
  'blog-author': ['blog-author'],
  'blog-categories': ['blog-categories'],
  'offers': ['offers'],
  'gift-cards': ['gift-cards'],
  'loyalty-program': ['loyalty-program'],
  'template-page': ['contact', 'feedback', 'withdrawal'],
  'brand-page': ['about', 'vision', 'what-is-microlearning', 'why-microlearning'],
  'legal': ['content-page'],
  'info': ['content-page'],
  'custom-page': OWN_PAGES,
  'error': ['not-found'],
  // `message-page` draws the four after it, each inside the one template.
  'message-page': ['message'],
  'newsletter-confirm': ['message'],
  'product-alert-confirm': ['message'],
  'email-unsubscribe': ['message'],
  'gift-cards-success': ['message'],

  // `cart-page` draws the design's cart inside the template.
  'cart-page': ['cart'],
  'cart': ['cart'],
  'checkout': NOT_MOVED,
  'checkout-success': NOT_MOVED,

  'login': NOT_MOVED,
  'login-code': NOT_MOVED,
  'login-code-confirm': NOT_MOVED,
  'signup': NOT_MOVED,
  'signup-passkey': NOT_MOVED,
  'signup-passkey-create': NOT_MOVED,
  'password-reset': NOT_MOVED,
  'password-reset-key': NOT_MOVED,
  'verify-email': NOT_MOVED,
  'provider-callback': NOT_MOVED,
  'provider-signup': NOT_MOVED,
  '2fa-authenticate-totp': NOT_MOVED,
  '2fa-authenticate-webauthn': NOT_MOVED,
  '2fa-authenticate-recovery-codes': NOT_MOVED,
  'reauthenticate': NOT_MOVED,
  'reauthenticate-code': NOT_MOVED,
  'reauthenticate-code-confirm': NOT_MOVED,
  '2fa-reauthenticate-totp': NOT_MOVED,
  '2fa-reauthenticate-webauthn': NOT_MOVED,
  '2fa-reauthenticate-recovery-codes': NOT_MOVED,

  // The account's frame draws each page as it is, with the sections below it (`Storefront/AccountPage.vue`).
  'account': ['account'],
  'account-2fa': ['account-page'],
  'account-2fa-recovery-codes-generate': ['account-page'],
  'account-2fa-recovery-codes': ['account-page'],
  'account-2fa-totp-activate': ['account-page'],
  'account-2fa-totp-deactivate': ['account-page'],
  'account-2fa-webauthn-add': ['account-page'],
  'account-2fa-webauthn': ['account-page'],
  'account-addresses-id-edit': ['account-page'],
  'account-addresses': ['account-page'],
  'account-addresses-new': ['account-page'],
  'account-business': ['account-page'],
  'account-email': ['account-page'],
  'account-favourites-posts': ['account-page'],
  'account-favourites-products': ['account-page'],
  'account-gift-cards': ['account-page'],
  'account-loyalty': ['account-page'],
  'account-notifications': ['account-page'],
  'account-orders-id': ['account-page'],
  'account-orders': ['account-page'],
  'account-password-change': ['account-page'],
  'account-providers': ['account-page'],
  'account-reviews': ['account-page'],
  'account-security': ['account-page'],
  'account-sessions': ['account-page'],
  'account-settings': ['account-page'],
  'account-settings-privacy': ['account-page'],
  'account-subscriptions': ['account-page'],
}
/** How many wait. Lower it with the pull request that moves one; never raise it. */
const WAITING = 22

/** The bodies of the messages and each design's cart stand inside `message-page` and `cart-page`, and the account's inside its frame, which read the sections. */
const OUTLETS: ReadonlySet<string> = new Set(['newsletter-confirm', 'product-alert-confirm', 'email-unsubscribe', 'gift-cards-success', 'cart'])

const registry = readSource(resolve(APP, 'utils/variantRegistry.ts'))
/** The page bodies of the registry that have a file of their own, in every design: `[page key, file]`. */
const bodies = [...registry.matchAll(/'(?:page:)?([\w-]+)(?:@\w+)?': lazy\(\(\) => import\('~\/(components\/[^']+)'\)/g)]
  .map(([, key, file]) => [key!, file!] as const)
  .filter(([key]) => Object.hasOwn(TEMPLATES, key))

const readsSections = (file: string) => /\buseBuilder(?:Page|Sections)\(/.test(readSource(resolve(APP, file)))

describe('page bodies and templates', () => {
  it('draws every template with a page body, and no other', () => {
    const drawn = Object.values(TEMPLATES).flatMap(templates => templates || [])
    expect([...new Set(drawn)].sort()).toEqual(Object.keys(STATIC_LAYOUT_ROUTES).sort())
  })

  it('leaves no more page bodies outside the builder than before', () => {
    expect(Object.values(TEMPLATES).filter(templates => templates === NOT_MOVED)).toHaveLength(WAITING)
  })

  it('reads the sections of a page in every body that has moved, and in none that waits', () => {
    const read = new Set(bodies.map(([key]) => key))
    // These six share one body, `account-security`'s (`securityPage`).
    expect(Object.keys(TEMPLATES).filter(key => !read.has(key)).sort())
      .toEqual(['account-2fa', 'account-2fa-webauthn', 'account-email', 'account-providers', 'account-security', 'account-sessions'])
    const wrong = bodies
      // The product's page is a file of its own beside its anchor's (`Product/Main.vue`, `ProductPage`).
      .filter(([key]) => key !== 'product' && !OUTLETS.has(key) && !/^account(?:-|$)/.test(key))
      .filter(([key, file]) => readsSections(file) !== (TEMPLATES[key as PageKey] !== NOT_MOVED))
      .map(([key, file]) => `${key} in ${file}`)
    expect(wrong).toEqual([])
  })

  it('draws the sections of an account page in its frame, in every design, never in the page, and loads their code once there are some', () => {
    const frames = [...registry.matchAll(/\baccount_shell(?:@\w+)?'?: lazy\(\(\) => import\('~\/(components\/[^']+)'\)/g)].map(([, file]) => file!)
    expect(frames.map(file => [file, /<StorefrontAccountPage>\s*<slot \/>\s*<\/StorefrontAccountPage>/.test(readSource(resolve(APP, file)))])).toEqual([
      ['components/Chrome/AccountShell.vue', true],
      ['components/variants/webside/Chrome/AccountShell.vue', true],
    ])
    expect(bodies.filter(([key, file]) => /^account(?:-|$)/.test(key) && readsSections(file))).toEqual([])
    expect(readSource(resolve(APP, 'components/Storefront/AccountSections.vue')).match(/<(?:Lazy)?PageSection\w+/g)).toEqual(['<LazyPageSectionStack'])
  })

  // Every visitor of every page downloads what a page file imports (`route-boot`, `shared/constants/clientChunks.ts`).
  it('loads a page\'s body through the registry, never with the page file', () => {
    const files = vueFiles(resolve(APP, 'pages'))
    expect(files.length).toBeGreaterThan(50)
    expect(files.filter(file => /<(?:Storefront|Webside)[A-Z]|import [^\n]+components\/(?:Storefront|variants)\//.test(readSource(file))).map(appLabel)).toEqual([])
  })
})
