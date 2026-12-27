import { describe, expect, it } from 'vitest'
import {
  resolveChrome,
  resolveLayout,
  resolveOptionalChrome,
  resolvePage,
  type ChromeKey,
  type PageKey,
} from '~/utils/variantRegistry'
import { resolveDesign } from '~~/shared/theme/design'

/**
 * webside keeps its own copy of EVERY page body and every piece of
 * chrome. A key missing from the variant map would fall through to the
 * platform default — the redesigned one — on webside.gr, silently.
 * `template-page` is not here: it is one body for every design, drawn in the
 * design's `page_frame` around the design's own anchor.
 */
const PAGE_KEYS: PageKey[] = [
  'home', 'products', 'products-category', 'product', 'search',
  'blog', 'blog-post', 'blog-category', 'blog-author', 'blog-categories',
  'offers', 'gift-cards', 'gift-cards-success', 'loyalty-program',
  'cart', 'checkout', 'confirmation-page', 'checkout-success',
  'brand-page', 'legal', 'info', 'custom-page', 'error',
  'login', 'login-code', 'login-code-confirm', 'signup', 'signup-passkey',
  'signup-passkey-create', 'password-reset', 'password-reset-key',
  'verify-email', 'provider-callback', 'provider-signup',
  '2fa-authenticate-totp', '2fa-authenticate-webauthn',
  '2fa-authenticate-recovery-codes', 'newsletter-confirm', 'product-alert-confirm', 'email-unsubscribe',
  'account', 'account-security', 'account-2fa', 'account-2fa-recovery-codes-generate',
  'account-2fa-recovery-codes', 'account-2fa-totp-activate',
  'account-2fa-totp-deactivate', 'account-2fa-webauthn-add', 'account-2fa-webauthn',
  'account-addresses-id-edit', 'account-addresses', 'account-addresses-new',
  'account-business', 'account-email', 'account-favourites-posts',
  'account-favourites-products', 'account-gift-cards', 'account-loyalty',
  'account-notifications', 'account-orders-id', 'account-orders',
  'account-password-change', 'account-providers', 'account-reviews',
  'account-sessions', 'account-settings', 'account-settings-privacy',
  'account-subscriptions', 'reauthenticate', 'reauthenticate-code',
  'reauthenticate-code-confirm', '2fa-reauthenticate-totp',
  '2fa-reauthenticate-webauthn', '2fa-reauthenticate-recovery-codes',
]

// Every chrome key, exhaustively: `satisfies Record<ChromeKey, true>` fails
// the typecheck the day a key is added here-less, so a new slot cannot
// ship without its webside entry being checked.
const CHROME_KEYS = Object.keys({
  navbar: true,
  footer: true,
  mobile_nav: true,
  checkout_header: true,
  checkout_frame: true,
  account_shell: true,
  auth_frame: true,
  cookie_consent: true,
  assistant: true,
  page_frame: true,
} satisfies Record<ChromeKey, true>) as ChromeKey[]

