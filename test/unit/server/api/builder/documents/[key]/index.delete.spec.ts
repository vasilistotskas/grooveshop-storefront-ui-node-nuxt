import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/builder/documents/[key]/index.delete'
import { BUILDER_STAFF_TOKEN, signInBuilderStaff } from '~~/test/helpers/builderStaff'
import { backend, callRoute, jsonResponse } from '~~/test/helpers/nitro'
import { makeBuilderDocumentInvalidError, makeBuilderProblem } from '~~/test/fixtures/builderDocument'

const route = '/api/builder/documents/:key'

const remove = (cookie: string | undefined, { key = 'page:summer-sale', ifMatch = '3' } = {}) => callRoute(handler, {
  route,
  url: `/api/builder/documents/${encodeURIComponent(key)}`,
  method: 'DELETE',
  headers: { ...(cookie && { cookie }), ...(ifMatch !== '' && { 'if-match': ifMatch }) },
})

describe('DELETE /api/builder/documents/<key>', () => {
  it('deletes the page against the revision the editor holds', async () => {
    const cookie = await signInBuilderStaff()
    backend.replyOnce(new Response(null, { status: 204 }))

    const response = await remove(cookie)

    expect(response.status).toBe(204)
    expect(backend.lastRequest).toMatchObject({
      path: 'http://backend.test/api/v1/builder/documents/page%3Asummer-sale',
      method: 'DELETE',
    })
    expect(backend.lastRequest.headers.get('if-match')).toBe('3')
    expect(backend.lastRequest.headers.get('authorization')).toBe(`StaffBearer ${BUILDER_STAFF_TOKEN}`)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it.each([
    ['no If-Match', { ifMatch: '' }],
    ['a document key Django would not hold', { key: 'summer-sale' }],
    ['a document that is no page', { key: 'template:home' }],
    ['the theme', { key: 'theme' }],
  ])('refuses %s before it asks Django', async (_case, request) => {
    const cookie = await signInBuilderStaff()
    const asked = backend.requests.length

    const response = await remove(cookie, request)

    expect(response.status).toBe(400)
    expect(backend.requests).toHaveLength(asked)
  })

  it('refuses a request without a staff session', async () => {
    const response = await remove(undefined)

    expect(response.status).toBe(401)
    expect(backend.requests).toHaveLength(0)
  })

  it.each([
    [400, makeBuilderDocumentInvalidError([makeBuilderProblem({ document: null, message: 'This page is linked from template:home.', params: null })])],
    [409, { detail: 'Someone else changed this document since you opened it.', code: 'revision_conflict', currentRevision: 4, updatedBy: { id: 9, name: 'Nikos' }, updatedAt: '2026-11-02T10:05:00+02:00', agent: 'Claude' }],
  ])('answers Django\'s %i as it is, for the editor to say why', async (status, body) => {
    const cookie = await signInBuilderStaff()
    backend.replyOnce(jsonResponse(body, status))

    const response = await remove(cookie)

    expect(response.status).toBe(status)
    expect(response.body).toEqual(body)
  })
})
