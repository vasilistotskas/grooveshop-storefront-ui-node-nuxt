import { defineEventHandler, getRouterParam } from 'nuxt/server'

/**
 * A guest's checkout reminder links to `/cart/restore/<cart-uuid>`, under
 * the language prefix of the store's other pages
 * (`cart/emails.py` in the Django repo). A guest has no account to sign in
 * to, so the uuid takes the cart back, with whatever they have put in a
 * cart since (`claimCart`). `recovered=1` has the cart page say the cart
 * was kept.
 */
export const cartRestoreHandler = defineEventHandler(event => openCartLink(event, {
  uuid: getRouterParam(event, 'uuid'),
  locale: getRouterParam(event, 'locale'),
  adoptedQuery: 'recovered=1',
}))
