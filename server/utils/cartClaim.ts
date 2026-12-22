import { useRuntimeConfig } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/**
 * Take the guest cart a link names (`uuid`) into this browser's cart
 * session: Django's `POST /cart/claim`. The call names the shopper's OWN
 * cart and sign-in, as every cart call does, so Django puts what they
 * already had together with the link's cart: a guest goes on with the
 * link's cart, a signed-in shopper keeps the account cart. `merged` says
 * both held products.
 *
 * The session changes only once Django has answered, so a link to a cart
 * that is gone (404 `cart_not_found`) leaves the shopper's cart as it was.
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
