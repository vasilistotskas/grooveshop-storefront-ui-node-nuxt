import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import el from '~/builder/labels/el.json'
import Renderer from '~/components/PageSection/Renderer.vue'
import { builderPresetNode } from '~/utils/builderLibrary'
import { sectionProps } from '~~/shared/builder/props'
import { BUILDER_DEFAULT_PRESET } from '~~/shared/constants/builderEditor'
import type { BlockDefinition, BuilderNode } from '~~/shared/types/builder'
import { makeResolvedAsset } from '~~/test/fixtures/media'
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
  features_grid: { prompt: { title: 'Δεν το βρήκες;' } },
  trust_badge: { label: 'Εγγύηση', icon: 'i-lucide-shield-check' },
  testimonial: { name: 'Μαρία', text: 'Υπέροχη εξυπηρέτηση' },
}

let counter = 0
const newId = () => `n${++counter}`

/** How many children of each type a block allows are added to it when its preset made none: a list is drawn from more than one. */
const LIST_CHILDREN = 2

const typeOf = (node: BuilderNode) => node.type.split('@')[0]!

/**
 * A node as the library inserts it, filled in as a merchant would: each block
 * given what it needs to show anything, and each list the block allows given
 * children.
 */
function populate(node: BuilderNode): BuilderNode {
  const type = typeOf(node)
  const blocks: Record<string, BuilderNode> = {}
  const blockOrder: string[] = []
  for (const childId of node.blockOrder ?? []) {
    blocks[childId] = populate(node.blocks![childId]!)
    blockOrder.push(childId)
  }
  for (const allowed of builderEditorBlocks.get(type)!.children.allowed) {
    if (blockOrder.some(childId => typeOf(blocks[childId]!) === allowed)) continue
    for (let added = 0; added < LIST_CHILDREN; added++) {
      const childId = newId()
      blocks[childId] = populate(builderPresetNode(builderEditorBlocks.get(allowed)!, BUILDER_DEFAULT_PRESET, builderEditorBlocks, presetText, childId, newId))
      blockOrder.push(childId)
    }
  }
  return {
    ...node,
    settings: { ...node.settings, ...FILL[type] },
    ...(blockOrder.length > 0 && { blocks, blockOrder }),
  }
}

/**
 * The blocks a design does not draw at all, so their nodes have nothing to be
 * marked on. Each is a decision of the design (`<design>:<section>`), not a
 * gap to leave: a block drawn by its design is marked.
 */
const NOT_DRAWN: Record<string, readonly string[]> = {
  // Webside draws the flat pictures and its one link, no slides (`editor.designSettings`).
  'webside:hero_carousel': ['hero_slide'],
  // A design that reads no `specs` draws no comparison cards.
  'ekfyseosfyteias:media_text': ['spec_card'],
}

/** Every id of a node and of all it holds, when its type is one of `types`: the nodes left out of the check. */
function idsOf(node: BuilderNode, id: string, types: readonly string[]): string[] {
  const all = (inner: BuilderNode, innerId: string): string[] => [innerId, ...(inner.blockOrder ?? []).flatMap(childId => all(inner.blocks![childId]!, childId))]
  return types.includes(typeOf(node)) ? all(node, id) : (node.blockOrder ?? []).flatMap(childId => idsOf(node.blocks![childId]!, childId, types))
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

const sections = [...builderEditorBlocks.values()].filter(block => block.kinds.includes('section') && !block.deprecated && !fedByQueries(block))

describe('the canvas marks every node a section draws', () => {
  beforeEach(() => {
    counter = 0
  })

  describe.each(DESIGNS)('%s', (design) => {
    const drawn = sections.filter(block => resolveSectionComponent(block.type, schemaOf(design)) !== undefined)

    it.each(drawn.map(block => [block.type, block] as const))('%s', async (type, block) => {
      setTenant({ schemaName: schemaOf(design) })
      const node = populate(builderPresetNode(block, BUILDER_DEFAULT_PRESET, builderEditorBlocks, presetText, 'sec', newId))
      const props = sectionProps(node, 'sec', builderEditorBlocks)

      const wrapper = await mountSuspended(Renderer, { route: false, props: { section: { id: 'sec', componentType: type, props } } })
      // The section's component is a lazy chunk: each attempt reads the marks drawn so far.
      const left = idsOf(node, 'sec', NOT_DRAWN[`${design}:${type}`] ?? [])
      const missing = () => {
        const marked = wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(mark => mark.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))
        const items = wrapper.findAll(`[${BUILDER_CANVAS_ITEMS_ATTRIBUTE}]`).flatMap(list => list.attributes(BUILDER_CANVAS_ITEMS_ATTRIBUTE)!.split(' '))
        return ['sec', ...nodeIds(props)].filter(id => !left.includes(id) && !marked.includes(id) && !items.includes(id))
      }
      await vi.waitFor(() => expect(missing()).toEqual([]), { timeout: 4000 })
    })
  })
})
