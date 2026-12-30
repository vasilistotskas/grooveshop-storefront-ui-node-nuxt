import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h, ref } from 'vue'
import { UApp } from '#components'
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
 * inside its own mark. A new setting, block or look that forgets the mark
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

/** The texts of those that carry no mark, and why. */
const UNMARKED: Readonly<Record<string, string>> = {
  'alert /avatar/alt': 'a picture\'s description',
  'avatar /alt': 'a picture\'s description',
  'badge /avatar/alt': 'a picture\'s description',
  'button /avatar/alt': 'a picture\'s description',
  'carousel /label': 'the name of the carousel for a screen reader',
  'chart /ariaDescription': 'a description of the chart for a screen reader',
  'chat_message /avatar/alt': 'a picture\'s description',
  'color_mode_avatar /alt': 'a picture\'s description',
  'dropdown_menu_item /avatar/alt': 'a picture\'s description',
  'empty /avatar/alt': 'a picture\'s description',
  'input /placeholder': 'the hint of a field',
  'media_text /emphasis': 'which words of the body are strong: they are drawn in it',
  'newsletter_signup /placeholder': 'the hint of a field',
  'page_logo /alt': 'a picture\'s description',
  'partner_strip /title': 'the name of the strip for a screen reader',
  'rich_text /content': 'rich text (it has its editor)',
  'search /placeholder': 'the hint of a field',
  'select /placeholder': 'the hint of a field',
  'separator /avatar/alt': 'a picture\'s description',
  'tabs_item /avatar/alt': 'a picture\'s description',
  'text /content': 'rich text (it has its editor)',
  'textarea /placeholder': 'the hint of a field',
  'timeline_item /avatar/alt': 'a picture\'s description',
  'tree /label': 'the name of the tree for a screen reader',
  'user /avatar/alt': 'a picture\'s description',
}

const SECTION_ITEMS = [
  'bullet', 'faq_item', 'feature_item', 'gallery_image', 'hero_slide', 'partner',
  'spec_card', 'spec_row', 'stat', 'testimonial', 'timeline_entry', 'trust_badge',
]

/** The chrome menus that draw `nav_link` and `footer_column`. */
const MENU_ITEMS = ['footer_column', 'nav_link'] as const

/** Elements (and the containers that draw their item types) tested inside a `free_section`. */
const ELEMENT_CASES: readonly { type: string, covers: readonly string[], opens?: boolean, openSelect?: boolean, headings?: boolean, looks?: readonly Record<string, unknown>[], imageError?: boolean }[] = [
  { type: 'accordion', covers: ['accordion_item'] },
  { type: 'alert', covers: ['alert'] },
  { type: 'avatar', covers: ['avatar'] },
  { type: 'badge', covers: ['badge'] },
  { type: 'card', covers: ['card'] },
  { type: 'carousel', covers: ['carousel'] },
  { type: 'chart', covers: ['chart', 'chart_point', 'chart_series'] },
  { type: 'chat_message', covers: ['chat_message'] },
  { type: 'chat_shimmer', covers: ['chat_shimmer'] },
  { type: 'chip', covers: ['chip'] },
  { type: 'color_mode_avatar', covers: ['color_mode_avatar'], imageError: true },
  { type: 'dropdown_menu', covers: ['dropdown_menu_item'], opens: true },
  { type: 'empty', covers: ['empty'] },
  { type: 'form', covers: ['form', 'checkbox', 'checkbox_group', 'checkbox_group_item', 'input', 'input_date', 'input_number', 'input_rating', 'input_time', 'radio_group', 'radio_group_item', 'select', 'select_item', 'textarea'], openSelect: true },
  { type: 'kbd', covers: ['kbd'] },
  { type: 'link', covers: ['link'] },
  { type: 'modal', covers: ['modal'], opens: true },
  { type: 'page_contents', covers: ['page_contents'], headings: true },
  { type: 'page_feature', covers: ['page_feature'] },
  { type: 'page_logos', covers: ['page_logos', 'page_logo'] },
  { type: 'page_section', covers: ['page_section'] },
  { type: 'pricing_plans', covers: ['pricing_plan'] },
  { type: 'progress', covers: ['progress'] },
  { type: 'progress_group', covers: ['progress_group_item'] },
  { type: 'separator', covers: ['separator'], looks: [{}, { label: undefined }] },
  { type: 'slideover', covers: ['slideover'], opens: true },
  { type: 'stepper', covers: ['stepper_item'] },
  { type: 'table', covers: ['table', 'table_column', 'table_row'] },
  { type: 'tabs', covers: ['tabs_item'] },
  { type: 'text', covers: ['text'] },
  { type: 'timeline', covers: ['timeline_item'] },
  { type: 'tree', covers: ['tree', 'tree_item'] },
  { type: 'user', covers: ['user'] },
]

