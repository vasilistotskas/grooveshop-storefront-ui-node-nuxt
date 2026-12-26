import { beforeEach, describe, expect, it } from 'vitest'
import handler from '~~/server/api/forms/answers.post'
import { backend, callRoute, jsonResponse, serveStore, testSession } from '~~/test/helpers/nitro'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'

/** What a visitor sends with a form of a page goes to Django as it is, and Django's word comes back as it is. */
const ANSWER = {
  answerId: '6f0c3c0e-6a51-4d0a-9d3e-0b8f3f1f9c11',
  document: 'page:quote',
  version: 7,
  form: 'form_1',
  locale: 'el',
  path: '/quote',
  values: { full_name: 'Μαρία Π.', topic: ['topic_b'], news: true, pieces: 2, left: null },
  trap: '',
}
const send = (body: unknown = ANSWER) => callRoute(handler, { route: '/api/forms/answers', method: 'POST', body, context: { locale: 'el' } })

beforeEach(() => {
  serveStore(storeWithFeatures())
})

describe('POST /api/forms/answers', () => {
  const taken = { answerId: ANSWER.answerId }

  it('hands the answer to Django whole, the ids of its fields as they are, and says it is kept', async () => {
    backend.reply(taken)
    const { status, body } = await send()
    expect([status, body]).toEqual([200, taken])
    expect(backend.requests).toHaveLength(1)
    const [{ method, path, body: sent, headers }] = backend.requests as [typeof backend.requests[number]]
    expect([method, path, sent, headers.get('authorization')]).toEqual(['POST', 'http://backend.test/api/v1/forms/answers', ANSWER, null])
  })

  it('names the customer who is signed in', async () => {
    testSession.set({ user: { id: 6 }, secure: { accessToken: 'knox-1' } })
    backend.reply(taken)
    await send()
    expect(backend.requests.map(({ headers }) => headers.get('authorization'))).toEqual(['Bearer knox-1'])
  })

  it('sends it without the customer when Django no longer takes their session, once', async () => {
    testSession.set({ user: { id: 6 }, secure: { accessToken: 'ended' } })
    backend.reply(({ headers }) => headers.get('authorization') ? jsonResponse({ detail: 'Invalid token.' }, 401) : taken)
    expect((await send()).body).toEqual(taken)
    expect(backend.requests.map(({ headers }) => headers.get('authorization'))).toEqual(['Bearer ended', null])
  })

  it('sends nothing twice for any other refusal', async () => {
    testSession.set({ user: { id: 6 }, secure: { accessToken: 'knox-1' } })
    backend.reply(() => jsonResponse({ detail: 'Closed.', code: 'form_closed' }, 409))
    expect(await send()).toMatchObject({ status: 409, body: { code: 'form_closed' } })
    expect(backend.requests).toHaveLength(1)
  })

  it('gives back the field a refusal names, by its id', async () => {
    const refusal = { values: { full_name: ['Συμπληρώστε το.'] }, code: 'required', fields: { values: { full_name: [{ message: 'Συμπληρώστε το.', code: 'required' }] } } }
    backend.reply(() => jsonResponse(refusal, 400))
    expect(await send()).toMatchObject({ status: 400, body: refusal })
  })

  it('passes on that the store can keep no more, and the body of no other fault', async () => {
    const full = { detail: 'Επικοινωνήστε αλλιώς.', code: 'form_answers_full' }
    backend.reply(() => jsonResponse(full, 503))
    expect(await send()).toMatchObject({ status: 503, body: full })
    backend.reply(() => jsonResponse({ detail: 'psycopg: secret', code: 'x' }, 503))
    const fault = await send()
    expect(fault.status).toBe(503)
    expect(JSON.stringify(fault.body)).not.toContain('psycopg')
  })

  it.each([
    ['a version of a preview', { version: 0 }], ['no id of its own', { answerId: 'x' }], ['an object for an answer', { values: { full_name: { a: 1 } } }],
  ])('asks Django nothing for %s', async (_, wrong) => {
    expect((await send({ ...ANSWER, ...wrong })).status).toBe(400)
    expect(backend.requests).toEqual([])
  })

  it('reads no more than Django takes, and asks it nothing', async () => {
    const said = (length: number) => ({ ...ANSWER, values: { full_name: 'x'.repeat(length) } })
    backend.reply(taken)
    expect((await send(said(127 * 1024))).status).toBe(200)
    expect((await send(said(128 * 1024))).status).toBe(413)
    expect(backend.requests).toHaveLength(1)
  })
})
