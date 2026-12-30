/**
 * The headers of an answer the edge never keeps: Cloudflare stores nothing
 * (it consumes and strips its own header), and a browser or a crawler asks
 * again before it reuses its copy.
 */
export const ORIGIN_ONLY_CACHE_HEADERS = {
  'cache-control': 'no-cache',
  'cloudflare-cdn-cache-control': 'no-store',
} as const
