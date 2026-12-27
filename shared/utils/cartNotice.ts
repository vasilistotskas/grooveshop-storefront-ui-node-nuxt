/** How the notice's cookie is written, by a route and by the app alike. Not httpOnly: the page reads it. */
export const CART_NOTICE_COOKIE_OPTIONS = {
  secure: !import.meta.dev,
  sameSite: 'lax',
  maxAge: CART_NOTICE_COOKIE_MAX_AGE,
  path: '/',
} as const
