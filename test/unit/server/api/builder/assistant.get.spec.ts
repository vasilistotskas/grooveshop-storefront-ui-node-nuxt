import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/builder/assistant.get'
import { BUILDER_STAFF_TOKEN, signInBuilderStaff } from '~~/test/helpers/builderStaff'
import { backend, callRoute, jsonResponse } from '~~/test/helpers/nitro'

const route = '/api/builder/assistant'

const assistant = (cookie?: string) => callRoute(handler, { route, headers: cookie ? { cookie } : {} })

const ANSWER = {
  available: true,
  settingsUrl: 'https://api.webside.gr/el/admin/tenant/tenant/1/change/',
  budget: { exhausted: false, resetsAt: '2026-12-01T00:00:00+02:00' },
}

describe('GET /api/builder/assistant', () => {
  it('asks Django what the assistant can do for this staff member, as them, and answers it as it came', async () => {
    const cookie = await signInBuilderStaff()
    backend.replyOnce(ANSWER)

    const response = await assistant(cookie)

    expect(response.status).toBe(200)
    expect(response.body).toEqual(ANSWER)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/builder/assistant')
    expect(backend.lastRequest.headers.get('authorization')).toBe(`StaffBearer ${BUILDER_STAFF_TOKEN}`)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('refuses a request without a staff session, and asks Django nothing', async () => {
    const response = await assistant()

    expect(response.status).toBe(401)
    expect(backend.requests).toHaveLength(0)
  })

  it('refuses an answer that does not fit what the editor reads', async () => {
    const cookie = await signInBuilderStaff()
    backend.replyOnce({ available: true })

    const response = await assistant(cookie)

    expect(response.status).toBeGreaterThanOrEqual(400)
  })

  it('returns Django\'s refusal as it is', async () => {
    const cookie = await signInBuilderStaff()
    backend.replyOnce(jsonResponse({ detail: 'staff_token_scope' }, 403))

    const response = await assistant(cookie)

    expect(response.status).toBe(403)
    expect(response.body).toEqual({ detail: 'staff_token_scope' })
  })
})
