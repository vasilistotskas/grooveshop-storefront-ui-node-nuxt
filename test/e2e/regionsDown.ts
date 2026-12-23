import type { IncomingMessage, ServerResponse } from 'node:http'
import { beforeEach, describe, expect, it } from 'vitest'
import { makeSessionResponse } from '../fixtures/allauth'
import { makeCart } from '../fixtures/cart'
import { makeCountry } from '../fixtures/country'
import { validTenantConfig } from '../fixtures/tenantConfig'
import { makeUserDetails } from '../fixtures/user'
import { BROWSER_ACCEPT, cookieJar, requestWithHost, sendJson } from '../helpers/e2e'

/**
 * Do the pages that read the regions while they render survive a failure?
 *
 * The checkout answered 500 in every design (storefront #770): the failure
 * was toasted during the server render with a button, and the page's payload,
 * which carries the toasts to the browser, cannot hold its function. Only a
 * real render writes that payload. The account's settings never got the
 * regions on the server at all, so `asked` is part of both tests.
 *
 * Registered by test/e2e/storefront.spec.ts; the harness is
 * test/helpers/e2e.ts.
 */

const DESIGNS = { 'regions-down.localhost': 'test', 'regions-down-webside.localhost': 'webside' }
const CART = '22222222-2222-4222-8222-222222222222'
const USER_ID = 9
const FAILED = 'Η λίστα δεν φορτώθηκε.'

/** Which hosts' regions were asked for, so a page that never asked does not pass. */
const asked: string[] = []

/** The DESIGNS' upstream: a store with a cart and a signed-in shopper, whose regions are down. */
export function regionsDownUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  const domain = url.searchParams.get('domain') ?? ''
  if (url.pathname.endsWith('/tenant/resolve') && domain in DESIGNS) {
    const config = validTenantConfig(domain, { schemaName: DESIGNS[domain as keyof typeof DESIGNS] })
    sendJson(res, { ...config, features: { ...config.features, cart: true } })
    return true
  }
  const host = String(req.headers['x-forwarded-host'])
  if (!(host in DESIGNS)) return false

  const answers: Array<[string, () => void]> = [
    ['/region', () => {
      asked.push(host)
      sendJson(res, { detail: 'Service unavailable.' }, 503)
    }],
    ['/country', () => {
      const countries = [makeCountry()]
      sendJson(res, url.searchParams.get('pagination') === 'false' ? countries : { count: 1, links: {}, results: countries })
    }],
    ['/cart/claim', () => sendJson(res, { cart: makeCart({ uuid: CART, items: [{ quantity: 1 }] }), merged: false })],
    ['/cart', () => sendJson(res, makeCart({ uuid: CART, items: [{ quantity: 1 }] }))],
    ['/shipping/options', () => sendJson(res, [])],
    [`/user/account/${USER_ID}`, () => sendJson(res, makeUserDetails({ id: USER_ID, country: 'GR', region: 'ATTIKI' }))],
    ['/auth/login', () => sendJson(res, { ...makeSessionResponse({ user: { id: USER_ID } }), meta: { is_authenticated: true, session_token: 'regions-down' } })],
  ]
  const answer = answers.find(([path]) => url.pathname.endsWith(path))?.[1]
  answer?.()
  return answer !== undefined
}

export function describeRegionsDown(): void {
  describe.each(Object.keys(DESIGNS))('a page whose regions cannot be read, on %s', (host) => {
    beforeEach(() => {
      asked.length = 0
    })

    function visitor() {
      const jar = cookieJar()
      return async (path: string, init: { method?: string, body?: string } = {}) => {
        const response = await requestWithHost(path, host, {
          ...(init.body ? { 'Content-Type': 'application/json' } : BROWSER_ACCEPT),
          Cookie: jar.header(),
        }, init)
        jar.keep(response.headers['set-cookie'])
        return response
      }
    }

    it('still serves the checkout', async () => {
      const visit = visitor()
      await visit(`/cart/restore/${CART}`)

      const page = await visit('/checkout')

      expect(page.statusCode, page.body.slice(0, 600)).toBe(200)
      expect(asked).toContain(host)
    }, 120000)

    it('still serves the account\'s settings, saying so beside the region', async () => {
      const visit = visitor()
      await visit('/api/_allauth/app/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'shopper@example.com', password: 'a-test-password' }),
      })

      const page = await visit('/account/settings')

      expect(page.statusCode, page.body.slice(0, 600)).toBe(200)
      expect(asked).toContain(host)
      expect(page.body).toContain(FAILED)
    }, 120000)
  })
}
