import { describe, expect, it } from 'vitest'

const t = (key: string) => key

describe('missingPageError', () => {
  it.each([
    ['a record the store does not have', undefined, 404, 'error.page.not.found'],
    ['one that was read as nothing', null, 404, 'error.page.not.found'],
    ['one Django says is gone', { status: 404 }, 404, 'error.page.not.found'],
    ['one a visitor may not see', { status: 403 }, 404, 'error.page.not.found'],
    ['a Django that fails', { status: 500 }, 503, 'error.service.unavailable'],
    ['a Django that does not answer in time', { status: 504 }, 503, 'error.service.unavailable'],
    ['a Django that gave up waiting for the request', { status: 408 }, 503, 'error.service.unavailable'],
    ['a Django that was asked too often', { status: 429 }, 503, 'error.service.unavailable'],
    // A browser without a connection: the page may well be there.
    ['a read that got no answer', {}, 503, 'error.service.unavailable'],
  ])('is the page\'s own answer to %s, and fatal in the browser', (_what, failure, status, message) => {
    const error = missingPageError(t, failure)

    expect([error.status, error.message, error.fatal]).toEqual([status, message, true])
  })

  it('keeps the failed read as its cause, for the browser\'s report', () => {
    const failure = Object.assign(new Error('Failed to fetch'), { status: undefined })

    expect(missingPageError(t, failure).cause).toBe(failure)
  })
})
