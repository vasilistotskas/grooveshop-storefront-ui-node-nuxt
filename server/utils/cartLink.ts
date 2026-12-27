import { sendRedirect, setCookie } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import * as z from 'zod'
import { localizedPath } from '~~/shared/i18n/localeFromPath'
import { servedLocale } from '~~/shared/i18n/tenantLocales'

/**
 * Follow a link that hands a shopper a cart: claim it for the browser
 * session (`claimCart`) and send them to the cart page in the link's
 * language. A server route does it, so no page script has to run and no
 * other cart read of a page can race the claim.
 *
 * This answer alone tells that products of the link did not fit in the shopper's
 * cart, so the fact goes with them to that page, which says it (`useCartNotice`).
 *
 * Any failure (a malformed uuid, a link whose cart is gone while the
 * shopper's own holds nothing) lands on the cart page with the session
 * untouched. No link takes away a cart that holds products.
 */
export async function openCartLink(
  event: RequestEvent,
  options: {
    uuid: unknown
    /** The language the link names; one the store does not serve lands on the default's page. */
    locale: unknown
    /**
     * Have the cart page welcome the shopper back to the cart they go on
     * with: `recovered=1`, or `recovered=merged` when products of the link
     * were really added to the ones they already had.
     */
    sayRecovered?: boolean
  },
) {
  const cartPage = localizedPath(
    servedLocale(typeof options.locale === 'string' ? options.locale : undefined, event.context.tenant),
    '/cart',
  )

  // A store without the cart has nothing to adopt a cart into.
  if (!eventStoreFeature(event, 'cart')) return sendRedirect(event, cartPage)

  let merged: boolean
  try {
    const claim = await claimCart(event, z.uuid().parse(options.uuid))
    merged = claim.merged
    if (claim.cart.mergeWarning) setCookie(event, CART_NOTICE_COOKIE, CART_NOTICE_LEFT_OUT, CART_NOTICE_COOKIE_OPTIONS)
  }
  catch (error) {
    log.warn({
      tag: 'cartClaim',
      message: 'cart claim failed, redirecting without session change',
      error: error instanceof Error ? error.message : String(error),
    })
    return sendRedirect(event, cartPage)
  }
  if (!options.sayRecovered) return sendRedirect(event, cartPage)
  return sendRedirect(event, `${cartPage}?recovered=${merged ? 'merged' : '1'}`)
}
