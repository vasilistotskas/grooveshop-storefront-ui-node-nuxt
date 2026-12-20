import type { IncomingMessage, ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { requestWithHost, sendJson } from '../helpers/e2e'
import { makePendingFlowResponse } from '../fixtures/allauth'

/**
 * Does a signup tell Django that the visitor allowed advertising only
 * while their saved decision answers the banner this build shows?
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
const SIGNUP = '/_allauth/app/v1/auth/signup'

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

/** What each signup that reached Django said about ad consent, in order. */
const consents: (string | null)[] = []

/** A fake allauth for HOST: records each signup's consent header and asks for the email to be verified. */
export function signupConsentUpstream(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
  if (req.headers['x-forwarded-host'] !== HOST || url.pathname !== SIGNUP || req.method !== 'POST') return false
  const consent = req.headers['x-consent-ads']
  consents.push(typeof consent === 'string' ? consent : null)
  sendJson(res, makePendingFlowResponse('verify_email'), 401)
  return true
}

export function describeSignupConsent(): void {
  describe('the ad consent a signup sends Django', () => {
    const signUp = async (cookie: string) => {
      const before = consents.length
      const response = await requestWithHost(`/api${SIGNUP}`, HOST, {
        'Content-Type': 'application/json',
        'Cookie': cookie,
      }, { method: 'POST', body: JSON.stringify({ email: 'shopper@example.com', password: 'a-test-password' }) })
      expect(response.statusCode, response.body.slice(0, 600)).toBe(401)
      expect(consents.length, 'the signup reached Django once').toBe(before + 1)
      return consents.at(-1)
    }

    it('says granted for a current decision that allows advertising', async () => {
      expect(await signUp(`ncc_c=${CURRENT_DECISION}; ncc_e=n~ad_storage`)).toBe('granted')
    }, 120000)

    it('says nothing for the same grant saved while the banner also offered security_storage', async () => {
      expect(await signUp(`ncc_c=${CURRENT_DECISION}security_storage; ncc_e=n~ad_storage`)).toBeNull()
    }, 120000)
  })
}
