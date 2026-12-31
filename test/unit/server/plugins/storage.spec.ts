/**
 * `server/plugins/storage.ts`: the Nitro `cache` mount and its Redis
 * hygiene.
 *
 * Redis is the boundary: `redis` (the connection probe and the sweep
 * client) and `unstorage/drivers/redis` are replaced by fakes; the mount
 * itself is the real unstorage the Nitro shim provides.
 */
import { createStorage } from 'unstorage'
import type { Driver } from 'unstorage'
import memoryDriver from 'unstorage/drivers/memory'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import plugin, {
  createMemoryDriver,
  isSupersededBuildKey,
  redisProbeDelay,
  redisReconnectDelay,
  sweepSupersededBuildCaches,
  withCompressedValues,
  withoutNonPositiveTtlWrites,
} from '~~/server/plugins/storage'
import { REDIS_SILENCE_LIMIT_MS } from '~~/server/utils/cacheStorage'
import { log, runNitroPlugin, setRuntimeConfig, useStorage } from '~~/test/helpers/nitro'

const redis = vi.hoisted(() => ({
  /** One fake node-redis client per `createClient` call, in call order. */
  clients: [] as Array<Record<string, any>>,
  /** How the next client behaves; each test sets it. */
  /** The driver the plugin was handed, as Redis would hold it. */
  stored: undefined as import('unstorage').Driver | undefined,
  next: {} as { ping?: () => Promise<string>, lock?: string | null, keys?: string[], connect?: () => Promise<void> },
}))

vi.mock('redis', () => ({
  createClient: (options: unknown) => {
    const { ping, lock = 'OK', keys = [] } = redis.next
    const client = {
      options,
      on: vi.fn(),
      connect: vi.fn(async () => {}),
      ping: vi.fn(ping ?? (async () => 'PONG')),
      destroy: vi.fn(),
      set: vi.fn(async () => lock),
      scan: vi.fn(async () => ({ cursor: '0', keys })),
      unlink: vi.fn(async (doomed: string[]) => doomed.length),
    }
    redis.clients.push(client)
    return client
  },
}))

vi.mock('unstorage/drivers/redis', async () => {
  const { default: memoryDriver } = await import('unstorage/drivers/memory')
  return {
    default: (options: Record<string, unknown>) => {
      const client = { on: vi.fn(), connect: vi.fn(redis.next.connect ?? (async () => {})) }
      redis.stored = { ...memoryDriver(), name: 'redis', options, getInstance: () => client, dispose: vi.fn() }
      return redis.stored
    },
  }
})

describe('redisReconnectDelay', () => {
  it('never gives up: every attempt gets a numeric delay', () => {
    for (const times of [1, 2, 3, 4, 10, 100, 10_000]) {
      expect(redisReconnectDelay(times)).toEqual(expect.any(Number))
    }
  })

  it('backs off linearly', () => {
    expect(redisReconnectDelay(1)).toBe(200)
    expect(redisReconnectDelay(3)).toBe(600)
  })

  it('caps the wait so a recovered Redis is picked up within seconds', () => {
    expect(redisReconnectDelay(10)).toBe(2000)
    expect(redisReconnectDelay(10_000)).toBe(2000)
  })
})

describe('redisProbeDelay', () => {
  it('probes again sooner after the first failures than after many', () => {
    expect(redisProbeDelay(1)).toBe(5_000)
    expect(redisProbeDelay(2)).toBe(10_000)
  })

  it('never stops probing, at most a minute apart', () => {
    expect(redisProbeDelay(12)).toBe(60_000)
    expect(redisProbeDelay(10_000)).toBe(60_000)
  })
})

/**
 * The cache mount while it is not on Redis (a pod that booted while Redis was
 * away, or `NUXT_CACHE_BASE=memory`): bounded, and a write's ttl holds, as
 * Redis would keep them (storefront #419). unstorage's own memory driver keeps
 * every write in a Map, without its ttl, until the process exits.
 */
