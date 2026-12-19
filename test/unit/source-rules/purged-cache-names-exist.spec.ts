import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { REPO, withoutComments } from '../../helpers/sourceText'

/**
 * Django purges the storefront's Nitro caches BY NAME, and nothing on this
 * side ties a name to the purge: rename a handler or a cached function and
 * its purge keeps reporting success while matching no key, so a merchant's
 * edit shows only once the cached copy expires.
 *
 * The names below are the ones Django's cache surfaces purge, copied from
 * `src/core/cache/surfaces.py` and each app's `src/<app>/cache_surfaces.py`
 * in grooveshop-django-api (`nuxt_handlers`, `nuxt_functions`). Django does
 * not publish them in `api-contract/`, so this list is the mirror: change it
 * with the Django surface.
 *
 * The kind matters. `nuxt_handlers` clears `cache:nitro:handlers:<name>*`,
 * where Nitro keeps a cached event handler (`defineCachedRoute` wraps `defineCachedEventHandler`); `nuxt_functions` clears
 * `cache:nitro:functions:<name>*`, where it keeps a `defineCachedFunction`
 * (`cachedRead` and `createCachedFetcher` wrap one). A name purged as the
 * wrong kind matches nothing either.
 */
const PURGED_HANDLERS = [
  'settingsPublic',
  'tenantLegalIdentity',
  'builderChrome',
  'ContentPageViewSet',
  'ContentPageDetailViewSet',
  'ProductViewSet',
  'ProductDetailViewSet',
  'ProductImagesViewSet',
  'ProductReviewsViewSet',
  'product-price-history',
  'ProductAttributeViewSet',
  'ProductAttributeValueViewSet',
  'SearchProductViewSet',
  'shipping.product',
  'ProductCategoryViewSet',
  'ProductCategoryAll',
  'ProductCategoryDetail',
  'PublicPromotionList',
  'ProductPromotionList',
  'shipping.options',
  'shipping.lockers',
  'shipping.freeShippingInfo',
  'shipping.policy',
  'RegionViewSet',
  'CountryViewSet',
  'PayWayViewSet',
  'productRecommendations',
  'textOverrides',
] as const

const PURGED_FUNCTIONS = [
  'builderPageDocument',
  'builderDataTargets',
  'builderDataMedia',
  'builderDataProduct',
  'builderDataSlug',
  'builderDataCategory',
  'builderDataBlogPost',
  'builderDataBlogCategory',
  'builderDataPromotion',
] as const

/** Purged by prefix (`nuxt_functions("sitemap", "rss")`): every read they build is named `<prefix>:<what>`. */
const PURGED_FUNCTION_PREFIXES = ['sitemap', 'rss'] as const

const SERVER = resolve(REPO, 'server')

function serverFiles(): string[] {
  return (readdirSync(SERVER, { recursive: true }) as string[])
    .filter(entry => entry.endsWith('.ts'))
    .map(entry => resolve(SERVER, entry))
}

interface Declared { handlers: Set<string>, functions: Set<string> }

/**
 * Every cache name a server file declares: the first `name: '<x>'` after a
 * `defineCachedRoute(` or `defineCachedFunction(`, and the first
 * argument of `cachedRead(` and `createCachedFetcher(`.
 */
function declaredNames(): Declared {
  const declared: Declared = { handlers: new Set(), functions: new Set() }
  for (const file of serverFiles()) {
    const source = withoutComments(readFileSync(file, 'utf-8'))
    for (const segment of source.split(/(?=\bdefineCached(?:Route|Function)\s*\()/).slice(1)) {
      const kind = segment.startsWith('defineCachedRoute') ? declared.handlers : declared.functions
      const name = /\bname:\s*'([^']+)'/.exec(segment)?.[1]
      if (name) kind.add(name)
    }
    for (const match of source.matchAll(/\b(?:cachedRead|createCachedFetcher)(?:<[^>]*>)?\(\s*'([^']+)'/g)) {
      declared.functions.add(match[1]!)
    }
  }
  return declared
}

const declared = declaredNames()

describe('the Nitro cache names Django purges', () => {
  it('finds the declared names (the rule has not gone blind)', () => {
    expect(declared.handlers.size).toBeGreaterThan(30)
    expect(declared.functions.size).toBeGreaterThan(10)
  })

  it('names a cached event handler for every purged handler', () => {
    expect(PURGED_HANDLERS.filter(name => !declared.handlers.has(name))).toEqual([])
  })

  it('names a cached function for every purged function', () => {
    expect(PURGED_FUNCTIONS.filter(name => !declared.functions.has(name))).toEqual([])
  })

  it('names a cached function under every purged prefix', () => {
    expect(
      PURGED_FUNCTION_PREFIXES.filter(prefix => ![...declared.functions].some(name => name.startsWith(prefix))),
    ).toEqual([])
  })
})
