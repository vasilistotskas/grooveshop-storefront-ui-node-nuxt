import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isCustomPageSlug } from '~~/shared/utils/customPageSlug'
import { STATIC_LAYOUT_ROUTES, layoutOutletPreview, layoutRecordKind, staticLayoutIndexed, staticLayoutPath } from '~~/shared/utils/staticLayoutRoutes'
import { privatePreviewPath } from '~~/shared/utils/privatePreview'
import { RECORD_ROUTES } from '~~/shared/utils/entityPaths'
import type { StaticLayoutPageType } from '~~/shared/utils/staticLayoutRoutes'
import {
  APP,
  COMPONENTS,
  REPO,
  appLabel,
  callsIn,
  propertyOf,
  readSource,
  sfcScript,
  sfcTemplate,
  staticText,
  vueFiles,
  walkElements,
  withoutComments,
} from '../../helpers/sourceText'

/**
 * Two hand-kept lists that decide what a custom page is, read against the
 * files they describe.
 *
 * `STATIC_LAYOUT_ROUTES` names the page types the static routes render:
 * the catch-all refuses them (it served the home layout at `/home`), and
 * the sitemap lists a published layout at `/<pageType>` only when it is
 * not one of them. A page that starts rendering a new page type, or stops,
 * fails here rather than reappearing as a duplicate URL.
 *
 * `isCustomPageSlug`'s reserved segments must cover every first path
 * segment the storefront answers itself, or a store could publish a
 * layout whose URL renders something else, and the sitemap would list it.
 */
const PAGES = resolve(APP, 'pages')
const SERVER = resolve(REPO, 'server')
const PUBLIC = resolve(REPO, 'public')
const NUXT_CONFIG = resolve(REPO, 'nuxt.config.ts')

const isDynamic = (name: string) => name.startsWith('[')
const routeName = (file: string) => file.replace(/(\.(get|post|put|patch|delete))?\.(ts|vue)$/, '')

/** The first segment of every `nitro.publicAssets` mount of `nuxt.config.ts` (`baseURL: '/openapi'`): files served beside `public/`. */
function publicAssetMounts(): string[] {
  const source = readFileSync(NUXT_CONFIG, 'utf8')
  const block = /publicAssets:\s*\[([\s\S]*?)\n\s{4}\],/.exec(source)?.[1] ?? ''
  return [...block.matchAll(/baseURL:\s*'\/([^'/]+)/g)].map(match => match[1]!)
}

/** First path segments served by something other than the catch-all. */
function servedSegments(): string[] {
  const pages = readdirSync(PAGES, { withFileTypes: true })
    .map(entry => routeName(entry.name))
    .filter(name => !isDynamic(name) && name !== 'index')
  const serverRoutes = readdirSync(resolve(SERVER, 'routes')).map(routeName)
  const publicEntries = readdirSync(PUBLIC)
  return [...new Set([...pages, ...serverRoutes, 'api', ...publicEntries, ...publicAssetMounts()])].sort()
}

interface RenderedPageType {
  pageType: string
  file: string
  /** The page hands it to the brand-page body, which answers 404 without a layout. */
  brandPage: boolean
}

/** Every page type a static page renders, with the file that renders it. */
function renderedPageTypes(): RenderedPageType[] {
  const out: RenderedPageType[] = []
  // Only the components that mention the call are parsed: a script AST of
  // every component took the whole five-second budget under coverage.
  const callers = vueFiles(COMPONENTS).filter(file => /useBuilder(Page|Sections)/.test(readSource(file)))
  for (const file of callers) {
    for (const { call } of callsIn(file, /^useBuilder(Page|Sections)$/)) {
      const pageType = staticText(call.arguments[0])
      if (pageType !== undefined) out.push({ pageType, file, brandPage: false })
    }
  }
  // The frames of the account and of the sign-in draw one of two each, by the page the customer is on.
  for (const file of ['AccountPage', 'AuthPage'].map(name => resolve(COMPONENTS, `Storefront/${name}.vue`))) {
    const [, ...pageTypes] = / :template="\w+ \? '([\w-]+)' : '([\w-]+)'"/.exec(readSource(file)) ?? []
    out.push(...pageTypes.map(pageType => ({ pageType, file, brandPage: false })))
  }
  // The checkout's frame in each design, and the order confirmation's page, draw one.
  for (const file of vueFiles(COMPONENTS)) {
    const pageType = / template="([\w-]+)"/.exec(readSource(file))?.[1]
    if (pageType) out.push({ pageType, file, brandPage: false })
  }
  for (const file of vueFiles(PAGES)) {
    const brandPage = callsIn(file, /^resolvePage$/)
      .some(({ call }) => staticText(call.arguments[0]) === 'brand-page')
    walkElements(sfcTemplate(file), (node) => {
      for (const prop of node.props) {
        if (prop.type === 6 && prop.name === 'page-type' && prop.value) {
          out.push({ pageType: prop.value.content, file, brandPage })
        }
      }
    })
  }
  return out
}

