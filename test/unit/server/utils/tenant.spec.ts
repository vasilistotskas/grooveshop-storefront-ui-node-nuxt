import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearTenantCache, getTenantConfig, invalidateTenantConfigs, isPlatformTenantConfig, tenantConfigEpoch } from '~~/server/utils/tenant'
import { startRenderBudget, withRequestTime } from '~~/server/utils/renderBudget'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, jsonResponse, log, setRuntimeConfig, useStorage } from '~~/test/helpers/nitro'

/**
 * `getTenantConfig` runs on every request (server/middleware/0.tenant.ts),
 * so the resolve payload goes through the REAL `zTenantConfig` here: a
 * fixture that stopped matching the schema would read as "Store not
 * found" in production and must fail this spec first.
 */
const WEBSIDE = validTenantConfig('webside.gr', { schemaName: 'webside' })

/** Answer every resolve with `status` until `failures` requests have failed, then with `body`. */
function failThen(failures: number, status: number, body: unknown) {
  let seen = 0
  backend.reply(() => (seen++ < failures ? jsonResponse({ detail: 'x' }, status) : body))
}

beforeEach(() => {
  clearTenantCache()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('getTenantConfig', () => {
  it.each([
    ['an IPv4 address', '10.255.255.7'],
    ['an IPv4 address with a port', '10.255.255.7:3000'],
    ['an IPv6 address in brackets', '[fd00::1]'],
    ['an IPv6 address in brackets with a port', '[::1]:3000'],
  ])('answers not-found for %s without asking Django or warning: a store is a hostname', async (_name, host) => {
    backend.reply(WEBSIDE)

    const result = await getTenantConfig(host)

    expect(result).toEqual({ type: 'not_found', config: null })
    expect(backend.requests).toEqual([])
    expect(log.warn).not.toHaveBeenCalled()
  })

  it('still resolves a hostname that merely starts with digits', async () => {
    backend.reply(({ query }) => validTenantConfig(query.domain!))

    const result = await getTenantConfig('1.example.com')

    expect(result.type).toBe('ok')
    expect(backend.requests).toHaveLength(1)
  })

  it('resolves the host through Django, port stripped, and returns the validated config', async () => {
    backend.reply(WEBSIDE)

    const result = await getTenantConfig('webside.gr:3000')

    expect(result).toEqual({ type: 'ok', config: expect.objectContaining({ schemaName: 'webside', primaryDomain: 'webside.gr' }) })
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/tenant/resolve')
    expect(backend.lastRequest.query).toEqual({ domain: 'webside.gr' })
  })

  it('resolves a Host in any case to the store: hostnames are case-insensitive', async () => {
    // Django matches TenantDomain exactly, so `Webside.GR` was "Store not
    // found" for a host that is the store's.
    backend.reply(WEBSIDE)

    await getTenantConfig('Webside.GR:443')

    expect(backend.lastRequest.query).toEqual({ domain: 'webside.gr' })
  })

  it('asks Django once per domain while the entry is fresh, and separately per domain', async () => {
    backend.reply(({ query }) => validTenantConfig(query.domain!))

    await getTenantConfig('webside.gr')
    await getTenantConfig('webside.gr:443')
    const other = await getTenantConfig('tenant-b.test')

    expect(backend.requests.map(request => request.query.domain)).toEqual(['webside.gr', 'tenant-b.test'])
    expect(other.config?.primaryDomain).toBe('tenant-b.test')
    expect(log.warn).not.toHaveBeenCalled()
  })

  it('asks again once the 5-minute entry has expired', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    backend.reply(WEBSIDE)

    await getTenantConfig('webside.gr')
    vi.advanceTimersByTime(5 * 60 * 1000 - 1)
    await getTenantConfig('webside.gr')
    expect(backend.requests).toHaveLength(1)

    vi.advanceTimersByTime(1)
    await getTenantConfig('webside.gr')
    expect(backend.requests).toHaveLength(2)
  })

  it.each([
    ['fails', jsonResponse({ detail: 'x' }, 504)],
    ['answers what this build cannot read', { ...WEBSIDE, schemaName: undefined }],
  ])('keeps a store open on its last copy while Django %s, asking again every 30 seconds', async (_name, reply) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const renamed = { ...WEBSIDE, name: 'renamed' }
    backend.reply(WEBSIDE)
    await getTenantConfig('webside.gr')
    vi.advanceTimersByTime(5 * 60 * 1000)
    backend.reply(reply)

    const down = await getTenantConfig('webside.gr')
    vi.advanceTimersByTime(30 * 1000 - 1)
    await getTenantConfig('webside.gr')

    expect(down).toMatchObject({ type: 'ok', config: { name: WEBSIDE.name } })
    expect(backend.requests).toHaveLength(2)

    backend.reply(renamed)
    vi.advanceTimersByTime(1)
    expect((await getTenantConfig('webside.gr')).config?.name).toBe('renamed')
  })

  it.each([
    ['a store Django no longer has', 'not_found', () => jsonResponse({ detail: 'Not found.' }, 404)],
    ['a copy a purge dropped meanwhile', 'error_5xx', () => {
      clearTenantCache('webside.gr')
      return jsonResponse({ detail: 'x' }, 504)
    }],
  ])('does not keep %s', async (_name, type, reply) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    backend.reply(WEBSIDE)
    await getTenantConfig('webside.gr')
    vi.advanceTimersByTime(5 * 60 * 1000)
    backend.reply(reply)

    expect(await getTenantConfig('webside.gr')).toEqual({ type, config: null })
  })

  it('asks Django once for everyone who comes meanwhile, and gives them all the last copy when it fails', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    backend.reply(WEBSIDE)
    await getTenantConfig('webside.gr')
    vi.advanceTimersByTime(5 * 60 * 1000)
    backend.reply(jsonResponse({ detail: 'x' }, 504))

    const visitors = await Promise.all(Array.from({ length: 5 }, () => getTenantConfig('webside.gr')))

    expect(visitors.map(({ type }) => type)).toEqual(Array.from({ length: 5 }, () => 'ok'))
    expect(backend.requests).toHaveLength(2)
  })

  it('asks for each store by itself, and again once the lookup is over', async () => {
    backend.reply(({ query }) => jsonResponse({ detail: 'x' }, query.domain === 'tenant-b.test' ? 404 : 504))

    const answers = await Promise.all(['webside.gr', 'tenant-b.test'].map(getTenantConfig))
    await getTenantConfig('webside.gr')

    expect(answers.map(({ type }) => type)).toEqual(['error_5xx', 'not_found'])
    expect(backend.requests.map(({ query }) => query.domain)).toEqual(['webside.gr', 'tenant-b.test', 'webside.gr'])
  })

  it('neither keeps nor shares the answer to a question asked before a purge', async () => {
    let answerOld = (_: unknown) => {}
    backend.replyOnce(() => new Promise((resolve) => {
      answerOld = resolve
    }))
    const before = getTenantConfig('webside.gr')
    await vi.waitFor(() => expect(backend.requests).toHaveLength(1))
    await invalidateTenantConfigs('webside.gr')
    backend.reply({ ...WEBSIDE, name: 'renamed' })

    const after = await getTenantConfig('webside.gr')
    answerOld(WEBSIDE)
    await before

    expect(after.config?.name).toBe('renamed')
    expect((await getTenantConfig('webside.gr')).config?.name).toBe('renamed')
    expect(backend.requests).toHaveLength(2)
  })

  it('looks the store up for everyone, whatever time the page that asked first has left', async () => {
    backend.reply(WEBSIDE)

    const result = await withRequestTime(async () => {
      startRenderBudget()
      vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000)
      return getTenantConfig('webside.gr')
    })

    expect(result.type).toBe('ok')
  })

  it('keeps a quiet store\'s last copy through the refresh of another', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    backend.reply(({ query }) => validTenantConfig(query.domain!))
    await getTenantConfig('quiet.test')
    vi.advanceTimersByTime(60 * 60 * 1000)
    await getTenantConfig('webside.gr')
    backend.reply(jsonResponse({ detail: 'x' }, 504))

    expect(await getTenantConfig('quiet.test')).toMatchObject({ type: 'ok', config: { primaryDomain: 'quiet.test' } })
  })

  it('forgets the copy of a store Django no longer has, whatever fails after', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    backend.reply(WEBSIDE)
    await getTenantConfig('webside.gr')
    vi.advanceTimersByTime(5 * 60 * 1000)
    backend.reply(jsonResponse({ detail: 'Not found.' }, 404))
    await getTenantConfig('webside.gr')
    backend.reply(jsonResponse({ detail: 'x' }, 504))

    expect(await getTenantConfig('webside.gr')).toEqual({ type: 'error_5xx', config: null })
  })

  it('evicts the oldest entry once 1000 domains are cached', async () => {
    backend.reply(({ query }) => validTenantConfig(query.domain!))
    for (let i = 0; i < 1000; i++) await getTenantConfig(`store-${i}.test`)

    await getTenantConfig('store-1000.test')
    await getTenantConfig('store-1.test')
    await getTenantConfig('store-0.test')

    // 1 was still cached; 0 was the oldest and made room for 1000.
    expect(backend.requests.slice(1000).map(request => request.query.domain)).toEqual(['store-1000.test', 'store-0.test'])
  })

  it('refuses an unknown host as not_found, warning once with the host', async () => {
    // Django answers this from the public schema, so its own log has no
    // Host — this warning is the only place the host is recorded.
    backend.reply(jsonResponse({ detail: 'Not found.' }, 404))

    const result = await getTenantConfig('not-a-store.test:3000')

    expect(result).toEqual({ type: 'not_found', config: null })
    expect(log.warn).toHaveBeenCalledTimes(1)
    expect(log.warn).toHaveBeenCalledWith(expect.objectContaining({ tag: 'tenant', domain: 'not-a-store.test' }))
    expect(log.error).not.toHaveBeenCalled()
  })

  it('does not cache a refusal, so a newly provisioned store resolves on the next request', async () => {
    failThen(1, 404, validTenantConfig('brand-new.test'))

    expect((await getTenantConfig('brand-new.test')).type).toBe('not_found')
    const second = await getTenantConfig('brand-new.test')

    expect(second.config?.primaryDomain).toBe('brand-new.test')
    expect(backend.requests).toHaveLength(2)
  })

  it.each([500, 503])('reports a %i as transient (error_5xx), with the status, and does not cache it', async (status) => {
    // ofetch retries a GET once on a 5xx, so the first lookup spends two requests.
    failThen(2, status, WEBSIDE)

    const first = await getTenantConfig('webside.gr')
    const second = await getTenantConfig('webside.gr')

    expect(first).toEqual({ type: 'error_5xx', config: null })
    expect(log.warn).toHaveBeenCalledWith(expect.objectContaining({ domain: 'webside.gr', status }))
    expect(second.config?.primaryDomain).toBe('webside.gr')
    expect(backend.requests).toHaveLength(3)
  })

  it('reports a network-level failure (no HTTP status) as transient, not as a missing store', async () => {
    // A connect timeout used to fall through to not_found, so the shop
    // looked deleted for the duration of a Django restart (2026-08-21).
    backend.reply(() => {
      throw new TypeError('fetch failed')
    })

    const result = await getTenantConfig('webside.gr')

    expect(result).toEqual({ type: 'error_5xx', config: null })
    expect(log.warn).toHaveBeenCalledWith(expect.objectContaining({ status: 'network-error' }))
  })

  it('reports a payload that fails zTenantConfig as a failure, never as a missing store, uncached, and warns', async () => {
    const { schemaName: _dropped, ...incomplete } = WEBSIDE
    failThen(0, 200, incomplete)

    const result = await getTenantConfig('webside.gr')
    await getTenantConfig('webside.gr')

    expect(result).toEqual({ type: 'error_5xx', config: null })
    expect(log.warn).toHaveBeenCalledWith(expect.objectContaining({ tag: 'tenant', message: expect.stringContaining('Zod validation') }))
    expect(backend.requests).toHaveLength(2)
  })

  it('clearTenantCache(host) drops only that host, port-insensitively', async () => {
    backend.reply(({ query }) => validTenantConfig(query.domain!))
    await getTenantConfig('webside.gr')
    await getTenantConfig('tenant-b.test')

    clearTenantCache('webside.gr:3000')
    await getTenantConfig('webside.gr')
    await getTenantConfig('tenant-b.test')

    expect(backend.requests.map(request => request.query.domain)).toEqual(['webside.gr', 'tenant-b.test', 'webside.gr'])
  })

  it('clearTenantCache() drops every host', async () => {
    backend.reply(({ query }) => validTenantConfig(query.domain!))
    await getTenantConfig('webside.gr')
    await getTenantConfig('tenant-b.test')

    clearTenantCache()
    await getTenantConfig('webside.gr')
    await getTenantConfig('tenant-b.test')

    expect(backend.requests).toHaveLength(4)
  })
})

