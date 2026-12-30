import type { PrivateSamples } from './samples'

/**
 * The third rule of a private page's preview (`PRIVATE_PAGES`): every request
 * the page makes is answered from this table, on the server and in the
 * browser. A request is a sample (`SAMPLES`), a public read of the store that
 * says the same to everyone (`STORE_READS`), or it throws, and the editor names
 * it. A page that asks for something new gets its line here, or shows without
 * it; it never reaches a person's data by default.
 *
 * `*` is one segment of a path.
 */
const SAMPLES: Readonly<Record<string, (samples: PrivateSamples) => unknown>> = {
  'GET /api/_auth/session': ({ session }) => session,
  'GET /api/_allauth/app/v1/auth/session': ({ allAuthSession }) => allAuthSession,
  'GET /api/_allauth/app/v1/auth/sessions': () => ({ status: 200, data: [] }),
  'GET /api/_allauth/app/v1/account/authenticators': () => ({ status: 200, data: [] }),
  'GET /api/user/account/*': ({ customer }) => customer,
  'GET /api/user/account/summary': ({ summary }) => summary,
  'GET /api/orders/my-orders': ({ orders }) => page(orders),
  'GET /api/orders/uuid/*': ({ order }) => order,
  'GET /api/cart': ({ cart }) => cart,
  'POST /api/cart/quote': ({ quote }) => quote,
  'GET /api/cart/coupons': () => [],
  'GET /api/shipping/cart': ({ shippingEstimate }) => shippingEstimate,
  'GET /api/shipping/options': ({ shippingOptions }) => shippingOptions,
  'GET /api/recommendations': ({ suggestions }) => suggestions,
  // The showing of those suggestions, which nobody counts.
  'POST /api/analytics/recommendation-event': () => ({ detail: '', impressionId: '00000000-0000-4000-8000-000000000000' }),
  'GET /api/loyalty/summary': ({ loyalty }) => loyalty,
  'GET /api/notification/user/unseen-count': () => ({ count: 0 }),
  'GET /api/user/account/*/notifications': () => page([]),
  // The sample visitor has switched notices on nowhere.
  'POST /api/notification/push/devices': () => [],
}

/** One page of a list, as Django answers it. */
const page = <T>(results: readonly T[]) => ({
  count: results.length,
  links: { next: null, previous: null },
  totalPages: 1,
  pageSize: Math.max(results.length, 1),
  pageTotalResults: results.length,
  page: 1,
  results,
})

/**
 * The reads that answer every visitor the same: the store's own settings, texts,
 * menus and lists. None of their routes reads who asks
 * (`test/unit/app/private-preview/requests.spec.ts`) but the sign-in's
 * configuration, whose answer is the same and whose route tells allauth the
 * session it was sent: that the preview sends none is the first two rules'.
 */
export const STORE_READS: readonly string[] = [
  '/api/_allauth/app/v1/config',
  '/api/blog/categories',
  '/api/blog/posts',
  '/api/builder/navigation',
  '/api/builder/pages/*',
  '/api/content-pages',
  '/api/content-pages/*',
  '/api/countries',
  '/api/loyalty/tiers',
  '/api/pay-way',
  '/api/products/categories/all',
  '/api/promotions',
  '/api/regions',
  '/api/settings/public',
  '/api/shipping/free-shipping-info',
  '/api/shipping/policy',
  '/api/subscriptions/newsletter',
  '/api/tenant/legal-identity',
  '/api/texts/overrides',
]

const matches = (pattern: string, path: string): boolean => {
  const wanted = pattern.split('/')
  const segments = path.split('/')
  return wanted.length === segments.length && wanted.every((segment, index) => segment === '*' || segment === segments[index])
}

/** The table's line for `call` (`GET /api/cart`): the one that names it, before one that covers it. */
const sampleFor = (call: string) => SAMPLES[call] ?? Object.entries(SAMPLES).find(([pattern]) => matches(pattern, call))?.[1]

/** The files of the build and its icons, which the page needs whoever it is for: every address that is no part of `/api`, and the icons' route. */
const isBuildFile = (path: string) => !path.startsWith('/api/') || path.startsWith('/api/_nuxt_icon/')

/** The browser's own log of the page, which a preview does not send. */
const LOG = 'POST /api/_evlog/ingest'

/**
 * A `fetch` that answers from the table. `read` is the `fetch` a public read
 * goes through; `onRefused` hears of a request the table does not hold, before
 * it throws.
 */
export function privatePreviewFetch({ origin, samples, read, onRefused }: {
  /** The page's own: a request to any other is refused. */
  origin: string
  samples: PrivateSamples
  read: typeof fetch
  onRefused: (request: string) => void
}): typeof fetch {
  return async (input, init) => {
    const asked = input instanceof Request ? input : undefined
    const url = new URL(asked?.url ?? String(input), origin)
    const method = (init?.method ?? asked?.method ?? 'GET').toUpperCase()
    const call = `${method} ${url.pathname}`

    if (url.origin === origin) {
      const sample = sampleFor(call)
      if (sample) return Response.json(sample(samples))
      if (call === LOG) return new Response(null, { status: 204 })
      const reads = method === 'GET' || method === 'HEAD'
      if (reads && (isBuildFile(url.pathname) || STORE_READS.some(pattern => matches(pattern, url.pathname)))) return read(input, init)
    }
    const refused = url.origin === origin ? call : `${method} ${url.origin}${url.pathname}`
    onRefused(refused)
    throw new Error(`The private preview has no answer for ${refused}`)
  }
}
