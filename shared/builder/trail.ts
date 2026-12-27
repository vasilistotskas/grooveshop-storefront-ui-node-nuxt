import type { BuilderDocument, BuilderNode } from '../types/builder'
import { pageHasTrail } from '../utils/pageTrail'
import { isStaticLayoutPageType } from '../utils/staticLayoutRoutes'
import { parseVersionedType } from './upgrade'

/** The element that draws the page's trail (`app/blocks/page_trail.block.ts`). */
export const TRAIL_TYPE = 'page_trail'

/**
 * What always shows what it holds. Everything else that may hold an element
 * keeps it back from someone (`trail.spec.ts` names each): a window and a
 * popover until they are opened, a tab, an accordion's row and a step until
 * they are picked, a slide until its turn, a chat message until it is pointed at.
 */
export const SHOWS_WHAT_IT_HOLDS: ReadonlySet<string> = new Set([
  'free_section', 'element_slot',
  'container', 'card', 'page_section', 'page_grid', 'page_columns', 'page_list', 'timeline', 'timeline_item', 'empty',
])

/** Whether an element may draw the trail of the page `name`: one that has a trail in the design, whichever key its store saved it under, or one the store made, which has a trail there alone (`useCustomPage`). */
export const pageTakesTrail = (name: string | undefined, design: string | null | undefined): boolean => name !== undefined && (!isStaticLayoutPageType(name) || pageHasTrail(name, design))

/**
 * The document with the one trail its page shows in a section marked
 * (`placed`): the first that stands where everyone sees it. Any other draws
 * nothing, and with none marked the trail stays at the page's top
 * (`usePageTrail`), so a page never loses it to a place that does not show and
 * never has two. Not for a document that has no trail of its own (`pageTakesTrail`):
 * the band inside an article, a header.
 */
export function withPlacedTrail(document: BuilderDocument): BuilderDocument {
  let placed = false
  const walk = (node: BuilderNode): BuilderNode => {
    if (placed || node.disabled) return node
    const type = parseVersionedType(node.type)?.type ?? ''
    if (type === TRAIL_TYPE) {
      placed = true
      return { ...node, settings: { ...node.settings, placed: true } }
    }
    if (!SHOWS_WHAT_IT_HOLDS.has(type) || !node.blocks) return node
    const blocks = { ...node.blocks }
    for (const id of node.blockOrder ?? []) if (blocks[id]) blocks[id] = walk(blocks[id])
    return placed ? { ...node, blocks } : node
  }
  const sections = { ...document.sections }
  for (const id of document.order) if (sections[id]) sections[id] = walk(sections[id])
  return placed ? { ...document, sections } : document
}
