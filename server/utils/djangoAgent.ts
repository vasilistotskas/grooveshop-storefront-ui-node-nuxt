import { Agent } from 'undici'

/** The connection pool of every server-side call. */
export const CONNECTION_POOL = {
  keepAliveTimeout: 30000, // 30 seconds keep-alive
  keepAliveMaxTimeout: 60000, // Max 60 seconds
  connections: 100, // Max concurrent connections per origin
  pipelining: 1, // Sequential requests per connection (safer default)
  connect: {
    timeout: 10000, // 10 second connection timeout
    rejectUnauthorized: true, // Verify SSL in production
  },
} satisfies Agent.Options

/**
 * The connections of `backendFetchFor`. They have no response time-outs of
 * their own: the fetcher bounds each call, by what it is (`djangoLimits.ts`), and
 * one number here would cut off an order as early as a read.
 *
 * What a page reads has connections to itself: a hundred writes Django does not
 * answer hold theirs for two minutes, and every page would queue behind them.
 */
export const pageReadAgent = new Agent({ ...CONNECTION_POOL, headersTimeout: 0, bodyTimeout: 0 })
export const djangoAgent = new Agent({ ...CONNECTION_POOL, headersTimeout: 0, bodyTimeout: 0 })

/**
 * The connections of an upload piped to Django, which scans a file for up to
 * 30 s (`CLAMAV_TIMEOUT`) before it answers. Undici counts from the last byte
 * sent, so a slow line of the shopper's own does not use the time up.
 */
export const uploadAgent = new Agent({ ...CONNECTION_POOL, headersTimeout: WRITE_LIMIT_MS, bodyTimeout: 30_000 })

/** What `proxyRequest` fetches with to pipe an upload to Django, which redirects none of them. */
export const UPLOAD_FETCH_OPTIONS = { redirect: 'error', dispatcher: uploadAgent } as const
