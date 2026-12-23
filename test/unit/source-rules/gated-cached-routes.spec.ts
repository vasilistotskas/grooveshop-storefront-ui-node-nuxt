import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { REPO, relativeLabel, withoutComments } from '../../helpers/sourceText'

/**
 * A cached route that proxies a feature's API calls `requireStoreFeature`
 * first: it asks Django without the visitor's headers and caches no error,
 * so without it an outside walk of a switched-off feature reaches Django on
 * every request and is logged as a refusal of the store's own.
 *
 * The Django paths below are the ones Django puts behind a store feature
 * (its `tenant/permissions.py` gates); a new feature endpoint joins them.
 * What each route needs on is `store-feature-gates.spec.ts`'s.
 */
const GATED_DJANGO_PATHS = [
  'b2b',
  'blog',
  'feedback',
  'giftcard',
  'loyalty',
  'product',
  'promotion',
  'recommendations',
  'search/blog',
  'search/product',
  'search/trending',
  'user/subscription',
]

const routes = (readdirSync(resolve(REPO, 'server/api'), { recursive: true }) as string[])
  .filter(entry => entry.endsWith('.ts'))
  .map(entry => resolve(REPO, 'server/api', entry))
  .map(file => ({ file: relativeLabel(REPO, file), source: withoutComments(readFileSync(file, 'utf-8')) }))
  .filter(({ source }) => /\bdefineCachedRoute\s*\(/.test(source))
  .map(({ file, source }) => ({
    file,
    source,
    paths: [...source.matchAll(/apiBaseUrl\}\/([a-z_/-]*[a-z_-])/g)].map(match => match[1]!),
  }))

const isGated = (path: string) =>
  GATED_DJANGO_PATHS.some(gated => path === gated || path.startsWith(`${gated}/`))

describe('cached routes to a feature-gated Django endpoint', () => {
  // A route whose Django call is not spelt `apiBaseUrl}/…` would be missed.
  it('reads the Django path of every cached route but the two that call none here', () => {
    const unread = routes.filter(route => route.paths.length === 0).map(route => route.file)

    expect(unread).toEqual([
      // Reads through `server/utils/builderTargets.ts`, no feature's API.
      'server/api/builder/navigation.get.ts',
    ])
  })

  it('finds them', () => {
    expect(routes.filter(route => route.paths.some(isGated)).length).toBeGreaterThanOrEqual(33)
  })

  it('asks whether the store has the feature before it asks Django', () => {
    const offenders = routes
      .filter(route => route.paths.some(isGated) && !/\brequireStoreFeature\(event,/.test(route.source))
      .map(route => route.file)

    expect(offenders).toEqual([])
  })
})
