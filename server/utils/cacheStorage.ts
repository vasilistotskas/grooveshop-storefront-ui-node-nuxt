/**
 * How many keys the cache mount handles in one step: what a Redis `SCAN`
 * is asked for (the driver's `scanCount`; Redis answers 10 a step without
 * one, about 150 round trips for this cache's keyspace) and how many keys a
 * sweep or a purge removes at a time.
 */
export const CACHE_KEY_BATCH = 500

/**
 * How long a Redis connection may say nothing while a command waits for its
 * answer before it is let go of, and how long a new one may take to connect.
 *
 * A Redis whose node is switched off closes nothing: a command then waited for
 * the kernel to give the socket up, about 15 minutes, and every page that read
 * the cache waited with it (#1023). Every Redis client of this server takes
 * this limit. It is far above the slowest command of the cache (one `SCAN`
 * step of `CACHE_KEY_BATCH` keys or a large value's `GET`, milliseconds each)
 * and a quarter of what a page has (`RENDER_BUDGET_MS`), so a page that meets
 * a silent Redis still has time to be drawn without it.
 *
 * The clock is a Node timer, and a timer that is due may run before the socket
 * is read: an event loop blocked past the limit loses a connection whose answer
 * had arrived (measured: a 2,100 ms block fails the read, a 1,900 ms one does
 * not), with every command in flight, and the client reconnects 0.2 s later.
 */
export const REDIS_SILENCE_LIMIT_MS = 2_000

/** The pause before a command that must not be lost is sent again. */
export const CACHE_REPEAT_PAUSE_MS = 100

/**
 * A command of the cache mount that must not be lost to a reconnect: sent again
 * until the client takes it, with no attempt starting after `until` (epoch
 * milliseconds). Only for a command that may be sent twice.
 *
 * While it has no connection the Redis client fails every command at once
 * (`createRedisDriver`), so that a page never waits for it. That is right for a
 * read a render can do without, and wrong for a purge or for the note that a
 * session ended: a dropped connection is back in 0.2 s. What Redis itself
 * answered with an error is not sent again, as it would answer the same.
 *
 * It asks again rather than wait for the client's `ready`: just after a silent
 * connection is dropped the client still says `ready`, and the mount may be the
 * memory driver or have been swapped for Redis meanwhile.
 */
export async function throughReconnect<T>(command: () => Promise<T>, until: number): Promise<T> {
  for (;;) {
    try {
      return await command()
    }
    catch (error) {
      if ((error as Error).name === 'ReplyError' || Date.now() + CACHE_REPEAT_PAUSE_MS > until) throw error
      await new Promise(resolve => setTimeout(resolve, CACHE_REPEAT_PAUSE_MS))
    }
  }
}
