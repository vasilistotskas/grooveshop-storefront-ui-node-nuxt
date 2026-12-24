import { inspect } from 'node:util'
import { describe, expect, it } from 'vitest'
import { backendFetchFor, isInternalBackendUrl, useBackendFetch } from '~~/server/utils/backendFetch'
import { backend, createRequestEvent, jsonResponse, loggerOf, setRuntimeConfig } from '~~/test/helpers/nitro'
import type { TestRequest } from '~~/test/helpers/nitro'

const API = 'http://backend.test/api/v1'

/** Call the backend for a request to `req`, and return what reached the wire. */
async function send(input: string | Request = `${API}/contact`, options: Record<string, unknown> = {}, req: TestRequest = {}) {
  backend.reply({ ok: true })
  await useBackendFetch(createRequestEvent(req))(input, options)
  return backend.lastRequest.headers
}

describe('useBackendFetch', () => {
  it('resolves the tenant from the request host, never a spoofed X-Forwarded-Host', async () => {
    const headers = await send(undefined, {}, { host: 'webside.gr', headers: { 'x-forwarded-host': 'evil.example' } })

    expect(headers.get('x-forwarded-host')).toBe('webside.gr')
  })

  it('names the store to Django as it was resolved: lower case, no port', async () => {
    // Django's tenant middleware matches the domain exactly.
    const headers = await send(undefined, {}, { host: 'Webside.GR:443' })

    expect(headers.get('x-forwarded-host')).toBe('webside.gr')
  })

  it('always tells Django the request was https, so SECURE_SSL_REDIRECT does not 301 out of the cluster', async () => {
    expect((await send(undefined, {}, {})).get('x-forwarded-proto')).toBe('https')
  })

  it('sends the page locale, or the default one', async () => {
    expect((await send(undefined, {}, { context: { locale: 'en' } })).get('x-language')).toBe('en')
    expect((await send(undefined, {}, {})).get('x-language')).toBe('el')
  })

  it('merges in who the visitor is (clientIdentityHeaders)', async () => {
    const headers = await send(undefined, {}, { headers: { 'cf-connecting-ip': '203.0.113.9', 'x-origin-verify': 'edge-secret', 'user-agent': 'UA/1' } })

    expect(headers.get('x-real-ip')).toBe('203.0.113.9')
    expect(headers.get('x-origin-verify')).toBe('edge-secret')
    expect(headers.get('user-agent')).toBe('UA/1')
  })

  it('relays the request correlation id', async () => {
    expect((await send(undefined, {}, { headers: { 'x-correlation-id': 'req-42' } })).get('x-correlation-id')).toBe('req-42')
  })

  // Browsers never send X-Correlation-ID; without evlog's requestId Django
  // minted a fresh id per call and no storefront request could be
  // followed into its logs.
  it('sends the evlog requestId as the correlation id when the caller sent none', async () => {
    const event = createRequestEvent()
    loggerOf(event).set({ requestId: 'evlog-req-7' })
    backend.reply({ ok: true })

    await useBackendFetch(event)(`${API}/contact`)

    expect(backend.lastRequest.headers.get('x-correlation-id')).toBe('evlog-req-7')
  })

  it('keeps an inbound correlation id over the evlog requestId', async () => {
    const event = createRequestEvent({ headers: { 'x-correlation-id': 'upstream-1' } })
    loggerOf(event).set({ requestId: 'evlog-req-7' })
    backend.reply({ ok: true })

    await useBackendFetch(event)(`${API}/contact`)

    expect(backend.lastRequest.headers.get('x-correlation-id')).toBe('upstream-1')
  })

  it('never overwrites a header the caller set', async () => {
    const headers = await send(undefined, {
      headers: {
        'X-Forwarded-Proto': 'http',
        'X-Forwarded-Host': 'explicit.test',
        'X-Language': 'de',
        'X-Correlation-ID': 'caller',
        'X-Real-IP': '198.51.100.1',
      },
    }, { headers: { 'x-correlation-id': 'req-42', 'cf-connecting-ip': '203.0.113.9' }, context: { locale: 'en' } })

    expect(Object.fromEntries(['x-forwarded-proto', 'x-forwarded-host', 'x-language', 'x-correlation-id', 'x-real-ip'].map(name => [name, headers.get(name)]))).toEqual({
      'x-forwarded-proto': 'http',
      'x-forwarded-host': 'explicit.test',
      'x-language': 'de',
      'x-correlation-id': 'caller',
      'x-real-ip': '198.51.100.1',
    })
  })

  it('recognises an internal origin given as a Request', async () => {
    expect((await send(new Request(`${API}/contact`), {}, { host: 'webside.gr' })).get('x-forwarded-host')).toBe('webside.gr')
  })

  it('leaves a request to any other origin untouched', async () => {
    const headers = await send('https://api.stripe.test/v1/charges', {}, { host: 'webside.gr', headers: { 'cf-connecting-ip': '203.0.113.9' } })

    expect([...headers.keys()]).toEqual([])
  })

  // The visitor's identity carries X-Origin-Verify, the edge secret
  // Django trusts: it must reach the backend's ORIGIN and nothing that
  // merely starts like it.
  it.each([
    ['a host that extends the backend\'s', 'http://backend.test.evil.example/x'],
    ['userinfo naming the backend', 'http://backend.test@evil.example/x'],
    ['the backend\'s host on another port', 'http://backend.test:8080/x'],
    ['the backend\'s host over https', 'https://backend.test/x'],
  ])('leaves %s untouched', async (_label, url) => {
    const headers = await send(url, {}, { host: 'webside.gr', headers: { 'cf-connecting-ip': '203.0.113.9', 'x-origin-verify': 's' } })

    expect([...headers.keys()]).toEqual([])
  })

  it('stamps nothing when no backend origin is configured', async () => {
    setRuntimeConfig({ apiBaseUrl: '', djangoUrl: '' })

    const headers = await send(`${API}/contact`, {}, { host: 'webside.gr', headers: { 'x-origin-verify': 's' } })

    expect([...headers.keys()]).toEqual([])
  })

  it('reads the internal origins per request, not once at first use', async () => {
    await send(undefined, {}, { host: 'webside.gr' })
    setRuntimeConfig({ apiBaseUrl: 'http://moved.test/api/v1', djangoUrl: 'http://moved.test' })

    expect((await send('http://moved.test/api/v1/contact', {}, { host: 'webside.gr' })).get('x-forwarded-host')).toBe('webside.gr')
  })
})