describe('createMemoryDriver', () => {
  const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

  it('forgets a write once its own ttl is over', async () => {
    const storage = createStorage({ driver: createMemoryDriver({ maxBytes: 1_000_000, ttlSeconds: 3600 }) })

    await storage.setItem('rate:ingest', { window: 1, count: 2 }, { ttl: 0.02 })
    expect(await storage.getItem('rate:ingest')).toEqual({ window: 1, count: 2 })

    await pause(60)
    expect(await storage.getItem('rate:ingest')).toBeNull()
  })

  it('forgets a write without a ttl after the default one', async () => {
    const storage = createStorage({ driver: createMemoryDriver({ maxBytes: 1_000_000, ttlSeconds: 0.02 }) })

    await storage.setItem('nitro:routes:page', '<p>Groove</p>')
    await pause(60)

    expect(await storage.getItem('nitro:routes:page')).toBeNull()
  })

  it('keeps within its byte budget by dropping what was read least recently', async () => {
    const storage = createStorage({ driver: createMemoryDriver({ maxBytes: 2_500, ttlSeconds: 3600 }) })
    const page = 'x'.repeat(1_000)

    await storage.setItem('a', page)
    await storage.setItem('b', page)
    await storage.getItem('a')
    await storage.setItem('c', page)

    expect(await storage.hasItem('a')).toBe(true)
    expect(await storage.hasItem('b')).toBe(false)
    expect(await storage.hasItem('c')).toBe(true)
  })

  it('stores nothing for a non-positive ttl, which means "do not cache"', async () => {
    const storage = createStorage({ driver: createMemoryDriver({ maxBytes: 1_000_000, ttlSeconds: 3600 }) })

    await storage.setItem('i18n:messages', 'x', { ttl: -1 })

    expect(await storage.hasItem('i18n:messages')).toBe(false)
  })
})

function makeDriver() {
  return {
    name: 'stub',
    getItem: vi.fn(async () => null),
    setItem: vi.fn(async () => {}),
    removeItem: vi.fn(async () => {}),
    getKeys: vi.fn(async () => []),
    clear: vi.fn(async () => {}),
  } as unknown as Driver & { setItem: ReturnType<typeof vi.fn>, getItem: ReturnType<typeof vi.fn>, removeItem: ReturnType<typeof vi.fn> }
}

describe('withoutNonPositiveTtlWrites', () => {
  let inner: ReturnType<typeof makeDriver>
  let wrapped: Driver

  beforeEach(() => {
    inner = makeDriver()
    wrapped = withoutNonPositiveTtlWrites(inner)
  })

  it.each([-1, 0, -3600])('skips the write when ttl is %s', async (ttl) => {
    await wrapped.setItem?.('cache:nitro:handlers:i18n:messages:el.json', 'x', { ttl } as never)
    expect(inner.setItem).not.toHaveBeenCalled()
  })

  it('forwards writes with a positive ttl', async () => {
    await wrapped.setItem?.('k', 'v', { ttl: 60 } as never)
    expect(inner.setItem).toHaveBeenCalledTimes(1)
  })

  it('forwards writes with no ttl at all', async () => {
    await wrapped.setItem?.('k', 'v', {} as never)
    expect(inner.setItem).toHaveBeenCalledTimes(1)
  })

  it('leaves reads and deletes untouched', async () => {
    await wrapped.getItem?.('k', {} as never)
    await wrapped.removeItem?.('k', {} as never)
    expect(inner.getItem).toHaveBeenCalledTimes(1)
    expect(inner.removeItem).toHaveBeenCalledTimes(1)
  })
})

