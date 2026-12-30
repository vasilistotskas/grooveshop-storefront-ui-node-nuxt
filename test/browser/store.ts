import { readFileSync, readdirSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import el from '../../app/builder/labels/el.json'
import { parseDocument } from '../../shared/builder/document'
import { parsePointer } from '../../shared/builder/pointers'
import { builderShareBody } from '../../app/utils/builderShare'
import { layoutRecordKind } from '../../shared/utils/staticLayoutRoutes'
import type { BlockDefinition, BuilderDocument, BuilderNode } from '../../shared/types/builder'
import { makeAllAuthConfig } from '../fixtures/allauth'
import { makeBlogCategory, makeBlogCategoryDetail, makeBlogPost } from '../fixtures/blog'
import { makeCart } from '../fixtures/cart'
import { makeCartQuote } from '../fixtures/checkoutQuote'
import { makeContentPage } from '../fixtures/contentPage'
import { makeCountry } from '../fixtures/country'
import { makeTier } from '../fixtures/loyalty'
import { makeResolvedAsset } from '../fixtures/media'
import { makePayWay } from '../fixtures/payWay'
import { makePricePerUnit, makeProductCard } from '../fixtures/product'
import { makeCategory } from '../fixtures/productFilters'
import { makePromotion } from '../fixtures/promotion'
import { makePublicValues } from '../fixtures/publicValues'
import { acsHomeDeliveryOption } from '../fixtures/shippingOptions'
import { makeShippingPolicyRow } from '../fixtures/shippingPolicy'
import { storeWithFeatures } from '../fixtures/tenantConfig'
import { sendJson } from '../helpers/e2e'
import { filledSections } from '../helpers/filledNode'
import { realBlocks } from '../helpers/realBlocks'

/**
 * The store the browser project draws: one per design, with every feature on
 * and something to show in every list, whose pages are the sections of the
 * design's catalogue, one section a page.
 */
export const DESIGNS = ['default', 'webside', 'ekfyseosfyteias'] as const
export type Design = (typeof DESIGNS)[number]

/** Any schema without a design of its own is drawn by the default one. */
export const SCHEMA: Record<Design, string> = { default: 'test', webside: 'webside', ekfyseosfyteias: 'ekfyseosfyteias' }

/** A store's key for web push, as Django writes one: base64url without padding. */
export const VAPID_PUBLIC_KEY = 'BAEC-_8'

/** Chromium takes every `*.localhost` name to the loopback address (RFC 6761). */
export const hostOf = (design: Design) => `${design}.localhost`
/** The design of the store at `host`, its own or one under it (`saved.default.localhost`, another store of that design). */
export const designOf = (host: string) => DESIGNS.find(design => `.${host.split(':')[0]}`.endsWith(`.${hostOf(design)}`))

/** The first word of a store's host under a design (`saved.default.localhost`), which says what the store saved; `never` for the design's own. */
export const wordOf = (req: IncomingMessage) => {
  const host = String(req.headers['x-forwarded-host'])
  return designOf(host) && host.split('.').length > 2 ? host.split('.')[0]! : 'never'
}

/** Answers the read of a template with the sections a store saved in it, or with the status of a read without them. */
export function sendSavedPage(res: ServerResponse, template: string, saved: Record<string, BuilderNode> | number): void {
  if (typeof saved === 'number') {
    return sendJson(res, { detail: 'No page.', ...(saved === 404 && { code: 'page_not_published' }) }, saved)
  }
  sendJson(res, { ...RELEASE, groups: {}, page: { key: `template:${template}`, version: 1, settings: {}, sections: saved, order: Object.keys(saved) } })
}

const blocks: ReadonlyMap<string, BlockDefinition> = new Map(realBlocks.map(block => [block.type, block]))

const presetText = (type: string, preset: string) =>
  (el.presets as Record<string, Record<string, Record<string, string>> | undefined>)[type]?.[preset]

/** The sections a page can hold; the menus (`groups`) are the chrome's, and what shows what its page loads is drawn there (`productStore.ts`, `listingStore.ts`, `blogStore.ts`). */
export const PAGE_SECTIONS: readonly BlockDefinition[] = realBlocks
  .filter(block => block.kinds.includes('section') && !block.groups && !block.deprecated && !block.templates?.some(layoutRecordKind) && !block.anchorOf?.some(page => builderShareBody(page).key !== 'template-page'))

const LINK = { route: '/products' }
/** Where the moving trust badges lead: someone else's page, which the store has nothing to answer for. */
export const BADGE_LINK = 'https://carrier.example/tracking'
const PICTURE_ID = 1

/** What a merchant adds to a block besides its texts (`filledTexts`), for it to show all it can. */
const FILL: Record<string, Record<string, unknown>> = {
  alert: { title: 'Μια ειδοποίηση για τους πελάτες' },
  avatar: { src: PICTURE_ID },
  chart_point: { values: { v1: 10 } },
  color_mode_avatar: { light: PICTURE_ID, dark: PICTURE_ID },
  color_mode_image: { light: PICTURE_ID, dark: PICTURE_ID },
  empty: { icon: 'i-lucide-shield-check' },
  button: { to: LINK },
  gallery_image: { image: PICTURE_ID },
  hero_showcase: { product: 1 },
  hero_slide: { product: 1 },
  image: { image: PICTURE_ID },
  link: { to: LINK },
  page_grid: { columns: 3 },
  page_logo: { src: PICTURE_ID },
  partner: { href: LINK },
  rich_text: {
    content: '<h2>Υλικά</h2><p>Κείμενο με <strong>έμφαση</strong> και <a href="/products">σύνδεσμο</a>.</p><ul><li>Πρώτο</li><li>Δεύτερο</li></ul><blockquote><p>Παράθεμα</p></blockquote>',
  },
  text: { content: '<h3>Υλικά</h3><p>Κείμενο με <strong>έμφαση</strong> και <a href="/products">σύνδεσμο</a>.</p>' },
  user: { to: LINK, avatar: { src: PICTURE_ID } },
  progress: { modelValue: 60 },
  progress_group_item: { value: 50 },
  testimonial: { avatarImage: PICTURE_ID, rating: 5 },
}

/** A card of a features grid with all it can hold. */
const CARD = { icon: 'i-lucide-shield-check', image: PICTURE_ID, to: LINK }

/**
 * Sections in a look or a layout of their own, which the section's page as the
 * library adds it does not show: a page each, by name. `parts` is what its
 * blocks have on that page alone; the blocks of a type in `bare` are left as
 * they are added, without words, links or records.
 */
export const DRESSED: Record<string, { type: string, settings: Record<string, unknown>, parts?: Record<string, Record<string, unknown>>, bare?: readonly string[] }> = {
  // Slides that are pictures alone, which a design may draw its own way.
  hero_carousel_pictures: { type: 'hero_carousel', settings: {}, bare: ['hero_slide', 'button'] },
  hero_showcase_bold: { type: 'hero_showcase', settings: { look: 'bold' } },
  // Every element on the grounds a free section can stand on.
  free_section_ink: { type: 'free_section', settings: { surface: 'ink', align: 'center', width: 'medium' }, parts: { avatar: { src: undefined, text: 'ΑΒ' } } },
  free_section_muted: { type: 'free_section', settings: { surface: 'muted' }, parts: { avatar: { src: undefined, text: 'ΑΒ' } } },
  features_grid_tiles: { type: 'features_grid', settings: { decor: 'gradient_tiles' }, parts: { feature_item: { icon: 'i-lucide-shield-check' } } },
  features_grid_marked: { type: 'features_grid', settings: { marker: 'letter', phoneLayout: 'row', surface: 'primary' } },
  features_grid_magazine: { type: 'features_grid', settings: { look: 'magazine', marker: 'letter', phoneLayout: 'row', surface: 'muted' } },
  features_grid_magazine_primary: { type: 'features_grid', settings: { look: 'magazine', marker: 'number', surface: 'primary' } },
  // Cards that are links, with a picture and elements of their own beside the link.
  features_grid_cards: { type: 'features_grid', settings: {}, parts: { feature_item: CARD } },
  features_grid_cards_framed: { type: 'features_grid', settings: { decor: 'framed', phoneLayout: 'row' }, parts: { feature_item: CARD } },
  features_grid_cards_uneven: { type: 'features_grid', settings: { layout: 'uneven', decor: 'gradient_tiles', surface: 'muted' }, parts: { feature_item: CARD } },
  features_grid_cards_magazine: { type: 'features_grid', settings: { look: 'magazine', surface: 'primary', phoneLayout: 'row' }, parts: { feature_item: CARD } },
  features_grid_cards_magazine_uneven: { type: 'features_grid', settings: { look: 'magazine', layout: 'uneven', marker: 'number' }, parts: { feature_item: CARD } },
  rich_text_narrow: { type: 'rich_text', settings: { width: 'narrow' } },
  media_text_below: { type: 'media_text', settings: { imageBelow: true }, parts: { bullet: { icon: 'i-lucide-shield-check' } } },
  media_text_whole: { type: 'media_text', settings: { imagePosition: 'right', imageFit: 'whole', surface: 'soft' } },
  media_text_magazine_below: { type: 'media_text', settings: { look: 'magazine', imageBelow: true, imageFit: 'whole' }, parts: { bullet: { icon: 'i-lucide-shield-check' } } },
  media_text_magazine: { type: 'media_text', settings: { look: 'magazine', surface: 'soft' } },
  media_text_soft: { type: 'media_text', settings: { surface: 'soft' } },
  trust_badges_moving: { type: 'trust_badges', settings: { marquee: true }, parts: { trust_badge: { href: { href: BADGE_LINK } } } },
  story_timeline_ink: { type: 'story_timeline', settings: { surface: 'ink' } },
  story_timeline_magazine: { type: 'story_timeline', settings: { look: 'magazine', surface: 'ink' } },
  image_gallery_magazine: { type: 'image_gallery', settings: { look: 'magazine', surface: 'soft' } },
  // A button that acts on the page instead of leading somewhere: product 2 is in stock, product 1 is sold out.
  cta_banner_cart: { type: 'cta_banner', settings: {}, parts: { button: { to: undefined, action: { kind: 'addToCart', product: 2 } } } },
  cta_banner_sold_out: { type: 'cta_banner', settings: {}, parts: { button: { to: undefined, action: { kind: 'addToCart', product: 1 } } } },
  cta_banner_favourites: { type: 'cta_banner', settings: {}, parts: { button: { to: undefined, action: { kind: 'addToFavourites', product: 2 } } } },
  cta_banner_code: { type: 'cta_banner', settings: {}, parts: { button: { to: undefined, action: { kind: 'copyCode', promotion: 1 } } } },
  cta_banner_magazine: { type: 'cta_banner', settings: { look: 'magazine', surface: 'muted' } },
  hero_banner_split: { type: 'hero_banner', settings: { layout: 'split', imagePosition: 'left' } },
  hero_banner_ring: { type: 'hero_banner', settings: { layout: 'ring', decor: 'orbs', backdropLetter: 'φ' } },
  hero_banner_card: { type: 'hero_banner', settings: { layout: 'card' } },
  hero_banner_type: { type: 'hero_banner', settings: { layout: 'type' } },
  blog_posts_grid_magazine: { type: 'blog_posts_grid', settings: { look: 'magazine', surface: 'muted' } },
  blog_posts_list_magazine: { type: 'blog_posts_list', settings: { look: 'magazine', loadMore: true } },
}

/** Every text a block has and its preset leaves empty (or `every` one), filled in with `words`; not the initials of the picture an element can stand beside its words (a button's `avatar`). */
function filledTexts(definition: BlockDefinition, node: BuilderNode, words: () => string, every: boolean): Record<string, unknown> {
  const settings = structuredClone(node.settings)
  for (const pointer of definition.translatable) {
    if (pointer.startsWith('/avatar/')) continue
    const segments = parsePointer(pointer)
    const last = segments.pop()!
    let holder = settings
    for (const segment of segments) holder = (holder[segment] ??= {}) as Record<string, unknown>
    if (every || !holder[last]) holder[last] = words()
  }
  return settings
}

/**
 * A document of one filled section, or of as many as it takes to hold one of every element, held to the rules the server reads it by:
 * a node the server would leave out fails here, naming why, instead of
 * leaving a page without what the test means to draw. Its section is called `id`,
 * and `word`, if given, stands in every text, the ones a preset brings too.
 */
export function documentOf(type: string, kind: 'page' | 'group', { settings: chosen = {}, parts = {}, bare = [], word }: Partial<(typeof DRESSED)[string]> & { word?: string } = {}, id = 'section'): BuilderDocument {
  // Numbered, as a store's words differ: a list keyed by its labels must not get one twice. Ten letters at most, which is all the initials of a picture take.
  let texts = 0
  const words = () => word ? `${word}${++texts}` : ++texts < 100 ? `Κείμενο ${texts}` : `Κείμ. ${texts}`
  const sections = filledSections(blocks.get(type)!, id, {
    blocks,
    presetText,
    settings: (definition, node) => bare.includes(definition.type)
      ? node.settings
      : { ...filledTexts(definition, node, words, word !== undefined), ...FILL[definition.type], ...parts[definition.type], ...(definition.type === type && chosen) },
  })
  const document = { sections, order: Object.keys(sections) }
  parseDocument(document, kind, blocks, {
    featureOn: () => true,
    onSkip: ({ path, reason, detail }) => {
      throw new Error(`${type} is not drawn whole: ${path} ${reason} ${detail ?? ''}`)
    },
  })
  return document
}

/** A word no line of a phone takes, short enough for a label. */
export const LONG_WORD = 'Ηλεκτροεγκεφαλογραφηματοποιημένων'
const LONG_ADDRESS = `https://example.com/${'a-page-with-a-long-name-'.repeat(2)}${'x'.repeat(100)}`
/** A text wider than any phone: a table of many columns, a heading and a word no line takes, and a link written as its address. */
export const WIDE = `<table><tbody><tr>${'<td>Χαρακτηριστικά</td>'.repeat(12)}</tr></tbody></table><h2>${LONG_WORD}</h2><p>${LONG_WORD.repeat(4)}</p><p><a href="${LONG_ADDRESS}">${LONG_ADDRESS}</a></p>`

/** The address of the page that holds one section, by its type or its name in `DRESSED`, and the page of the chrome alone. */
export const sectionPath = (type: string) => `/section-${type.replaceAll('_', '-')}`
export const CHROME_PATH = '/chrome'

/** The designs a new page can start from (`builderPageDesigns`), by name: each is drawn as a store publishes it untouched. */
const STARTS = new URL('../../app/builder/pages/', import.meta.url)
export const starts: ReadonlyMap<string, BuilderDocument> = new Map(readdirSync(STARTS).map(file =>
  [file.replace('.json', ''), (JSON.parse(readFileSync(new URL(file, STARTS), 'utf8')) as { document: BuilderDocument }).document]))
export const startPath = (name: string) => `/start-${name}`

/** The ways a section fails while the server draws it. */
export const FAILURES = ['setup', 'await', 'render'] as const
/** A page of three sections, whose middle one fails that way on a server that preloads `faultySection.mjs`. */
export const failurePath = (failure: string) => `/failing-${failure}`
const failureDocument = (failure: string): BuilderDocument => ({
  sections: {
    before: { type: 'rich_text@1', settings: { content: '<p>Πριν</p>' } },
    failing: { type: `hero_banner@${blocks.get('hero_banner')!.version}`, settings: { heading: failure } },
    after: { type: 'rich_text@1', settings: { content: '<p>Μετά</p>' } },
  },
  order: ['before', 'failing', 'after'],
})

const ids = (n: number) => Array.from({ length: n }, (_, index) => index + 1)
const page = <T>(results: T[]) => ({ count: results.length, links: { next: null, previous: null }, totalPages: 1, pageSize: 100, pageTotalResults: results.length, page: 1, results })

const PICTURE = { mainImagePath: 'media/store/uploads/picture.jpg', mainImageWidth: 1200, mainImageHeight: 900 }

/** A card of each kind in turn: sold out, plain, on offer with reviews. */
const product = (id: number) => makeProductCard({
  id,
  ...PICTURE,
  potentialPoints: 24,
  ...(id % 3 === 1 && { stock: 0 }),
  ...(id % 3 === 0 && { discountPercent: 20, priorPrice: 62, announcedDiscountPercent: 20, reviewAverage: 9, reviewCount: 12 }),
  // Two of three say what a unit costs; the plain one is a mug, which has none.
  ...(id % 3 === 1 && { pricePerUnit: makePricePerUnit(62, { quantity: 24, unit: 'piece' }) }),
  ...(id % 3 === 0 && { pricePerUnit: makePricePerUnit(52, { priorPrice: 62 }) }),
})
const categories = () => ids(4).map(id => makeCategory({ id, mainImagePath: PICTURE.mainImagePath }))

const HOURS = { opens: '09:00', closes: '21:00' }

const COUNTRY = makeCountry({ hasRegions: false })

/** The menus of the store, one filled section each, and no theme of its own: every design is drawn in its default colours. */
export const RELEASE = { release: 1, locale: 'el', embeddedVideos: [], theme: null }
const menus = () => Object.fromEntries(['header', 'mobile', 'footer'].map(group =>
  [group, { key: `group:${group}`, version: 1, ...documentOf(`${group}_menu`, 'group') }]))

/** What Django answers each read of a visitor's page with, by path. */
const ANSWERS: Record<string, (query: URLSearchParams) => unknown> = {
  '/_allauth/app/v1/config': () => makeAllAuthConfig(),
  '/cart': () => makeCart({ items: [{ product: { pricePerUnit: makePricePerUnit(62) } }] }),
  '/cart/coupons': () => [],
  '/cart/quote': () => makeCartQuote(),
  '/content-page/cookies': () => makeContentPage({ slug: 'cookies' }),
  '/content-page/privacy': () => makeContentPage({ slug: 'privacy' }),
  '/content-page/terms': () => makeContentPage({ slug: 'terms' }),
  // The list without its pages, for a reader that asks for it so.
  '/country': query => query.get('pagination') === 'false' ? [COUNTRY] : page([COUNTRY]),
  '/region': () => page([]),
  '/shipping/cart': () => ({ estimate: null }),
  '/shipping/options': () => [acsHomeDeliveryOption()],
  '/blog/category': () => page(ids(4).map(id => makeBlogCategory({ id, ...PICTURE, postCount: id }))),
  // The last of that list, which the blog's own pages (`blogStore.ts`) do not have: an open menu asks for what it leads to.
  '/blog/category/4': () => makeBlogCategoryDetail({ id: 4, ...PICTURE, postCount: 4 }),
  '/blog/category/4/posts': () => page([]),
  '/blog/tag': () => page([]),
  '/blog/post': () => page(ids(4).map(id => makeBlogPost({ id, ...PICTURE, viewCount: 12, likesCount: 3, commentsCount: 2 }))),
  '/builder/media/resolve': query => ({ results: query.get('ids')!.split(',').map(id => makeResolvedAsset({ id: Number(id) })) }),
  '/builder/published': () => ({ ...RELEASE, groups: menus(), pages: [] }),
  '/content-page': () => page([]),
  '/loyalty/tiers': () => ids(3).map(id => makeTier({ id, requiredLevel: id * 2 - 1 })),
  '/pay_way': () => page([makePayWay()]),
  '/product': query => page((query.get('id_In')?.split(',').map(Number) ?? ids(6)).map(product)),
  '/product/category': () => page(categories()),
  '/product/category/all': () => categories(),
  '/promotion': () => ids(3).map(id => makePromotion({ id, endsAt: '2099-12-31T00:00:00Z' })),
  '/settings/public': () => ({
    settings: {},
    announcementBar: null,
    authPanel: null,
    fundingBanner: { enabled: false },
    storeOffices: [],
    businessHours: { timezone: 'Europe/Athens', schedule: { mon: HOURS, tue: HOURS, wed: HOURS, thu: HOURS, fri: HOURS, sat: HOURS, sun: null } },
    contactAttachmentsTypes: [],
    values: makePublicValues({ returnWindowDays: 30, storeGeoLat: 40.52, storeGeoLng: 22.2, contactEmail: 'store@example.com' }),
    withdrawalPeriodDays: 14,
    withdrawalTakesGiftCards: false,
  }),
  '/shipping/free-shipping-info': () => ({ providers: [], minThreshold: 50, maxThreshold: 50, currency: 'EUR', countryCode: 'GR' }),
  '/shipping/policy': () => [makeShippingPolicyRow({ freeShippingThreshold: 50, deliveryDaysMin: 1, deliveryDaysMax: 3 })],
  '/user/subscription/newsletter': () => ({ available: true, name: 'Νέα του καταστήματος' }),
  '/tenant/legal-identity': () => ({
    name: 'Κατάστημα ΙΚΕ',
    distinctiveTitle: 'Κατάστημα',
    legalForm: 'ΙΚΕ',
    vatId: 'EL801234567',
    taxOffice: 'Βέροιας',
    registrationNumber: '123456789000',
    businessActivity: 'Λιανικό εμπόριο',
    addressLine1: 'Τσιμισκή 100',
    addressLine2: '',
    city: 'Θεσσαλονίκη',
    postalCode: '54622',
    country: 'GR',
    phone: '2310000000',
    email: 'store@example.com',
    inLiquidation: false,
    missingFields: [],
    isComplete: true,
  }),
  '/redirects': () => ({}),
  '/texts/overrides': () => ({}),
}

/** The store a host of a design resolves to. */
export function storeAt(host: string, design: Design) {
  return {
    ...storeWithFeatures([], host),
    schemaName: SCHEMA[design],
    storeName: 'Κατάστημα',
    availableLocales: ['el', 'en'],
    // Without a host of its own, a store's pictures come from the platform's (`NUXT_PUBLIC_MEDIA_STREAM_PATH`).
    assetsDomain: '',
    // The stores under `push.` offer notices on a customer's device (`webPush.spec.ts`); the others have no key.
    ...(host.startsWith('push.') && { vapidPublicKey: VAPID_PUBLIC_KEY }),
    loyaltyEnabled: true,
    blogEnabled: true,
    promotionsEnabled: true,
    giftCardsEnabled: true,
    b2bEnabled: true,
    socialsFacebook: 'https://www.facebook.com/store',
    socialsInstagram: 'https://www.instagram.com/store',
  }
}

/** What went wrong in answering a page: one drawn on it is not the page a store has. */
export const faults = new Set<string>()

/** The fake Django behind the three stores, and the pictures they show. */
export function browserStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  try {
    answerAs(req, res, url)
  }
  catch (error) {
    faults.add(`fake Django: ${url.pathname}: ${error instanceof Error ? error.message : error}`)
    sendJson(res, { detail: 'Internal server error.' }, 500)
  }
}

