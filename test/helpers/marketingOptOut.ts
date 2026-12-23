import { flushPromises } from '@vue/test-utils'

/** The refusal of marketing email this browser keeps for a provider's sign-up, as the server would read it. */
export function keptRefusal(): string | undefined {
  // happy-dom leaves a cookie Nuxt expires (`Max-Age=-1`) behind, empty; a browser drops it.
  return document.cookie.match(new RegExp(`(?:^|; )${MARKETING_OPT_OUT_COOKIE}=([^;]+)`))?.[1]
}

/** A refusal an earlier visit kept, told to the app's cookie refs as `dropKeptRefusal` does. */
export async function keepRefusalEarlier(): Promise<void> {
  await cookieStore.set(MARKETING_OPT_OUT_COOKIE, MARKETING_OPT_OUT_REFUSED)
  await flushPromises()
}

/**
 * What the server's answer to a sign-in does to it (`forgetMarketingOptOut`).
 * Through the CookieStore, whose change event tells the app's cookie refs, as a
 * browser does: Nuxt never reads a `Secure` cookie back on the test page's http
 * address, so one dropped through `document.cookie` would still count as kept.
 */
export async function dropKeptRefusal(): Promise<void> {
  await cookieStore.delete(MARKETING_OPT_OUT_COOKIE)
  await flushPromises()
}
