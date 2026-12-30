import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, ref } from 'vue'
import { UApp } from '#components'
import { nodeAt, textAt } from '~/builder/canvas/marks'
import Renderer from '~/components/PageSection/Renderer.vue'
import { sectionProps } from '~~/shared/builder/props'
import { makeBlogCategory, makeBlogPost } from '~~/test/fixtures/blog'
import { makeLoyaltySettings, makeTier } from '~~/test/fixtures/loyalty'
import { makeResolvedAsset } from '~~/test/fixtures/media'
import { makeProductCard, makeProductCategory } from '~~/test/fixtures/product'
import { makePromotion } from '~~/test/fixtures/promotion'
import { filledSections, nodeType } from '~~/test/helpers/filledNode'
import { createLoyaltySettingsMock } from '~~/test/helpers/loyaltySettings'
import { setTenant, setTenantFeatures, setTenantPreferences } from '~~/test/helpers/tenant'
import type { BuilderNode, SettingsPointer } from '~~/shared/types/builder'

/**
 * Every text a store can translate is typed over where it is drawn, or named
 * below with why not. The sections of a home page are drawn on the canvas in
 * every design and look, each text its own words: wherever one shows, it shows
 * inside its own mark, read as the canvas reads it (`app/builder/canvas/marks.ts`).
 * Each case answers for its own texts: one that another case draws too is
 * wanted here all the same. A new setting, block or look that forgets the mark
 * fails here.
 */

/** Every section block type with translatable settings or children. */
const SECTIONS = [
  'hero_carousel', 'trust_badges', 'product_categories', 'products_grid', 'offers_preview', 'featured_products', 'loyalty_hero',
  'stats_strip', 'blog_posts_grid', 'testimonials', 'faq',
  'hero_showcase', 'store_assurances', 'blog_categories', 'newsletter_signup', 'recently_viewed',
  'hero_banner', 'partner_strip', 'features_grid', 'media_text', 'pull_quote', 'story_timeline', 'contact_panel',
  'blog_posts_carousel', 'blog_posts_list', 'business_hours', 'cta_banner', 'free_section',
  'image_gallery', 'location_map', 'products_slider', 'rich_text', 'search_bar',
]

/** The texts that are not typed over where they are drawn, and why: each stays in the settings. `trigger` is the button of an element that opens (`Element/Opener`). */
const UNMARKED: Readonly<Record<string, string>> = {
  'alert /avatar/alt': 'a picture\'s description',
  'avatar /alt': 'a picture\'s description',
  'badge /avatar/alt': 'a picture\'s description',
  'button /avatar/alt': 'a picture\'s description',
  'carousel /label': 'the name of the carousel for a screen reader',
  'chart /ariaDescription': 'a description of the chart for a screen reader',
  'chart /xLabel': 'drawn by the chart itself, in its picture',
  'chart /yLabel': 'drawn by the chart itself, in its picture',
  'chat_message /avatar/alt': 'a picture\'s description',
  'color_mode_avatar /alt': 'a picture\'s description',
  'color_mode_avatar /text': 'shown only where the picture could not load',
  'dropdown_menu_item /avatar/alt': 'a picture\'s description',
  'empty /avatar/alt': 'a picture\'s description',
  'form /thanks': 'shown once the form is sent, which the canvas never does',
  'input /placeholder': 'the hint of a field',
  'media_text /emphasis': 'which words of the body are strong: they are drawn in it',
  'newsletter_signup /placeholder': 'the hint of a field',
  'page_logo /alt': 'a picture\'s description',
  'partner_strip /title': 'the name of the strip for a screen reader',
  'rich_text /content': 'rich text (it has its editor)',
  'search /placeholder': 'the hint of a field',
  'select /placeholder': 'the hint of a field',
  'select_item /label': 'the first press picks the answer and closes the list',
  'separator /avatar/alt': 'a picture\'s description',
  'tabs_item /avatar/alt': 'a picture\'s description',
  'text /content': 'rich text (it has its editor)',
  'textarea /placeholder': 'the hint of a field',
  'timeline_item /avatar/alt': 'a picture\'s description',
  'trigger /avatar/alt': 'a picture\'s description',
  'trigger /avatar/text': 'a press on it opens what it holds',
  'trigger /label': 'a press on it opens what it holds',
  'tree /label': 'the name of the tree for a screen reader',
  'user /avatar/alt': 'a picture\'s description',
}

