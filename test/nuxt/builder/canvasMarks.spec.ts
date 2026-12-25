import { describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import el from '~/builder/labels/el.json'
import Renderer from '~/components/PageSection/Renderer.vue'
import { sectionProps } from '~~/shared/builder/props'
import type { BlockDefinition, BuilderNode } from '~~/shared/types/builder'
import { makeResolvedAsset } from '~~/test/fixtures/media'
import { filledSection, nodeType } from '~~/test/helpers/filledNode'
import { setTenant } from '~~/test/helpers/tenant'

const { surface } = vi.hoisted(() => ({ surface: vi.fn<() => BuilderSurface | null>(() => 'canvas') }))
mockNuxtImport('useBuilderSurface', () => surface)

/**
 * Every node a section draws can be picked on the editor's preview: each
 * block's default preset, filled in as a merchant would, is drawn on the
 * canvas in every design that draws it, and each node `sectionProps` gives a
 * `nodeId` has an element marked with it. A renderer that draws a node
 * without marking it (a new design, a new list) fails here.
 */
const DESIGNS = ['default', 'webside', 'ekfyseosfyteias'] as const
const schemaOf = (design: string) => design === 'default' ? 'test' : design

const presetText = (type: string, preset: string) =>
  (el.presets as Record<string, Record<string, Record<string, string>> | undefined>)[type]?.[preset]

const picture = { status: 'ok', value: makeResolvedAsset() }

/** What a merchant adds to a preset for the block to show anything: a picture, a link, words. */
const FILL: Record<string, Record<string, unknown>> = {
  button: { label: 'Αγορά', to: '/products' },
  image: { image: picture },
  gallery_image: { image: picture, caption: 'Λεζάντα' },
  hero_slide: { heading: 'Τίτλος' },
  contact_panel: { heading: 'Επικοινωνία' },
  features_grid: { prompt: { title: 'Δεν το βρήκες;' } },
  trust_badge: { label: 'Εγγύηση', icon: 'i-lucide-shield-check' },
  testimonial: { name: 'Μαρία', text: 'Υπέροχη εξυπηρέτηση' },
}

/**
 * The blocks a design does not draw at all, so their nodes have nothing to be
 * marked on. Each is a decision of the design (`<design>:<section>`), not a
 * gap to leave: a block drawn by its design is marked.
 */
const NOT_DRAWN: Record<string, readonly string[]> = {
  // Webside draws the flat pictures and its one link, no slides (`editor.designSettings`).
  'webside:hero_carousel': ['hero_slide'],
}

/** Every id of a node and of all it holds, when its type is one of `types`: the nodes left out of the check. */
function idsOf(node: BuilderNode, id: string, types: readonly string[]): string[] {
  const all = (inner: BuilderNode, innerId: string): string[] => [innerId, ...(inner.blockOrder ?? []).flatMap(childId => all(inner.blocks![childId]!, childId))]
  return types.includes(nodeType(node)) ? all(node, id) : (node.blockOrder ?? []).flatMap(childId => idsOf(node.blocks![childId]!, childId, types))
}

/** Every node id `sectionProps` handed down in `props`, at any depth. */
function nodeIds(props: unknown): string[] {
  if (Array.isArray(props)) return props.flatMap(nodeIds)
  if (typeof props !== 'object' || props === null) return []
  return Object.entries(props).flatMap(([key, value]) => key === 'nodeId' && typeof value === 'string' ? [value] : nodeIds(value))
}

/**
 * The sections the store's records fill (a query of products, posts, offers or
 * categories, or the loyalty programme's tiers) are drawn from what the page route resolves them to, which this
 * spec has none of: their parts are held by their own specs.
 */
const fedByQueries = (block: BlockDefinition) => block.type === 'loyalty_hero' || Object.values(block.data).some(declaration => declaration.field === 'query')

/** The looks and layouts a section's settings turn on, each drawn by a component of its own. */
const LOOKS: readonly (readonly [string, { look?: string, layout?: string }])[] = [
  ...['features_grid', 'media_text', 'story_timeline', 'image_gallery', 'cta_banner'].map(type => [type, { look: 'magazine' }] as const),
  ...['ring', 'card', 'type'].map(layout => ['hero_banner', { layout }] as const),
]

const sections = [...builderEditorBlocks.values()].filter(block => block.kinds.includes('section') && !block.deprecated && !fedByQueries(block))

describe('the canvas marks every node a section draws', () => {
  describe.each(DESIGNS)('%s', (design) => {
    const drawn = sections.filter(block => resolveSectionComponent(block.type, schemaOf(design)) !== undefined)

    const cases = [
      ...drawn.map((block): (typeof LOOKS)[number] => [block.type, {}]),
      ...LOOKS,
    ]

    it.each(cases)('%s %j', async (type, chosen) => {
      setTenant({ schemaName: schemaOf(design) })
      const node = filledSection(builderEditorBlocks.get(type)!, 'sec', { blocks: builderEditorBlocks, presetText, settings: definition => ({ ...FILL[definition.type], ...(definition.type === type && chosen) }) })
      const props = sectionProps(node, 'sec', builderEditorBlocks)

      const wrapper = await mountSuspended(Renderer, { route: false, props: { section: { id: 'sec', componentType: type, props, embeddedVideos: [] } } })
      // The section's component is a lazy chunk: each attempt reads the marks drawn so far.
      // Large type alone is what that layout is: it draws no picture.
      const left = [...idsOf(node, 'sec', NOT_DRAWN[`${design}:${type}`] ?? []), ...(chosen.layout === 'type' ? ['sec-image'] : [])]
      const missing = () => {
        const marked = wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(mark => mark.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))
        const items = wrapper.findAll(`[${BUILDER_CANVAS_ITEMS_ATTRIBUTE}]`).flatMap(list => list.attributes(BUILDER_CANVAS_ITEMS_ATTRIBUTE)!.split(' '))
        return ['sec', ...nodeIds(props)].filter(id => !left.includes(id) && !marked.includes(id) && !items.includes(id))
      }
      await vi.waitFor(() => expect(missing()).toEqual([]), { timeout: 4000 })
    })
  })
})
