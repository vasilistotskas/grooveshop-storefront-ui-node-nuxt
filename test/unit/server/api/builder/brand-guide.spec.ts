import { describe, expect, it } from 'vitest'
import getHandler from '~~/server/api/builder/brand-guide.get'
import putHandler from '~~/server/api/builder/brand-guide.put'
import historyListHandler from '~~/server/api/builder/brand-guide/history/index.get'
import historyDetailHandler from '~~/server/api/builder/brand-guide/history/[id].get'
import historyRestoreHandler from '~~/server/api/builder/brand-guide/history/[id]/restore.post'
import { makeBrandGuide, makeBrandGuideHistoryEntry, makeBrandGuideHistoryList } from '~~/test/fixtures/brandGuide'
import { BUILDER_STAFF_TOKEN, signInBuilderStaff } from '~~/test/helpers/builderStaff'
import { backend, callRoute, jsonResponse } from '~~/test/helpers/nitro'

const guide = makeBrandGuide()

const writePayload = {
  formOfAddress: 'informal' as const,
  neverTranslate: ['GrooveShop'],
  languages: {
    el: {
      about: 'Ελληνικό κατάστημα.',
      tone: 'Ζεστό και άμεσο.',
      avoid: 'Τυπικές εκφράσεις.',
      examples: ['Καλώς ήρθες!'],
    },
    en: {
      about: 'Greek store.',
      tone: 'Warm and direct.',
      avoid: 'Stiff phrasing.',
      examples: ['Welcome!'],
    },
  },
}

const conflictBody = {
  detail: 'Someone else changed the brand guide since you opened it.',
  code: 'revision_conflict',
  currentRevision: 3,
  updatedBy: { id: 9, name: 'Nikos' },
  updatedAt: '2026-12-01T11:00:00+02:00',
}

const validationBody = {
  languages: {
    el: {
      tone: ['Tone is required for every language the store serves.'],
    },
  },
  code: 'tone_required',
  fields: {
    languages: {
      el: {
        tone: [{ message: 'Tone is required for every language the store serves.', code: 'tone_required' }],
      },
    },
  },
}

