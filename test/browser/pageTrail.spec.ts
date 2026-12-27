import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { BuilderNode } from '../../shared/types/builder'
import { pageHasTrail } from '../../shared/utils/pageTrail'
import { STATIC_LAYOUT_PAGE_TYPES, STATIC_LAYOUT_ROUTES, layoutAccepts } from '../../shared/utils/staticLayoutRoutes'
import type { StaticLayoutPageType } from '../../shared/utils/staticLayoutRoutes'
import { isPrivatePageKey, PRIVATE_PAGES } from '../../shared/utils/privatePreview'
import { BROWSER_ACCEPT, requestAs, sendJson } from '../helpers/e2e'
import type { FakeDjangoHandler } from '../helpers/e2e'
import { accountStoreUpstream, shopperCookie } from './accountStore'
import { BLOG_PAGES } from './blogStore'
import { CHECKOUT_COOKIE } from './checkoutStore'
import { findings, node, opening, section } from './elementPages'
import { INFO_PAGES } from './infoStore'
import { LISTINGS } from './listingStore'
import { productAddress } from './productStore'
import { DESIGNS, RELEASE, SCHEMA, sendSavedPage, wordOf } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * The trail of every page the store can build, in every design: where the page
 * had it for a store that says nothing of it, nowhere for one that left it out,
 * and in its own section for one that put it there, whichever side of the
 * page's working part that is.
 */
const TEXT: BuilderNode = { type: 'rich_text@1', settings: { content: '<p>Κείμενο του καταστήματος</p>' } }
const START = 'Εδώ αρχίζει η ενότητα'
const placed = section([node('text', { content: `<p>${START}</p>` }), node('page_trail')]).section!
type Sections = Record<string, BuilderNode>
interface SavedPage { settings?: Record<string, unknown>, before?: Sections, after: Sections }
/** What each store saved, by the first word of its host, before and after the page's working part. */
const PAGES: ReadonlyMap<string, SavedPage> = new Map<string, SavedPage>([
  ['plain', { after: { text: TEXT } }],
  ['hides', { settings: { hideTrail: true }, after: { text: TEXT } }],
  ['over', { before: { placed }, after: { text: TEXT } }],
  ['under', { after: { text: TEXT, placed } }],
  // Two, which Django and the editor refuse: a document of before the rule, or written around it.
  ['twice', { before: { placed }, after: { again: section([node('page_trail')], {}, 'again').again! } }],
  ['window', { after: { hold: section([opening('modal', 'Πού είμαι', { title: 'Πού είμαι' }, [node('page_trail')]), node('text', { content: '<p>Πιο κάτω</p>' })], {}, 'hold').hold! } }],
])
/** The answer of Django for the page `key` as the store saved it around `middle`, its working part. */
const answerOf = (key: string, { settings = {}, before, after }: SavedPage, middle: Sections) => {
  const sections = { ...before, ...middle, ...after }
  return { ...RELEASE, groups: {}, page: { key, version: 1, settings, sections, order: Object.keys(sections) } }
}

/** The band inside an article has no page, and the frame of the sign-in draws its page as it is, webside's own trail included (`signInPages.spec.ts`). */
const NOT_HERE: ReadonlySet<StaticLayoutPageType> = new Set<StaticLayoutPageType>(['blog-post-middle', 'sign-in', 'sign-up'])

/** A page the store made, at its own address. */
const OWN = 'our-story'

const upstream: FakeDjangoHandler = (req, res, url) => {
  const template = url.pathname.match(/\/builder\/published\/([\w-]+)$/)?.[1] as StaticLayoutPageType | undefined
  const page = PAGES.get(wordOf(req))
  if (page && url.pathname.endsWith(`/builder/published/${OWN}`)) {
    return sendJson(res, answerOf(`page:${OWN}`, page, { title: { type: 'rich_text@1', settings: { title: 'Η ιστορία μας' } } }))
  }
  // The band inside the article holds one too, beside the page's own.
  if (page && template === 'blog-post-middle' && wordOf(req) === 'over') return sendSavedPage(res, template, { inside: placed })
  if (!page || !template || !Object.hasOwn(STATIC_LAYOUT_ROUTES, template) || template === 'blog-post-middle') return accountStoreUpstream(req, res, url)
  const route = STATIC_LAYOUT_ROUTES[template]
  sendJson(res, answerOf(`template:${template}`, page, 'anchor' in route ? { anchor: { type: `${route.anchor}@1`, settings: {} } } : {}))
}