describe('withCompressedValues', () => {
  let inner: Driver
  let wrapped: Driver

  beforeEach(() => {
    // The memory driver has no batched read; the Redis one (MGET) does.
    const memory = memoryDriver()
    inner = {
      ...memory,
      getItems: items => Promise.all(items.map(async ({ key }) => ({ key, value: await memory.getItem(key, {}) }))),
    }
    wrapped = withCompressedValues(inner)
  })

  const page = JSON.stringify({ body: '<div class="product-card">Groove</div>'.repeat(200) })

  it('stores a large value compressed and reads it back unchanged', async () => {
    await wrapped.setItem?.('page', page, {})

    const stored = await inner.getItem('page', {}) as string
    expect(stored.startsWith('br:')).toBe(true)
    expect(stored.length).toBeLessThan(page.length / 5)
    expect(await wrapped.getItem?.('page', {})).toBe(page)
  })

  it('round-trips non-ASCII text', async () => {
    const greek = JSON.stringify({ body: 'Καλώς ήρθατε στο κατάστημα '.repeat(100) })

    await wrapped.setItem?.('greek', greek, {})

    expect(await wrapped.getItem?.('greek', {})).toBe(greek)
  })

  it('leaves a short value as it is, so counters stay readable', async () => {
    await wrapped.setItem?.('rate', '3', {})

    expect(await inner.getItem('rate', {})).toBe('3')
    expect(await wrapped.getItem?.('rate', {})).toBe('3')
  })

  it.each([
    ['a short value that starts with the marker', 'br:hello'],
    ['the marker alone', 'br:'],
    ['an empty string', ''],
    ['a value one byte under the threshold', 'x'.repeat(1023)],
    ['a value exactly at the threshold', 'x'.repeat(1024)],
    ['a value one byte over the threshold', 'x'.repeat(1025)],
  ])('round-trips %s', async (_name, value) => {
    await wrapped.setItem?.('k', value, {})

    expect(await wrapped.getItem?.('k', {})).toBe(value)
  })

  it('compresses at the threshold and not below it', async () => {
    await wrapped.setItem?.('under', 'x'.repeat(1023), {})
    await wrapped.setItem?.('at', 'x'.repeat(1024), {})

    expect(await inner.getItem('under', {})).toBe('x'.repeat(1023))
    expect(await inner.getItem('at', {})).toMatch(/^br:/)
  })

  it('passes a miss through', async () => {
    expect(await wrapped.getItem?.('absent', {})).toBeNull()
  })

  it('decompresses every value of a batched read', async () => {
    await wrapped.setItem?.('a', page, {})
    await wrapped.setItem?.('b', '7', {})

    const read = await wrapped.getItems?.([{ key: 'a' }, { key: 'b' }, { key: 'c' }], {})

    expect(read).toEqual([
      { key: 'a', value: page },
      { key: 'b', value: '7' },
      { key: 'c', value: null },
    ])
  })

  it('forwards the ttl untouched', async () => {
    const setItem = vi.fn(async () => {})
    await withCompressedValues({ ...memoryDriver(), setItem }).setItem?.('page', page, { ttl: 60 } as never)

    expect(setItem).toHaveBeenCalledWith('page', expect.stringMatching(/^br:/), { ttl: 60 })
  })

  it('throws on a corrupt compressed value, which a cached handler treats as a miss', async () => {
    await inner.setItem?.('bad', 'br:bm90IGJyb3RsaQ==', {})

    await expect(wrapped.getItem?.('bad', {})).rejects.toThrow()
  })
})

const CURRENT = 'dffe3745-b63d-406b-908b-471f4c9a36be'
const PREVIOUS = '1d5fca74-8566-4412-9372-aa7915033398'

describe('isSupersededBuildKey', () => {
  it('claims a key from an older build namespace', () => {
    expect(
      isSupersededBuildKey(`cache:${PREVIOUS}:nitro:routes:_:index.json`, CURRENT),
    ).toBe(true)
  })

  it('spares the current build', () => {
    expect(
      isSupersededBuildKey(`cache:${CURRENT}:nitro:routes:_:index.json`, CURRENT),
    ).toBe(false)
  })

  it('spares the build-less fallback namespace', () => {
    // `cacheNamespace` falls back to a bare `cache` when app.buildId is
    // absent. A prefix match on `cache:` would delete live entries.
    expect(isSupersededBuildKey('cache:nitro:routes:_:index.json', CURRENT))
      .toBe(false)
    expect(isSupersededBuildKey('cache:nitro:functions:getX:default.json', CURRENT))
      .toBe(false)
  })

  it('spares the sweep lock', () => {
    expect(isSupersededBuildKey(`cache:sweep:${PREVIOUS}`, CURRENT)).toBe(false)
  })

  it('ignores keys outside the cache mount', () => {
    // db3 is Nuxt-only today, but nothing enforces that forever.
    expect(isSupersededBuildKey(`session:${PREVIOUS}:x`, CURRENT)).toBe(false)
    expect(isSupersededBuildKey('image:webside:abc', CURRENT)).toBe(false)
    expect(isSupersededBuildKey('celery-task-meta-abc', CURRENT)).toBe(false)
  })

  it('ignores a second segment that is not uuid-shaped', () => {
    expect(isSupersededBuildKey('cache:v3.186.1:nitro:routes', CURRENT)).toBe(false)
    expect(isSupersededBuildKey('cache::nitro:routes', CURRENT)).toBe(false)
  })
})