describe('static routes and the custom pages beside them', () => {
  const segments = servedSegments()
  const rendered = renderedPageTypes()

  // A canary: the walk above reading nothing would pass every case.
  it('reads the routes from disk', () => {
    expect(segments.length).toBeGreaterThanOrEqual(25)
    expect(segments).toContain('openapi')
  })

  it.each(segments)('/%s is never a custom page', (segment) => {
    expect(isCustomPageSlug(segment)).toBe(false)
  })

  it('draws both article templates in every post design', () => {
    const posts = vueFiles(COMPONENTS).filter(file => appLabel(file).endsWith('/Storefront/BlogPost.vue'))
    expect(posts.length).toBeGreaterThanOrEqual(3)
    for (const file of posts) {
      expect(rendered.filter(entry => entry.file === file).map(entry => entry.pageType).sort())
        .toEqual(['blog-post', 'blog-post-middle'])
    }
  })

  it('names every page type a static page renders, and no other', () => {
    const unknown = rendered
      .filter(({ pageType }) => !Object.hasOwn(STATIC_LAYOUT_ROUTES, pageType))
      .map(({ pageType, file }) => `${pageType} in ${appLabel(file)}`)
    expect(unknown).toEqual([])
    expect([...new Set(rendered.map(({ pageType }) => pageType))].sort())
      .toEqual(Object.keys(STATIC_LAYOUT_ROUTES).sort())
  })

  const pageTypes = Object.keys(STATIC_LAYOUT_ROUTES) as StaticLayoutPageType[]

  it.each(pageTypes.flatMap((pageType) => {
    const path = staticLayoutPath(pageType)
    return path ? [[pageType, path]] : []
  }))('%s is rendered by a page at %s', (_pageType, path) => {
    const page = path === '/' ? 'index' : path.slice(1)
    expect(
      existsSync(resolve(PAGES, `${page}.vue`)) || existsSync(resolve(PAGES, page, 'index.vue')),
    ).toBe(true)
  })

  // The template of a record's page has no address of its own: the page of
  // every record draws it, so the editor and a share link preview it on one,
  // under the route those are served at.
  it('gives the templates of a record no address, and a page that draws them', () => {
    const byRecord = Object.groupBy(pageTypes.filter(pageType => layoutRecordKind(pageType) !== undefined), pageType => layoutRecordKind(pageType)!)
    expect(byRecord).toEqual({ category: ['products-category'], product: ['product'], blogPost: ['blog-post', 'blog-post-middle'], blogCategory: ['blog-category'], blogAuthor: ['blog-author'], contentPage: ['content-page'] })
    for (const kind of ['category', 'product', 'blogPost', 'blogCategory'] as const) {
      expect(existsSync(resolve(PAGES, RECORD_ROUTES[kind][0]!.slice(1), '[id]', '[slug].vue')), kind).toBe(true)
    }
  })

  it('serves every text of the store at an address the editor knows', () => {
    const [info, ...legal] = RECORD_ROUTES.contentPage
    expect(existsSync(resolve(PAGES, info!.slice(1), '[slug].vue'))).toBe(true)
    expect(legal.map(route => existsSync(resolve(PAGES, `${route.slice(1)}.vue`)))).toEqual([true, true, true, true])
  })

  // Neither an address nor a record: the editor previews these where the
  // storefront really draws them, a message with a key no mail held and the 404
  // at an address the catch-all refuses.
  it('previews what no link can name at an address that draws it', () => {
    const outlets = pageTypes.filter(pageType => staticLayoutPath(pageType) === undefined && layoutRecordKind(pageType) === undefined)
    expect(outlets).toEqual(['message', 'cart', 'checkout', 'checkout-success', 'account', 'account-page', 'sign-in', 'sign-up', 'not-found'])
    expect(existsSync(resolve(PAGES, 'newsletter/confirm/[token].vue'))).toBe(true)
    expect(layoutOutletPreview('message')).toMatch(/^\/newsletter\/confirm\/[^/]+$/)
    expect(outlets.filter(pageType => privatePreviewPath(pageType)).map(pageType => [layoutOutletPreview(pageType), privatePreviewPath(pageType)]))
      .toEqual(['cart', 'checkout', 'checkout-success', 'account', 'account-page', 'sign-in', 'sign-up'].map(name => [`/_builder/template/${name}`, `/_builder/template/${name}`]))
    expect(isCustomPageSlug(layoutOutletPreview('not-found')!.slice(1))).toBe(false)
  })

  // The brand pages hand their page type to one shared body, so the page
  // file is the only place that says which route renders which type.
  it('gives each brand page the page type of its own route', () => {
    const mismatched = rendered
      .filter(({ file }) => file.startsWith(PAGES))
      .filter(({ pageType, file }) => staticLayoutPath(pageType as StaticLayoutPageType) !== `/${routeName(appLabel(file).slice('pages/'.length))}`)
      .map(({ pageType, file }) => `${pageType} in ${appLabel(file)}`)
    expect(mismatched).toEqual([])
  })

  // The sitemap gate drops a route whose layout the store has not
  // published only when the route answers 404 without one; a fallback
  // page dropped from the sitemap would be a live page nobody is told of.
  it('requires a layout exactly for the page types the brand-page body renders', () => {
    const wrong = Object.entries(STATIC_LAYOUT_ROUTES)
      .filter(([pageType, { requiresLayout }]) =>
        requiresLayout !== rendered.some(entry => entry.pageType === pageType && entry.brandPage))
      .map(([pageType]) => pageType)
    expect(wrong).toEqual([])
  })

  // Django's IndexNow reads `noindex` from the builder catalogue instead of
  // keeping a table of its own, so `STATIC_LAYOUT_ROUTES` and the page files'
  // `defineRouteRules({ robots: false })` must agree both ways.
  it('marks noindex exactly for the static routes whose page sets robots: false', () => {
    const pageFileFor = (path: `/${string}`): string => {
      const page = path === '/' ? 'index' : path.slice(1)
      const direct = resolve(PAGES, `${page}.vue`)
      return existsSync(direct) ? direct : resolve(PAGES, page, 'index.vue')
    }
    const pageNoindex = (file: string): boolean => {
      const script = withoutComments(sfcScript(file))
      const looseMentions = (script.match(/\b(robots|useRobotsRule)\b/g) ?? []).length
      const rules = callsIn(file, /^defineRouteRules$/)
        .map(({ call }) => propertyOf(call.arguments[0], 'robots'))
        .filter(node => node !== undefined)
      // Fail closed if a page writes `robots` in a form this check does not parse.
      expect(rules.length, appLabel(file)).toBe(looseMentions)
      for (const node of rules) {
        expect(node.type, `${appLabel(file)} robots must be a boolean literal`).toBe('BooleanLiteral')
      }
      return rules.some(node => node.value === false)
    }

    const withPath = pageTypes.filter(pageType => staticLayoutPath(pageType) !== undefined)
    const noindexInPages = withPath.filter(pageType => pageNoindex(pageFileFor(staticLayoutPath(pageType)!))).sort()
    const noindexInRoutes = withPath.filter(pageType => !staticLayoutIndexed(pageType)).sort()

    // Canary: the walk must actually find the noindex pages on disk.
    expect(noindexInPages.length).toBeGreaterThanOrEqual(4)
    expect(noindexInRoutes).toEqual(noindexInPages)
  })
})
