import { defineEventHandler, getRouterParam } from 'nuxt/server'

/**
 * A guest's checkout reminder links to `/cart/restore/<cart-uuid>`, under
 * the language prefix of the store's other pages
 * (`cart/emails.py` in the Django repo). A guest has no account to sign in
 * to, so the uuid brings the cart back, or adds its products to the cart the
 * shopper has by now, and the cart page says which (`openCartLink`).
 */
export const cartRestoreHandler = defineEventHandler(event => openCartLink(event, {
  uuid: getRouterParam(event, 'uuid'),
  locale: getRouterParam(event, 'locale'),
  sayRecovered: true,
}))
