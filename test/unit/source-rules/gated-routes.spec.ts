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
  // A purchase's status and an e-mailed confirmation link are not gated.
  /^giftcard\/(?!purchase-status$)/,
  /^loyalty\//,
  /^meta-capi\//,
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
  // A route whose Django call is not spelt `apiBaseUrl}/…` would be missed.
  it('reads the Django path of every cached route but the one that calls none here', () => {
    const unread = routes.filter(route => /\bdefineCachedRoute\s*\(/.test(route.source) && route.paths.length === 0).map(route => route.file)

    expect(unread).toEqual([
      // Reads through `server/utils/builderTargets.ts`, no feature's API.
      'server/api/builder/navigation.get.ts',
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
