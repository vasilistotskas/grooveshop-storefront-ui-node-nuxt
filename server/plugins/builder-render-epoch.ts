import type { H3Event } from 'h3'
import { defineNitroPlugin } from 'nitropack/runtime'

/**
 * A page the page cache would store is not stored when a builder purge of its
 * store landed while it was rendering (storefront #454).
 *
 * Such a render read the records the purge dropped, and the page it stored
 * after the purge lived for its route's whole `swr` lifetime (300 to 3600 s),
 * then once more while it was re-rendered. The purge moves the store's builder
 * epoch between dropping the data and the pages (`moveBuilderEpoch`); a render
 * reads it as it starts (`render:before`) and again as it answers
 * (`render:response`), and when it moved, answers `no-store`. Nitro's cached
 * handler stores no response that says so (`isCacheableResponse`, nitropack
 * `runtime/internal/cache`), so the purge's deletion stands, and the
 * visitor's answer is private (`server/plugins/edge-cache.ts` keeps it off the
 * edge: only an answer with Nitro's `s-maxage` is stored there).
 *
 * Only a render the page cache runs (Nitro gives its event `context.cache`)
 * reads the epoch: two reads of the shared storage per page-cache miss or
 * revalidation, none on a hit, none for a page that is never cached.
 *
 * The shared storage being down never fails a render (the page cache itself
 * renders on when it cannot read). A render that read its start and cannot
 * compare its answer says `no-store`, since a purge may have landed unseen, and
 * so does one whose start could not be read once the storage answers again.
 * While it stays away the answer is left as it is: nothing can store it, and a
 * `no-store` one would be rendered again for each request that shared it
 * (`watchBuilderEpoch`).
 */
export default defineNitroPlugin((nitroApp) => {
  /** Whether a purge landed since each render started, by the render's event. */
  const watching = new WeakMap<H3Event, () => Promise<boolean>>()

  nitroApp.hooks.hook('render:before', async ({ event }) => {
    if (!event.context.cache || !event.context.tenantHost) return
    watching.set(event, await watchBuilderEpoch(event))
  })

  nitroApp.hooks.hook('render:response', async (response, { event }) => {
    const purged = watching.get(event)
    if (!purged) return
    watching.delete(event)
    if (!await purged()) return
    response.headers = { ...response.headers, 'cache-control': 'no-store' }
  })
})
