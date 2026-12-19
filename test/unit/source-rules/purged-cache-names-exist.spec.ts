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
 * in grooveshop-django-api (`nuxt_handlers`, `nuxt_handlers_matching`,
 * `nuxt_functions`), as of its commit 991d1676e. Django does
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
  'loyalty-tiers',
] as const

const PURGED_FUNCTIONS = [
  'LoyaltySummaryAnon',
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

/** Purged by fragment (`nuxt_handlers_matching("Blog")`): every handler whose name contains it. */
const PURGED_HANDLER_FRAGMENTS = ['Blog'] as const

/**
 * Caches nothing purges, because their key or their data makes a purge
 * pointless. Every cached name in `server/` is purged above or listed here,
 * so a new cache cannot ship without deciding which.
 */
const TTL_ONLY: Record<string, string> = {
  builderTheme: 'keyed by the store\'s tenant-config epoch, which a release moves, so a new theme reads under a new key (`server/utils/storeTheme.ts`)',
  NewsletterAvailability: 'a 60 second window chosen so a new topic shows the form within a minute (`server/api/subscriptions/newsletter.get.ts`)',
  SearchTrending: 'what visitors searched in the last 24 hours, not data a store edits; Django caches it 5 minutes too',
  SwrTenantProbe: 'a development-only diagnostic route that always 404s in a built image',
}

/**
 * Store data a store can edit that no Django surface purges yet: each is a
 * gap to close in Django (and then move to the purged lists above), never a
 * decision.
 */
const UNPURGED_STORE_DATA = [
  'ProductBrandAll',
  'ProductVariantsViewSet',
  'SettingsViewSet',
] as const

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

const covered = (kind: 'handlers' | 'functions', name: string): boolean =>
  kind === 'handlers'
    ? (PURGED_HANDLERS as readonly string[]).includes(name) || PURGED_HANDLER_FRAGMENTS.some(fragment => name.includes(fragment))
    : (PURGED_FUNCTIONS as readonly string[]).includes(name) || PURGED_FUNCTION_PREFIXES.some(prefix => name.startsWith(prefix))
const decided = new Set<string>([...Object.keys(TTL_ONLY), ...UNPURGED_STORE_DATA])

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

  it('names a handler for every purged fragment', () => {
    expect(
      PURGED_HANDLER_FRAGMENTS.filter(fragment => ![...declared.handlers].some(name => name.includes(fragment))),
    ).toEqual([])
  })

  it('decides every cached name in server/: purged, TTL only, or a known gap', () => {
    const undecided = [
      ...[...declared.handlers].map(name => ['handler', name, covered('handlers', name)] as const),
      ...[...declared.functions].map(name => ['function', name, covered('functions', name)] as const),
    ].filter(([, name, isCovered]) => !isCovered && !decided.has(name)).map(([kind, name]) => `${kind} ${name}`)
    expect(undecided).toEqual([])
  })

  it('keeps TTL_ONLY and the known gaps to names that exist and are not purged', () => {
    const all = new Set([...declared.handlers, ...declared.functions])
    const stale = [...decided].filter(name =>
      !all.has(name) || covered('handlers', name) || covered('functions', name))
    expect(stale).toEqual([])
  })
})
