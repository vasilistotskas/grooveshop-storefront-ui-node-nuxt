/**
 * The Redis clients of `server/plugins/storage.ts` against a Redis that went
 * silent: the node of `redis-standalone` is switched off and nothing closes
 * the connection (#1023).
 *
 * The clients are the real ones (ioredis through unstorage, node-redis), over
 * a real socket to a server that speaks enough RESP to connect. `setTimeout`
 * is faked, so ioredis's clock is moved by the test.
 */
import { once } from 'node:events'
import { createServer } from 'node:net'
import type { AddressInfo, Socket } from 'node:net'
import type { Driver } from 'unstorage'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import plugin, { createRedisDriver, redisReconnectDelay } from '~~/server/plugins/storage'
import { REDIS_SILENCE_LIMIT_MS } from '~~/server/utils/cacheStorage'
import { log, runNitroPlugin, setRuntimeConfig } from '~~/test/helpers/nitro'

/** How long an event of the socket may take before the test gives up on it. */
const DEADLINE_MS = 4_000

/** One command off the front of `buffered`, and what is left; nothing while it is not all there. */
function readCommand(buffered: string): { words: string[], rest: string } | undefined {
  const head = /^\*(\d+)\r\n/.exec(buffered)
  if (!head) return
  let rest = buffered.slice(head[0].length)
  const words: string[] = []
  while (words.length < Number(head[1])) {
    const size = /^\$(\d+)\r\n/.exec(rest)
    if (!size) return
    const end = size[0].length + Number(size[1])
    if (rest.length < end + 2) return
    words.push(rest.slice(size[0].length, end))
    rest = rest.slice(end + 2)
  }
  return { words, rest }
}

const bulk = (value: string | undefined) => value === undefined ? '$-1\r\n' : `$${value.length}\r\n${value}\r\n`

/**
 * A Redis that can go silent: it then takes what it is sent and never answers,
 * on the connections it has and on new ones. `speak` answers new connections
 * again, as the Redis that replaces a lost one does; the old ones stay mute.
 */
