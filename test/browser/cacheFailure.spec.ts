import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { sendJson } from '../helpers/e2e'
import { REDIS_REFUSAL, startFailingRedis } from './failingRedis'
import { SCHEMA, browserStoreUpstream, hostOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * What the built server logs of a request whose cache reads and writes fail (storefront #1026): Nitro answers it
 * without the cache, and evlog took the failure for its end, so every page of a Redis outage was logged as a 500.
 * Only a built server runs Nitro's cache and evlog's hooks together.
 */
let redis: Awaited<ReturnType<typeof startFailingRedis>>
let storefront: Storefront
const lines: string[] = []
/** What the default store's visitor was answered: a call and a page. */
let answered: number[]

/** A visitor's own call, told apart from the same one a page render makes. */
const ASKED = '/api/settings/public?asked=visitor'
/** The settings of this store cannot be read from Django either. */
const DJANGO_DOWN: Design = 'webside'

const logged = () => lines.filter(line => line.startsWith('{')).map(line => JSON.parse(line) as Record<string, any>)
const storeOf = (design: Design) => logged().filter(event => event.tenantSchema === SCHEMA[design])

/** The event of the request for `path` on the store of `design`, once it is written. */
const requestEvent = (design: Design, path: string) => vi.waitFor(() => {
  const event = storeOf(design).find(logged => logged.path === path)
  if (!event) throw new Error(`No event of ${path} yet`)
  return event
})

beforeAll(async () => {
  redis = await startFailingRedis()
  storefront = await startStorefront({
    preload: new URL('everyEvent.mjs', import.meta.url),
    upstream: (req, res, url) => {
      const settings = url.pathname.endsWith('/settings/public')
      if (settings && req.headers['x-forwarded-host'] === hostOf(DJANGO_DOWN)) return sendJson(res, { detail: 'x' }, 503)
      browserStoreUpstream(req, res, url)
    },
    env: { NUXT_CACHE_BASE: 'redis', NUXT_REDIS_HOST: '127.0.0.1', NUXT_REDIS_PORT: String(redis.port) },
    onLine: line => lines.push(line),
  })
  // The server answers from memory until it has mounted Redis. Asked on a store no test reads.
  await vi.waitFor(async () => {
    await storefront.request('ekfyseosfyteias', '/api/settings/public')
    if (!redis.reads()) throw new Error('The server reads no Redis yet')
  }, { timeout: 10_000 })
  const api = await storefront.request('default', ASKED)
  const page = await storefront.request('default', '/')
  answered = [api.statusCode, page.statusCode]
})

afterAll(async () => {
  await storefront?.stop()
  await redis?.stop()
})

describe('a request while the cache fails', () => {
  it('logs an answered request with its own status and level', async () => {
    expect(answered).toEqual([200, 200])
    for (const path of [ASKED, '/']) {
      const event = await requestEvent('default', path)
      expect({ path, status: event.status, level: event.level, error: event.error })
        .toEqual({ path, status: 200, level: 'info', error: undefined })
    }
  })

  it('tells of the failure once for the store, with the cache and the store', async () => {
    // The warnings and the requests' events come through different pipes of the server.
    const warnings = await vi.waitFor(() => {
      const found = storeOf('default').filter(event => event.tag === 'cache')
      if (!found.length) throw new Error('No warning of the cache yet')
      return found
    })

    expect(warnings.map(({ level, message, cache, tenantName, error }) => ({ level, message, cache, tenantName, error }))).toEqual([{
      level: 'warn',
      message: 'a cache failed, the request goes on',
      cache: 'nitro/handlers:settingsPublic',
      tenantName: 'default.localhost',
      error: REDIS_REFUSAL,
    }])
    expect(lines.filter(line => line.includes('[cache]') || line.includes('[evlog]'))).toEqual([])
  })

  it('logs a request that does fail with what failed it', async () => {
    const response = await storefront.request(DJANGO_DOWN, ASKED)

    const event = await requestEvent(DJANGO_DOWN, ASKED)
    expect({ answered: response.statusCode, status: event.status, level: event.level, error: event.error.message })
      .toEqual({ answered: 503, status: 503, level: 'error', error: 'Service Unavailable' })
  })
})
