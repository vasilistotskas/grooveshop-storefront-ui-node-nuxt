import { parsePath, parseQuery } from 'ufo'
import type { RouteLocationAsPathGeneric, RouteMapI18n } from 'vue-router'

/**
 * A path known only at runtime (a CMS or menu link, a notification
 * target, a URL builder's result) as the location `localePath` and
 * `navigateTo` accept under typed routes, which take a route name or a
 * location object, never a path string. The query and hash are split out
 * because vue-router keeps only the pathname of `{ path }`.
 */
export function pathLocation(path: string): RouteLocationAsPathGeneric {
  const { pathname, search, hash } = parsePath(path)
  return { path: pathname, query: parseQuery(search), hash }
}

// Route NAMES, so they live with the app's typed routes: `RouteMapI18n`
// exists only in the app context, and `satisfies` checks every entry
// against it.

// The pages that confirm a signed-in shopper before a security change:
// the password one, the two of the emailed code and the three second-factor ones. allauth answers every
// one of their requests with 401 unless the shopper is signed in
// (`AuthenticatedAPIView`), so they sit behind sign-in — a guest who lands
// on one goes to the sign-in page instead of a form that cannot work. They
// are drawn like the sign-in pages: one question, nothing else on screen.
export const ReauthenticateRoutes = [
  'account-reauthenticate',
  'account-reauthenticate-code',
  'account-reauthenticate-code-confirm',
  'account-2fa-reauthenticate-totp',
  'account-2fa-reauthenticate-webauthn',
  'account-2fa-reauthenticate-recovery-codes',
] as const satisfies readonly (keyof RouteMapI18n)[]

export const AuthenticatedRoutes = [
  'account',
  'account-2fa',
  'account-2fa-totp-activate',
  'account-2fa-totp-deactivate',
  'account-2fa-recovery-codes',
  'account-2fa-recovery-codes-generate',
  'account-2fa-webauthn',
  'account-2fa-webauthn-add',
  'account-addresses',
  'account-addresses-new',
  'account-addresses-id-edit',
  'account-business',
  'account-email',
  'account-favourites-posts',
  'account-favourites-products',
  'account-gift-cards',
  'account-loyalty',
  'account-notifications',
  'account-orders',
  'account-orders-id',
  'account-password-change',
  'account-providers',
  'account-reviews',
  'account-security',
  'account-sessions',
  'account-settings',
  'account-settings-privacy',
  'account-subscriptions',
  ...ReauthenticateRoutes,
  // Django sends this checkout-reminder link to account holders only (a
  // guest's is the server route ``/cart/restore/<uuid>``), so we gate it
  // behind auth — a logged-out click routes through login with
  // ``next=/cart/recover/<uuid>`` and lands back here after sign-in.
  'cart-recover-uuid',
] as const satisfies readonly (keyof RouteMapI18n)[]

export const AuthenticatedRoutesSet = new Set<keyof RouteMapI18n>(AuthenticatedRoutes)

// Routes that live under /account/* but are part of an *unauthenticated*
// flow (login, signup, OAuth callback, email/password reset, MFA challenge).
// `default.vue` uses this to suppress the user-account chrome (sidebar +
// avatar banner) on these pages, because otherwise a logged-in user who
// somehow lands on /account/login would see their account UI wrapped
// around the login form.
export const AuthFlowRoutes = [
  'account-login',
  'account-login-code',
  'account-login-code-confirm',
  'account-signup',
  'account-signup-passkey',
  'account-signup-passkey-create',
  'account-provider-callback',
  'account-provider-signup',
  'account-verify-email',
  'account-password-reset',
  'account-password-reset-key-key',
  'account-2fa-authenticate-totp',
  'account-2fa-authenticate-webauthn',
  'account-2fa-authenticate-recovery-codes',
] as const satisfies readonly (keyof RouteMapI18n)[]

export const AuthFlowRoutesSet = new Set<keyof RouteMapI18n>(AuthFlowRoutes)

/** Those that make an account: they share the `sign-up` template, every other sign-in page the `sign-in` one (`Storefront/AuthPage.vue`). */
const SignUpRoutes: ReadonlySet<string> = new Set<AuthFlowRoute>(['account-signup', 'account-signup-passkey', 'account-signup-passkey-create', 'account-provider-signup'])

export const isSignUpRoute = (route: string): boolean => SignUpRoutes.has(route)

/** A page of the sign-in and sign-up flows. */
export type AuthFlowRoute = (typeof AuthFlowRoutes)[number]

export const isRouteProtected = (route: string) => {
  return AuthenticatedRoutesSet.has(route as keyof RouteMapI18n)
}

export const isAuthFlowRoute = (route: string) => {
  return AuthFlowRoutesSet.has(route as keyof RouteMapI18n)
}

const AuthPageRoutesSet = new Set<keyof RouteMapI18n>([...AuthFlowRoutes, ...ReauthenticateRoutes])

/**
 * The paths of those pages (`AuthFlowRoutes`, `ReauthenticateRoutes`),
 * without a language prefix, for code that has a path and no router (the
 * `next` guard). `test/nuxt/utils/route.spec.ts` resolves every one of
 * those routes and checks its path is here, so the two cannot drift.
 */
const AUTH_PAGE_PATHS: readonly RegExp[] = [
  /^\/account\/login(?:\/code(?:\/confirm)?)?\/?$/,
  /^\/account\/signup(?:\/passkey(?:\/create)?)?\/?$/,
  /^\/account\/provider\/(?:callback|signup)\/?$/,
  /^\/account\/verify-email\/?$/,
  /^\/account\/password\/reset(?:\/key\/[^/]+)?\/?$/,
  /^\/account\/2fa\/(?:authenticate|reauthenticate)\/(?:totp|webauthn|recovery-codes)\/?$/,
  /^\/account\/reauthenticate(?:\/code(?:\/confirm)?)?\/?$/,
]

/** Whether `path` (any language, no query) is a sign-in, sign-up or re-authentication page, or the preview of one (`PRIVATE_PAGES`). */
export function isAuthPagePath(path: string): boolean {
  const previewed = privatePreviewOf(path)
  const route = previewed ? PRIVATE_PAGES[previewed].address : splitLocale(path).route
  return AUTH_PAGE_PATHS.some(pattern => pattern.test(route))
}

/** A sign-in, sign-up or re-authentication page: the `auth` kind of layout. */
export const isAuthPageRoute = (route: string) => {
  return AuthPageRoutesSet.has(route as keyof RouteMapI18n)
}

// The pages a shopper reaches from the account's Security page: the sign-in
// ones (email, password, connected accounts, devices) and every two-step
// one. Each design's account navigation keeps Security active on all of
// them.
const SIGN_IN_PAGES: ReadonlySet<string> = new Set([
  'account-email',
  'account-password-change',
  'account-providers',
  'account-sessions',
])

/** Whether the route named `name` is the Security page or one of the pages under it. */
export function isSecurityPage(name: string): boolean {
  return name === 'account-security'
    || SIGN_IN_PAGES.has(name)
    || name === 'account-2fa'
    || name.startsWith('account-2fa-')
}

/** Whether a route's base name is an account page (`/account/**`): the pages that draw the account's own chrome. */
export function isAccountRouteName(name: unknown): boolean {
  return typeof name === 'string' && (name === 'account' || name.startsWith('account-'))
}
