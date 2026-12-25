import { beforeEach, describe, expect, it } from 'vitest'
import { getResponseHeader, getResponseStatus } from 'h3'
import middleware from '~~/server/middleware/7.referral'
import { backend, callHandler, createTestEvent, localFetch, testSession } from '~~/test/helpers/nitro'
import type { TestRequest } from '~~/test/helpers/nitro'
import { makePublicValues } from '~~/test/fixtures/publicValues'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'

/**
 * `?ref=<code>` on any page: kept in a cookie until signup and taken out of
 * the address, only while the store pays for referrals. The terms are read
 * through the store's cached settings route, never from Django directly.
 */

const settings = (values = {}) => ({
  settings: {},
  announcementBar: null,
  authPanel: null,
  fundingBanner: { enabled: false },
  storeOffices: [],
  businessHours: null,
  values: makePublicValues({ loyaltyReferralReferrerPoints: 100, loyaltyReferralFriendPoints: 50, ...values }),
  contactAttachmentsTypes: [],
  withdrawalPeriodDays: 14,
  withdrawalTakesGiftCards: false,
})

async function visit(req: TestRequest, { loyalty = true } = {}) {
  const tenant = validTenantConfig('shop.test')
  const event = createTestEvent({ ...req, context: { tenant: { ...tenant, features: { ...tenant.features, loyalty } } } })
  await callHandler(middleware, event)
  return {
    status: getResponseStatus(event),
    location: getResponseHeader(event, 'location'),
    cacheControl: getResponseHeader(event, 'cache-control'),
    cookies: [getResponseHeader(event, 'set-cookie') ?? []].flat() as string[],
  }
}

/** The request went on to the page: nothing was answered for it. */
const PASSED = { status: 200, location: undefined, cacheControl: undefined, cookies: [] }

/** What `/api/settings/public` answers the in-process fetch. */
const answer = (body: unknown, status = 200) =>
  localFetch.mockImplementation(async () => new Response(JSON.stringify(body), { status }))

describe('server/middleware/7.referral', () => {
  beforeEach(() => {
    answer(settings())
  })

  it('keeps the code and redirects to the address without it, uncacheable', async () => {
    const response = await visit({ url: '/products?ref=AB12CD34EF&sort=price' })

    expect(response.status).toBe(302)
    expect(response.location).toBe('/products?sort=price')
    expect(response.cacheControl).toBe('private, no-store')
    expect(response.cookies).toHaveLength(1)
    expect(response.cookies[0]).toMatch(/^referral-code=AB12CD34EF; /)
    expect(response.cookies[0]).toContain('Max-Age=2592000')
    expect(response.cookies[0]).toContain('Path=/')
    expect(response.cookies[0]).toContain('SameSite=Lax')
    expect(response.cookies[0]).toContain('Secure')
    // The sign-up page reads it.
    expect(response.cookies[0]).not.toContain('HttpOnly')
  })

  it('reads the terms through the settings route of the same store and language, not Django', async () => {
    await visit({ url: '/?ref=AB12CD34EF' })

    expect(localFetch).toHaveBeenCalledExactlyOnceWith('/api/settings/public', expect.anything())
    const headers = new Headers(localFetch.mock.calls[0]![1]?.headers)
    expect(headers.get('host')).toBe('shop.test')
    expect(headers.get('x-language')).toBe('el')
    expect(backend.requests).toEqual([])
  })

  it('keeps the first invitation when a second link arrives', async () => {
    const response = await visit({ url: '/?ref=SECOND0000', headers: { cookie: 'referral-code=FIRST00000' } })

    expect(response).toMatchObject({ status: 302, location: '/', cookies: [] })
  })

  it('keeps nothing for a signed-in shopper', async () => {
    testSession.set({ user: { id: 7 } })

    const response = await visit({ url: '/?ref=AB12CD34EF' })

    expect(response).toMatchObject({ status: 302, location: '/', cookies: [] })
  })

  it('takes out, but does not keep, what is no code', async () => {
    const response = await visit({ url: '/?ref=%3Cscript%3E' })

    expect(response).toMatchObject({ status: 302, location: '/', cookies: [] })
  })

  it('never redirects off the store', async () => {
    const response = await visit({ url: '//evil.example/x?ref=AB12CD34EF' })

    expect(response.location).toBe('/evil.example/x')
  })

  it.each([
    ['a page without ref', { url: '/products?sort=price' }],
    ['an API call', { url: '/api/products?ref=AB12CD34EF' }],
    ['a POST', { url: '/?ref=AB12CD34EF', method: 'POST' }],
  ])('leaves %s alone and reads no settings', async (_what, req) => {
    expect(await visit(req)).toEqual(PASSED)
    expect(localFetch).not.toHaveBeenCalled()
  })

  it('leaves the address alone on a store without the loyalty programme', async () => {
    expect(await visit({ url: '/?ref=newsletter' }, { loyalty: false })).toEqual(PASSED)
    expect(localFetch).not.toHaveBeenCalled()
  })

  it.each([
    ['pays neither side', 0],
    ['would pay only the referrer', 100],
  ])('leaves the address alone while the store %s', async (_how, referrer) => {
    answer(settings({ loyaltyReferralReferrerPoints: referrer, loyaltyReferralFriendPoints: 0 }))

    expect(await visit({ url: '/?ref=AB12CD34EF' })).toEqual(PASSED)
  })

  it('serves the page as asked when the settings cannot be read', async () => {
    answer({ detail: 'down' }, 503)

    expect(await visit({ url: '/?ref=AB12CD34EF' })).toEqual(PASSED)
  })
})
