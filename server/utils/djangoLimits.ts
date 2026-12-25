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
 * A file a person asked for, which Django reads or draws by itself: an
 * account's data export, a demo store's specimen receipt. No page waits for one.
 */
export const FILE_READ_LIMIT_MS = 20_000

/**
 * A read in which Django may ask the courier: a parcel's label, and every
 * delivery price of a store with live ACS prices (the checkout's quote and
 * options, the "shipping from" lines). Django waits 10 s for its turn at ACS
 * (`ACS_SLOT_WAIT_SECONDS`) and at most 78 s for the call
 * (`worst_case_request_seconds`), then answers with the store's own price: cut
 * off sooner, the shopper gets none. A page has its budget all the same.
 */
export const COURIER_READ_LIMIT_MS = 90_000

/**
 * A write, an upload, and the one GET that settles a payment
 * (`/order/viva_return`: Django allows Viva 30 s for each code of the order,
 * 60 s for a token and 60 s for the payment). It is cut off as late as it can
 * be, and a write is never sent twice: Django goes on with an order whose
 * answer nobody waits for. Cloudflare answers for us after 125 s, so ours comes
 * just before.
 */
export const WRITE_LIMIT_MS = 120_000

/** A write nobody waits for and nobody misses: a view counted, a click reported. */
export const COUNT_LIMIT_MS = 4_000

/**
 * All a page waits for, from the arrival of its request: then it goes on with
 * what it has. One page in 10,000 took longer while the database was there.
 *
 * It is the page that stops waiting, never the read: visitors share a cached
 * function's call in flight, so a page short of time would otherwise fail the
 * read of one that has all of its own. A page out of time starts no new one.
 */
export const RENDER_BUDGET_MS = 8_000

/** The checkout's quote, here and at Django: its choices do not fit an address, so it is a POST. */
const READS_BY_POST = /\/cart\/quote$/

/** Whether a call only reads. One that does may be given up on; a write never is. */
export const isRead = (method: string = 'GET', path: string) =>
  ['GET', 'HEAD'].includes(method.toUpperCase()) || READS_BY_POST.test(path.split('?')[0]!)

/** What a page whose time is up still gives an answer: enough for one out of the cache, which is what its error page is made of. */
export const CACHED_ANSWER_MS = 500
