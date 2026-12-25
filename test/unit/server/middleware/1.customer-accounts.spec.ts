/**
 * A store without customer accounts (`features.customerAccounts` off) has
 * no sign-in, no account and no identity provider: Django answers 404 on
 * every one of them, and the storefront answers the same itself instead
 * of asking. A visitor's session from before the switch-off is ended,
 * since Django no longer accepts it; the cart, which is no part of it, is
 * left alone.
 */
import { describe, expect, it } from 'vitest'
import middleware from '~~/server/middleware/1.customer-accounts'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, callHandler, callRoute, createTestEvent, testSession } from '~~/test/helpers/nitro'
import type { TestRequest } from '~~/test/helpers/nitro'

const withAccounts = (on: boolean) => {
  const tenant = validTenantConfig('shop.test')
  return { ...tenant, features: { ...tenant.features, customerAccounts: on } }
}

const run = (req: TestRequest, accounts: boolean) =>
  callHandler(middleware, createTestEvent({ ...req, context: { tenant: withAccounts(accounts), ...req.context } }))

const ACCOUNT_SURFACES = [
  ['GET', '/api/_allauth/app/v1/config'],
  ['POST', '/api/_allauth/app/v1/auth/login'],
  ['POST', '/api/_allauth/app/v1/auth/signup'],
  ['GET', '/api/_allauth/app/v1/auth/session'],
  ['GET', '/api/auth/oauth-params'],
  ['GET', '/auth/google'],
  ['GET', '/auth/facebook?code=abc'],
  ['GET', '/api/user/account/7'],
  ['GET', '/api/user/account/summary'],
  ['GET', '/api/user/addresses'],
  ['GET', '/api/user/email-preferences'],
  ['GET', '/api/notification/user/unseen-count'],
  ['GET', '/api/websocket/user/ticket'],
  ['GET', '/api/subscriptions/user'],
  ['GET', '/.well-known/oauth-protected-resource'],
  ['GET', '/.well-known/oauth-protected-resource/mcp'],
] as const

describe('server/middleware/1.customer-accounts', () => {
  describe('a store without customer accounts', () => {
    it.each(ACCOUNT_SURFACES)('answers %s %s with 404, asking Django nothing', async (method, url) => {
      await expect(run({ method, url }, false)).rejects.toMatchObject({ statusCode: 404 })
      expect(backend.requests).toEqual([])
    })

    it.each([
      ['GET', '/api/orders/5?uuid=0b6e'],
      ['POST', '/api/orders'],
      ['GET', '/api/cart'],
      ['POST', '/api/subscriptions/newsletter'],
      ['GET', '/api/products'],
      ['GET', '/checkout'],
      ['GET', '/.well-known/api-catalog'],
      ['GET', '/api/users'],
      ['GET', '/authors'],
    ])('lets the guest surface %s %s through', async (method, url) => {
      await expect(run({ method, url }, false)).resolves.toBeUndefined()
    })

    describe('a session from before the switch-off', () => {
      const PAGE = { url: '/checkout', headers: { accept: 'text/html,application/xhtml+xml' } }
      const signedIn = () => testSession.set({ user: { id: 42 }, secure: { sessionToken: 'st', accessToken: 'at' } })

      // The page's own request is the one whose response the browser
      // gets: the session the SSR render asks for goes through an internal
      // fetch whose `Set-Cookie` never leaves the server.
      it('ends on the page request, on the page response itself, and leaves the cart alone', async () => {
        signedIn()

        const response = await callRoute(middleware, { ...PAGE, context: { tenant: withAccounts(false) } })

        expect(testSession.data).toEqual({})
        expect(response.headers.getSetCookie()).toEqual([expect.stringMatching(/^nuxt-auth-session=;.*Max-Age=0/)])
      })

      it('writes nothing for a guest', async () => {
        const response = await callRoute(middleware, { ...PAGE, context: { tenant: withAccounts(false) } })

        expect(response.headers.getSetCookie()).toEqual([])
      })

      it('answers the session route with no shopper, writing nothing there', async () => {
        signedIn()

        expect(await run({ url: '/api/_auth/session' }, false)).toEqual({})
        expect(testSession.data.user).toEqual({ id: 42 })
      })

      it('leaves the session to the module on a store with accounts', async () => {
        signedIn()

        await run(PAGE, true)

        expect(testSession.data.user).toEqual({ id: 42 })
      })
    })
  })

  describe('a store with customer accounts', () => {
    it.each(ACCOUNT_SURFACES)('lets %s %s through', async (method, url) => {
      await expect(run({ method, url }, true)).resolves.toBeUndefined()
    })

    it('leaves the session route to the module', async () => {
      testSession.set({ user: { id: 42 }, secure: { sessionToken: 'st' } })

      expect(await run({ url: '/api/_auth/session' }, true)).toBeUndefined()
      expect(testSession.data.user).toEqual({ id: 42 })
    })
  })

  it('decides nothing without a resolved store (a bypassed path)', async () => {
    await expect(callHandler(middleware, createTestEvent({ url: '/api/_allauth/app/v1/config' }))).resolves.toBeUndefined()
  })
})