/** Settings whose renderer cannot mark them on the canvas preview (reported in #760). */
const BLOCKED_ON_CANVAS = new Set([
  'chart /xLabel',
  'chart /yLabel',
  'form /thanks',
])

const { surface } = vi.hoisted(() => ({ surface: vi.fn<() => BuilderSurface | null>(() => 'canvas') }))
mockNuxtImport('useBuilderSurface', () => surface)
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
  button: { to: '/products' },
  link: { to: '/products' },
  dropdown_menu_item: { to: '/products' },
}

/** The looks and layouts that draw a section's texts another way. */
const LOOKS: Record<string, readonly Record<string, unknown>[]> = {
  hero_showcase: [{ look: 'bold' }],
  hero_banner: [{ layout: 'split' }, { layout: 'ring' }, { layout: 'card' }, { layout: 'type' }],
  products_grid: [{ look: 'bold' }],
  blog_posts_grid: [{ look: 'bold' }, { look: 'magazine' }, { layout: 'feature' }],
  blog_posts_list: [{ look: 'magazine' }],
  blog_categories: [{ layout: 'tiles' }, { layout: 'tiles', look: 'bold' }],
  // Its link to the contact page stands where the line under the heading would.
  faq: [{ subheading: undefined }],
  store_assurances: [{ layout: 'card' }],
  newsletter_signup: [{ look: 'bold' }],
  features_grid: [{ look: 'magazine' }, { layout: 'uneven' }],
  media_text: [{ look: 'magazine' }, { imageBelow: true }],
  story_timeline: [{ look: 'magazine' }],
  cta_banner: [{ look: 'magazine' }],
  image_gallery: [{ look: 'magazine' }],
  trust_badges: [{ marquee: true }],
}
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

/** The texts of a node and its children. */
function textsOf(node: BuilderNode, id: string): { id: string, type: string, pointer: SettingsPointer }[] {
  const type = nodeType(node)
  return [
    ...builderEditorBlocks.get(type)!.translatable.map(pointer => ({ id, type, pointer })),
    ...Object.entries(node.blocks ?? {}).flatMap(([childId, child]) => textsOf(child, childId)),
  ]
}

beforeAll(async () => {
  await Promise.all([
    ...Object.values(import.meta.glob([
      '~/components/PageSection/**/*.vue',
      '~/components/Product*/**/*.vue',
      '~/components/variants/webside/Product/*.vue',
      '~/components/Chrome/Navbar.vue',
      '~/components/Chrome/Footer.vue',
      '~/components/Chrome/variants/ekfyseosfyteias/*.vue',
      '~/components/variants/webside/Chrome/Navbar.vue',
      '~/components/variants/webside/Chrome/Footer.vue',
      '~/components/variants/webside/Page/Navbar.vue',
      '~/components/variants/webside/Footer/Desktop.vue',
    ])),
    ...Object.values(UI_COMPONENTS).flatMap(component => '__asyncLoader' in component ? [component.__asyncLoader as () => Promise<unknown>] : []),
  ].map(load => load()))
})

beforeEach(() => {
  session.loggedIn = false
  api.routes({ '/api/loyalty/tiers': [makeTier()], '/api/subscriptions/newsletter': { available: true }, '/api/shipping/policy': [], '/api/*': { count: 0, results: [] } })
})

