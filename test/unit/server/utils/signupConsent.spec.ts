import { describe, expect, it } from 'vitest'
import { signupConsentHeaders } from '~~/server/utils/signupConsent'
import { createRequestEvent } from '~~/test/helpers/nitro'

/**
 * Django sends Meta's CompleteRegistration for a signup only when the
 * storefront says the visitor allowed advertising, so these headers are
 * the consent itself: none of them may leave without `ad_storage` in the
 * banner's cookie.
 */
const EVENT_ID = '0b8e4c6a-5f0d-4a39-9d58-3f2b1c7a9e10'

const signupRequest = (headers: Record<string, string>) => createRequestEvent({ headers })

describe('signupConsentHeaders', () => {
  it('sends the consent, the pixel cookies and the browser event id with ad_storage', () => {
    const headers = signupConsentHeaders(signupRequest({
      'cookie': 'ncc_e=necessary~ad_storage~analytics_storage; _fbp=fb.1.1700000000.123; _fbc=fb.1.1700000001.abc',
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
    ['analytics only', { cookie: 'ncc_e=necessary~analytics_storage; _fbp=fb.1.1.1' }],
    ['a similar id that is not ad_storage', { cookie: 'ncc_e=ad_storage_extra~ad_user_data; _fbp=fb.1.1.1' }],
    ['an empty consent cookie', { cookie: 'ncc_e=; _fbp=fb.1.1.1' }],
  ])('sends nothing with %s, whatever else the request carries', (_label, headers) => {
    expect(signupConsentHeaders(signupRequest({ ...headers, 'x-meta-event-id': EVENT_ID }))).toEqual({})
  })

  it('sends only the consent when the pixel set no cookies and the browser sent no id', () => {
    expect(signupConsentHeaders(signupRequest({ cookie: 'ncc_e=ad_storage' })))
      .toEqual({ 'X-Consent-Ads': 'granted' })
  })

  it.each([
    ['text', 'not-a-uuid'],
    ['the id without its dashes', EVENT_ID.replaceAll('-', '')],
    ['a UUID with something appended', `${EVENT_ID}-x`],
    ['an empty value', ''],
  ])('drops an event id that is %s and keeps the consent', (_label, eventId) => {
    expect(signupConsentHeaders(signupRequest({
      'cookie': 'ncc_e=ad_storage',
      'x-meta-event-id': eventId,
    }))).toEqual({ 'X-Consent-Ads': 'granted' })
  })
})
