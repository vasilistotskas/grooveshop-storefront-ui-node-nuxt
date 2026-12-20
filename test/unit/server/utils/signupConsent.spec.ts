import { describe, expect, it } from 'vitest'
import cookieControl from '#cookie-control-options'
import { getAllCookieIdsString } from '~~/runtime/cookies/methods'
import { signupConsentHeaders } from '~~/server/utils/signupConsent'
import { createRequestEvent } from '~~/test/helpers/nitro'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'

/**
 * Django sends Meta's CompleteRegistration for a signup only when the
 * storefront says the visitor allowed advertising, so these headers are
 * the consent itself: none of them may leave without a current decision
 * (`ncc_c`, which names every category of the banner) that covers every
 * service the store lists (`ncc_s`) and holds `ad_storage` in its enabled
 * ids (`ncc_e`).
 */
const EVENT_ID = '0b8e4c6a-5f0d-4a39-9d58-3f2b1c7a9e10'
const CURRENT_DECISION = `ncc_c=${getAllCookieIdsString(cookieControl)}`

const signupRequest = (headers: Record<string, string>) => createRequestEvent({ headers })

describe('signupConsentHeaders', () => {
  it('sends the consent, the pixel cookies and the browser event id with ad_storage', () => {
    const headers = signupConsentHeaders(signupRequest({
      'cookie': `${CURRENT_DECISION}; ncc_e=n~ad_storage~analytics_storage; _fbp=fb.1.1700000000.123; _fbc=fb.1.1700000001.abc`,
      'x-meta-event-id': EVENT_ID,
    }))

    expect(headers).toEqual({
      'X-Consent-Ads': 'granted',
      'X-Meta-Fbp': 'fb.1.1700000000.123',
      'X-Meta-Fbc': 'fb.1.1700000001.abc',
      'X-Meta-Event-Id': EVENT_ID,
    })
  })

  it.each([
    ['no consent cookie at all', { cookie: '_fbp=fb.1.1.1; _fbc=fb.1.2.abc' }],
    ['analytics only', { cookie: `${CURRENT_DECISION}; ncc_e=n~analytics_storage; _fbp=fb.1.1.1` }],
    ['a similar id that is not ad_storage', { cookie: `${CURRENT_DECISION}; ncc_e=ad_storage_extra~ad_user_data; _fbp=fb.1.1.1` }],
    ['an empty consent cookie', { cookie: `${CURRENT_DECISION}; ncc_e=; _fbp=fb.1.1.1` }],
  ])('sends nothing with %s, whatever else the request carries', (_label, headers) => {
    expect(signupConsentHeaders(signupRequest({ ...headers, 'x-meta-event-id': EVENT_ID }))).toEqual({})
  })

  it.each([
    ['no saved decision', ''],
    ['a decision saved while the banner named another category', `ncc_c=${getAllCookieIdsString(cookieControl)}security_storage; `],
    ['a decision saved while the banner named fewer categories', 'ncc_c=nad_storage; '],
    ['the banner\'s "not decided" marker', 'ncc_c=0; '],
  ])('sends nothing for an ad_storage grant with %s', (_label, decision) => {
    expect(signupConsentHeaders(signupRequest({
      'cookie': `${decision}ncc_e=n~ad_storage; _fbp=fb.1.1.1`,
      'x-meta-event-id': EVENT_ID,
    }))).toEqual({})
  })

  it('sends only the consent when the pixel set no cookies and the browser sent no id', () => {
    expect(signupConsentHeaders(signupRequest({ cookie: `${CURRENT_DECISION}; ncc_e=ad_storage` })))
      .toEqual({ 'X-Consent-Ads': 'granted' })
  })

  it.each([
    ['text', 'not-a-uuid'],
    ['the id without its dashes', EVENT_ID.replaceAll('-', '')],
    ['a UUID with something appended', `${EVENT_ID}-x`],
    ['an empty value', ''],
  ])('drops an event id that is %s and keeps the consent', (_label, eventId) => {
    expect(signupConsentHeaders(signupRequest({
      'cookie': `${CURRENT_DECISION}; ncc_e=ad_storage`,
      'x-meta-event-id': eventId,
    }))).toEqual({ 'X-Consent-Ads': 'granted' })
  })
})

describe('signupConsentHeaders on a store that lists services', () => {
  /** A store with a Meta pixel and a TikTok pixel: the services its banner names. */
  const storeWithPixels = (cookie: string) => createRequestEvent({
    headers: { cookie, 'x-meta-event-id': EVENT_ID },
    context: { tenant: validTenantConfig('shop.test', { metaPixelId: '1234567890', tiktokPixelId: 'C0TIKTOK' }) },
  })

  it('sends the consent when the decision named every service the store lists', () => {
    expect(signupConsentHeaders(storeWithPixels(`${CURRENT_DECISION}; ncc_s=Meta~TikTok; ncc_e=n~ad_storage`)))
      .toEqual({ 'X-Consent-Ads': 'granted', 'X-Meta-Event-Id': EVENT_ID })
  })

  it.each([
    ['before the store added TikTok', 'ncc_s=Meta; '],
    ['with no record of its services', ''],
    ['with an empty record of its services', 'ncc_s=; '],
  ])('sends nothing for an ad_storage grant saved %s', (_label, services) => {
    expect(signupConsentHeaders(storeWithPixels(`${CURRENT_DECISION}; ${services}ncc_e=n~ad_storage; _fbp=fb.1.1.1`)))
      .toEqual({})
  })
})