function fakeClient(pages: Array<{ cursor: string, keys: string[] }>) {
  const unlinked: string[][] = []
  let call = 0
  return {
    unlinked,
    scans: () => call,
    scan: vi.fn(async () => pages[call++] ?? { cursor: '0', keys: [] }),
    unlink: vi.fn(async (keys: string[]) => {
      unlinked.push(keys)
      return keys.length
    }),
  }
}

describe('sweepSupersededBuildCaches', () => {
  let client: ReturnType<typeof fakeClient>

  it('removes only the superseded keys it finds', async () => {
    client = fakeClient([
      {
        cursor: '0',
        keys: [
          `cache:${PREVIOUS}:nitro:routes:_:index.json`,
          `cache:${CURRENT}:nitro:routes:_:index.json`,
          'cache:nitro:handlers:x.json',
          `cache:sweep:${CURRENT}`,
        ],
      },
    ])

    const removed = await sweepSupersededBuildCaches(client, CURRENT)

    expect(removed).toBe(1)
    expect(client.unlinked.flat()).toEqual([
      `cache:${PREVIOUS}:nitro:routes:_:index.json`,
    ])
  })

  it('follows the cursor to the end', async () => {
    client = fakeClient([
      { cursor: '17', keys: [`cache:${PREVIOUS}:a`] },
      { cursor: '42', keys: [`cache:${CURRENT}:b`] },
      { cursor: '0', keys: [`cache:${PREVIOUS}:c`] },
    ])

    const removed = await sweepSupersededBuildCaches(client, CURRENT)

    expect(client.scans()).toBe(3)
    expect(removed).toBe(2)
  })

  it('tolerates a numeric cursor', async () => {
    // node-redis has shipped both a string and a number here.
    client = {
      ...fakeClient([]),
      scan: vi.fn(async () => ({ cursor: 0, keys: [`cache:${PREVIOUS}:a`] })),
    } as never

    await expect(sweepSupersededBuildCaches(client, CURRENT)).resolves.toBe(1)
  })

  it('scans rather than listing every key', async () => {
    // KEYS blocks the server; this runs against a live store's cache.
    client = fakeClient([{ cursor: '0', keys: [] }])

    await sweepSupersededBuildCaches(client, CURRENT)

    expect(client.scan).toHaveBeenCalledWith('0', {
      MATCH: 'cache:*',
      COUNT: expect.any(Number),
    })
  })

  it('does not call unlink when nothing is superseded', async () => {
    client = fakeClient([
      { cursor: '0', keys: [`cache:${CURRENT}:nitro:routes:_:index.json`] },
    ])

    const removed = await sweepSupersededBuildCaches(client, CURRENT)

    expect(removed).toBe(0)
    expect(client.unlink).not.toHaveBeenCalled()
  })

  it('unlinks in batches instead of one giant call', async () => {
    // The real orphan set was 1241 keys; a single UNLINK of everything
    // is one long block on a shared Redis.
    const many = Array.from(
      { length: 700 },
      (_, i) => `cache:${PREVIOUS}:nitro:routes:_:p${i}.json`,
    )
    client = fakeClient([
      { cursor: '1', keys: many.slice(0, 600) },
      { cursor: '0', keys: many.slice(600) },
    ])

    const removed = await sweepSupersededBuildCaches(client, CURRENT)

    expect(removed).toBe(700)
    // Flushed whenever a full batch (500) is pending, then the rest.
    expect(client.unlinked.map(batch => batch.length)).toEqual([600, 100])
  })
})

const BUILD_ID = 'dffe3745-b63d-406b-908b-471f4c9a36be'
const PREVIOUS_BUILD_KEY = 'cache:1d5fca74-8566-4412-9372-aa7915033398:nitro:x.json'

/** The driver mounted at `cache` — `undefined` when nothing is (the root driver would answer). */
function cacheDriver() {
  const mount = useStorage().getMount('cache:x')
  return mount.base === 'cache:' ? mount.driver as Driver & { options?: Record<string, any> } : undefined
}

