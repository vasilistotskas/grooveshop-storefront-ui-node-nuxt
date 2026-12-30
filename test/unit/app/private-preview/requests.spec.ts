import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { STORE_READS, privatePreviewFetch } from '~/private-preview/requests'
import { privateSamples } from '~/private-preview/samples'

const ORIGIN = 'https://store.example'
const samples = privateSamples('account', 'el', 'full')
const read = vi.fn<typeof fetch>()
const onRefused = vi.fn<(request: string) => void>()
const answer = privatePreviewFetch({ origin: ORIGIN, samples, read, onRefused })

beforeEach(() => {
  read.mockImplementation(async () => Response.json('from the store'))
})

describe('a private page\'s requests', () => {
  it.each([
    ['/api/_auth/session', undefined, () => samples.session],
    ['/api/cart', undefined, () => samples.cart],
    [`/api/user/account/${samples.customer.id}`, undefined, () => samples.customer],
    // Named by a line of its own, not taken for the account of a customer called `summary`.
    ['/api/user/account/summary', undefined, () => samples.summary],
    ['/api/cart/quote', { method: 'POST', body: '{}' }, () => samples.quote],
    ['/api/notification/push/devices', { method: 'POST', body: '{}' }, () => []],
  ])('answers %s with a sample, and asks nobody', async (path, init, expected) => {
    expect(await (await answer(path, init)).json()).toEqual(JSON.parse(JSON.stringify(expected())))
    expect(read).not.toHaveBeenCalled()
  })

  it.each([
    '/api/settings/public',
    '/api/content-pages/terms',
    '/api/_nuxt_icon/lucide.json?icons=x',
    '/_nuxt/builds/meta/1.json',
    '/_builder/template/cart/_payload.json',
  ])('lets the public read %s through as it was asked', async (path) => {
    const init = { headers: { 'X-Language': 'el' } }
    expect(await (await answer(path, init)).json()).toBe('from the store')
    expect(read).toHaveBeenCalledExactlyOnceWith(path, init)
  })

  it.each([
    ['GET /api/user/addresses', '/api/user/addresses', undefined],
    // A read by its path, a write by its method.
    ['POST /api/settings/public', '/api/settings/public', { method: 'post' }],
    ['DELETE /api/_auth/session', '/api/_auth/session', { method: 'DELETE' }],
    ['DELETE /api/cart/items/1', '/api/cart/items/1', { method: 'DELETE' }],
    ['POST /_nuxt/x', '/_nuxt/x', { method: 'POST' }],
    // One segment is one segment.
    ['GET /api/content-pages/terms/more', '/api/content-pages/terms/more', undefined],
    ['GET https://elsewhere.example/api/cart', 'https://elsewhere.example/api/cart', undefined],
  ])('refuses %s, by its name and without its query, and sends nothing', async (request, path, init) => {
    await expect(answer(`${path}?secret=1`, init)).rejects.toThrow(`The private preview has no answer for ${request}`)
    expect(onRefused).toHaveBeenCalledExactlyOnceWith(request)
    expect(read).not.toHaveBeenCalled()
  })

  it('reads the method and the address of a Request', async () => {
    await expect(answer(new Request(`${ORIGIN}/api/cart`, { method: 'PUT' }))).rejects.toThrow('PUT /api/cart')
  })

  it('keeps the browser\'s log to itself', async () => {
    expect((await answer('/api/_evlog/ingest', { method: 'POST', body: '[]' })).status).toBe(204)
    expect(read).not.toHaveBeenCalled()
    expect(onRefused).not.toHaveBeenCalled()
  })
})

describe('the reads of the store a preview lets through', () => {
  /** What a route names when it reads who asks: a session, a token, a cart, a cookie. */
  const WHO = /getAllAuthHeaders|readUserSession|AccessToken|getCartIdentityHeaders|useCartSession|requireBuilderStaff|getCookie/
  const files = STORE_READS.map((read) => {
    const route = resolve(import.meta.dirname, '../../../../server', `.${read}`)
    const file = [`${route}.get.ts`, `${route}/index.get.ts`, ...['pageKey', 'slug'].map(name => route.replaceAll('*', `[${name}].get.ts`))].find(existsSync)
    return [read, file && readFileSync(file, 'utf8')] as const
  })

  it('are routes of this server', () => {
    expect(files.filter(([, source]) => !source).map(([read]) => read)).toEqual([])
  })

  it('read nobody, but for the sign-in\'s configuration', () => {
    expect(files.filter(([, source]) => WHO.test(source!)).map(([read]) => read)).toEqual(['/api/_allauth/app/v1/config'])
  })
})
