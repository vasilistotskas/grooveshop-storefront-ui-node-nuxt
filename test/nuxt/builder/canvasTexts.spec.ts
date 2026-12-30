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

/** The sections of the home pages of the three designs: the platform's default one, webside's and ekfyseosfyteias's. */
const HOME_SECTIONS = [
  'hero_carousel', 'trust_badges', 'product_categories', 'products_grid', 'offers_preview', 'featured_products', 'loyalty_hero',
  'stats_strip', 'blog_posts_grid', 'testimonials', 'faq',
  'hero_showcase', 'store_assurances', 'blog_categories', 'newsletter_signup', 'recently_viewed',
  'hero_banner', 'partner_strip', 'features_grid', 'media_text', 'pull_quote', 'story_timeline', 'contact_panel',
  'blog_posts_carousel', 'blog_posts_list', 'business_hours', 'cta_banner', 'free_section',
  'image_gallery', 'location_map', 'products_slider', 'rich_text', 'search_bar',
]

/** The texts of those that carry no mark, and why. */
const UNMARKED: Readonly<Record<string, string>> = {
  'button /avatar/text': 'the letters in place of a button\'s small picture: an element\'s own, which waits for #760 with the others',
  'button /avatar/alt': 'a picture\'s description',
  'newsletter_signup /placeholder': 'the hint of a field',
  'search /placeholder': 'the hint of a field',
  'partner_strip /title': 'the name of the strip for a screen reader',
  'media_text /emphasis': 'which words of the body are strong: they are drawn in it',
  'rich_text /content': 'rich text (it has its editor)',
}

/**
 * The blocks whose texts wait for storefront #760: the other sections, the
 * items of a list, the elements and the menus. It empties this list; a new
 * block is marked, never added here.
 */
const WAITING: ReadonlySet<string> = new Set([
  'accordion_item', 'alert', 'avatar', 'badge', 'card', 'carousel',
  'chart', 'chart_point', 'chart_series', 'chat_message', 'chat_shimmer', 'checkbox', 'checkbox_group', 'checkbox_group_item', 'chip',
  'color_mode_avatar', 'dropdown_menu_item', 'empty', 'footer_column', 'form',
  'input', 'input_date', 'input_number', 'input_rating', 'input_time', 'kbd', 'link',
  'modal', 'nav_link', 'page_contents', 'page_feature', 'page_logo', 'page_logos', 'page_section', 'pricing_plan',
  'progress', 'progress_group_item', 'radio_group', 'radio_group_item', 'select', 'select_item',
  'separator', 'slideover', 'stepper_item', 'table', 'table_column', 'table_row', 'tabs_item',
  'text', 'textarea', 'timeline_item', 'tree', 'tree_item', 'user',
])

const SECTION_ITEMS = [
  'bullet', 'faq_item', 'feature_item', 'gallery_image', 'hero_slide', 'partner',
  'spec_card', 'spec_row', 'stat', 'testimonial', 'timeline_entry', 'trust_badge',
]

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

/** The texts of a section and of its parts, but for its items and what stands in its open slot. */
function textsOf(node: BuilderNode, id: string): { id: string, type: string, pointer: SettingsPointer }[] {
  const type = nodeType(node)
  if (WAITING.has(type)) return []
  return [
    ...builderEditorBlocks.get(type)!.translatable.map(pointer => ({ id, type, pointer })),
    ...Object.entries(node.blocks ?? {}).flatMap(([childId, child]) => textsOf(child, childId)),
  ]
}

beforeAll(async () => {
  await Promise.all(Object.values(import.meta.glob(['~/components/PageSection/**/*.vue', '~/components/Product*/**/*.vue', '~/components/variants/webside/Product/*.vue'])).map(load => load()))
})

beforeEach(() => {
  session.loggedIn = false
  api.routes({ '/api/loyalty/tiers': [makeTier()], '/api/subscriptions/newsletter': { available: true }, '/api/*': { count: 0, results: [] } })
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
  const shown = () => textsOf(node, 'sec').flatMap((text) => {
    const words = wordsOf(text.id, text.pointer)
    const places = wrapper.findAll('*').map(({ element }) => element).filter(element => !element.closest('[aria-hidden="true"]')
      && [...element.childNodes].some(child => child.nodeType === Node.TEXT_NODE && child.textContent!.includes(words)))
    return places.map((place) => {
      const mark = place.closest(`[${BUILDER_CANVAS_TEXT_ATTRIBUTE}]`)
      const own = nodeAt(mark) === text.id && mark?.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE) === text.pointer
      return { key: `${text.type} ${text.pointer}`, marked: own }
    })
  })
  const hidden = () => wrapper.findAll(`[${BUILDER_CANVAS_TEXT_ATTRIBUTE}]`).map(({ element }) => element)
    .filter(element => element.closest('[aria-hidden="true"]')).map(element => element.getAttribute(BUILDER_CANVAS_TEXT_ATTRIBUTE))
  return { shown, hidden, texts: textsOf(node, 'sec') }
}

describe('the texts of a home page\'s sections are typed over where they stand', () => {
  describe.each(Object.keys(DESIGNS) as (keyof typeof DESIGNS)[])('%s', (design) => {
    it.each(HOME_SECTIONS)('%s', async (type) => {
      const seen = new Set<string>()
      const wanted = new Set<string>()
      const states = type === 'loyalty_hero' ? [false, true] : [false]
      for (const loggedIn of states) {
        for (const look of [{}, ...(LOOKS[type] ?? [])]) {
          session.loggedIn = loggedIn
          const { shown, hidden, texts } = await draw(design, type, look)
          for (const { type, pointer } of texts) if (!UNMARKED[`${type} ${pointer}`]) wanted.add(`${type} ${pointer}`)
          expect(shown().filter(({ key, marked }) => !marked && !UNMARKED[key]), `${JSON.stringify(look)} draws a text outside its mark`).toEqual([])
          expect(hidden(), `${JSON.stringify(look)} hides a text it lets be typed over from a screen reader`).toEqual([])
          for (const { key } of shown()) seen.add(key)
        }
      }
      expect([...wanted].filter(key => !seen.has(key))).toEqual([])
    })
  })

  it('leaves no block with a text out: each is drawn here or waits by name', () => {
    const worded = [...builderEditorBlocks.values()].filter(({ translatable }) => translatable.length > 0).map(({ type }) => type)
    const here = new Set([...HOME_SECTIONS, ...SECTION_ITEMS, 'button', 'search'])

    expect([...WAITING].toSorted()).toEqual(worded.filter(type => !here.has(type)).toSorted())
  })

  it('names nothing that is gone, and nothing twice', () => {
    const known = [...HOME_SECTIONS, ...SECTION_ITEMS, 'button', 'search'].flatMap(type => builderEditorBlocks.get(type)!.translatable.map(pointer => `${type} ${pointer}`))

    expect(Object.keys(UNMARKED).filter(key => !known.includes(key))).toEqual([])
    expect(new Set(HOME_SECTIONS).size).toBe(HOME_SECTIONS.length)
  })
})