describe('the storage plugin', () => {
  beforeEach(() => {
    redis.clients.length = 0
    redis.next = {}
    setRuntimeConfig({ redis: { host: 'redis.test', port: 6379, ttl: 86400, db: 3 }, cacheMemoryMaxMb: 64, app: { buildId: BUILD_ID } })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('mounts a bounded memory cache and never probes Redis in memory mode', async () => {
    setRuntimeConfig({ cacheBase: 'memory' })

    await runNitroPlugin(plugin)
    await useStorage('cache').setItem('k', 'v')

    expect(cacheDriver()?.name).toBe('lru-cache')
    expect(cacheDriver()?.options).toMatchObject({ maxSize: 64 * 1024 * 1024, ttl: 86400 * 1000 })
    expect(await useStorage('cache').getItem('k')).toBe('v')
    expect(redis.clients).toEqual([])
  })

  it('serves from memory while the Redis probe is still pending', async () => {
    setRuntimeConfig({ cacheBase: 'redis' })
    redis.next = { ping: () => new Promise<string>(() => {}) }

    await runNitroPlugin(plugin)

    expect(cacheDriver()?.name).toBe('lru-cache')
    expect(redis.clients).toHaveLength(1)
  })

  it('swaps in Redis, namespaced by the build id, once the probe answers', async () => {
    setRuntimeConfig({ cacheBase: 'redis' })

    await runNitroPlugin(plugin)

    await vi.waitFor(() => expect(cacheDriver()?.name).toBe('redis'))
    expect(cacheDriver()?.options).toMatchObject({
      base: `cache:${BUILD_ID}`,
      host: 'redis.test',
      port: 6379,
      ttl: 86400,
      db: 3,
      lazyConnect: true,
      connectTimeout: REDIS_SILENCE_LIMIT_MS,
      retryStrategy: redisReconnectDelay,
    })
    expect(redis.clients[0]?.options.socket).toMatchObject({ connectTimeout: REDIS_SILENCE_LIMIT_MS, socketTimeout: REDIS_SILENCE_LIMIT_MS })
  })

  it('compresses what the Redis mount stores, invisibly to the cache callers', async () => {
    setRuntimeConfig({ cacheBase: 'redis' })
    await runNitroPlugin(plugin)
    await vi.waitFor(() => expect(cacheDriver()?.name).toBe('redis'))
    const entry = { value: { body: '<p>Groove</p>'.repeat(500) }, expires: 1, mtime: 1 }

    await useStorage('cache').setItem('nitro:routes:page', entry)

    expect(await useStorage('cache').getItem('nitro:routes:page')).toEqual(entry)
    expect(await redis.stored?.getItem('nitro:routes:page', {})).toMatch(/^br:/)
  })

  it('drops a non-positive-ttl write on the Redis mount without compressing it', async () => {
    setRuntimeConfig({ cacheBase: 'redis' })
    await runNitroPlugin(plugin)
    await vi.waitFor(() => expect(cacheDriver()?.name).toBe('redis'))

    await useStorage('cache').setItem('nitro:routes:page', { body: '<p>Groove</p>'.repeat(500) }, { ttl: -1 })

    expect(await redis.stored?.getItem('nitro:routes:page', {})).toBeNull()
  })

  it('reconnects only on the errors a failover produces', async () => {
    setRuntimeConfig({ cacheBase: 'redis' })
    await runNitroPlugin(plugin)
    await vi.waitFor(() => expect(cacheDriver()?.name).toBe('redis'))
    const { reconnectOnError } = cacheDriver()!.options!

    expect(reconnectOnError(new Error('READONLY You cannot write against a read only replica.'))).toBe(true)
    expect(reconnectOnError(new Error('read ECONNRESET'))).toBe(true)
    expect(reconnectOnError(new Error('WRONGTYPE Operation against a key'))).toBe(false)
  })

  it('keeps the build-less keyspace when the build has no id', async () => {
    setRuntimeConfig({ cacheBase: 'redis', app: { buildId: '' } })

    await runNitroPlugin(plugin)

    await vi.waitFor(() => expect(cacheDriver()?.options?.base).toBe('cache'))
  })

  it('keeps the memory driver and says so while Redis does not answer', async () => {
    setRuntimeConfig({ cacheBase: 'redis' })
    redis.next = {
      ping: async () => {
        throw new Error('ECONNREFUSED')
      },
    }

    await runNitroPlugin(plugin)

    await vi.waitFor(() => expect(log.warn).toHaveBeenCalledWith('cache', expect.stringContaining('Redis unavailable')))
    expect(cacheDriver()?.name).toBe('lru-cache')
  })

  // A pod that boots during a Redis outage must not keep a cache of its own
  // for life: a purge from Django would reach it only by chance (#419).
  it('probes Redis again after a failed probe and moves to it once it answers', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    setRuntimeConfig({ cacheBase: 'redis' })
    let refusals = 2
    redis.next = {
      ping: async () => {
        if (refusals-- > 0) throw new Error('ECONNREFUSED')
        return 'PONG'
      },
    }

    await runNitroPlugin(plugin)
    await vi.waitFor(() => expect(log.warn).toHaveBeenCalledTimes(1))
    await vi.advanceTimersByTimeAsync(redisProbeDelay(1))
    await vi.waitFor(() => expect(log.warn).toHaveBeenCalledTimes(2))
    expect(redis.clients).toHaveLength(2)
    expect(cacheDriver()?.name).toBe('lru-cache')

    await vi.advanceTimersByTimeAsync(redisProbeDelay(2))

    await vi.waitFor(() => expect(cacheDriver()?.name).toBe('redis'))
    expect(redis.clients).toHaveLength(3)
  })

  it('stops probing once the server closes', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    setRuntimeConfig({ cacheBase: 'redis' })
    redis.next = {
      ping: async () => {
        throw new Error('ECONNREFUSED')
      },
    }

    const nitroApp = await runNitroPlugin(plugin)
    await vi.waitFor(() => expect(log.warn).toHaveBeenCalled())
    await nitroApp.hooks.callHook('close')
    await vi.advanceTimersByTimeAsync(redisProbeDelay(1) * 10)

    expect(redis.clients).toHaveLength(1)
  })

  it('unmounts the cache on close so the Redis connection cannot hold the process open', async () => {
    setRuntimeConfig({ cacheBase: 'redis' })
    const nitroApp = await runNitroPlugin(plugin)
    await vi.waitFor(() => expect(cacheDriver()?.name).toBe('redis'))

    await nitroApp.hooks.callHook('close')

    expect(cacheDriver()).toBeUndefined()
  })

  it('lets go of the Redis driver when the server closes while it connects', async () => {
    setRuntimeConfig({ cacheBase: 'redis' })
    const connection = Promise.withResolvers<undefined>()
    const connect = vi.fn(() => connection.promise)
    redis.next = { connect }
    const nitroApp = await runNitroPlugin(plugin)
    await vi.waitFor(() => expect(connect).toHaveBeenCalled())

    await nitroApp.hooks.callHook('close')
    connection.resolve(undefined)

    await vi.waitFor(() => expect(redis.stored?.dispose).toHaveBeenCalledOnce())
    expect(cacheDriver()).toBeUndefined()
  })

  describe('the post-deploy sweep', () => {
    const limited = { connectTimeout: REDIS_SILENCE_LIMIT_MS, socketTimeout: REDIS_SILENCE_LIMIT_MS }

    async function bootAndWaitForSweep() {
      vi.useFakeTimers({ toFake: ['setTimeout'] })
      setRuntimeConfig({ cacheBase: 'redis' })
      await runNitroPlugin(plugin)
      await vi.waitFor(() => expect(cacheDriver()?.name).toBe('redis'))
      // The outgoing pods drain for a minute before their keys go.
      await vi.advanceTimersByTimeAsync(59_000)
      expect(redis.clients).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(1_000)
      await vi.waitFor(() => expect(redis.clients[1]?.destroy).toHaveBeenCalled())
      return redis.clients[1]!
    }

    it('elects one sweeper per build with a SET NX lock, then sweeps', async () => {
      redis.next = { keys: [PREVIOUS_BUILD_KEY, `cache:${BUILD_ID}:nitro:y.json`] }

      const sweeper = await bootAndWaitForSweep()

      expect(sweeper.options.socket).toMatchObject(limited)
      expect(sweeper.set).toHaveBeenCalledWith(`cache:sweep:${BUILD_ID}`, '1', { NX: true, EX: 900 })
      expect(sweeper.unlink).toHaveBeenCalledWith([PREVIOUS_BUILD_KEY])
    })

    it('leaves the sweep to the replica that holds the lock', async () => {
      redis.next = { lock: null, keys: [PREVIOUS_BUILD_KEY] }

      const sweeper = await bootAndWaitForSweep()

      expect(sweeper.scan).not.toHaveBeenCalled()
      expect(sweeper.unlink).not.toHaveBeenCalled()
    })
  })
})