describe('GET /api/builder/brand-guide', () => {
  it('reads the brand guide with StaffBearer and sets private no-store', async () => {
    const cookie = await signInBuilderStaff()
    backend.replyOnce(guide)

    const response = await callRoute(getHandler, {
      route: '/api/builder/brand-guide',
      url: '/api/builder/brand-guide',
      method: 'GET',
      headers: { cookie },
    })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(guide)
    expect(backend.lastRequest).toMatchObject({
      path: 'http://backend.test/api/v1/builder/brand-guide',
      method: 'GET',
    })
    expect(backend.lastRequest.headers.get('authorization')).toBe(`StaffBearer ${BUILDER_STAFF_TOKEN}`)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('refuses a request without a staff session', async () => {
    const response = await callRoute(getHandler, {
      route: '/api/builder/brand-guide',
      url: '/api/builder/brand-guide',
      method: 'GET',
    })

    expect(response.status).toBe(401)
    expect(backend.requests).toHaveLength(0)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })
})

describe('PUT /api/builder/brand-guide', () => {
  const save = (cookie: string | undefined, { ifMatch = '1', body = writePayload as unknown } = {}) => callRoute(putHandler, {
    route: '/api/builder/brand-guide',
    url: '/api/builder/brand-guide',
    method: 'PUT',
    body,
    headers: { ...(cookie && { cookie }), ...(ifMatch !== '' && { 'if-match': ifMatch }) },
  })

  it('saves the brand guide with If-Match and returns the updated guide', async () => {
    const cookie = await signInBuilderStaff()
    const saved = makeBrandGuide({ revision: 2, formOfAddress: 'informal' })
    backend.replyOnce(saved)

    const response = await save(cookie)

    expect(response.status).toBe(200)
    expect(response.body).toEqual(saved)
    expect(backend.lastRequest).toMatchObject({
      path: 'http://backend.test/api/v1/builder/brand-guide',
      method: 'PUT',
      body: writePayload,
    })
    expect(backend.lastRequest.headers.get('if-match')).toBe('1')
    expect(backend.lastRequest.headers.get('authorization')).toBe(`StaffBearer ${BUILDER_STAFF_TOKEN}`)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it.each([
    ['no If-Match', { ifMatch: '' }],
    ['an invalid If-Match', { ifMatch: 'W/"1"' }],
    ['an unknown formOfAddress', { body: { ...writePayload, formOfAddress: 'royal' } }],
    ['a body without languages', { body: { formOfAddress: 'formal' } }],
  ])('refuses %s before calling Django', async (_case, request) => {
    const cookie = await signInBuilderStaff()
    const asked = backend.requests.length

    const response = await save(cookie, request)

    expect(response.status).toBe(400)
    expect(backend.requests).toHaveLength(asked)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('refuses a request without a staff session', async () => {
    const response = await save(undefined)

    expect(response.status).toBe(401)
    expect(backend.requests).toHaveLength(0)
  })

  it.each([
    [409, conflictBody],
    [400, validationBody],
    [403, { detail: 'You do not have permission to perform this action.', code: 'permission_denied' }],
  ])('forwards Django %i body verbatim with private no-store', async (status, body) => {
    const cookie = await signInBuilderStaff()
    backend.replyOnce(jsonResponse(body, status))

    const response = await save(cookie)

    expect(response.status).toBe(status)
    expect(response.body).toEqual(body)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('never forwards an undocumented 5xx body', async () => {
    const cookie = await signInBuilderStaff()
    backend.replyOnce(jsonResponse({ detail: 'Traceback (most recent call last)' }, 500))

    const response = await save(cookie)

    expect(response.status).toBeGreaterThanOrEqual(500)
    expect(JSON.stringify(response.body)).not.toContain('Traceback')
  })
})

describe('GET /api/builder/brand-guide/history', () => {
  it('lists paginated history entries and forwards page query', async () => {
    const cookie = await signInBuilderStaff()
    const list = makeBrandGuideHistoryList([makeBrandGuideHistoryEntry({ id: 5, revision: 2 })])
    backend.replyOnce(list)

    const response = await callRoute(historyListHandler, {
      route: '/api/builder/brand-guide/history',
      url: '/api/builder/brand-guide/history?page=2',
      method: 'GET',
      headers: { cookie },
    })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(list)
    expect(backend.lastRequest).toMatchObject({
      path: 'http://backend.test/api/v1/builder/brand-guide/history',
      method: 'GET',
      query: { page: '2', pageSize: '30' },
    })
    expect(backend.lastRequest.headers.get('authorization')).toBe(`StaffBearer ${BUILDER_STAFF_TOKEN}`)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('refuses an invalid page query before calling Django', async () => {
    const cookie = await signInBuilderStaff()
    const asked = backend.requests.length

    const response = await callRoute(historyListHandler, {
      route: '/api/builder/brand-guide/history',
      url: '/api/builder/brand-guide/history?page=abc',
      method: 'GET',
      headers: { cookie },
    })

    expect(response.status).toBe(400)
    expect(backend.requests).toHaveLength(asked)
  })
})

describe('GET /api/builder/brand-guide/history/[id]', () => {
  it('reads a single history snapshot', async () => {
    const cookie = await signInBuilderStaff()
    backend.replyOnce(guide)

    const response = await callRoute(historyDetailHandler, {
      route: '/api/builder/brand-guide/history/:id',
      url: '/api/builder/brand-guide/history/42',
      method: 'GET',
      headers: { cookie },
    })

    expect(response.status).toBe(200)
    expect(response.body).toEqual(guide)
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/builder/brand-guide/history/42')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('refuses a non-numeric id before calling Django', async () => {
    const cookie = await signInBuilderStaff()
    const asked = backend.requests.length

    const response = await callRoute(historyDetailHandler, {
      route: '/api/builder/brand-guide/history/:id',
      url: '/api/builder/brand-guide/history/not-an-id',
      method: 'GET',
      headers: { cookie },
    })

    expect(response.status).toBe(400)
    expect(backend.requests).toHaveLength(asked)
  })
})

describe('POST /api/builder/brand-guide/history/[id]/restore', () => {
  const restore = (cookie: string | undefined, { id = '42', ifMatch = '2' } = {}) => callRoute(historyRestoreHandler, {
    route: '/api/builder/brand-guide/history/:id/restore',
    url: `/api/builder/brand-guide/history/${id}/restore`,
    method: 'POST',
    headers: { ...(cookie && { cookie }), ...(ifMatch !== '' && { 'if-match': ifMatch }) },
  })

  it('restores a snapshot with If-Match and returns the new guide', async () => {
    const cookie = await signInBuilderStaff()
    const restored = makeBrandGuide({ revision: 3 })
    backend.replyOnce(restored)

    const response = await restore(cookie)

    expect(response.status).toBe(200)
    expect(response.body).toEqual(restored)
    expect(backend.lastRequest).toMatchObject({
      path: 'http://backend.test/api/v1/builder/brand-guide/history/42/restore',
      method: 'POST',
    })
    expect(backend.lastRequest.headers.get('if-match')).toBe('2')
    expect(backend.lastRequest.headers.get('authorization')).toBe(`StaffBearer ${BUILDER_STAFF_TOKEN}`)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it.each([
    ['no If-Match', { ifMatch: '' }],
    ['non-numeric id', { id: 'abc' }],
  ])('refuses %s before calling Django', async (_case, request) => {
    const cookie = await signInBuilderStaff()
    const asked = backend.requests.length

    const response = await restore(cookie, request)

    expect(response.status).toBe(400)
    expect(backend.requests).toHaveLength(asked)
  })

  it.each([
    [409, conflictBody],
    [400, validationBody],
  ])('forwards Django %i on restore', async (status, body) => {
    const cookie = await signInBuilderStaff()
    backend.replyOnce(jsonResponse(body, status))

    const response = await restore(cookie)

    expect(response.status).toBe(status)
    expect(response.body).toEqual(body)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })
})
