import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { PageKey } from '~/utils/variantRegistry'
import { STATIC_LAYOUT_ROUTES } from '~~/shared/utils/staticLayoutRoutes'
import type { FramedPageType, StaticLayoutPageType } from '~~/shared/utils/staticLayoutRoutes'
import { APP, appLabel, readSource, vueFiles } from '../../helpers/sourceText'

/**
 * Every page of every store is built in the page builder: each page body
 * (`variantRegistry.ts`) is drawn from one of the templates. A new page body
 * does not compile until it says which.
 */
/** The page body of any page a store makes itself. */
const OWN_PAGES: readonly StaticLayoutPageType[] = []

const TEMPLATES: Record<PageKey, readonly StaticLayoutPageType[]> = {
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
  'brand-page': ['about', 'vision'],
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

  // The checkout's frame draws it as it is, with the sections below it (`Chrome/CheckoutFrame.vue`); `confirmation-page` draws the design's confirmation so.
  'checkout': ['checkout'],
  'confirmation-page': ['checkout-success'],
  'checkout-success': ['checkout-success'],

  // Their frame draws each page as it is, with the sections below it (`Storefront/AuthPage.vue`).
  'login': ['sign-in'],
  'login-code': ['sign-in'],
  'login-code-confirm': ['sign-in'],
  'signup': ['sign-up'],
  'signup-passkey': ['sign-up'],
  'signup-passkey-create': ['sign-up'],
  'password-reset': ['sign-in'],
  'password-reset-key': ['sign-in'],
  'verify-email': ['sign-in'],
  'provider-callback': ['sign-in'],
  'provider-signup': ['sign-up'],
  '2fa-authenticate-totp': ['sign-in'],
  '2fa-authenticate-webauthn': ['sign-in'],
  '2fa-authenticate-recovery-codes': ['sign-in'],
  'reauthenticate': ['sign-in'],
  'reauthenticate-code': ['sign-in'],
  'reauthenticate-code-confirm': ['sign-in'],
  '2fa-reauthenticate-totp': ['sign-in'],
  '2fa-reauthenticate-webauthn': ['sign-in'],
  '2fa-reauthenticate-recovery-codes': ['sign-in'],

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

/** The bodies of the messages and each design's cart stand inside `message-page` and `cart-page`, and those of `FRAMED` inside a frame or a page of theirs, which read the sections. */
const OUTLETS: ReadonlySet<string> = new Set(['newsletter-confirm', 'product-alert-confirm', 'email-unsubscribe', 'gift-cards-success', 'cart'])

/** Whether a page is drawn as it is, with the sections below it (`Storefront/FramedPage.vue`). */
const FRAMED: ReadonlySet<StaticLayoutPageType> = new Set<FramedPageType>(['checkout', 'checkout-success', 'account', 'account-page', 'sign-in', 'sign-up'])
const isFramed = (key: string) => TEMPLATES[key as PageKey].some(template => FRAMED.has(template))

const registry = readSource(resolve(APP, 'utils/variantRegistry.ts'))
/** The page bodies of the registry that have a file of their own, in every design: `[page key, file]`. */
const bodies = [...registry.matchAll(/'(?:page:)?([\w-]+)(?:@\w+)?': lazy\(\(\) => import\('~\/(components\/[^']+)'\)/g)]
  .map(([, key, file]) => [key!, file!] as const)
  .filter(([key]) => Object.hasOwn(TEMPLATES, key))

/** By itself, or through what every design's page of the store's own shares. */
const readsSections = (file: string) => /\buse(?:Builder(?:Page|Sections)|CustomPage)\(/.test(readSource(resolve(APP, file)))

describe('page bodies and templates', () => {
  it('draws every template with a page body, and no other', () => {
    const drawn = Object.values(TEMPLATES).flat()
    expect([...new Set(drawn)].sort()).toEqual(Object.keys(STATIC_LAYOUT_ROUTES).sort())
  })

  it('reads the sections of a page in every body that draws them itself', () => {
    const read = new Set(bodies.map(([key]) => key))
    // These six share one body, `account-security`'s (`securityPage`).
    expect(Object.keys(TEMPLATES).filter(key => !read.has(key)).sort())
      .toEqual(['account-2fa', 'account-2fa-webauthn', 'account-email', 'account-providers', 'account-security', 'account-sessions'])
    const wrong = bodies
      // The product's page is a file of its own beside its anchor's (`Product/Main.vue`, `ProductPage`).
      .filter(([key]) => key !== 'product' && !OUTLETS.has(key) && !isFramed(key))
      .filter(([, file]) => !readsSections(file))
      .map(([key, file]) => `${key} in ${file}`)
    expect(wrong).toEqual([])
  })

  it('draws the sections of the checkout, its confirmation, the account, the sign-in and the sign-up around the page, in every design, never in the page, and loads their code once there are some', () => {
    const frames = [...registry.matchAll(/\b(?:checkout_frame|account_shell|auth_frame)(?:@\w+)?'?: lazy\(\(\) => import\('~\/(components\/[^']+)'\)/g)].map(([, file]) => file!)
    /** How many slots a file has, and how many of them stand in the frame's page. */
    const slotsOf = (file: string) => [/<slot \/>/g, /<Storefront(?:Account|Auth|Framed)Page[^>]*>(?:(?!<\/Storefront)[\s\S])*<slot \/>/g].map(pattern => readSource(resolve(APP, file)).match(pattern)?.length)
    expect([...frames, 'layouts/auth.vue', 'layouts/auth-split.vue'].map(file => [file, slotsOf(file)])).toEqual([
      ['components/Chrome/CheckoutFrame.vue', [1, 1]],
      ['components/Chrome/AccountShell.vue', [1, 1]],
      ['components/Chrome/AuthFrame.vue', [1, 1]],
      ['components/variants/webside/Chrome/CheckoutFrame.vue', [1, 1]],
      ['components/variants/webside/Chrome/AccountShell.vue', [1, 1]],
      ['components/variants/webside/Chrome/AuthFrame.vue', [2, 2]],
      ['layouts/auth.vue', [1, 1]],
      ['layouts/auth-split.vue', [1, 1]],
    ])
    expect(bodies.filter(([key, file]) => isFramed(key) && readsSections(file))).toEqual([])
    expect(readSource(resolve(APP, 'components/Storefront/FrameSections.vue')).match(/<(?:Lazy)?PageSection\w+/g)).toEqual(['<LazyPageSectionStack'])
    expect(readSource(resolve(APP, 'components/Storefront/SectionBands.vue'))).not.toMatch(/<(?:Lazy)?PageSection\w+/)
  })

  // Every visitor of every page downloads what a page file imports (`route-boot`, `shared/constants/clientChunks.ts`).
  it('loads a page\'s body through the registry, never with the page file', () => {
    const files = vueFiles(resolve(APP, 'pages'))
    expect(files.length).toBeGreaterThan(50)
    expect(files.filter(file => /<(?:Storefront|Webside)[A-Z]|import [^\n]+components\/(?:Storefront|variants)\//.test(readSource(file))).map(appLabel)).toEqual([])
  })
})
