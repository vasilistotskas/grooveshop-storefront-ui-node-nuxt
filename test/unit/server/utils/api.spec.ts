import { describe, expect, it } from 'vitest'
import { createCachedFetcher, getMimeType, readEveryRecord } from '~~/server/utils/api'
import { cacheKeyBelongsToHost } from '~~/server/utils/cacheKey'
import { backend, cacheOptionsOf, log } from '~~/test/helpers/nitro'

describe('getMimeType', () => {
  it.each([
    ['photo.jpg', 'image/jpeg'],
    ['photo.JPEG', 'image/jpeg'],
    ['icon.png', 'image/png'],
    ['anim.gif', 'image/gif'],
    ['hero.webp', 'image/webp'],
    ['hero.avif', 'image/avif'],
    ['/nested/path.to/image.PNG', 'image/png'],
    ['notes.txt', 'application/octet-stream'],
    ['no-extension', 'application/octet-stream'],
  ])('%s → %s', (file, mime) => {
    expect(getMimeType(file)).toBe(mime)
  })
})

describe('readEveryRecord', () => {
  const URL = 'http://backend.test/api/v1/product?languageCode=el'
  /** A list of `count` records as Django pages it: 12 on a page unless more are asked for, never more than 100. */
  const serveList = (count: number) => backend.reply(({ url }) => {
    const size = Math.min(Number(url.searchParams.get('pageSize') ?? 12), 100)
    const page = Number(url.searchParams.get('page') ?? 1)
    const next = new globalThis.URL(url)
    next.searchParams.set('page', String(page + 1))
    return {
      results: Array.from({ length: Math.max(0, Math.min(size, count - (page - 1) * size)) }, (_, index) => ({ id: (page - 1) * size + index + 1 })),
      links: { next: page * size < count ? next.href : null },
    }
  })

  const idOf = ({ id }: { id: number }) => id

  it('reads a list past what a hundred of Django\'s own pages hold, whole and in as few reads as there can be, and keeps of it what is asked', async () => {
    serveList(1_250)

    const records = await readEveryRecord({ tenantHost: 'tenant-a.test', locale: 'el' }, URL, idOf)

    expect(records).toEqual(Array.from({ length: 1_250 }, (_, index) => index + 1))
    expect(backend.requests).toHaveLength(13)
    expect(backend.requests.map(({ query }) => [query.pageSize, query.languageCode])).toEqual(backend.requests.map(() => ['100', 'el']))
    expect(log.error).not.toHaveBeenCalled()
  })

  it('reads as many as one sitemap file may hold, and gives none of a longer list for all of it', async () => {
    serveList(50_000)
    expect(await readEveryRecord({ tenantHost: 'tenant-a.test' }, URL, idOf)).toHaveLength(50_000)

    serveList(50_001)
    await expect(readEveryRecord({ tenantHost: 'tenant-a.test' }, URL, idOf)).rejects.toThrow('More than 50000 records')
    expect(log.error).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ tag: 'list-too-long', host: 'tenant-a.test', url: URL }))
  })
})

describe('createCachedFetcher', () => {
  const keep = (record: { id: number }) => record
  const page = (ids: number[], next: string | null = null) => ({
    results: ids.map(id => ({ id })),
    links: { next },
  })

  it('fetches one page as the tenant, in the caller\'s language', async () => {
    backend.reply(page([1, 2]))

    const result = await createCachedFetcher('test', 60, { swr: false, keep })('tenant-a.test', 'en', 'http://backend.test/api/v1/data')

    expect(result).toEqual([{ id: 1 }, { id: 2 }])
    // The tenantKey is forwarded as X-Forwarded-Host so Django resolves
    // the caller's schema (otherwise sitemap/RSS hit the public schema).
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/data')
    expect(backend.lastRequest.method).toBe('GET')
    expect(backend.lastRequest.headers.get('x-forwarded-host')).toBe('tenant-a.test')
    expect(backend.lastRequest.headers.get('x-language')).toBe('en')
  })

  it('follows next links and concatenates every page', async () => {
    backend.replyOnce(page([1, 2], 'http://backend.test/api/v1/data?page=2'))
    backend.replyOnce(page([3]))

    const result = await createCachedFetcher('test', 60, { swr: false, keep })('tenant-a.test', 'el', 'http://backend.test/api/v1/data')

    expect(result).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }])
    expect(backend.requests.map(request => request.url.href)).toEqual([
      'http://backend.test/api/v1/data?pageSize=100',
      'http://backend.test/api/v1/data?page=2',
    ])
  })

  it('re-anchors a next link built on the storefront host onto the first page\'s origin', async () => {
    // Django builds `next` from X-Forwarded-Host — the STOREFRONT domain,
    // which does not serve /api/v1/**. Only path + query may be followed.
    backend.replyOnce(page([1], 'https://tenant-a.test/api/v1/blog/post?languageCode=el&page=2'))
    backend.replyOnce(page([2]))

    await createCachedFetcher('test', 60, { swr: false, keep })('tenant-a.test', 'el', 'http://backend-service:8000/api/v1/blog/post?languageCode=el')

    expect(backend.requests[1]!.url.href).toBe('http://backend-service:8000/api/v1/blog/post?languageCode=el&page=2')
  })

  it('caches of a record what its caller keeps of it in the entry\'s language, and nothing else', async () => {
    backend.reply({ results: [{ name: { el: 'Ένα', en: 'One' }, description: 'long' }], links: { next: null } })
    const names = createCachedFetcher('test', 60, { swr: false, keep: ({ name }: { name: Record<string, string> }, locale) => name[locale] })

    expect(await names('tenant-a.test', 'en', 'http://backend.test/api/v1/data')).toEqual(['One'])
    expect(await names('tenant-a.test', 'el', 'http://backend.test/api/v1/data')).toEqual(['Ένα'])
  })

  it('treats a page without results as empty', async () => {
    backend.reply({ links: { next: null } })

    await expect(createCachedFetcher('test', 60, { swr: false, keep })('tenant-a.test', 'el', 'http://backend.test/api/v1/data')).resolves.toEqual([])
  })

  it('is cached under its name and maxAge', () => {
    expect(cacheOptionsOf(createCachedFetcher('sitemap-products', 3600, { swr: false, keep }))).toMatchObject({ name: 'sitemap-products', maxAge: 3600 })
  })

  it.each([true, false])('serves stale while refreshing only when its caller says so (swr: %s)', (swr) => {
    expect(cacheOptionsOf(createCachedFetcher('test', 60, { swr, keep })).swr).toBe(swr)
  })

  it('keys by tenant, locale and url, and a store-scoped purge still finds the entry', () => {
    const { getKey } = cacheOptionsOf(createCachedFetcher('test', 60, { swr: false, keep }))
    const key = getKey!('tenant-a.test', 'el', '/product')

    expect(new Set([
      key,
      getKey!('tenant-b.test', 'el', '/product'),
      getKey!('tenant-a.test', 'en', '/product'),
      getKey!('tenant-a.test', 'el', '/blog'),
    ]).size).toBe(4)
    // Stored as `nitro:functions:<name>:<key>.json` — the `functions`
    // family matches the host as its own `:` segment.
    expect(cacheKeyBelongsToHost(`nitro:functions:test:${key}.json`, 'tenant-a.test')).toBe(true)
    expect(cacheKeyBelongsToHost(`nitro:functions:test:${key}.json`, 'tenant-b.test')).toBe(false)
  })
})
