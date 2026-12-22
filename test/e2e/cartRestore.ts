import type { IncomingMessage, ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { makeCart } from '../fixtures/cart'
import { validTenantConfig } from '../fixtures/tenantConfig'
import { BROWSER_ACCEPT, requestWithHost, sendJson } from '../helpers/e2e'

/**
 * Does the link of a checkout reminder reach its handler in every language?
 *
 * Which handler a path gets is the real router's decision: the unit specs
 * call the handler themselves, and passed while `/en/cart/restore/<uuid>`
 * was the 404 page.
 *
 * Registered by test/e2e/storefront.spec.ts; the harness is
 * test/helpers/e2e.ts.
 */

const HOST = 'cart-restore.localhost'
const CART = '11111111-1111-4111-8111-111111111111'

/** HOST's upstream: a store in Greek and English whose Django gives the link's cart back. */
export function cartRestoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  if (url.pathname.endsWith('/tenant/resolve') && url.searchParams.get('domain') === HOST) {
    const config = validTenantConfig(HOST, { availableLocales: ['el', 'en'] })
    sendJson(res, { ...config, features: { ...config.features, cart: true } })
    return true
  }
  if (req.headers['x-forwarded-host'] !== HOST || !url.pathname.endsWith('/cart/claim')) return false
  sendJson(res, { cart: makeCart({ uuid: CART }), merged: false })
  return true
}

export function describeCartRestore(): void {
  describe('a checkout reminder\'s link', () => {
    it.each([
      [`/cart/restore/${CART}`, '/cart?recovered=1'],
      [`/en/cart/restore/${CART}`, '/en/cart?recovered=1'],
    ])('%s brings the cart back in its language', async (link, cartPage) => {
      const response = await requestWithHost(link, HOST, BROWSER_ACCEPT)

      expect(response.statusCode, response.body.slice(0, 400)).toBe(302)
      expect(response.location).toBe(cartPage)
      expect([response.headers['set-cookie'] ?? []].flat())
        .toContainEqual(expect.stringContaining(`cart-id=${CART};`))
    })
  })
}