/**
 * A feature flip must reach the storefront without waiting out the 5 minute
 * copy. Django's purge reaches ONE pod, so it leaves an epoch in the shared
 * cache storage (one per store, one platform-wide) and every pod drops the
 * store's copy when it sees an epoch move. The epoch a pod holds is what the
 * cache keys of everything rendered from the config carry.
 */
describe('tenant config purge', () => {
  const T0 = new Date('2026-10-18T12:00:00Z')
  const resolves = () => backend.requests.length

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(T0)
    backend.reply(({ query }) => validTenantConfig(query.domain!))
  })

  it('invalidateTenantConfigs drops the copies of this pod at once', async () => {
    await getTenantConfig('webside.gr')

    await invalidateTenantConfigs()
    await getTenantConfig('webside.gr')

    expect(resolves()).toBe(2)
  })

  it('drops the copies of a pod the purge did not reach, once its next check sees the epoch move', async () => {
    await getTenantConfig('webside.gr')
    // Another pod handled the purge: only the shared storage changed.
    await useStorage('cache').setItem('tenant-config-epoch:webside.gr', 'purged')

    vi.setSystemTime(T0.getTime() + 4_000)
    await getTenantConfig('webside.gr')
    expect(resolves()).toBe(1)

    vi.setSystemTime(T0.getTime() + 6_000)
    await getTenantConfig('webside.gr')
    expect(resolves()).toBe(2)
  })

  it('reads the shared storage at most once per window, however many requests', async () => {
    const getItem = vi.spyOn(useStorage(), 'getItem')

    // A store's epoch is two reads: the platform-wide one and its own.
    for (let i = 0; i < 20; i++) await getTenantConfig('webside.gr')
    expect(getItem).toHaveBeenCalledTimes(2)

    vi.setSystemTime(T0.getTime() + 6_000)
    await getTenantConfig('webside.gr')
    expect(getItem).toHaveBeenCalledTimes(4)
  })

  it('keeps serving the cached copy, and says so once a minute, when the shared storage cannot be read', async () => {
    await getTenantConfig('webside.gr')
    vi.spyOn(useStorage(), 'getItem').mockRejectedValue(new Error('redis down'))

    /** Asked `ms` after the first: past the window each time, so the storage is read again. */
    const after = (ms: number) => {
      vi.setSystemTime(T0.getTime() + ms)
      return getTenantConfig('webside.gr')
    }
    const line = { tag: 'tenant', message: 'tenant epoch unreadable, keeping the cached configs', domain: 'webside.gr', error: 'redis down' }

    const result = await after(6_000)
    await after(12_000)

    expect(result.type).toBe('ok')
    expect(resolves()).toBe(1)
    expect(log.warn.mock.calls).toEqual([[line]])

    await after(66_000)
    expect(log.warn.mock.calls).toEqual([[line], [line]])
  })
})