/** An address of each page that has something to show; the band inside an article has none. */
const addressOf = (page: StaticLayoutPageType): string => {
  const route = STATIC_LAYOUT_ROUTES[page]
  if ('path' in route) return route.path
  if (isPrivatePageKey(page)) return PRIVATE_PAGES[page].address
  return { ...LISTINGS, ...BLOG_PAGES }[page as keyof typeof LISTINGS]?.address
    ?? (page === 'product' ? productAddress('plain') : Object.values(INFO_PAGES).find(({ template }) => template === page)!.address)
}

let storefront: Storefront
beforeAll(async () => {
  storefront = await startStorefront({ upstream })
})
afterAll(async () => {
  await storefront?.stop()
})

/** The trails the server's HTML has (Nuxt UI's own name for one, and ekfyseosfyteias's), each by the words of its links and where it stands. */
async function trails(design: Design, page: StaticLayoutPageType | typeof OWN, store: string) {
  const { hostname, port } = new URL(storefront.url(design, '/', store))
  // A page of the account is there for who is signed in, the checkout for who holds a cart.
  const cookie = page === 'checkout' ? CHECKOUT_COOKIE : isPrivatePageKey(page) && PRIVATE_PAGES[page].visitor === 'customer' ? await shopperCookie(storefront.url(design, '/', store)) : undefined
  const { statusCode, body } = await requestAs(new URL(page === OWN ? `/${OWN}` : addressOf(page), `http://127.0.0.1:${port}`), hostname, { ...BROWSER_ACCEPT, ...(cookie && { cookie }) })
  expect(statusCode).not.toBe(302)
  const main = body.slice(body.indexOf('<main'))
  const start = main.indexOf(START)
  return {
    statusCode,
    found: [...main.matchAll(/<nav[^>]*aria-label="(?:διαδρομή πλοήγησης|Διαδρομή)"[^>]*>(.*?)<\/nav>/gs)].map(({ 1: held, index }) => ({
      words: held!.replaceAll(/<svg.*?<\/svg>|<!--.*?-->|<[^>]+>/gs, ' ').split(/\s+/).filter(Boolean).join(' '),
      inSection: start >= 0 && index > start && !main.slice(start, index).includes('</section>'),
    })),
  }
}

describe.each(DESIGNS)('the trail in the design %s', (design) => {
  it.each(STATIC_LAYOUT_PAGE_TYPES.filter(page => !NOT_HERE.has(page)))('stands where the store of "%s" has it', async (page) => {
    const [plain, hides, over, under, twice, window] = await Promise.all(['plain', 'hides', 'over', 'under', 'twice', 'window'].map(store => trails(design, page, store)))

    const { statusCode, found } = plain!
    expect(found).toHaveLength(pageHasTrail(page, SCHEMA[design]) ? 1 : 0)
    expect(hides).toEqual({ statusCode, found: [] })
    const words = page === 'loyalty-program' ? over!.found[0]?.words : found[0]?.words
    // A page that takes only some sections takes none that could hold it, and keeps its own.
    const inItsSection = layoutAccepts(page) ? plain : { statusCode, found: found.map(() => ({ words, inSection: true })) }
    expect([over, under, twice]).toEqual([inItsSection, inItsSection, inItsSection])
    // Nobody sees it in a closed window: the page keeps its own.
    expect(window).toEqual(plain)
  })

  it('is on a page the store made only where the store put it: home, then the page by its own title', async () => {
    const own = (inSection: boolean) => ({ statusCode: 200, found: [{ words: 'Αρχική Η ιστορία μας', inSection }] })
    const none = { statusCode: 200, found: [] }

    expect(await Promise.all(['plain', 'hides', 'over', 'under', 'twice', 'window'].map(store => trails(design, OWN, store)))).toEqual([none, none, own(true), own(true), own(true), none])
  })

  it.each([320, 1280])('has no accessibility finding in its section, at %i px', async (width) => {
    const visitor = await storefront.browser.newContext({ locale: 'el-GR', viewport: { width, height: 900 }, reducedMotion: 'reduce' })
    try {
      const page = await visitor.newPage()
      await page.goto(storefront.url(design, '/contact', 'over'), { waitUntil: 'load' })
      await page.waitForFunction(() => window.useNuxtApp?.().isHydrating === false)
      expect(await page.locator('main').getByRole('navigation', { name: 'διαδρομή πλοήγησης' }).count()).toBe(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      expect(await findings(page)).toEqual([])
    }
    finally {
      await visitor.close()
    }
  })
})
