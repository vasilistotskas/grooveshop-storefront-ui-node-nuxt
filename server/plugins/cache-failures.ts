import type { H3Event } from 'h3'
import { defineNitroPlugin, useEvent, useStorage } from 'nitropack/runtime'

/**
 * A key of Nitro's cache as it hands it to `useStorage()`, `/cache:<group>:<name>:<key>.json`: the group and name are the
 * cache's, Nitro's own (`nitro/handlers`) or a module's (`nuxt:icon`). A key of ours, or of the purge, has no leading `/`.
 */
const NITRO_ENTRY = /^\/cache:([^:]+:[^:]+):/

/** The request in progress, if there is one (`experimental.asyncContext`). */
function currentEvent(): H3Event | undefined {
  try {
    return useEvent()
  }
  catch {
    return undefined
  }
}

const storeOf = (event: H3Event | undefined) => ({
  tenantSchema: event?.context.tenant?.schemaName,
  tenantName: event?.context.tenant?.name,
})

/**
 * A cache that fails is not how a request ended: Nitro answers it without the cache.
 *
 * Nitro 2's cache hands every failure it meets to `captureError` with the tag `cache` and goes on (nitropack
 * `runtime/internal/cache`), and evlog's `error` hook takes the first captured error of a request for its end: it
 * reads no tags, and nothing of it says otherwise (2.41.0). So every page of a Redis outage was logged as a 500 that
 * had answered 200, and what failed later in the same request was dropped (#1026).
 *
 * The two failures behind that tag are told apart by where they arise, and neither reaches the request's event:
 * - The storage failing (a read, a write or a removal of a Nitro entry) is answered here as Nitro takes it: a miss,
 *   or an entry not kept or not removed. It is a warning once a minute. Only here does the cache still have a name
 *   (its key), and Nitro prints nothing for a failure it is not told of. Every other key keeps throwing to its caller.
 * - What still reaches `captureError` is not the storage: above all a stale entry whose refresh threw, so the code or
 *   Django failed. Each is a line of its own, with the error's stack.
 */
export default defineNitroPlugin((nitroApp) => {
  function answerWhenItFails<Rest extends unknown[], Answer, Miss>(command: (key: string, ...rest: Rest) => Promise<Answer>, miss: Miss) {
    return (key: string, ...rest: Rest): Promise<Answer | Miss> => {
      const answer = command(key, ...rest)
      const cache = NITRO_ENTRY.exec(key)?.[1]
      if (!cache) return answer
      return answer.catch((error: Error) => {
        const store = storeOf(currentEvent())
        warnRepeating(`cache:${store.tenantSchema}`, error, {
          tag: 'cache',
          message: 'a cache failed, the request goes on',
          cache,
          ...store,
          error: error.message,
        })
        return miss
      })
    }
  }

  const storage = useStorage()
  storage.getItem = answerWhenItFails(storage.getItem, null) as typeof storage.getItem
  storage.setItem = answerWhenItFails(storage.setItem, undefined) as typeof storage.setItem
  storage.removeItem = answerWhenItFails(storage.removeItem, undefined) as typeof storage.removeItem

  const captureError = nitroApp.captureError
  nitroApp.captureError = (error, context) => {
    const { tags } = context
    if (!Array.isArray(tags) || !tags.includes('cache')) return captureError(error, context)
    const event = context.event ?? currentEvent()
    // Only a cached route says which cache it is: a cached function hands Nitro no request.
    // A route rule's cache has no name of its own: Nitro's default for one is `_`.
    const options = context.event?.context.cache?.options
    log[errorLevel(error)]({
      tag: 'cache',
      message: 'a cache failed outside its storage',
      cache: options && `${options.group}:${options.name ?? '_'}`,
      path: event?.path,
      ...storeOf(event),
      error,
    })
  }
})