async function draw(design: keyof typeof DESIGNS, type: string, look: Record<string, unknown>) {
  setTenant({ schemaName: DESIGNS[design] })
  setTenantFeatures({ loyalty: true, newsletter: true, promotions: true, catalogue: true, blog: true })
  setTenantPreferences({ recentlyViewed: true })
  const filled = type === 'free_section'
    ? { type: 'free_section@1', settings: {} }
    : Object.values(filledSections(builderEditorBlocks.get(type)!, 'sec', { blocks: builderEditorBlocks, presetText: () => undefined, settings: () => ({}) }))[0]!
  const dressed = (node: BuilderNode): BuilderNode => ({
    ...node,
    settings: { ...node.settings, ...FILL[nodeType(node)], ...(nodeType(node) === type && look) },
    ...(node.blocks && { blocks: Object.fromEntries(Object.entries(node.blocks).map(([id, child]) => [id, dressed(child)])) }),
  })
  const node = dressed(worded(filled!, 'sec'))
  const section = { id: 'sec', componentType: type, props: sectionProps(node, 'sec', builderEditorBlocks), embeddedVideos: [] }
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      providePageSections(() => [section])
      return () => h(UApp, null, { default: () => h(Renderer, { section }) })
    },
  }), { route: false })
  // Its chunks are lazy.
  if (type !== 'hero_carousel') await vi.waitFor(() => expect(wrapper.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="sec"] > *`).exists()).toBe(true))
  await vi.dynamicImportSettled()
  await flushPromises()
  /** The node an element belongs to, as `bridge.ts`'s `nodeAt` resolves it. */
  function nodeAt(target: Element | null): string | null {
    for (let element = target; element; element = element.parentElement) {
      const own = element.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)
      if (own) return own
      const list = element.parentElement
      const ids = list?.getAttribute(BUILDER_CANVAS_ITEMS_ATTRIBUTE)?.split(' ')
      const item = list && ids?.[Array.prototype.indexOf.call(list.children, element)]
      if (item) return item
    }
    return null
  }
  /** Where each text shows: inside its own mark, or outside it. Copies hidden from a screen reader carry no mark. */
  const roots = () => [...wrapper.findAll('*').map(({ element }) => element)]
  const texts = textsOf(node, 'sec')
  const shown = () => texts.flatMap((text) => {
    const words = wordsOf(text.id, text.pointer)
    const places = roots().filter(element => element.tagName !== 'SCRIPT' && element.tagName !== 'STYLE' && !element.closest('[aria-hidden="true"]')
      && [...element.childNodes].some(child => child.nodeType === Node.TEXT_NODE && child.textContent!.includes(words)))
    return places.map((place) => {
      const mark = place.closest(`[${BUILDER_CANVAS_TEXT_ATTRIBUTE}]`)
      const own = nodeAt(mark) === text.id && mark?.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE) === text.pointer
      return { key: `${text.type} ${text.pointer}`, marked: own }
    })
  })
  const hidden = () => roots().filter(element => element.hasAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE) && element.closest('[aria-hidden="true"]'))
    .map(element => element.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE))
  return { wrapper, shown, hidden, texts }
}

async function drawElement(design: keyof typeof DESIGNS, entry: (typeof ELEMENT_CASES)[number], look: Record<string, unknown> = {}) {
  setTenant({ schemaName: DESIGNS[design] })
  setTenantFeatures({ loyalty: true, newsletter: true, promotions: true, catalogue: true, blog: true })
  const filledChild: BuilderNode = entry.type === 'chip'
    ? { type: 'chip@1', settings: {}, blocks: { c1: { type: 'badge@1', settings: {} } }, blockOrder: ['c1'] }
    : Object.values(filledSections(builderEditorBlocks.get(entry.type)!, 'el', { blocks: builderEditorBlocks, presetText: () => undefined, settings: () => ({}) }))[0]!
  // Give a table all 8 columns so every `/cells/c1`..`/cells/c8` is drawn.
  if (entry.type === 'table' && filledChild.blocks && filledChild.blockOrder) {
    const existingCols = filledChild.blockOrder.filter(id => nodeType(filledChild.blocks![id]!) === 'table_column').length
    for (let i = existingCols; i < 8; i++) {
      const colId = `col${i + 1}`
      filledChild.blocks[colId] = { type: 'table_column@1', settings: {} }
      filledChild.blockOrder.unshift(colId)
    }
  }
  const dressed = (node: BuilderNode): BuilderNode => ({
    ...node,
    settings: { ...node.settings, ...FILL[nodeType(node)], ...(nodeType(node) === entry.type && look) },
    ...(node.blocks && { blocks: Object.fromEntries(Object.entries(node.blocks).map(([id, child]) => [id, dressed(child)])) }),
  })
  const sectionNode: BuilderNode = {
    type: 'free_section@1',
    settings: {},
    blocks: { el: dressed(worded(filledChild, 'el')) },
    blockOrder: ['el'],
  }
  const section = { id: 'sec', componentType: 'free_section', props: sectionProps(sectionNode, 'sec', builderEditorBlocks), embeddedVideos: [] }
  const extra = entry.headings
    ? [
        { id: 'h1', componentType: 'rich_text', props: { title: 'Πρώτη', content: '<p>Α</p>' }, embeddedVideos: [] },
        { id: 'h2', componentType: 'rich_text', props: { title: 'Δεύτερη', content: '<p>Β</p>' }, embeddedVideos: [] },
      ]
    : []
  if (entry.opens) useBuilderCanvasSelection().value = { node: 'el' }
  else useBuilderCanvasSelection().value = null
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      providePageSections(() => [...extra, section])
      if (entry.headings) provideHeadingSections(() => [...extra, section])
      return () => h(UApp, null, { default: () => h(Renderer, { section }) })
    },
  }), { route: false, attachTo: document.body })
  await vi.waitFor(() => expect(wrapper.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="sec"] > *`).exists()).toBe(true))
  await vi.dynamicImportSettled()
  await flushPromises()
  if (entry.imageError) {
    for (const img of wrapper.findAll('img')) await img.trigger('error')
    await flushPromises()
  }
  function nodeAt(target: Element | null): string | null {
    for (let element = target; element; element = element.parentElement) {
      const own = element.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)
      if (own) return own
      const list = element.parentElement
      const ids = list?.getAttribute(BUILDER_CANVAS_ITEMS_ATTRIBUTE)?.split(' ')
      const item = list && ids?.[Array.prototype.indexOf.call(list.children, element)]
      if (item) return item
    }
    return null
  }
  const roots = () => [...document.body.querySelectorAll('*')]
  const texts = textsOf(sectionNode.blocks!.el!, 'el')
  const hiddenBeforeOpen = roots().filter(element => element.hasAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE) && element.closest('[aria-hidden="true"]'))
    .map(element => element.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE))
  const shown = () => texts.flatMap((text) => {
    const words = wordsOf(text.id, text.pointer)
    const places = roots().filter(element => element.tagName !== 'SCRIPT' && element.tagName !== 'STYLE'
      && !element.closest('[aria-hidden="true"]') && !element.closest('[role="status"].sr-only')
      && [...element.childNodes].some(child => child.nodeType === Node.TEXT_NODE && child.textContent!.includes(words)))
    return places.map((place) => {
      const mark = place.closest(`[${BUILDER_CANVAS_TEXT_ATTRIBUTE}]`)
      const own = nodeAt(mark) === text.id && mark?.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE) === text.pointer
      return { key: `${text.type} ${text.pointer}`, marked: own }
    })
  })
  const shownBeforeOpen = shown()
  if (entry.openSelect) {
    const trigger = wrapper.find('[role="combobox"]')
    if (trigger.exists()) {
      await trigger.trigger('click')
      await flushPromises()
    }
  }
  const allShown = entry.openSelect ? [...shownBeforeOpen, ...shown()] : shownBeforeOpen
  const hidden = () => hiddenBeforeOpen
  const cleanup = () => {
    useBuilderCanvasSelection().value = null
    wrapper.unmount()
  }
  return { shown: () => allShown, hidden, texts, cleanup }
}