async function startRedis() {
  const stored = new Map<string, string>()
  const sockets = new Set<Socket>()
  const muted = new WeakSet<Socket>()
  let silent = false
  let hangUpOnRead = false
  let connections = 0

  const server = createServer((socket) => {
    connections++
    sockets.add(socket)
    if (silent) muted.add(socket)
    socket.on('close', () => sockets.delete(socket))
    socket.on('error', () => {})
    let buffered = ''
    socket.on('data', (chunk) => {
      if (muted.has(socket)) return
      buffered += chunk.toString()
      for (let command = readCommand(buffered); command; command = readCommand(buffered)) {
        buffered = command.rest
        const [name, key, value] = command.words
        switch (name!.toUpperCase()) {
          case 'INFO':
            socket.write(bulk('loading:0'))
            break
          case 'SET':
            stored.set(key!, value!)
            socket.write('+OK\r\n')
            break
          case 'GET':
            if (hangUpOnRead) {
              hangUpOnRead = false
              socket.destroy()
              return
            }
            socket.write(bulk(stored.get(key!)))
            break
          default:
            socket.write('+OK\r\n')
        }
      }
    })
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')

  return {
    port: (server.address() as AddressInfo).port,
    server,
    connections: () => connections,
    silence() {
      silent = true
      for (const socket of sockets) muted.add(socket)
    },
    speak() {
      silent = false
    },
    /** Closes the connection that next reads, instead of answering it: a Redis that restarts. */
    hangUpOnNextRead() {
      hangUpOnRead = true
    },
    async stop() {
      for (const socket of sockets) socket.destroy()
      server.close()
    },
  }
}

let redis: Awaited<ReturnType<typeof startRedis>>
let driver: Driver | undefined

beforeEach(async () => {
  redis = await startRedis()
})

afterEach(async () => {
  await driver?.dispose?.()
  driver = undefined
  await redis.stop()
  vi.useRealTimers()
})

describe('the cache driver and a Redis that went silent', () => {
  /** A connected driver with one entry, and the ioredis client under it. */
  async function connect() {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    driver = await createRedisDriver({ host: '127.0.0.1', port: redis.port, ttl: 60, base: 'cache:test', db: 3 })
    await driver.setItem!('k', 'v', {})
    return { read: () => Promise.resolve(driver!.getItem!('k', {})), client: driver.getInstance!() }
  }

  const ready = (client: { once: (event: string, listener: () => void) => unknown }) =>
    once(client as never, 'ready', { signal: AbortSignal.timeout(DEADLINE_MS) })

  /** A read of a Redis that just went silent, taken to the last millisecond of the limit. */
  async function readUpToTheLimit(read: () => Promise<unknown>) {
    let settled = false
    const outcome = read()
    void outcome.catch(() => {}).finally(() => {
      settled = true
    })
    await vi.advanceTimersByTimeAsync(REDIS_SILENCE_LIMIT_MS - 1)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    return outcome
  }

  it('fails the read that waits at the limit, and every read after it at once', async () => {
    const { read } = await connect()
    redis.silence()

    await expect(readUpToTheLimit(read)).rejects.toThrow('max retries per request limit (which is 0)')
    await expect(read()).rejects.toThrow('Stream isn\'t writeable and enableOfflineQueue options is false')
  })

  it('uses Redis again by itself once it answers', async () => {
    const { read, client } = await connect()
    redis.silence()
    await expect(readUpToTheLimit(read)).rejects.toThrow('max retries per request limit')

    redis.speak()
    const back = ready(client)
    await vi.advanceTimersByTimeAsync(redisReconnectDelay(1))
    await back

    await expect(read()).resolves.toBe('v')
    expect(redis.connections()).toBe(2)
  })

  it('leaves an idle connection alone, and still limits its next command', async () => {
    const { read } = await connect()

    await vi.advanceTimersByTimeAsync(REDIS_SILENCE_LIMIT_MS * 100)

    await expect(read()).resolves.toBe('v')
    expect(redis.connections()).toBe(1)
    redis.silence()
    await expect(readUpToTheLimit(read)).rejects.toThrow('max retries per request limit')
  })

  it('says a connection it cannot make once a minute, not on every attempt', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    // Past what the tests above said of their own connections.
    vi.setSystemTime(Date.now() + 3_600_000)
    driver = await createRedisDriver({ host: '127.0.0.1', port: redis.port, ttl: 60, base: 'cache:test', db: 3 })
    const client = driver.getInstance!()
    const refused = () => client.emit('error', new Error('connect ECONNREFUSED'))
    const warning = { tag: 'cache', message: 'Redis connection: connect ECONNREFUSED' }

    refused()
    refused()
    vi.advanceTimersByTime(59_999)
    refused()
    expect(log.warn.mock.calls).toEqual([[warning]])

    vi.advanceTimersByTime(1)
    refused()
    expect(log.warn.mock.calls).toEqual([[warning], [warning]])
  })

  // patches/ioredis: the clock of a command outlived the connection it was sent
  // on, and destroyed the next one.
  it('keeps the new connection after Redis closed the one a command was waiting on', async () => {
    const { read, client } = await connect()
    redis.hangUpOnNextRead()
    await expect(read()).rejects.toThrow('max retries per request limit')
    const back = ready(client)
    await vi.advanceTimersByTimeAsync(redisReconnectDelay(1))
    await back

    await vi.advanceTimersByTimeAsync(REDIS_SILENCE_LIMIT_MS)

    await expect(read()).resolves.toBe('v')
    expect(redis.connections()).toBe(2)
  })
})

describe('the boot probe and a Redis that accepts and never answers', () => {
  // node-redis times the socket itself, outside the faked clock: this one waits
  // the limit for real.
  it('lets the connection go at the limit', async () => {
    setRuntimeConfig({ cacheBase: 'redis', redis: { host: '127.0.0.1', port: redis.port, ttl: 60, db: 3 }, cacheMemoryMaxMb: 8, app: { buildId: '' } })
    redis.silence()
    const accepted = once(redis.server, 'connection', { signal: AbortSignal.timeout(DEADLINE_MS) })

    const nitroApp = await runNitroPlugin(plugin)
    const [socket] = await accepted as [Socket]
    // `false`: it was closed from the other end, not lost to an error.
    await expect(once(socket, 'close', { signal: AbortSignal.timeout(DEADLINE_MS) })).resolves.toEqual([false])
    await nitroApp.hooks.callHook('close')
  })
})