describe('tenant config epoch', () => {
  beforeEach(() => {
    backend.reply(({ query }) => validTenantConfig(query.domain!))
  })

  it('is what a pod holds for the store, and the same on every call until a purge moves it', async () => {
    await getTenantConfig('webside.gr')
    const held = tenantConfigEpoch('webside.gr')

    await getTenantConfig('webside.gr')

    expect(tenantConfigEpoch('Webside.GR:443')).toBe(held)
    expect(tenantConfigEpoch('never-resolved.test')).toBe('0.0')
  })

  it('moves for the purged store only, and for every store on a platform-wide purge', async () => {
    await getTenantConfig('webside.gr')
    await getTenantConfig('tenant-b.test')
    const before = { a: tenantConfigEpoch('webside.gr'), b: tenantConfigEpoch('tenant-b.test') }

    await invalidateTenantConfigs('webside.gr')
    await getTenantConfig('webside.gr')
    await getTenantConfig('tenant-b.test')
    expect(tenantConfigEpoch('webside.gr')).not.toBe(before.a)
    expect(tenantConfigEpoch('tenant-b.test')).toBe(before.b)

    const afterStore = tenantConfigEpoch('webside.gr')
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(Date.now() + 10_000)
    await invalidateTenantConfigs()
    await getTenantConfig('webside.gr')
    await getTenantConfig('tenant-b.test')
    expect(tenantConfigEpoch('webside.gr')).not.toBe(afterStore)
    expect(tenantConfigEpoch('tenant-b.test')).not.toBe(before.b)
  })

  it('moves on a pod the purge did not reach only once its window is up, and its copy goes with it', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const t0 = Date.now()
    await getTenantConfig('webside.gr')
    const held = tenantConfigEpoch('webside.gr')

    await useStorage('cache').setItem('tenant-config-epoch:webside.gr', 'purged-elsewhere')
    vi.setSystemTime(t0 + 1_000)
    await getTenantConfig('webside.gr')
    expect(tenantConfigEpoch('webside.gr')).toBe(held)

    vi.setSystemTime(t0 + 6_000)
    await getTenantConfig('webside.gr')
    expect(tenantConfigEpoch('webside.gr')).not.toBe(held)
    expect(backend.requests).toHaveLength(2)
  })
})

describe('isPlatformTenantConfig', () => {
  it('is true only for the tenant carrying the isPlatformStorefront row flag', () => {
    expect(isPlatformTenantConfig({ primaryDomain: 'store-one.test', isPlatformStorefront: true })).toBe(true)
    expect(isPlatformTenantConfig({ primaryDomain: 'store-two.test', isPlatformStorefront: false })).toBe(false)
  })

  it('fails CLOSED when the payload predates the flag: no store is the platform by default', () => {
    expect(isPlatformTenantConfig({ primaryDomain: 'store-one.test' })).toBe(false)
  })

  it('counts an absent tenant or unset primaryDomain as platform (probes, prerender)', () => {
    expect(isPlatformTenantConfig(undefined)).toBe(true)
    expect(isPlatformTenantConfig(null)).toBe(true)
    expect(isPlatformTenantConfig({ primaryDomain: '' })).toBe(true)
  })

  it('never compares hostnames against runtime config', () => {
    setRuntimeConfig({ public: { baseUrl: 'https://store-one.test' } })

    expect(isPlatformTenantConfig({ primaryDomain: 'store-one.test' })).toBe(false)
  })
})