async function drawMenus(design: keyof typeof DESIGNS) {
  setTenant({ schemaName: DESIGNS[design] })
  setTenantFeatures({ loyalty: true, newsletter: true, promotions: true, catalogue: true, blog: true })
  const headerLinks = [
    { nodeId: 'hl1', label: wordsOf('hl1', '/label'), to: '/products' },
    { nodeId: 'hl2', label: wordsOf('hl2', '/label'), to: '/contact' },
  ]
  const footerColumns = [
    {
      nodeId: 'fc1',
      label: wordsOf('fc1', '/label'),
      children: [{ nodeId: 'fl1', label: wordsOf('fl1', '/label'), to: '/contact' }],
    },
    {
      nodeId: 'fc2',
      label: wordsOf('fc2', '/label'),
      children: [{ nodeId: 'fl2', label: wordsOf('fl2', '/label'), to: '/privacy-policy' }],
    },
  ]
  const preview = useBuilderCanvasPreview()
  preview.value = {
    page: { sections: [], embeddedVideos: [] },
    navigation: {
      header: headerLinks,
      mobile: headerLinks,
      footer: footerColumns,
      nodes: { header: 'hdr', mobile: 'mob', footer: 'ftr' },
    },
  }
  const navbar = resolveChrome('navbar', DESIGNS[design])
  const footer = resolveChrome('footer', DESIGNS[design])
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      provideBuilderMark()
      return () => h(UApp, null, { default: () => [h(navbar), h(footer)] })
    },
  }), { route: false, attachTo: document.body })
  await vi.dynamicImportSettled()
  await flushPromises()
  const texts: { id: string, type: string, pointer: SettingsPointer }[] = [
    { id: 'hl1', type: 'nav_link', pointer: '/label' },
    { id: 'hl2', type: 'nav_link', pointer: '/label' },
    { id: 'fc1', type: 'footer_column', pointer: '/label' },
    { id: 'fc2', type: 'footer_column', pointer: '/label' },
    { id: 'fl1', type: 'nav_link', pointer: '/label' },
    { id: 'fl2', type: 'nav_link', pointer: '/label' },
  ]
  function nodeAt(target: Element | null): string | null {
    for (let element = target; element; element = element.parentElement) {
      const own = element.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)
      if (own) return own
      const list = element.parentElement
      const ids = list?.getAttribute(BUILDER_CANVAS_ITEMS_ATTRIBUTE)?.split(' ')
      const item = list && ids?.[Array.prototype.indexOf.call(list.children, element)]
      if (item) return item
    }
    return null
  }
  const roots = () => [...wrapper.findAll('*').map(({ element }) => element)]
  const shown = () => texts.flatMap((text) => {
    const words = wordsOf(text.id, text.pointer)
    const places = roots().filter(element => element.tagName !== 'SCRIPT' && element.tagName !== 'STYLE'
      && !element.closest('[aria-hidden="true"]')
      && [...element.childNodes].some(child => child.nodeType === Node.TEXT_NODE && child.textContent!.includes(words)))
    return places.map((place) => {
      const mark = place.closest(`[${BUILDER_CANVAS_TEXT_ATTRIBUTE}]`)
      const own = nodeAt(mark) === text.id && mark?.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE) === text.pointer
      return { key: `${text.type} ${text.pointer}`, marked: own }
    })
  })
  const hidden = () => roots().filter(element => element.hasAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE) && element.closest('[aria-hidden="true"]'))
    .map(element => element.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE))
  const cleanup = () => {
    preview.value = null
    wrapper.unmount()
  }
  return { shown, hidden, texts, cleanup }
}

