import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/_allauth/app/v1/account/email/index.patch'
import { backend, callRoute, testSession } from '~~/test/helpers/nitro'

/**
 * PATCH /api/_allauth/app/v1/account/email: making another address primary
 * changes the account's email, so Django revokes its API tokens and answers
 * with a new one for this session.
 */

const route = '/api/_allauth/app/v1/account/email'

describe('PATCH /api/_allauth/app/v1/account/email', () => {
  it('goes on with the new access token Django answers', async () => {
    testSession.set({ user: { id: 5, email: 'old@example.com' }, secure: { sessionToken: 'sess-1', accessToken: 'knox-revoked' } })
    backend.reply(() => ({
      status: 200,
      data: [{ email: 'new@example.com', primary: true, verified: true }],
      meta: { access_token: 'knox-new' },
    }))

    const response = await callRoute(handler, { route, method: 'PATCH', body: { email: 'new@example.com', primary: true } })

    expect(response.status).toBe(200)
    expect(testSession.data.secure).toEqual({ sessionToken: 'sess-1', accessToken: 'knox-new', generation: expect.any(String) })
  })
})
