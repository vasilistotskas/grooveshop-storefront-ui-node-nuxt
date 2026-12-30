import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/builder/preview-links/index.post'
import { BUILDER_STAFF_TOKEN, signInBuilderStaff } from '~~/test/helpers/builderStaff'
import { backend, callRoute, jsonResponse } from '~~/test/helpers/nitro'
import { makeBuilderDocumentInvalidError, makeBuilderProblem } from '~~/test/fixtures/builderDocument'

const route = '/api/builder/preview-links'

const created = {
  token: 'share-token-for-tests-0000',
  id: 5,
  documents: ['group:header', 'template:home'],
  note: 'For Maria',
  createdBy: { id: 7, name: 'Maria Papadopoulou' },
  agent: null,
  createdAt: '2026-11-03T10:00:00+02:00',
  expiresAt: '2026-11-10T10:00:00+02:00',
}

const make = (cookie: string | undefined, body: unknown) => callRoute(handler, {
  route,
  method: 'POST',
  body,
  headers: cookie ? { cookie } : {},
})

describe('POST /api/builder/preview-links', () => {
  it('freezes the documents behind a link and answers it with its token', async () => {
    const cookie = await signInBuilderStaff()
    backend.replyOnce(created)

    const response = await make(cookie, { documents: ['template:home', 'group:header'], note: 'For Maria', revisions: { 'template:home': 5, 'group:header': 2 } })

    expect(response.status).toBe(201)
    expect(response.body).toEqual(created)
    expect(backend.lastRequest).toMatchObject({
      path: 'http://backend.test/api/v1/builder/preview-links',
      method: 'POST',
      body: { documents: ['template:home', 'group:header'], note: 'For Maria', revisions: { 'template:home': 5, 'group:header': 2 } },
    })
    expect(backend.lastRequest.headers.get('authorization')).toBe(`StaffBearer ${BUILDER_STAFF_TOKEN}`)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('forwards the revisions the person reviewed, and a draft that moved since is Django\'s 409 as it is', async () => {
    const cookie = await signInBuilderStaff()
    const conflict = { detail: 'x', code: 'revision_conflict', currentRevision: 6, updatedBy: null, updatedAt: '2026-11-03T10:00:00+02:00', agent: null }
    backend.replyOnce(jsonResponse(conflict, 409))

    const response = await make(cookie, { documents: ['template:home'], revisions: { 'template:home': 5 } })

    expect(backend.lastRequest.body).toMatchObject({ documents: ['template:home'], revisions: { 'template:home': 5 } })
    expect(response.status).toBe(409)
    expect(response.body).toEqual(conflict)
  })

  it.each([
    ['no documents', { documents: [], revisions: {} }],
    ['no revisions reviewed', { documents: ['template:home'] }],
    ['a key that is not a document', { documents: ['home'], revisions: { home: 1 } }],
    ['more documents than a page and its groups', { documents: ['template:home', 'group:header', 'group:mobile', 'group:footer', 'group:extra'], revisions: { 'template:home': 1, 'group:header': 1, 'group:mobile': 1, 'group:footer': 1, 'group:extra': 1 } }],
    ['a note too long', { documents: ['template:home'], note: 'x'.repeat(256), revisions: { 'template:home': 5 } }],
  ])('refuses %s before it asks Django', async (_case, body) => {
    const cookie = await signInBuilderStaff()
    const asked = backend.requests.length

    const response = await make(cookie, body)

    expect(response.status).toBe(400)
    expect(backend.requests).toHaveLength(asked)
  })

  it('answers the refusal of Django for an invalid draft as it is', async () => {
    const cookie = await signInBuilderStaff()
    const body = makeBuilderDocumentInvalidError([makeBuilderProblem({ document: 'template:home', path: '/sections/hero', code: 'invalid_settings', message: 'Too long.', params: null })])
    backend.replyOnce(jsonResponse(body, 400))

    const response = await make(cookie, { documents: ['template:home'], revisions: { 'template:home': 5 } })

    expect(response.status).toBe(400)
    expect(response.body).toEqual(body)
  })

  it('refuses a request without a staff session', async () => {
    const response = await make(undefined, { documents: ['template:home'] })

    expect(response.status).toBe(401)
    expect(backend.requests).toHaveLength(0)
  })
})