describe('every translatable text of every block is typed over where it stands', () => {
  describe.each(Object.keys(DESIGNS) as (keyof typeof DESIGNS)[])('%s', (design) => {
    const seenInDesign = new Set<string>()
    const wantedInDesign = new Set<string>()

    it.each(SECTIONS)('%s', async (type) => {
      const states = type === 'loyalty_hero' ? [false, true] : [false]
      for (const loggedIn of states) {
        for (const look of [{}, ...(LOOKS[type] ?? [])]) {
          session.loggedIn = loggedIn
          const { shown, hidden, texts } = await draw(design, type, look)
          for (const { type, pointer } of texts) {
            const key = `${type} ${pointer}`
            if (!UNMARKED[key] && !BLOCKED_ON_CANVAS.has(key)) wantedInDesign.add(key)
          }
          expect(shown().filter(({ key, marked }) => !marked && !UNMARKED[key] && !BLOCKED_ON_CANVAS.has(key)), `${JSON.stringify(look)} draws a text outside its mark`).toEqual([])
          expect(hidden(), `${JSON.stringify(look)} hides a text it lets be typed over from a screen reader`).toEqual([])
          for (const { key } of shown()) seenInDesign.add(key)
        }
      }
    })

    it.each(ELEMENT_CASES)('element $type', async (entry) => {
      for (const look of entry.looks ?? [{}]) {
        const { shown, hidden, texts, cleanup } = await drawElement(design, entry, look)
        try {
          for (const { type, pointer } of texts) {
            const key = `${type} ${pointer}`
            if (!UNMARKED[key] && !BLOCKED_ON_CANVAS.has(key)) wantedInDesign.add(key)
          }
          expect(shown().filter(({ key, marked }) => !marked && !UNMARKED[key] && !BLOCKED_ON_CANVAS.has(key)), `${entry.type} draws a text outside its mark`).toEqual([])
          expect(hidden(), `${entry.type} hides a text it lets be typed over from a screen reader`).toEqual([])
          for (const { key } of shown()) seenInDesign.add(key)
        }
        finally {
          cleanup()
        }
      }
    })

    it('header and footer menus', async () => {
      const { shown, hidden, texts, cleanup } = await drawMenus(design)
      try {
        for (const { type, pointer } of texts) {
          const key = `${type} ${pointer}`
          // ekfyseosfyteias's footer renders one fixed "Ο ιστότοπος" column heading, not per-column labels.
          if (design === 'ekfyseosfyteias' && key === 'footer_column /label') continue
          if (!UNMARKED[key] && !BLOCKED_ON_CANVAS.has(key)) wantedInDesign.add(key)
        }
        expect(shown().filter(({ key, marked }) => !marked && !UNMARKED[key] && !BLOCKED_ON_CANVAS.has(key)), 'menus draw a text outside its mark').toEqual([])
        expect(hidden(), 'menus hide a text they let be typed over from a screen reader').toEqual([])
        for (const { key } of shown()) seenInDesign.add(key)
      }
      finally {
        cleanup()
      }
    })

    it('marks every translatable setting at least once', () => {
      expect([...wantedInDesign].filter(key => !seenInDesign.has(key))).toEqual([])
    })
  })

  it('leaves no block with a text out: every one is drawn here', () => {
    const worded = [...builderEditorBlocks.values()].filter(({ translatable }) => translatable.length > 0).map(({ type }) => type)
    const elementTypes = ELEMENT_CASES.flatMap(({ covers }) => covers)
    const here = new Set([...SECTIONS, ...SECTION_ITEMS, ...elementTypes, ...MENU_ITEMS, 'button', 'search'])

    expect(worded.filter(type => !here.has(type)).toSorted()).toEqual([])
  })

  it('names nothing that is gone, and nothing twice', () => {
    const elementTypes = ELEMENT_CASES.flatMap(({ covers }) => covers)
    const known = [...SECTIONS, ...SECTION_ITEMS, ...elementTypes, ...MENU_ITEMS, 'button', 'search'].flatMap(type => builderEditorBlocks.get(type)!.translatable.map(pointer => `${type} ${pointer}`))

    expect(Object.keys(UNMARKED).filter(key => !known.includes(key))).toEqual([])
    expect(new Set(SECTIONS).size).toBe(SECTIONS.length)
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
