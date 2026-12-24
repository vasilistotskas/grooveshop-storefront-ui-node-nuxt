/**
 * A page rendered with a fallback (the store's texts or theme could not be
 * loaded, so the build's defaults stand in, or its own sections or their data
 * could not, so the page goes without them) must reach no cache: neither
 * Nitro's page cache, the Cloudflare edge nor a browser, or the fallback
 * would outlive the failure it stands in for.
 *
 * Nitro stores a page-cache entry only when its status is below 400
 * (`defineCachedEventHandler`'s `validate`, which also keeps the entry it
 * already holds), so a successful render answers with this status while it
 * is still inside the cache, and `server/plugins/edge-cache.ts` puts the
 * real status back as the response ends. An error page keeps its own status,
 * which already keeps it out. Both are marked `private, no-store`, and the
 * next request renders again.
 *
 * Visitors who arrive while a page renders share that one render, and only
 * the first one's request knows it fell back. So the real status travels on
 * the response, in `DEGRADED_STATUS_HEADER`, which the plugin takes off
 * before the response leaves.
 */
export const DEGRADED_RENDER_STATUS = 503

/** The status a shared fallback render really answers with, on the response between the renderer and `server/plugins/edge-cache.ts`. */
export const DEGRADED_STATUS_HEADER = 'x-degraded-render-status'
