import { describe, expect, it } from 'vitest'
import { forgetMarketingOptOut, marketingOptOutHeaders } from '~~/server/utils/marketingOptOut'
import { createRequestEvent } from '~~/test/helpers/nitro'

const withCookie = (cookie?: string) => createRequestEvent({ headers: cookie === undefined ? {} : { cookie } })
const REFUSED = 'marketing-opt-out=refused'
const HEADER = { 'X-Marketing-Opt-Out': '1' }

describe('the refusal of marketing email kept through a provider', () => {
  it.each([
    ['the browser keeps one and the request has no form', REFUSED, undefined, HEADER],
    ['the form refuses, whatever the browser keeps', undefined, true, HEADER],
    ['the form takes the kept one back', REFUSED, false, {}],
    ['there is none', undefined, undefined, {}],
    ['the cookie holds anything else', 'marketing-opt-out=1', undefined, {}],
  ])('when %s', (_when, cookie, answered, headers) => {
    expect(marketingOptOutHeaders(withCookie(cookie), answered)).toEqual(headers)
  })

  it('is dropped by expiring its cookie', () => {
    const event = withCookie(REFUSED)

    forgetMarketingOptOut(event)

    expect(event.res.headers.getSetCookie()).toEqual([expect.stringMatching(/^marketing-opt-out=; Max-Age=0; Path=\//)])
  })

  it('writes no cookie for a browser that keeps none', () => {
    const event = withCookie()

    forgetMarketingOptOut(event)

    expect(event.res.headers.getSetCookie()).toEqual([])
  })
})
