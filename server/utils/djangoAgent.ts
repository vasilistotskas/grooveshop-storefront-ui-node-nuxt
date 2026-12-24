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
 * The connections of `backendFetchFor`. It has no response time-outs of its
 * own: the fetcher bounds each call, by what it is (`djangoLimits.ts`), and one
 * number here would cut off an order as early as a read.
 */
export const djangoAgent = new Agent({ ...CONNECTION_POOL, headersTimeout: 0, bodyTimeout: 0 })
