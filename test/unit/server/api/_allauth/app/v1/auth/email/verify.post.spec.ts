import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/_allauth/app/v1/auth/email/verify.post'
import type { BackendRequest } from '~~/test/helpers/nitro'
import { backend, callRoute, jsonResponse, testSession } from '~~/test/helpers/nitro'
import { makeSessionResponse } from '~~/test/fixtures/allauth'
import { makeUserDetails } from '~~/test/fixtures/user'

/**
 * POST /api/_allauth/app/v1/auth/email/verify for a signed-in shopper who
 * changes their email: Django revokes their API tokens as it confirms the
 * address and answers with a new one, which the account is then read with.
 */

const route = '/api/_allauth/app/v1/auth/email/verify'

/** Django after the change: the old token is revoked, the answer's one works. */
function djangoChangesTheEmail() {
  const confirmed = makeSessionResponse({ user: { id: 5, email: 'new@example.com' } })
  backend.reply((request: BackendRequest) => {
    if (request.path.endsWith('/auth/email/verify')) {
      return { ...confirmed, meta: { ...confirmed.meta, access_token: 'knox-new' } }
    }
    return request.headers.get('authorization') === 'Bearer knox-new'
      ? makeUserDetails({ id: 5, email: 'new@example.com' })
      : jsonResponse({ detail: 'Invalid token.' }, 401)
  })
}

describe('POST /api/_allauth/app/v1/auth/email/verify', () => {
  it('goes on with the new access token, and keeps the shopper signed in', async () => {
    testSession.set({ user: { id: 5, email: 'old@example.com' }, secure: { sessionToken: 'sess-1', accessToken: 'knox-revoked' } })
    djangoChangesTheEmail()

    const response = await callRoute(handler, { route, method: 'POST', body: { key: '482913' } })

    expect(response.status).toBe(200)
    expect(testSession.data.secure).toEqual({ sessionToken: 'sess-1', accessToken: 'knox-new', generation: expect.any(String) })
    expect(testSession.data.user).toMatchObject({ id: 5, email: 'new@example.com' })
  })
})