describe('the storefront\'s proof', () => {
  const SECRET = 'storefront-secret'

  it('is on every call to Django, over anything the caller set, and follows no redirect', async () => {
    setRuntimeConfig({ cachePurgeToken: SECRET })

    const headers = await send(undefined, { headers: { 'x-internal-token': 'from-the-caller' } })

    expect(headers.get('x-internal-token')).toBe(SECRET)
    expect(backend.lastRequest.redirect).toBe('error')
  })

  it('is on a cached function\'s call too', async () => {
    setRuntimeConfig({ cachePurgeToken: SECRET })
    backend.reply({ ok: true })

    await backendFetchFor({ tenantHost: 'webside.gr' })(`${API}/tenant/resolve`)

    expect(backend.lastRequest.headers.get('x-internal-token')).toBe(SECRET)
    expect(backend.lastRequest.redirect).toBe('error')
  })

  it.each([
    'https://api.stripe.test/v1/charges',
    'http://backend.test.evil.example/x',
    'http://backend.test@evil.example/x',
    'https://backend.test/x',
  ])('goes to no other origin: %s', async (url) => {
    setRuntimeConfig({ cachePurgeToken: SECRET })

    const headers = await send(url)

    expect([...headers.keys()]).toEqual([])
    expect(backend.lastRequest.redirect).toBeUndefined()
  })

  it('is absent where no secret is configured', async () => {
    setRuntimeConfig({ cachePurgeToken: '' })

    expect((await send()).has('x-internal-token')).toBe(false)
  })

  // What a refused call throws is logged; it must not carry the headers.
  it('is in nothing a failed call shows', async () => {
    setRuntimeConfig({ cachePurgeToken: SECRET })
    backend.reply(jsonResponse({ detail: 'broken' }, 500))

    const error = await backendFetchFor({ tenantHost: 'webside.gr' })(`${API}/tenant/resolve`, { retry: 0 }).catch((caught: unknown) => caught)

    expect(backend.lastRequest.headers.get('x-internal-token')).toBe(SECRET)
    expect(`${JSON.stringify(error)}\n${inspect(error, { depth: 10 })}\n${(error as Error).stack}`).not.toContain(SECRET)
  })
})

/** What a cached function uses: no request, only the store and language it is keyed by. */
describe('backendFetchFor', () => {
  it('names the store and language it is given, and no visitor', async () => {
    backend.reply({ ok: true })

    await backendFetchFor({ tenantHost: 'webside.gr', locale: 'en' })(`${API}/blog/post`)

    const headers = backend.lastRequest.headers
    expect(headers.get('x-forwarded-host')).toBe('webside.gr')
    expect(headers.get('x-forwarded-proto')).toBe('https')
    expect(headers.get('x-language')).toBe('en')
    expect(headers.has('x-real-ip')).toBe(false)
  })

  it('sends no language when none is given (tenant resolution, settings reads)', async () => {
    backend.reply({ ok: true })

    await backendFetchFor({ tenantHost: 'webside.gr' })(`${API}/tenant/resolve`)

    expect(backend.lastRequest.headers.has('x-language')).toBe(false)
  })
})

describe('isInternalBackendUrl', () => {
  it.each([
    ['the API base', `${API}/contact`, true],
    ['the Django root', 'http://backend.test/admin/', true],
    ['a host extending the backend host', 'http://backend.test.evil.example/x', false],
    ['userinfo naming the backend', 'http://backend.test@evil.example/x', false],
    ['a relative URL', '/api/v1/contact', false],
    ['no URL at all', 'not a url', false],
  ])('%s → %s', (_label, url, expected) => {
    expect(isInternalBackendUrl(url)).toBe(expected)
  })
})