describe('variantRegistry', () => {
  it.each(PAGE_KEYS.filter(key => key !== 'confirmation-page'))('resolves a webside body for page %s', (key) => {
    const platform = resolvePage(key, 'ekfyseosfyteias')
    const webside = resolvePage(key, 'webside')
    expect(platform).toBeDefined()
    expect(webside).toBeDefined()
    expect(webside).not.toBe(platform)
  })

  it('draws the pages of an anchor with one body in every design', () => {
    expect(resolvePage('template-page', 'webside')).toBe(resolvePage('template-page', null))
  })

  // Every design gathers these into its Security page; each routes to its own.
  it.each([
    'account-email', 'account-sessions', 'account-providers', 'account-2fa', 'account-2fa-webauthn',
  ] as const)('shows the Security page on %s in every design', (key) => {
    expect(resolvePage(key, 'demo')).toBe(resolvePage('account-security', 'demo'))
    expect(resolvePage(key, 'webside')).toBe(resolvePage('account-security', 'webside'))
  })

  // One banner for every design: the consent choice is the platform's, not a store's look.
  it('draws the same cookie banner in every design', () => {
    expect(resolveChrome('cookie_consent', 'webside')).toBe(resolveChrome('cookie_consent', 'ekfyseosfyteias'))
    expect(resolveChrome('cookie_consent', 'webside')).toBe(resolveChrome('cookie_consent', null))
  })

  it.each(CHROME_KEYS.filter(key => key !== 'cookie_consent'))('resolves webside chrome for %s', (key) => {
    const platform = resolveChrome(key, 'ekfyseosfyteias')
    const webside = resolveChrome(key, 'webside')
    expect(platform).toBeDefined()
    expect(webside).not.toBe(platform)
  })

  it('serves the platform default to a tenant without a variant, and to no tenant at all', () => {
    expect(resolvePage('home', 'demo')).toBe(resolvePage('home', null))
    expect(resolveChrome('navbar', 'demo')).toBe(resolveChrome('navbar', undefined))
  })

  it('draws every tenant in the Volt design except webside', () => {
    expect(resolveDesign('demo')).toBe('volt')
    expect(resolveDesign('ekfyseosfyteias')).toBe('volt')
    // webside renders with the base stylesheet and app config, which is
    // what its webside tree was captured against.
    expect(resolveDesign('webside')).toBeNull()
  })

  it('frames the sign-in pages in the split layout for Volt tenants only', () => {
    expect(resolveLayout('auth', 'demo')).toBe('auth-split')
    expect(resolveLayout('auth', 'ekfyseosfyteias')).toBe('auth-split')
    // webside and a request without a tenant keep the layout their page
    // declares: the webside sign-in pages were captured inside it.
    expect(resolveLayout('auth', 'webside')).toBeNull()
    expect(resolveLayout('auth', null)).toBeNull()
  })

  it('leaves a request without a tenant on the base design', () => {
    expect(resolveDesign(null)).toBeNull()
    expect(resolveDesign(undefined)).toBeNull()
    expect(resolveDesign('')).toBeNull()
  })

  it('keeps the ekfyseosfyteias chrome variants, and no other tenant gets them', () => {
    expect(resolveChrome('navbar', 'ekfyseosfyteias')).not.toBe(resolveChrome('navbar', null))
    expect(resolveChrome('footer', 'ekfyseosfyteias')).not.toBe(resolveChrome('footer', null))
    expect(resolveChrome('navbar', 'demo')).toBe(resolveChrome('navbar', null))
    // Chrome only: the mobile tab bar and the rest stay the platform's.
    expect(resolveChrome('mobile_nav', 'ekfyseosfyteias')).toBe(resolveChrome('mobile_nav', null))
  })

  it('resolves optional chrome only for the designs that offer it', () => {
    expect(resolveOptionalChrome('accessibility_toolbar', 'ekfyseosfyteias')).toBeTruthy()
    expect(resolveOptionalChrome('accessibility_toolbar', 'webside')).toBeNull()
    expect(resolveOptionalChrome('accessibility_toolbar', 'demo')).toBeNull()
    expect(resolveOptionalChrome('accessibility_toolbar', null)).toBeNull()
    expect(resolveOptionalChrome('accessibility_toolbar', undefined)).toBeNull()
  })

  it('gives ekfyseosfyteias its own blog index and post, and no other page or tenant', () => {
    for (const key of ['blog', 'blog-post'] as const) {
      expect(resolvePage(key, 'ekfyseosfyteias')).not.toBe(resolvePage(key, null))
      expect(resolvePage(key, 'ekfyseosfyteias')).not.toBe(resolvePage(key, 'webside'))
      expect(resolvePage(key, 'demo')).toBe(resolvePage(key, null))
    }
    // The category, author and categories pages keep the platform's body.
    expect(resolvePage('blog-category', 'ekfyseosfyteias')).toBe(resolvePage('blog-category', null))
    expect(resolvePage('home', 'ekfyseosfyteias')).toBe(resolvePage('home', null))
  })
})
