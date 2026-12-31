/**
 * `throughReconnect` (`server/utils/cacheStorage.ts`): what must not be lost
 * while the Redis client reconnects, and fails every command at once.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CACHE_REPEAT_PAUSE_MS, throughReconnect } from '~~/server/utils/cacheStorage'

const lost = () => new Error('Stream isn\'t writeable')

describe('throughReconnect', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('sends the command again, a pause apart, until it is taken, and answers what it answers', async () => {
    const command = vi.fn(async () => 'OK').mockRejectedValueOnce(lost()).mockRejectedValueOnce(lost())

    const sent = throughReconnect(command, Date.now() + 1_000)
    await vi.advanceTimersByTimeAsync(CACHE_REPEAT_PAUSE_MS - 1)
    expect(command).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(CACHE_REPEAT_PAUSE_MS + 1)

    expect(await sent).toBe('OK')
    expect(command).toHaveBeenCalledTimes(3)
  })

  it('starts no attempt after the time it was given, and fails as the last one did', async () => {
    const command = vi.fn(async () => {
      throw lost()
    })

    const failure = throughReconnect(command, Date.now() + 3 * CACHE_REPEAT_PAUSE_MS).catch((error: Error) => error.message)
    await vi.advanceTimersByTimeAsync(10 * CACHE_REPEAT_PAUSE_MS)

    expect(await failure).toBe('Stream isn\'t writeable')
    expect(command).toHaveBeenCalledTimes(4)
  })

  it('does not send again what Redis itself answered with an error', async () => {
    const command = vi.fn(async () => {
      throw Object.assign(new Error('WRONGTYPE'), { name: 'ReplyError' })
    })

    await expect(throughReconnect(command, Date.now() + 1_000)).rejects.toThrow('WRONGTYPE')
    expect(command).toHaveBeenCalledOnce()
  })
})