/** The elements with texts, in themselves or in their items, each drawn alone in a free section. */
const ELEMENT_CASES: readonly { type: string, opens?: boolean, headings?: boolean, looks?: readonly Record<string, unknown>[], imageError?: boolean }[] = [
  { type: 'accordion' },
  { type: 'alert' },
  { type: 'avatar' },
  { type: 'badge' },
  { type: 'card' },
  { type: 'carousel' },
  { type: 'chart' },
  { type: 'chat_message' },
  { type: 'chat_shimmer' },
  { type: 'chip' },
  { type: 'color_mode_avatar', imageError: true },
  { type: 'dropdown_menu', opens: true },
  { type: 'empty' },
  { type: 'form' },
  { type: 'kbd' },
  { type: 'link' },
  { type: 'modal', opens: true },
  { type: 'page_contents', headings: true },
  { type: 'page_feature' },
  { type: 'page_logos' },
  { type: 'page_section' },
  { type: 'pricing_plans' },
  { type: 'progress' },
  { type: 'progress_group' },
  { type: 'separator', looks: [{}, { label: undefined }] },
  { type: 'slideover', opens: true },
  { type: 'stepper' },
  { type: 'table' },
  { type: 'tabs' },
  { type: 'text' },
  { type: 'timeline' },
  { type: 'tree' },
  { type: 'user' },
]

const { surface } = vi.hoisted(() => ({ surface: vi.fn<() => BuilderSurface | null>(() => 'canvas') }))
mockNuxtImport('useBuilderSurface', () => surface)
// happy-dom lays nothing out: the button of a phone menu has the room a phone gives it.
mockNuxtImport('useElementSize', () => () => ({ width: ref(44), height: ref(44), stop: () => {} }))
const device = vi.hoisted(() => ({ phone: false }))
mockNuxtImport('useDevice', () => () => ({ isMobileOrTablet: ref(device.phone), isMobile: ref(device.phone), isDesktop: ref(!device.phone) }))
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)
mockNuxtImport('useStoreAssurances', () => () => Promise.resolve({ rows: ref([{ kind: 'returns', icon: 'i-lucide-undo-2', title: 'Επιστροφή' }]) }))
mockNuxtImport('useBusinessHours', () => () => ({ hasData: ref(true), schedule: ref({ mon: { opens: '09:00', closes: '17:00' } }), today: ref('mon'), isOpen: ref(true) }))
const visited = { items: ref([{ id: 1, name: 'Κούπα', slug: 'mug', finalPrice: 9 }]) }
mockNuxtImport('useRecentlyViewed', () => () => ({ items: visited.items, itemsExcluding: () => visited.items, clear: () => {} }))
const loyalty = createLoyaltySettingsMock(makeLoyaltySettings())
mockNuxtImport('useLoyaltySettings', () => () => loyalty.use)
mockNuxtImport('useCategoryMenu', () => () => ({ categories: ref([{ id: 1, slug: 'mugs', label: 'Κούπες', to: '/products/category/1/mugs', imagePath: '', imageAlt: '', productCount: 3, children: [] }]), hasCategories: ref(true) }))
mockNuxtImport('useBlogCategoryMenu', () => () => ({ blogCategories: ref([{ id: 1, label: 'Νέα', to: '/blog/category/1/news', icon: '', imagePath: '', postCount: 2 }]), hasBlogCategories: ref(true) }))
const session = vi.hoisted(() => ({ loggedIn: false }))
mockNuxtImport('useSessionAfterHydration', () => () => ({ loggedIn: ref(session.loggedIn), user: ref(null) }))

const read = <T>(items: T[], descriptor: Record<string, unknown> = { mode: 'filter', ordering: 'newest', limit: 8 }) => ({ status: 'ok', items, total: items.length, descriptor })
const picture = { status: 'ok', value: makeResolvedAsset() }

/** What a merchant sets for a section to show anything, and what the page route reads for it. */
const FILL: Record<string, Record<string, unknown>> = {
  button: { to: '/products' },
  link: { to: '/products' },
  dropdown_menu_item: { to: '/products' },
  image: { image: picture },
  products_grid: { products: read([makeProductCard()]), categoryTile: read([makeProductCategory()], { limit: 5 }) },
  featured_products: { products: read([makeProductCard()]) },
  product_categories: { categories: read([makeProductCategory()], { limit: 5 }) },
  offers_preview: { offers: read([makePromotion()], { limit: 3 }) },
  blog_posts: { posts: read([makeBlogPost()]) },
  blog_posts_grid: { posts: read([makeBlogPost()]) },
  blog_posts_carousel: { posts: read([makeBlogPost()]) },
  blog_posts_list: { posts: read([makeBlogPost()]) },
  products_slider: { products: read([makeProductCard()]) },
  blog_categories: { categories: read([makeBlogCategory()], { limit: 5 }) },
  hero_slide: { image: picture },
  gallery_image: { image: picture },
  page_logo: { src: picture },
  color_mode_avatar: { light: picture, dark: picture },
  chart_point: { values: { v1: 3 } },
  progress: { modelValue: 60 },
  progress_group_item: { value: 60 },
}

