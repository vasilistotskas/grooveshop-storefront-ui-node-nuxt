import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { REPO, relativeLabel, withoutComments } from '../../helpers/sourceText'

/**
 * A route that proxies a feature's API calls `requireStoreFeature` before it
 * asks Django: every call proves it is this server's
 * (`storefrontProofHeaders`), so a stranger walking the routes of a
 * switched-off feature would be logged as the storefront asking for it, and
 * page the team on one request. A cached route asks without the visitor's
 * headers besides, and caches no error.
 *
 * The Django paths below are the ones Django puts behind a store feature
 * (its `tenant/permissions.py` gates), a route parameter written `X`; a new
 * feature endpoint joins them. What each route needs on is
 * `store-feature-gates.spec.ts`'s. The sign-in and account surfaces are
 * `server/middleware/1.customer-accounts.ts`'s.
 */
const GATED_DJANGO_PATHS = [
  /^b2b\//,
  /^blog\//,
  /^cart(\/|$)/,
  /^contact\/attachment$/,
  /^feedback$/,
  // A purchase's status, withdrawing from it and an e-mailed confirmation link are not gated.
  /^giftcard\/(?!purchase-status$|withdrawal(?:\/|$))/,
  /^loyalty\//,
  /^meta-capi\//,
  // Removing a device is not gated: it works while the store has notices off.
  /^notification\/push\/(?!unsubscribe$)/,
  /^order$/,
  /^product(?!\/alert\/confirm\/)(\/|$)/,
  /^promotion(\/|$)/,
  /^recommendations(\/|$)/,
  /^search\/(blog|product|trending)(\/|$)/,
  /^user\/subscription(?!\/confirm\/)(\/|$)/,
  /^user\/account\/X\/(blog_post_comments|favourite_products|liked_blog_posts|product_reviews)$/,
]

/** Routes that answer what Django's 404 would, without asking, by their own check. */
const ANSWERS_FOR_DJANGO: Readonly<Record<string, RegExp>> = {
  // A store without reviews holds none: `null`, the route's answer to 404.
  'server/api/products/reviews/[id]/user-product-review.get.ts': /eventStoreFeature\(event, 'productReviews'\)\) return null/,
}

/** `GET /order` lists a shopper's orders, which Django does not gate; placing one (`POST`) it does. */
const UNGATED_ROUTES = ['server/api/orders/index.get.ts']

/** The Django paths a route's source names, and the cart claim `claimCart` posts. */
const pathsOf = (source: string) => [
  ...[...source.matchAll(/apiBaseUrl\}\/((?:[a-z0-9_/-]|\$\{[^}]*\})+)/g)].map(match => match[1]!.replace(/\$\{[^}]*\}/g, 'X')),
  ...(/\bclaimCart\(/.test(source) ? ['cart/claim'] : []),
]

const routes = (readdirSync(resolve(REPO, 'server/api'), { recursive: true }) as string[])
  .filter(entry => entry.endsWith('.ts'))
  .map(entry => resolve(REPO, 'server/api', entry))
  .map(file => ({ file: relativeLabel(REPO, file), source: withoutComments(readFileSync(file, 'utf-8')) }))
  .map(({ file, source }) => ({ file, source, paths: pathsOf(source) }))

const gated = routes.filter(route => !UNGATED_ROUTES.includes(route.file)
  && route.paths.some(path => GATED_DJANGO_PATHS.some(pattern => pattern.test(path))))

describe('routes to a feature-gated Django endpoint', () => {
  // A route whose Django call is not spelt `apiBaseUrl}/…` would be missed, so
  // every route the rule reads no path in is named here. `_allauth/` proxies
  // allauth's own API, which the customer-accounts middleware gates.
  it('reads the Django path of every route but the ones named here', () => {
    const unread = routes
      .filter(route => route.paths.length === 0 && !route.file.startsWith('server/api/_allauth/'))
      .map(route => route.file)

    expect(unread.sort()).toEqual([
      // No Django call.
      'server/api/_alive.get.ts',
      'server/api/admin/cache/purge.post.ts',
      'server/api/analytics/cookie-consent.post.ts',
      'server/api/auth/oauth-params.get.ts',
      // Calls the agent gateway, not Django.
      'server/api/builder/assistant.post.ts',
      'server/api/builder/assistant/plan.post.ts',
      'server/api/builder/catalogue.get.ts',
      // Read through `server/utils`, which leaves out what a switched-off
      // feature holds.
      'server/api/builder/navigation.get.ts',
      'server/api/builder/pages/[pageKey].get.ts',
      // No Django call.
      'server/api/builder/session.get.ts',
      'server/api/cart/clear-session.post.ts',
      'server/api/texts/catalogue.get.ts',
      'server/api/texts/validate.post.ts',
      // Builds its paths from a variable, and asks for each feature's part
      // only while the store has it (its own spec).
      'server/api/user/account/summary.get.ts',
    ])
  })

  it('finds them', () => {
    expect(gated.length).toBeGreaterThanOrEqual(95)
  })

  it('asks whether the store has the feature before it asks Django', () => {
    const offenders = gated
      .filter(({ file, source }) => {
        const own = ANSWERS_FOR_DJANGO[file]
        if (own) return !own.test(source)
        const asked = source.search(/\brequireStoreFeature\(event,/)
        // The call, not the URL a `const` above it names.
        return asked === -1 || asked > source.search(/\b(?:useBackendFetch\(event\)\s*[(<.]|backendFetch\s*[(<]|proxyRequest\s*\(|claimCart\()/)
      })
      .map(route => route.file)

    expect(offenders).toEqual([])
  })
})
