/**
 * How long this server waits for Django (storefront #834).
 *
 * A Django that accepts a read and never answers held a page for 63 s: one
 * read was made four times, each with the pool's 15 s. The limits come from
 * 15 days of production (10 to 24 December 2026).
 */

/**
 * One read, its retry included. One healthy read in 40,000 took longer, most of
 * them the lookup of a store (p99 550 ms).
 */
export const READ_LIMIT_MS = 4_000

/**
 * A read of a file a person asked for: a parcel's label, which Django fetches
 * from the courier (it gives ACS 15 s), or an account's data export. No page
 * waits for one.
 */
export const FILE_READ_LIMIT_MS = 20_000

/**
 * A write. It is cut off as late as it can be, and never sent twice: Django
 * goes on with an order whose answer nobody waits for. Cloudflare answers for
 * us after 125 s, so ours comes just before.
 */
export const WRITE_LIMIT_MS = 120_000

/**
 * All a page waits for, from the arrival of its request: then it goes on with
 * what it has. One page in 10,000 took longer while the database was there.
 *
 * It is the page that stops waiting, never the read: visitors share a cached
 * function's call in flight, so a page short of time would otherwise fail the
 * read of one that has all of its own. A page out of time starts no new one.
 */
export const RENDER_BUDGET_MS = 8_000

/** What a page whose time is up still gives an answer: enough for one out of the cache, which is what its error page is made of. */
export const CACHED_ANSWER_MS = 500
