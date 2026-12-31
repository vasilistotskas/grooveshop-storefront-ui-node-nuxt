import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { REDIS_REFUSAL, startFailingRedis } from './failingRedis'
import { SCHEMA, browserStoreUpstream, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * What the built server logs when a cache fails (storefront #1026): Nitro answers the request all the same, and evlog
 * took the failure for its end, so every page of a Redis outage was logged as a 500. A storage that fails is a warning;
 * a stale entry whose refresh fails is an error line. Only a built server runs Nitro's cache and evlog's hooks together.
 */

/** A visitor's own call, told apart from the same one a page render makes. */
const ASKED = '/api/settings/public?asked=visitor'
/** A route a module caches for itself, under a group of its own: @nuxt/icon's `nuxt:icon`. */
const ICON = '/api/_nuxt_icon/lucide.json?icons=heart'
/** The settings of this store cannot be read from Django either. */
const DJANGO_DOWN: Design = 'webside'
const preload = new URL('cacheFailureServer.mjs', import.meta.url)

type Line = Record<string, any>

/** A server, and what it wrote: `logged` of a store, `event` of one of its requests once it is written. */
function recorded() {
  const lines: string[] = []
  const logged = (design: Design): Line[] => lines.filter(line => line.startsWith('{')).map(line => JSON.parse(line) as Line)
    .filter(line => line.tenantSchema === SCHEMA[design])
  return {
    lines,
    logged,
    onLine: (line: string) => lines.push(line),
    event: (design: Design, path: string) => vi.waitFor(() => {
      const event = logged(design).find(line => line.path === path && !line.tag)
      if (!event) throw new Error(`No event of ${path} yet`)
      return event
    }),
    /** The lines of the cache's own, once there is one: they and the requests' events come through different pipes. */
    ofTheCache: (design: Design) => vi.waitFor(() => {
      const found = logged(design).filter(line => line.tag === 'cache')
      if (!found.length) throw new Error('No line of the cache yet')
      return found
    }),
  }
}

const settingsDown = (down: (host: string) => boolean): FakeDjangoHandler => (req, res, url) => {
  if (url.pathname.endsWith('/settings/public') && down(String(req.headers['x-forwarded-host']))) return sendJson(res, { detail: 'x' }, 503)
  browserStoreUpstream(req, res, url)
}

describe('a request while the cache storage fails', () => {
  const server = recorded()
  let redis: Awaited<ReturnType<typeof startFailingRedis>>
  let storefront: Storefront
  /** What the default store's visitor was answered, a call and a page, and the icon another store was asked for. */
  let answered: number[]

  beforeAll(async () => {
    redis = await startFailingRedis()
    storefront = await startStorefront({
      preload,
      upstream: settingsDown(host => host === hostOf(DJANGO_DOWN)),
      env: { NUXT_CACHE_BASE: 'redis', NUXT_REDIS_HOST: '127.0.0.1', NUXT_REDIS_PORT: String(redis.port) },
      onLine: server.onLine,
    })
    // The server answers from memory until it has mounted Redis. Asked on a store no test reads.
    await vi.waitFor(async () => {
      await storefront.request('ekfyseosfyteias', '/api/settings/public')
      if (!redis.reads()) throw new Error('The server reads no Redis yet')
    }, { timeout: 10_000 })
    const api = await storefront.request('default', ASKED)
    const page = await storefront.request('default', '/')
    // On a store whose failures nothing else has been told of.
    const icon = await storefront.request('webside', ICON)
    answered = [api.statusCode, page.statusCode, icon.statusCode]
  })

  afterAll(async () => {
    await storefront?.stop()
    await redis?.stop()
  })

  it('logs an answered request with its own status and level', async () => {
    expect(answered).toEqual([200, 200, 200])
    for (const path of [ASKED, '/']) {
      const event = await server.event('default', path)
      expect({ path, status: event.status, level: event.level, error: event.error })
        .toEqual({ path, status: 200, level: 'info', error: undefined })
    }
  })

  it('tells of the failure once for the store, with the cache and the store', async () => {
    const warnings = await server.ofTheCache('default')

    expect(warnings.map(({ level, message, cache, tenantName, error }) => ({ level, message, cache, tenantName, error }))).toEqual([{
      level: 'warn',
      message: 'a cache failed, the request goes on',
      cache: 'nitro/handlers:settingsPublic',
      tenantName: 'default.localhost',
      error: REDIS_REFUSAL,
    }])
    expect(server.lines.filter(line => line.includes('[cache]') || line.includes('[evlog]'))).toEqual([])
  })

  it('takes the failure of a cache a module keeps for one of the storage too', async () => {
    const warnings = await server.ofTheCache('webside')

    expect(warnings.map(({ level, message, cache, error }) => ({ level, message, cache, error })))
      .toEqual([{ level: 'warn', message: 'a cache failed, the request goes on', cache: 'nuxt:icon', error: REDIS_REFUSAL }])
  })

  it('logs a request that does fail with what failed it', async () => {
    const response = await storefront.request(DJANGO_DOWN, ASKED)

    const event = await server.event(DJANGO_DOWN, ASKED)
    expect({ answered: response.statusCode, status: event.status, level: event.level, error: event.error.message })
      .toEqual({ answered: 503, status: 503, level: 'error', error: 'Service Unavailable' })
  })
})

describe('a stale entry whose refresh fails', () => {
  const server = recorded()
  const STALE = '/api/settings/public?asked=stale'
  let storefront: Storefront
  let answered: number[]

  beforeAll(async () => {
    let down = false
    storefront = await startStorefront({ preload, upstream: settingsDown(() => down), onLine: server.onLine })
    const fresh = await storefront.request('default', ASKED)
    down = true
    storefront.signal('SIGUSR2')
    await vi.waitFor(() => {
      if (!server.lines.includes('A day later')) throw new Error('The server\'s clock has not moved yet')
    })
    const stale = await storefront.request('default', STALE)
    answered = [fresh.statusCode, stale.statusCode]
  })

  afterAll(async () => {
    await storefront?.stop()
  })

  it('logs the refresh as an error line of its own, and the request with the stale answer it got', async () => {
    const failures = await server.ofTheCache('default')
    const event = await server.event('default', STALE)

    expect(answered).toEqual([200, 200])
    expect({ status: event.status, level: event.level, error: event.error }).toEqual({ status: 200, level: 'info', error: undefined })
    expect(failures.map(({ level, message, cache, path, tenantName, error }) => ({ level, message, cache, path, tenantName, error: error.message }))).toEqual([{
      level: 'error',
      message: 'a cache failed outside its storage',
      cache: 'nitro/handlers:settingsPublic',
      path: STALE,
      tenantName: 'default.localhost',
      error: 'Service Unavailable',
    }])
    expect(failures[0]!.error.stack).toMatch(/\n\s+at /)
    // The request's event is written by now: nothing of the refresh may be added to it.
    expect(server.lines.filter(line => line.startsWith('[evlog]'))).toEqual([])
  })
})
