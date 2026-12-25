import { getCookie, setCookie } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { PAYMENT_LANGUAGE_COOKIE, PAYMENT_LANGUAGE_COOKIE_MAX_AGE } from '~~/shared/constants/paymentLanguage'
import { localizedPath } from '~~/shared/i18n/localeFromPath'
import { servedLocale } from '~~/shared/i18n/tenantLocales'

/**
 * Keeps the language of the page a shopper leaves for Viva's, which sends
 * everyone back to the one address its merchant portal holds
 * (`/checkout/viva-return`), whatever language they left in. The return also
 * names a `lang`, but that is Viva's page's own. Stripe needs none of this: its
 * return address is the order's, in the page's language.
 *
 * The page's "Check again" returns to that address, so the cookie is not
 * dropped once read.
 */
export function rememberPaymentLanguage(event: RequestEvent, provider: string): void {
  if (provider !== zPaymentProviderEnum.enum.viva_wallet) return
  setCookie(event, PAYMENT_LANGUAGE_COOKIE, requestLocale(event), {
    httpOnly: true,
    secure: !import.meta.dev,
    sameSite: 'lax',
    maxAge: PAYMENT_LANGUAGE_COOKIE_MAX_AGE,
    path: '/checkout/viva-return',
  })
}

/** `path` in the language the shopper left for the payment in; the store's own when it is not known. */
export function inPaymentLanguage(event: RequestEvent, path: string): string {
  return localizedPath(servedLocale(getCookie(event, PAYMENT_LANGUAGE_COOKIE), event.context.tenant), path)
}