/** A look for a section or element, with optional overrides for its static parts by slot name. */
type Look = Record<string, unknown> & { parts?: Record<string, Record<string, unknown>> }

/** The looks and layouts that draw a section's texts another way. */
const LOOKS: Record<string, readonly Look[]> = {
  hero_showcase: [{ look: 'bold' }],
  hero_banner: [{ layout: 'split' }, { layout: 'ring' }, { layout: 'card' }, { layout: 'type' }],
  products_grid: [{ look: 'bold' }],
  blog_posts_grid: [{ look: 'bold' }, { look: 'magazine' }, { layout: 'feature' }],
  blog_posts_list: [{ look: 'magazine' }],
  blog_categories: [{ layout: 'tiles' }, { layout: 'tiles', look: 'bold' }],
  // Its link to the contact page stands where the line under the heading would: as a button once it has an avatar, and as a bare link with none.
  faq: [{ subheading: undefined }, { subheading: undefined, parts: { contactButton: { avatar: undefined } } }, { multiple: true }],
  store_assurances: [{ layout: 'card' }],
  newsletter_signup: [{ look: 'bold' }],
  features_grid: [{ look: 'magazine' }, { layout: 'uneven' }],
  media_text: [{ look: 'magazine' }, { imageBelow: true }],
  story_timeline: [{ look: 'magazine' }],
  cta_banner: [{ look: 'magazine' }],
  image_gallery: [{ look: 'magazine' }],
  trust_badges: [{ marquee: true }],
}
/** The texts that show in no look of a section or an element, by its type: the settings of a form's button have no avatar. */
const NOT_DRAWN: Readonly<Record<string, readonly string[]>> = {
  form: ['button /avatar/text (el-submitButton)'],
}
/** What shows the panel of one of its items at a time: the item that is picked opens. */
const OPENS_THE_PICKED = ['faq', 'accordion', 'stepper', 'tabs']
/** What to pick to see all a node holds: each of its items, where it shows one at a time. */
const picksOf = (type: string, node: BuilderNode): (string | null)[] => OPENS_THE_PICKED.includes(type) ? [null, ...node.blockOrder!] : [null]
const DESIGNS = { default: 'test', webside: 'webside', ekfyseosfyteias: 'ekfyseosfyteias' } as const

const wordsOf = (id: string, pointer: SettingsPointer) => `«${id}${pointer}»`

/** The node with a text of its own in every setting a language can have, its static parts too; `given` leaves the parts' empty. */
function worded(node: BuilderNode, id: string): BuilderNode {
  const definition = builderEditorBlocks.get(nodeType(node))!
  const settings = structuredClone(node.settings) as Record<string, unknown>
  for (const pointer of definition.translatable) {
    const keys = pointer.slice(1).split('/')
    const holder = keys.slice(0, -1).reduce((at, key) => (at[key] ??= {}) as Record<string, unknown>, settings)
    holder[keys.at(-1)!] = wordsOf(id, pointer)
  }
  return { ...node, settings, ...(node.blocks && { blocks: Object.fromEntries(Object.entries(node.blocks).map(([childId, child]) => [childId, worded(child, childId)])) }) }
}

interface Text { id: string, type: string, pointer: SettingsPointer }
const keyOf = ({ type, pointer }: Pick<Text, 'type' | 'pointer'>) => `${type} ${pointer}`

/** The texts of a node and its children. */
function textsOf(node: BuilderNode, id: string): Text[] {
  const type = nodeType(node)
  return [
    ...builderEditorBlocks.get(type)!.translatable.map(pointer => ({ id, type: id.endsWith('-trigger') ? 'trigger' : type, pointer }))
      // A separator shows its words, or its avatar when it has none.
      .filter(text => keyOf(text) !== 'separator /avatar/text' || !node.settings.label),
    ...Object.entries(node.blocks ?? {}).flatMap(([childId, child]) => textsOf(child, childId)),
  ]
}

/** In a panel that is closed (`hidden`, whichever way). */
const closed = (element: Element) => element.closest('[hidden]') !== null
const unheard = (element: Element) => element.closest('[aria-hidden="true"]') !== null
/**
 * Where each text shows, and whether a press there types that text over. What
 * is hidden from a screen reader (a copy in a moving row) and what is only said
 * to one shows nothing.
 */
