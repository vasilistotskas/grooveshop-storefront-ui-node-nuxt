import { beforeAll, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import el from '~/builder/labels/el.json'
import Renderer from '~/components/PageSection/Renderer.vue'
import { sectionProps } from '~~/shared/builder/props'
import type { BlockDefinition, BuilderNode } from '~~/shared/types/builder'
import { makeResolvedAsset } from '~~/test/fixtures/media'
import { filledSections, nodeIds, nodeType } from '~~/test/helpers/filledNode'
import { setTenant } from '~~/test/helpers/tenant'

const { surface } = vi.hoisted(() => ({ surface: vi.fn<() => BuilderSurface | null>(() => 'canvas') }))
mockNuxtImport('useBuilderSurface', () => surface)

/**
 * Every node a section draws can be picked on the editor's preview: each
 * block's default preset, filled in as a merchant would, is drawn on the
 * canvas in every design that draws it, and each node `sectionProps` gives a
 * `nodeId` has an element marked with it, at once or, inside something that
 * opens at a press, once it is picked. A renderer that draws a node
 * without marking it (a new design, a new list) fails here.
 */
const DESIGNS = ['default', 'webside', 'ekfyseosfyteias'] as const
const schemaOf = (design: string) => design === 'default' ? 'test' : design

const presetText = (type: string, preset: string) =>
  (el.presets as Record<string, Record<string, Record<string, string>> | undefined>)[type]?.[preset]

const picture = { status: 'ok', value: makeResolvedAsset() }

/** The places of an element with nothing in them (a card's foot): they are filled from the outline and the form, and draw nothing until then. */
const emptyPlaces = (node: BuilderNode): string[] => Object.entries(node.blocks ?? {}).flatMap(([id, child]) =>
  nodeType(child) === 'element_slot' && !child.blockOrder?.length ? [id] : emptyPlaces(child))

/** The options of a list of a form, which show once it is opened: they are picked from the outline. */
const closedOptions = (node: BuilderNode): string[] => Object.entries(node.blocks ?? {}).flatMap(([id, child]) =>
  nodeType(child) === 'select_item' ? [id] : closedOptions(child))

/** What stands in something that opens over the page: its own button is on the page, the rest is once it is open. */
const closedIds = (node: BuilderNode, inside = false): string[] => Object.entries(node.blocks ?? {}).flatMap(([id, child]) => {
  const opens = UI_BINDINGS[nodeType(node)]?.opens !== undefined && nodeType(node) !== 'collapsible'
  const within = inside || (opens && !id.endsWith('-trigger'))
  return [...(within ? [id] : []), ...closedIds(child, within)]
})

/** What a merchant adds to a preset for the block to show anything: a picture, a link, words. */
const FILL: Record<string, Record<string, unknown>> = {
  // Read by the page route: here, a store with no post.
  blog_posts: { posts: { status: 'empty', items: [], total: 0, descriptor: {} } },
  button: { label: 'Αγορά', to: '/products' },
  link: { to: '/products' },
  dropdown_menu_item: { to: '/products' },
  image: { image: picture },
  page_logo: { src: picture },
  gallery_image: { image: picture, caption: 'Λεζάντα' },
  hero_slide: { heading: 'Τίτλος' },
  contact_panel: { heading: 'Επικοινωνία' },
  features_grid: { prompt: { title: 'Δεν το βρήκες;' } },
  feature_item: { image: picture, to: '/products' },
  badge: { label: 'Νέο' },
  alert: { title: 'Προσοχή' },
  avatar: { text: 'ΑΒ' },
  // Drawn from their numbers: without them each is one note.
  chart_series: { label: 'Πωλήσεις' },
  chart_point: { label: 'Ιαν', values: { v1: 3 } },
  progress_group_item: { label: 'Βαμβάκι', value: 80 },
  trust_badge: { label: 'Εγγύηση', icon: 'i-lucide-shield-check' },
  testimonial: { name: 'Μαρία', text: 'Υπέροχη εξυπηρέτηση' },
}

/**
 * The sections the store's records fill (a query of products, posts, offers or
 * categories, or the loyalty programme's tiers) are drawn from what the page route resolves them to, which this
 * spec has none of: their parts are held by their own specs.
 */
const fedByQueries = (block: BlockDefinition) => block.type === 'loyalty_hero' || Object.values(block.data).some(declaration => declaration.field === 'query')

/** The looks and layouts a section's settings turn on, each drawn by a component of its own. */
const LOOKS: readonly (readonly [string, { look?: string, layout?: string, imageBelow?: boolean }])[] = [
  ...['features_grid', 'media_text', 'story_timeline', 'image_gallery', 'cta_banner'].map(type => [type, { look: 'magazine' }] as const),
  ['features_grid', { layout: 'uneven' }],
  ['media_text', { imageBelow: true }],
  ...['ring', 'card', 'type'].map(layout => ['hero_banner', { layout }] as const),
]

const sections = [...builderEditorBlocks.values()].filter(block => block.kinds.includes('section') && !block.deprecated && !fedByQueries(block)
  // Those that show what their page loads: `productCanvasMarks.spec.ts`, `ListingTemplates.spec.ts`, `BlogTemplates.spec.ts`.
  && !block.templates?.some(layoutRecordKind) && !block.anchorOf?.some(page => builderShareBody(page).key !== 'template-page'))

// A free section holds every element there is, each a chunk of its own: they are read before a test is timed.
beforeAll(async () => {
  await Promise.all([...Object.values(import.meta.glob('~/components/PageSection/**/*.vue')), ...Object.values(UI_COMPONENTS).flatMap(component => '__asyncLoader' in component ? [component.__asyncLoader as () => Promise<unknown>] : [])].map(load => load()))
})

describe('the canvas marks every node a section draws', () => {
  describe.each(DESIGNS)('%s', (design) => {
    const drawn = sections.filter(block => resolveSectionComponent(block.type, schemaOf(design)) !== undefined)

    const cases = [
      ...drawn.map((block): (typeof LOOKS)[number] => [block.type, {}]),
      ...LOOKS,
    ]

    it.each(cases)('%s %j', async (type, chosen) => {
      setTenant({ schemaName: schemaOf(design) })
      const nodes = filledSections(builderEditorBlocks.get(type)!, 'sec', { blocks: builderEditorBlocks, presetText, settings: definition => ({ ...FILL[definition.type], ...(definition.type === type && chosen) }) })
      const filled = Object.values(nodes)
      const sections = Object.entries(nodes).map(([id, node]) => ({ id, componentType: type, props: sectionProps(node, id, builderEditorBlocks), embeddedVideos: [] }))
      // In the app's own wrapper, which holds what a tooltip needs.
      const wrapper = await mountSuspended(defineComponent({
        setup() {
          providePageSections(() => sections)
          return () => h(UApp, null, { default: () => sections.map(section => h(Renderer, { key: section.id, section })) })
        },
      }), { route: false })
      // The section's component is a lazy chunk: each attempt reads the marks drawn so far.
      // Large type alone is what that layout is: it draws no picture.
      const left = [...(chosen.layout === 'type' ? ['sec-image'] : []), ...filled.flatMap(emptyPlaces), ...filled.flatMap(closedOptions)]
      const missing = () => {
        // A window, a box and a menu stand over the page.
        const marked = [...wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(({ element }) => element), ...document.body.querySelectorAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)].map(mark => mark.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE))
        const items = wrapper.findAll(`[${BUILDER_CANVAS_ITEMS_ATTRIBUTE}]`).flatMap(list => list.attributes(BUILDER_CANVAS_ITEMS_ATTRIBUTE)!.split(' '))
        return sections.flatMap(({ id, props }) => [id, ...nodeIds(props)]).filter(id => !left.includes(id) && !marked.includes(id) && !items.includes(id))
      }
      const closed = filled.flatMap(node => closedIds(node))
      await vi.waitFor(() => expect(missing().filter(id => !closed.includes(id))).toEqual([]), { timeout: 4000 })
      // Each that is closed shows itself, and all it holds with it, when it is picked.
      const seen = new Set<string>()
      for (const id of closed.filter(id => !left.includes(id))) {
        if (seen.has(id)) continue
        useBuilderCanvasSelection().value = { node: id }
        await vi.waitFor(() => expect(missing()).not.toContain(id), { timeout: 2000 })
        for (const other of closed) if (!missing().includes(other)) seen.add(other)
      }
      useBuilderCanvasSelection().value = null
    })
  })
})
