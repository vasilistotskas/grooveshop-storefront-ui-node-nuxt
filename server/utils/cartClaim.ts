import { useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/**
 * Follow a link that names a guest's cart (`uuid`) for this browser's cart
 * session. Django does it (`POST /cart/claim`), for the session the headers
 * name, and answers with the cart the shopper goes on with:
 *
 * - their own while it holds products, and always an account's: the link's
 *   products are added to it and the link's cart is gone. A product both hold
 *   adds up within the stock, one only the link's holds moves as it is;
 * - the link's, for a guest whose cart holds none;
 * - their own again, with nothing added, when the link's cart is gone and
 *   theirs holds products. Otherwise 404 `cart_not_found`, which throws.
 *
 * `merged` says this claim really added something to a cart that already held
 * products: one more product, or more of one. It is false when the stock left
 * no room. The session keeps exactly the cart answered, and changes only once
 * one is.
 *
 * Used by `/cart/claim` (the checkout link the assistant hands out),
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