const placesOf = (texts: readonly Text[]) => texts.flatMap(text =>
  [...document.body.querySelectorAll('*')]
    .filter(element => !['SCRIPT', 'STYLE'].includes(element.tagName) && !unheard(element) && !closed(element) && !element.closest('.sr-only')
      && [...element.childNodes].some(child => child instanceof globalThis.Text && child.data.includes(wordsOf(text.id, text.pointer))))
    .map((place) => {
      const found = textAt(place)
      return { text, place, marked: found?.node === text.id && found.pointer === text.pointer }
    }))
type Place = ReturnType<typeof placesOf>[number]

/** Holds what was drawn, in every look and state of it, to the rule: each text in its own mark, shown at least once, or an exception. */
function expectEveryText(texts: readonly Text[], drawn: readonly Place[], notDrawn: readonly string[] = []) {
  const name = ({ id, ...text }: Text) => `${keyOf(text)} (${id})`
  expect(drawn.filter(({ text, marked }) => !marked && !UNMARKED[keyOf(text)]).map(({ text }) => name(text)), 'drawn outside its mark').toEqual([])
  const shown = new Set(drawn.map(({ text }) => name(text)))
  const missing = [...new Set(texts.filter(text => !UNMARKED[keyOf(text)]).map(name))].filter(text => !shown.has(text))
  expect(missing, 'never drawn').toEqual(notDrawn)
}
/** What is marked where a screen reader does not hear it: the box of a text would be typed in unheard. */
const markedUnheard = () => [...document.body.querySelectorAll(`[${BUILDER_CANVAS_TEXT_ATTRIBUTE}]`)].filter(unheard).map(element => element.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE))
/** The part of its component each text stands in, and how that is dressed. */
const dressOf = (places: readonly Place[]) => Object.fromEntries(places.map(({ text, place }) => {
  const part = place.closest('[data-slot]')
  return [`${text.id}${text.pointer}`, `${part?.getAttribute('data-slot')}: ${part?.className}`]
}))

beforeAll(async () => {
  await Promise.all([
    ...Object.values(import.meta.glob([
      '~/components/PageSection/**/*.vue',
      '~/components/Product*/**/*.vue',
      '~/components/variants/webside/Product/*.vue',
      '~/components/Chrome/*.vue',
      '~/components/Chrome/variants/ekfyseosfyteias/*.vue',
      '~/components/variants/webside/Chrome/Navbar.vue',
      '~/components/variants/webside/Chrome/Footer.vue',
      '~/components/variants/webside/{Page,Footer,Builder}/*.vue',
    ])),
    ...Object.values(UI_COMPONENTS).flatMap(component => '__asyncLoader' in component ? [component.__asyncLoader as () => Promise<unknown>] : []),
  ].map(load => load()))
})

beforeEach(() => {
  session.loggedIn = false
  device.phone = false
  api.routes({ '/api/loyalty/tiers': [makeTier()], '/api/subscriptions/newsletter': { available: true }, '/api/shipping/policy': [], '/api/*': { count: 0, results: [] } })
})

/** A node and what is in it as a merchant fills them, the ones of `type` with `look` (and `parts` by static slot name). */
const dress = (node: BuilderNode, type: string, look: Look, ownPart?: Record<string, unknown>): BuilderNode => {
  const { parts, ...own } = look
  const isTarget = nodeType(node) === type
  const unknown = isTarget ? Object.keys(parts ?? {}).filter(slot => !Object.keys(node.blocks ?? {}).some(id => id.endsWith(`-${slot}`))) : []
  if (unknown.length > 0) throw new Error(`${type} has no part ${unknown.join(', ')}`)
  return {
    ...node,
    settings: { ...node.settings, ...FILL[nodeType(node)], ...(isTarget && own), ...ownPart },
    ...(node.blocks && {
      blocks: Object.fromEntries(Object.entries(node.blocks).map(([id, child]) => [
        id,
        dress(child, type, look, isTarget && parts ? Object.entries(parts).find(([slot]) => id.endsWith(`-${slot}`))?.[1] : undefined),
      ])),
    }),
  }
}
const filledOf = (type: string, id: string) => Object.values(filledSections(builderEditorBlocks.get(type)!, id, { blocks: builderEditorBlocks, presetText: () => undefined, settings: () => ({}) }))[0]!

function openStore(design: keyof typeof DESIGNS) {
  setTenant({ schemaName: DESIGNS[design] })
  setTenantFeatures({ loyalty: true, newsletter: true, promotions: true, catalogue: true, blog: true })
  setTenantPreferences({ recentlyViewed: true })
}

