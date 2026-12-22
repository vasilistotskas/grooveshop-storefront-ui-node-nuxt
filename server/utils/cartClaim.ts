import { useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/**
 * Take the cart a link names (`uuid`) into this browser's cart session.
 * Django does the taking (`POST /cart/claim`), for the session the headers
 * name, and answers with the cart the browser goes on with: the shopper's own,
 * which the link's products join, or the link's when they had none with
 * products. `merged` says the two came together. The session keeps exactly
 * the cart answered.
 *
 * A link whose cart is gone adds nothing: Django answers the shopper's own
 * cart while it has products, and otherwise 404 `cart_not_found`, which
 * throws. The session changes only once a cart is answered. Used by `/cart/claim` (the checkout link the assistant hands out),
 * `/cart/restore/<uuid>` (a guest's checkout reminder) and
 * `/api/cart/claim` (the chat widget, when the browser had no cart).
 */
export async function claimCart(event: RequestEvent, uuid: string) {
  const config = useRuntimeConfig()
  const cartSession = useCartSession(event)
  const response = await useBackendFetch(event)(`${config.apiBaseUrl}/cart/claim`, {
    method: 'POST',
    headers: await cartSession.getCartHeaders(),
    body: { uuid },
  })
  const claim = await parseDataAs(response, zClaimCartResponse)
  await cartSession.handleCartResponse(claim.cart)
  event.context.log?.set({ cart: { claimed: claim.cart.uuid, merged: claim.merged } })
  return claim
}