function answerAs(req: IncomingMessage, res: ServerResponse, url: URL): void {
  if (url.pathname.startsWith('/media/')) {
    res.setHeader('Content-Type', 'image/svg+xml')
    res.end('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="100%" height="100%" fill="#888"/></svg>')
    return
  }

  const path = url.pathname.replace('/api/v1', '')
  const host = url.searchParams.get('domain') ?? String(req.headers['x-forwarded-host'])
  const design = designOf(host)
  if (path === '/tenant/resolve') {
    return design ? sendJson(res, storeAt(host, design)) : sendJson(res, { detail: 'Not found.' }, 404)
  }

  const slug = path.match(/^\/builder\/published\/(.+)$/)?.[1]
  if (slug) {
    const name = [...blocks.keys(), ...Object.keys(DRESSED)].find(name => sectionPath(name) === `/${slug}`)
    const failure = slug.match(/^failing-(\w+)$/)?.[1]
    const start = [...starts].find(([name]) => startPath(name) === `/${slug}`)?.[1]
    if (!name && !failure && !start && `/${slug}` !== CHROME_PATH) return sendJson(res, { detail: 'Not found.', code: 'page_not_published' }, 404)
    const document = name ? documentOf(DRESSED[name]?.type ?? name, 'page', DRESSED[name]) : failure ? failureDocument(failure) : start ?? { sections: {}, order: [] }
    return sendJson(res, { ...RELEASE, groups: {}, page: { key: `page:${slug}`, version: 1, settings: {}, ...document } })
  }

  const answer = ANSWERS[path]
  if (!answer) {
    faults.add(`fake Django: no answer for ${req.method} ${path}`)
    return sendJson(res, { detail: 'Not found.' }, 404)
  }
  sendJson(res, answer(url.searchParams))
}