/** Draws a section on the canvas, among others of the page when `more` are given, and says where its texts show. */
async function draw(design: keyof typeof DESIGNS, node: BuilderNode, { more = [], pick = null, imageError = false }: { more?: BuilderSection[], pick?: string | null, imageError?: boolean } = {}) {
  openStore(design)
  useBuilderCanvasSelection().value = pick === null ? null : { node: pick }
  const section = { id: 'sec', componentType: nodeType(node), props: sectionProps(node, 'sec', builderEditorBlocks), embeddedVideos: [] }
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      providePageSections(() => [...more, section])
      provideHeadingSections(() => [...more, section])
      return () => h(UApp, null, { default: () => h(Renderer, { section }) })
    },
  }), { route: false, attachTo: document.body })
  // Its chunks are lazy.
  if (section.componentType !== 'hero_carousel' && surface()) await vi.waitFor(() => expect(wrapper.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="sec"] > *`).exists()).toBe(true))
  await vi.dynamicImportSettled()
  await flushPromises()
  if (imageError) {
    for (const img of wrapper.findAll('img')) await img.trigger('error')
    await flushPromises()
  }
  const texts = textsOf(node, 'sec')
  return { wrapper, texts, places: placesOf(texts) }
}

/** A section filled with words of its own; a free one alone, since its elements are drawn each by itself. */
const sectionNode = (type: string, look: Look = {}) =>
  dress(worded(type === 'free_section' ? { type: 'free_section@1', settings: {} } : filledOf(type, 'sec'), 'sec'), type, look)

/** An element alone in a free section. */
function elementNode({ type }: (typeof ELEMENT_CASES)[number], look: Record<string, unknown> = {}): BuilderNode {
  const filled: BuilderNode = type === 'chip'
    ? { type: 'chip@1', settings: {}, blocks: { c1: { type: 'badge@1', settings: {} } }, blockOrder: ['c1'] }
    : filledOf(type, 'el')
  // A table has a text of a row for each of the most columns it takes.
  if (type === 'table') {
    for (let at = filled.blockOrder!.filter(id => nodeType(filled.blocks![id]!) === 'table_column').length; at < 8; at++) {
      filled.blocks![`col${at + 1}`] = { type: 'table_column@1', settings: {} }
      filled.blockOrder!.unshift(`col${at + 1}`)
    }
  }
  return { type: 'free_section@1', settings: {}, blocks: { el: dress(worded(filled, 'el'), type, look) }, blockOrder: ['el'] }
}
const HEADINGS = ['Πρώτη', 'Δεύτερη'].map((title, at) => ({ id: `h${at}`, componentType: 'rich_text', props: { title, content: '<p>Α</p>' }, embeddedVideos: [] }))
const drawElement = (design: keyof typeof DESIGNS, entry: (typeof ELEMENT_CASES)[number], look: Record<string, unknown> = {}, pick: string | null = null) =>
  draw(design, elementNode(entry, look), { more: entry.headings ? HEADINGS : [], pick, imageError: entry.imageError })

/** The menus of a store, whose links to the products and the blog open the lists of their categories. */
const link = (nodeId: string, to: string) => ({ nodeId, label: wordsOf(nodeId, '/label'), to })
const column = (nodeId: string, children: NavLink[]) => ({ nodeId, label: wordsOf(nodeId, '/label'), children })
const MENUS: NavigationItems = {
  header: [link('header-shop', '/products'), link('header-blog', '/blog'), link('header-contact', '/contact')],
  mobile: [link('phone-shop', '/products'), link('phone-contact', '/contact')],
  footer: [
    column('column-1', [link('column-1-link', '/contact')]),
    column('column-2', [link('column-2-link', '/offers')]),
    column('column-3', [link('column-3-link', '/privacy-policy')]),
  ],
  nodes: { header: 'menu-header', mobile: 'menu-phone', footer: 'menu-footer' },
}
const MENU_TEXTS: Text[] = [
  ...[...MENUS.header!, ...MENUS.mobile!, ...MENUS.footer!.flatMap(({ children }) => children)].map(({ nodeId }) => ({ id: nodeId!, type: 'nav_link', pointer: '/label' as const })),
  ...MENUS.footer!.map(({ nodeId }) => ({ id: nodeId!, type: 'footer_column', pointer: '/label' as const })),
]
/**
 * How many times a design draws each text of its menus, its phone menu open: in
 * the header or the phone menu, on a desk (`desk`) and for a phone's browser
 * (`phone`), and in the footer for one or for both. One that is not here is not
 * drawn by the design: its phone menu lists the products by category instead,
 * and its footer names no such column.
 */
const MENU_PLACES: Record<keyof typeof DESIGNS, Record<'desk' | 'phone', Record<string, number>>> = {
  default: {
    desk: { 'header-shop': 1, 'header-blog': 1, 'header-contact': 1, 'phone-contact': 1, 'column-1': 1, 'column-1-link': 1, 'column-2': 1, 'column-2-link': 1, 'column-3-link': 2 },
    phone: { 'header-shop': 1, 'header-blog': 1, 'header-contact': 1, 'phone-contact': 1, 'column-1': 1, 'column-1-link': 1, 'column-2': 1, 'column-2-link': 1, 'column-3-link': 2 },
  },
  webside: {
    desk: { 'header-shop': 1, 'header-blog': 1, 'header-contact': 1, 'column-1': 1, 'column-1-link': 1, 'column-2': 1, 'column-2-link': 1, 'column-3': 1, 'column-3-link': 1 },
    phone: { 'header-shop': 1, 'header-blog': 1, 'header-contact': 1, 'phone-contact': 1, 'column-1': 1, 'column-1-link': 1, 'column-2': 1, 'column-2-link': 1, 'column-3': 1, 'column-3-link': 1 },
  },
  ekfyseosfyteias: {
    desk: { 'header-shop': 1, 'header-blog': 1, 'header-contact': 1, 'phone-shop': 1, 'phone-contact': 1, 'column-1-link': 1, 'column-2-link': 1, 'column-3-link': 1 },
    phone: { 'header-shop': 1, 'header-blog': 1, 'header-contact': 1, 'phone-shop': 1, 'phone-contact': 1, 'column-1-link': 1, 'column-2-link': 1, 'column-3-link': 1 },
  },
}

async function drawMenus(design: keyof typeof DESIGNS) {
  openStore(design)
  useBuilderCanvasPreview().value = { pages: {}, navigation: MENUS }
  useBuilderCanvasSelection().value = { node: 'phone-contact' }
  const parts = [resolveChrome('navbar', DESIGNS[design]), resolveChrome('footer', DESIGNS[design])]
  await mountSuspended(defineComponent({
    setup() {
      provideBuilderMark()
      return () => h(UApp, null, { default: () => parts.map(part => h(part)) })
    },
  }), { route: false, attachTo: document.body })
  await vi.dynamicImportSettled()
  await flushPromises()
  return placesOf(MENU_TEXTS)
}

describe('every translatable text of every block is typed over where it stands', () => {
  afterEach(() => {
    useBuilderCanvasSelection().value = null
    useBuilderCanvasPreview().value = null
  })

  describe.each(Object.keys(DESIGNS) as (keyof typeof DESIGNS)[])('%s', (design) => {
    it.each(SECTIONS)('%s', async (type) => {
      const drawn: Place[] = []
      const wanted: Text[] = []
      for (const loggedIn of type === 'loyalty_hero' ? [false, true] : [false]) {
        for (const look of [{}, ...(LOOKS[type] ?? [])]) {
          session.loggedIn = loggedIn
          const node = sectionNode(type, look)
          for (const pick of picksOf(type, node)) {
            const { wrapper, texts, places } = await draw(design, node, { pick })
            expect(markedUnheard(), JSON.stringify(look)).toEqual([])
            drawn.push(...places)
            wanted.push(...texts)
            wrapper.unmount()
          }
        }
      }
      expectEveryText(wanted, drawn, NOT_DRAWN[type])
    })

    it.each(ELEMENT_CASES)('element $type', async (entry) => {
      const drawn: Place[] = []
      const wanted: Text[] = []
      for (const look of entry.looks ?? [{}]) {
        // What opens is drawn closed too, as its button is then.
        for (const pick of entry.opens ? [null, 'el'] : picksOf(entry.type, elementNode(entry, look).blocks!.el!)) {
          const { wrapper, texts, places } = await drawElement(design, entry, look, pick)
          expect(markedUnheard(), JSON.stringify(look)).toEqual([])
          drawn.push(...places)
          wanted.push(...texts.filter(({ id }) => id !== 'sec'))
          wrapper.unmount()
        }
      }
      expectEveryText(wanted, drawn, NOT_DRAWN[entry.type])
    })

    it.each(ELEMENT_CASES)('element $type looks on the canvas as on the page', async (entry) => {
      for (const look of entry.looks ?? [{}]) {
        const dressed = []
        for (const where of ['canvas', null] as const) {
          surface.mockReturnValue(where)
          const { wrapper, places } = await drawElement(design, entry, look)
          dressed.push(dressOf(places))
          wrapper.unmount()
        }
        const [canvas, page] = dressed
        // What a page draws of it is the canvas's too, part for part; the canvas shows more (a menu, a closed panel).
        expect(canvas).toMatchObject(page!)
      }
    })

    it.each(['desk', 'phone'] as const)('the menus of the header, the phone and the footer, on a %s', async (where) => {
      device.phone = where === 'phone'
      const drawn = await drawMenus(design)

      expect(drawn.filter(({ marked }) => !marked).map(({ text }) => text.id)).toEqual([])
      expect(markedUnheard()).toEqual([])
      const times: Record<string, number> = {}
      for (const { text } of drawn) times[text.id] = (times[text.id] ?? 0) + 1
      expect(times).toEqual(MENU_PLACES[design][where])
    })
  })

  const element = (type: string, look: Record<string, unknown> = {}) => drawElement('default', { type }, look)
  const framesOf = (node: string) => [...document.body.querySelectorAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="${node}"]`)]

  it('draws a key as its symbol, and types over what is stored for it', async () => {
    const { wrapper } = await element('kbd', { value: 'shift' })

    expect(wrapper.find('kbd').text()).toBe('⇧')
    expect(textAt(wrapper.find('kbd').element)).toMatchObject({ node: 'el', pointer: '/value' })
  })

  it('outlines a node where it stands, not where its text does', async () => {
    const progress = await element('progress')
    const [bar, ...others] = framesOf('el')
    expect(others).toEqual([])
    expect(bar!.querySelector('[role="progressbar"]') ?? bar!.closest('[role="progressbar"]')).not.toBeNull()
    const name = placesOf(progress.texts).find(({ text }) => text.pointer === '/label')!
    expect([bar!.contains(name.place), name.marked]).toEqual([false, true])
    progress.wrapper.unmount()

    const chart = await element('chart')
    const title = placesOf(chart.texts).find(({ text }) => text.pointer === '/ariaLabel')!
    expect([framesOf('el').some(frame => frame.contains(title.place)), title.marked]).toEqual([false, true])
    chart.wrapper.unmount()

    const tabs = await element('tabs')
    const avatar = placesOf(tabs.texts).find(({ text }) => text.pointer === '/avatar/text')!
    expect(framesOf(avatar.text.id)[0]!.textContent).toBe(wordsOf(avatar.text.id, '/label'))
  })

  it('lets a copy in a moving row be pressed as the first is, and typed over in the first alone', async () => {
    const node: BuilderNode = { type: 'free_section@1', settings: {}, blocks: { el: { type: 'marquee@1', settings: {}, blocks: { b1: worded({ type: 'badge@1', settings: {} }, 'b1') }, blockOrder: ['b1'] } }, blockOrder: ['el'] }
    await draw('default', node)
    const badges = [...document.body.querySelectorAll('[data-slot="label"]')].filter(({ textContent }) => textContent === wordsOf('b1', '/label'))

    expect(badges.map(nodeAt)).toEqual(Array.from({ length: MARQUEE_COPIES }, () => 'b1'))
    expect(badges.map(badge => textAt(badge)?.pointer)).toEqual(['/label', ...Array.from({ length: MARQUEE_COPIES - 1 }, () => undefined)])
  })

  it('leaves the table of a chart without a title no text to type over in what it is called', async () => {
    const { wrapper } = await element('chart', { ariaLabel: undefined })

    expect(textAt(wrapper.find('caption').element)).toBeNull()
  })

  it('leaves no block with a text out: every one is in what is drawn above', () => {
    const drawn = [
      ...SECTIONS.flatMap(type => textsOf(sectionNode(type), 'sec')),
      ...ELEMENT_CASES.flatMap(entry => textsOf(elementNode(entry), 'sec')),
      ...MENU_TEXTS,
    ]
    const here = new Set(drawn.map(({ type }) => type))
    const withTexts = [...builderEditorBlocks.values()].filter(({ translatable }) => translatable.length > 0).map(({ type }) => type)

    expect(withTexts.filter(type => !here.has(type)).toSorted()).toEqual([])
    expect(new Set(SECTIONS).size).toBe(SECTIONS.length)
  })

  it('names no exception for a text that is gone', () => {
    const known = [...builderEditorBlocks.values()].flatMap(({ type, translatable }) => translatable.map(pointer => keyOf({ type, pointer })))
    const ofTriggers = builderEditorBlocks.get('button')!.translatable.map(pointer => keyOf({ type: 'trigger', pointer }))

    expect(Object.keys(UNMARKED).filter(key => ![...known, ...ofTriggers].includes(key))).toEqual([])
  })

  it('writes header, mobile menu and footer texts into their own documents, in Greek and in English', async () => {
    setTenant({ schemaName: 'test', availableLocales: ['el', 'en'] })
    const store = useBuilderEditorStore()
    const headerDraft: BuilderDocument = {
      sections: {
        hdr: { type: 'header_menu@1', settings: {}, blocks: { hl1: { type: 'nav_link@1', settings: { label: 'Κατάστημα', to: { route: '/products' } } } }, blockOrder: ['hl1'] },
      },
      order: ['hdr'],
    }
    const mobileDraft: BuilderDocument = {
      sections: {
        mob: { type: 'mobile_menu@1', settings: {}, blocks: { ml1: { type: 'nav_link@1', settings: { label: 'Προσφορές', to: { route: '/offers' } } } }, blockOrder: ['ml1'] },
      },
      order: ['mob'],
    }
    const footerDraft: BuilderDocument = {
      sections: {
        ftr: {
          type: 'footer_menu@1',
          settings: {},
          blocks: {
            fc1: { type: 'footer_column@3', settings: { label: 'Εταιρεία' }, blocks: { fl1: { type: 'nav_link@1', settings: { label: 'Επικοινωνία', to: { route: '/contact' } } } }, blockOrder: ['fl1'] },
          },
          blockOrder: ['fc1'],
        },
      },
      order: ['ftr'],
    }
    const docDetail = (key: string, draft: BuilderDocument) => ({
      key,
      kind: 'group',
      draftRevision: 1,
      updatedAt: '2026-12-24T10:00:00+02:00',
      updatedBy: null,
      publishedVersion: 1,
      hasUnpublishedChanges: false,
      draft,
      i18n: {},
      draftCatalogueHash: 'h',
    })
    api.routes({
      '/api/builder/documents': [docDetail('group:header', headerDraft), docDetail('group:mobile', mobileDraft), docDetail('group:footer', footerDraft)],
      '/api/builder/documents/group%3Aheader': docDetail('group:header', headerDraft),
      '/api/builder/documents/group%3Amobile': docDetail('group:mobile', mobileDraft),
      '/api/builder/documents/group%3Afooter': docDetail('group:footer', footerDraft),
      '/api/builder/documents/theme%3Adefault': docDetail('theme:default', { sections: {}, order: [] }),
      '/api/*': { count: 0, results: [] },
    })
    store.role = 'owner'
    await store.open('group:header')
    await store.open('group:mobile')
    await store.open('group:footer')

    const documents = computed<BuilderCanvasDocuments>(() => ({
      'group:header': store.opened['group:header']!.copy,
      'group:mobile': store.opened['group:mobile']!.copy,
      'group:footer': store.opened['group:footer']!.copy,
    }))
    let view!: ReturnType<typeof useBuilderEditorView>
    let editing!: ReturnType<typeof useBuilderTextEditing>
    const host = await mountSuspended(defineComponent({
      setup() {
        view = useBuilderEditorView()
        editing = useBuilderTextEditing(documents, {
          tell: () => {},
          named: label => label,
          refused: () => {},
        })
        return () => h('div')
      },
    }), { route: '/_builder' })

    // Draft language (Greek): each writes into its own document's draft, leaving the others alone.
    await view.setLocale('el')
    for (const [docKey, nodeId, next] of [
      ['group:header', 'hl1', 'Προϊόντα'],
      ['group:mobile', 'ml1', 'Εκπτώσεις'],
      ['group:footer', 'fc1', 'Πληροφορίες'],
    ] as const) {
      editing.begin(nodeId, '/label')
      editing.write(nodeId, '/label', next)
      editing.end(nodeId, '/label', 'end')
      expect(findBuilderNode(store.opened[docKey]!.copy.draft, nodeId)!.settings.label).toBe(next)
    }

    // Translation (English): writes into each document's `i18n.en`, leaving Greek drafts intact.
    await view.setLocale('en')
    for (const [docKey, nodeId, next, greek] of [
      ['group:header', 'hl1', 'Products', 'Προϊόντα'],
      ['group:mobile', 'ml1', 'Deals', 'Εκπτώσεις'],
      ['group:footer', 'fc1', 'Company', 'Πληροφορίες'],
    ] as const) {
      editing.begin(nodeId, '/label')
      editing.write(nodeId, '/label', next)
      editing.end(nodeId, '/label', 'end')
      expect(store.opened[docKey]!.copy.i18n.en?.[nodeId]?.['/label']).toBe(next)
      expect(findBuilderNode(store.opened[docKey]!.copy.draft, nodeId)!.settings.label).toBe(greek)
    }
    await view.setLocale('el')
    host.unmount()
  })
})
