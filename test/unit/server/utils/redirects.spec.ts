import { describe, expect, it } from 'vitest'
import { findRedirect, isStorePath, normaliseRedirectPath, readRedirectMap } from '~~/server/utils/redirects'
import cases from '~~/test/fixtures/redirects/redirect-cases.json'
import { backend, cacheOptionsOf } from '~~/test/helpers/nitro'

/**
 * The address rules Django stores and checks redirects by. The cases are
 * `test/fixtures/redirects/redirect-cases.json`, the same file as
 * grooveshop-django-api's `tests/fixtures/redirects/redirect-cases.json`,
 * which it holds `src/redirects/paths.py` to: a change on either side that
 * the other does not make fails one of the two suites.
 */
describe('normaliseRedirectPath', () => {
  it.each(cases.normalise.map(({ raw, path }) => [raw, path] as const))('reads %s as %s', (raw, path) => {
    expect(normaliseRedirectPath(raw)).toBe(path)
  })
})

describe('findRedirect', () => {
  const answers = cases.lookup.flatMap(store => store.cases.map(({ request, location }) => [
    store.name,
    request,
    location,
    store,
  ] as const))

  it.each(answers)('%s: %s leads to %s', (_store, request, location, store) => {
    const redirects = Object.fromEntries(
      Object.entries(store.redirects).map(([from, to]) => [from, { to: to as string, permanent: true }]),
    )

    expect(findRedirect(redirects, request, store.locales)?.location ?? null).toBe(location)
  })

  it.each([[true, 301], [false, 302]] as const)('answers a redirect with permanent %s as %s', (permanent, status) => {
    expect(findRedirect({ '/a': { to: '/b', permanent } }, '/a', ['el'])).toEqual({ location: '/b', status })
  })

  it('does not read a property of every object as a redirect', () => {
    expect(findRedirect({}, '/constructor', ['el', 'en'])).toBeNull()
    expect(findRedirect({}, '/en/__proto__', ['el', 'en'])).toBeNull()
  })
})

describe('isStorePath', () => {
  it.each(['/', '/a?next=//elsewhere.test', '/%2F%2Felsewhere.test'])('keeps %s on the store', (location) => {
    expect(isStorePath(location)).toBe(true)
  })

  it.each(['//elsewhere.test', '/\\elsewhere.test', 'https://elsewhere.test/a', 'a', ''])('refuses %s', (location) => {
    expect(isStorePath(location)).toBe(false)
  })
})

describe('readRedirectMap', () => {
  it('asks Django as the store and keys what it keeps by it', async () => {
    const map = { '/a': { to: '/b', permanent: true } }
    backend.reply(map)

    await expect(readRedirectMap('store-a.test')).resolves.toEqual(map)

    expect(backend.requests).toHaveLength(1)
    expect(backend.lastRequest.url.href).toBe('http://backend.test/api/v1/redirects')
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('store-a.test')
    const { getKey, name } = cacheOptionsOf(readRedirectMap)
    expect(name).toBe('redirectMap')
    // The host is a segment of its own, which the store's purge matches.
    expect((await getKey!('store-a.test')).split(':')[0]).toBe('store-a.test')
    expect(await getKey!('store-a.test')).not.toBe(await getKey!('store-b.test'))
  })
})
