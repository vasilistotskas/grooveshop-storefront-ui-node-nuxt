import type { IncomingMessage, ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { requestWithHost, sendJson } from '../helpers/e2e'
import { makeBadResponse } from '../fixtures/allauth'

/**
 * Does the request that makes a sign-up's account, its code, tell Django that
 * the visitor allowed advertising only while their saved decision answers the
 * banner this build shows?
 *
 * The server reads the decision with the app's rule (`isConsentCurrent`)
 * and the build's own categories, which `modules/cookies.ts` hands the
 * server bundle as `#cookie-control-options`. The unit project replaces that
 * module with a small banner of its own, so only a real server shows that
 * the signup reads the categories of `cookieControl` in nuxt.config.ts.
 *
 * Registered by test/e2e/storefront.spec.ts; harness: test/helpers/e2e.ts.
 */

const HOST = 'signup-consent.localhost'
const CODE = '/_allauth/app/v1/auth/email/verify'

/**
 * The decision the banner saves for its categories today, in the order
 * nuxt.config.ts lists them. A change to that list asks every returning
 * visitor again, so it is named here on purpose.
 */
const CURRENT_DECISION = [
  'n',
  'functionality_storage',
  'ad_storage',
  'ad_user_data',
  'ad_personalization',
  'analytics_storage',
  'personalization_storage',
].join('')

/** What each code that reached Django said about ad consent, in order. */
const consents: (string | null)[] = []

/** A fake allauth for HOST: records each code's consent header and refuses it. */
export function signupConsentUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  if (req.headers['x-forwarded-host'] !== HOST || url.pathname !== CODE || req.method !== 'POST') return false
  const consent = req.headers['x-consent-ads']
  consents.push(typeof consent === 'string' ? consent : null)
  sendJson(res, makeBadResponse({ code: 'incorrect_code', param: 'key', message: 'Incorrect code.' }), 400)
  return true
}

export function describeSignupConsent(): void {
  describe('the ad consent the code of a signup sends Django', () => {
    const enterCode = async (cookie: string) => {
      const before = consents.length
      const response = await requestWithHost(`/api${CODE}`, HOST, {
        'Content-Type': 'application/json',
        'Cookie': cookie,
      }, { method: 'POST', body: JSON.stringify({ key: '482913' }) })
      expect(response.statusCode, response.body.slice(0, 600)).toBe(400)
      expect(consents.length, 'the code reached Django once').toBe(before + 1)
      return consents.at(-1)
    }

    it('says granted for a current decision that allows advertising', async () => {
      expect(await enterCode(`ncc_c=${CURRENT_DECISION}; ncc_e=n~ad_storage`)).toBe('granted')
    }, 120000)

    it('says nothing for the same grant saved while the banner also offered security_storage', async () => {
      expect(await enterCode(`ncc_c=${CURRENT_DECISION}security_storage; ncc_e=n~ad_storage`)).toBeNull()
    }, 120000)
  })
}
