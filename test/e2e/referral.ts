import type { IncomingMessage, ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { makePublicValues } from '../fixtures/publicValues'
import { validTenantConfig } from '../fixtures/tenantConfig'
import { BROWSER_ACCEPT, requestWithHost, sendJson } from '../helpers/e2e'

/**
 * Does a friend's link keep the invitation on a real server?
 *
 * `server/middleware/7.referral.ts` reads the store's referral terms through
 * `/api/settings/public`, an in-process request that must reach the SAME
 * store's cached route. Only a real server shows that: the unit harness
 * answers the in-process fetch itself.
 *
 * Registered by test/e2e/storefront.spec.ts; the harness is
 * test/helpers/e2e.ts.
 */

const HOST = 'referral.localhost'
let settingsReads = 0

/** HOST's upstream: a store with the loyalty programme that pays both sides of an invitation. */
export function referralUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  if (url.pathname.endsWith('/tenant/resolve') && url.searchParams.get('domain') === HOST) {
    const config = validTenantConfig(HOST)
    sendJson(res, { ...config, features: { ...config.features, loyalty: true } })
    return true
  }
  if (req.headers['x-forwarded-host'] !== HOST || !url.pathname.endsWith('/settings/public')) return false
  settingsReads += 1
  sendJson(res, {
    settings: {},
    announcementBar: null,
    authPanel: null,
    fundingBanner: { enabled: false },
    storeOffices: [],
    businessHours: null,
    contactAttachmentsTypes: [],
    values: makePublicValues({ loyaltyReferralReferrerPoints: 100, loyaltyReferralFriendPoints: 50 }),
    withdrawalPeriodDays: 14,
    withdrawalTakesGiftCards: false,
  })
  return true
}

export function describeReferral(): void {
  describe('a friend\'s link', () => {
    it('keeps the code in a cookie and drops it from the address, reading Django once', async () => {
      const first = await requestWithHost('/?ref=AB12CD34EF', HOST, BROWSER_ACCEPT)
      const second = await requestWithHost('/?ref=ZZ12CD34EF', HOST, BROWSER_ACCEPT)

      expect(first.statusCode, first.body.slice(0, 400)).toBe(302)
      expect(first.location).toBe('/')
      expect([first.headers['set-cookie'] ?? []].flat().filter(cookie => cookie.startsWith('referral-code=')))
        .toEqual([expect.stringContaining('referral-code=AB12CD34EF;')])
      expect(second.statusCode).toBe(302)
      expect(settingsReads).toBe(1)
    })
  })
}
