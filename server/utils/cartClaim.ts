import { useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/**
 * Take the cart a link names (`uuid`) into this browser's cart session, and
 * return it with whether the shopper's own products joined it (`merged`).
 * Django does the taking (`POST /cart/claim`), for the session the headers
 * name: a guest goes on with the link's cart, a signed-in shopper keeps the
 * account cart, which takes the link's in.
 *
 * The session changes only once Django has answered with a cart, so a dead
 * link (404 `cart_not_found`) throws and leaves the shopper's own cart as
 * it was. Used by `/cart/claim` (the checkout link the assistant hands out),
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
