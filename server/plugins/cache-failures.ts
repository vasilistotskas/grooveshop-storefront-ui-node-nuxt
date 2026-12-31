import type { H3Event } from 'h3'
import { defineNitroPlugin, useEvent, useStorage } from 'nitropack/runtime'

/** How often one kind of failure of a store's cache is logged: one line tells of an outage, one a read buries the log. */
const WARN_EVERY_MS = 60_000

/** A key of Nitro's cache as it hands it to `useStorage()`, `/cache:<group>:<name>:<key>.json`: the group and name are the cache's. */
const NITRO_ENTRY = /^\/cache:(nitro\/[^:]+:[^:]+):/

/** The request in progress, if there is one (`experimental.asyncContext`). */
function currentEvent(): H3Event | undefined {
  try {
    return useEvent()
  }
  catch {
    return undefined
  }
}

/**
 * A cache that fails is not how a request ended: Nitro answers it without the cache.
 *
 * Nitro 2's cache hands a failure to `captureError` with the tag `cache` and goes on (nitropack
 * `runtime/internal/cache`), and evlog's `error` hook takes the first captured error of a request for its end: it
 * reads no tags, and nothing of it says otherwise (2.41.0). So every page of a Redis outage was logged as a 500 that
 * had answered 200, and what failed later in the same request was dropped (#1026).
 *
 * Such a failure is a warning of its own instead, with the cache's name and the store, once a while:
 * - A read or write of Nitro's is answered here as Nitro takes its failure, a miss or an entry not kept. Only here does
 *   the cache still have a name (its key), and Nitro prints nothing of its own for a failure it is not told of. Every
 *   other key keeps throwing to its caller.
 * - Whatever else Nitro tags `cache` (a stale entry whose refresh failed, an entry it could not remove) is warned of
 *   and kept from the request.
 */
export default defineNitroPlugin((nitroApp) => {
  const warnedAt = new Map<string, number>()

  function warn(error: Error, cache: string | undefined, event: H3Event | undefined) {
    const store = event?.context.tenant
    // By store and error class, so a second fault of another kind is not lost behind an outage.
    const kind = `${store?.schemaName}:${error.name}`
    const now = Date.now()
    if (now - (warnedAt.get(kind) ?? -Infinity) < WARN_EVERY_MS) return
    warnedAt.set(kind, now)
    log.warn({
      tag: 'cache',
      message: 'a cache failed, the request goes on',
      cache,
      tenantSchema: store?.schemaName,
      tenantName: store?.name,
      error: error.message,
    })
  }

  function missWhenItFails<Rest extends unknown[], Answer, Miss>(command: (key: string, ...rest: Rest) => Promise<Answer>, miss: Miss) {
    return (key: string, ...rest: Rest): Promise<Answer | Miss> => {
      const answer = command(key, ...rest)
      const cache = NITRO_ENTRY.exec(key)?.[1]
      if (!cache) return answer
      return answer.catch((error: Error) => {
        warn(error, cache, currentEvent())
        return miss
      })
    }
  }

  const storage = useStorage()
  storage.getItem = missWhenItFails(storage.getItem, null) as typeof storage.getItem
  storage.setItem = missWhenItFails(storage.setItem, undefined) as typeof storage.setItem

  const captureError = nitroApp.captureError
  nitroApp.captureError = (error, context) => {
    const { tags } = context
    if (!Array.isArray(tags) || !tags.includes('cache')) return captureError(error, context)
    const options = context.event?.context.cache?.options
    // A route rule's cache has no name of its own: Nitro's default for one is `_`.
    warn(error, options && `${options.group}:${options.name ?? '_'}`, context.event ?? currentEvent())
  }
})
