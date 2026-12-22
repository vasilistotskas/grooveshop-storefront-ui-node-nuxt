import { describe, expect, it } from 'vitest'
import { forgetReferralCode, referralCodeOf, referralHeaders } from '~~/server/utils/referral'
import { createRequestEvent } from '~~/test/helpers/nitro'

const withCookie = (cookie?: string) => createRequestEvent({ headers: cookie === undefined ? {} : { cookie } })

describe('the invitation a browser keeps', () => {
  it('goes to Django in X-Referral-Code', () => {
    const event = withCookie('referral-code=AB12CD34EF')

    expect(referralCodeOf(event)).toBe('AB12CD34EF')
    expect(referralHeaders(event)).toEqual({ 'X-Referral-Code': 'AB12CD34EF' })
  })

  it.each([
    ['there is none', undefined],
    ['the cookie holds no code', 'referral-code=a%0d%0aX-Evil%3a1'],
    ['the cookie is longer than any code', `referral-code=${'A'.repeat(21)}`],
  ])('adds no header when %s', (_when, cookie) => {
    expect(referralHeaders(withCookie(cookie))).toEqual({})
  })

  it('is dropped by expiring its cookie', () => {
    const event = withCookie('referral-code=AB12CD34EF')

    forgetReferralCode(event)

    expect(event.res.headers.getSetCookie()).toEqual([expect.stringMatching(/^referral-code=; Max-Age=0; Path=\//)])
  })

  it('writes no cookie for a browser that keeps none', () => {
    const event = withCookie()

    forgetReferralCode(event)

    expect(event.res.headers.getSetCookie()).toEqual([])
  })
})
