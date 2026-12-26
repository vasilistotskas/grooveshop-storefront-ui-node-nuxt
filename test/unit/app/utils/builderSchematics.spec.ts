import { describe, expect, it } from 'vitest'
import { BUILDER_PAGE_SCHEMATIC_VIEW, BUILDER_SCHEMATICS, BUILDER_SCHEMATIC_VIEW, builderPageSchematic } from '~/utils/builderSchematics'
import { builderLibraryOffers } from '~/utils/builderWorkingCopy'
import { staticChildId } from '~~/shared/builder/staticParts'
import { BUILDER_EDITOR_GROUPS } from '~~/shared/constants/builderEditor'
import type { BuilderNode } from '~~/shared/types/builder'
import type { BuilderWorkingCopy } from '~~/shared/types/builderEditor'
import { STATIC_LAYOUT_ROUTES } from '~~/shared/utils/staticLayoutRoutes'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * Every card of the add-section library has its picture: each block the
 * library offers somewhere (`builderLibraryOffers`, the rule the library
 * itself runs) has a schematic, there is none for a block it never offers,
 * and every shape stays inside the canvas.
 *
 * "Somewhere" is every design, every kind of document at the top, inside an
 * open slot (a static part that takes children), and inside
 * every node that takes children, down to the deepest level a document
 * nests: a section holding each child it allows, which holds each of its own.
 */
const blocks = new Map(realBlocks.map(block => [block.type, block]))
const designs = ['default', ...new Set(realBlocks.flatMap(block => block.designs ?? []))]
const documentKeys = ['theme', 'page:any', ...BUILDER_EDITOR_GROUPS.map(group => `group:${group}`), ...Object.keys(STATIC_LAYOUT_ROUTES).map(name => `template:${name}`)]
const nodeOf = (type: string): BuilderNode => ({ type: `${type}@${blocks.get(type)!.version}`, settings: {} })
const sections = realBlocks.filter(block => block.kinds.includes('section'))
/** A copy holding a section with one child that has one child of its own, and the ids to insert at (an option goes in a field, which is in a form). */
const nestings = sections.flatMap(section => section.children.allowed.flatMap((childType) => {
  const grandchildren = blocks.get(childType)!.children.allowed
  return (grandchildren.length > 0 ? grandchildren : [undefined]).map((grandchildType): BuilderWorkingCopy => {
    const child: BuilderNode = grandchildType ? { ...nodeOf(childType), blocks: { g: nodeOf(grandchildType) }, blockOrder: ['g'] } : nodeOf(childType)
    return { draft: { sections: { s: { ...nodeOf(section.type), blocks: { c: child }, blockOrder: ['c'] } }, order: ['s'] }, i18n: {} }
  })
}))
/** A copy holding a section with one static part that takes children (an open slot), and the id of that part. */
const slots = sections.flatMap(section => Object.entries(section.static)
  .filter(([, type]) => blocks.get(type)!.children.allowed.length > 0)
  .map(([slot, type]): { copy: BuilderWorkingCopy, partId: string } => {
    const partId = staticChildId('s', slot)
    return { copy: { draft: { sections: { s: { ...nodeOf(section.type), blocks: { [partId]: nodeOf(type) }, blockOrder: [partId] } }, order: ['s'] }, i18n: {} }, partId }
  }))
const empty: BuilderWorkingCopy = { draft: { sections: {}, order: [] }, i18n: {} }
const offered = [...new Set(designs.flatMap(design => [
  ...documentKeys.flatMap(key => builderLibraryOffers(empty, key, {}, blocks, () => true, design)),
  ...nestings.flatMap(copy => ['s', 'c', 'g'].flatMap(parentId => builderLibraryOffers(copy, 'page:any', { parentId }, blocks, () => true, design))),
  ...slots.flatMap(({ copy, partId }) => builderLibraryOffers(copy, 'page:any', { parentId: partId }, blocks, () => true, design)),
]).map(({ definition }) => definition.type))].sort()

describe('the library\'s schematics', () => {
  it('draw every block the library offers, and only those', () => {
    expect(Object.keys(BUILDER_SCHEMATICS).sort()).toEqual(offered)
  })

  it('keep every shape inside the canvas, with a size', () => {
    const outside = Object.entries(BUILDER_SCHEMATICS).flatMap(([type, shapes]) => shapes
      .filter(({ x, y, width, height }) => width <= 0 || height <= 0 || x < 0 || y < 0
        || x + width > BUILDER_SCHEMATIC_VIEW.width || y + height > BUILDER_SCHEMATIC_VIEW.height)
      .map(shape => `${type}: ${JSON.stringify(shape)}`))

    expect(outside).toEqual([])
  })
})

describe('a page\'s schematic', () => {
  it('draws every section, each under the one before, and fills the page', () => {
    const types = ['faq', 'rich_text', 'faq']
    const shapes = builderPageSchematic(types)
    const sizes = types.map(type => BUILDER_SCHEMATICS[type]!.length)
    const ends = sizes.map((_, index) => sizes.slice(0, index + 1).reduce((sum, size) => sum + size, 0))
    const sections = ends.map((end, index) => shapes.slice(end - sizes[index]!, end))

    expect(shapes).toHaveLength(ends.at(-1)!)
    sections.slice(1).forEach((section, index) =>
      expect(Math.min(...section.map(({ y }) => y))).toBeGreaterThan(Math.max(...sections[index]!.map(({ y, height }) => y + height))))
    expect(Math.max(...shapes.map(({ y, height }) => y + height))).toBeLessThanOrEqual(BUILDER_PAGE_SCHEMATIC_VIEW.height)
  })

  it('is a blank page for one with no section', () => {
    expect(builderPageSchematic([])).toEqual([])
  })
})
