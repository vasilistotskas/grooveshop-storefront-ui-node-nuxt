import { describe, expect, it } from 'vitest'
import { SHOWS_WHAT_IT_HOLDS, TRAIL_TYPE, pageTakesTrail, withPlacedTrail } from '~~/shared/builder/trail'
import type { BuilderDocument, BuilderNode } from '~~/shared/types/builder'
import { builderLibraryOffers, canDuplicateNode } from '~/utils/builderWorkingCopy'
import { realBlocks } from '~~/test/helpers/realBlocks'

/** Where the page's one trail stands once its store has put the element somewhere. */
const registry = new Map(realBlocks.map(block => [block.type, block]))
const node = (type: string, held: Record<string, BuilderNode> = {}, extra: Partial<BuilderNode> = {}): BuilderNode =>
  ({ type: `${type}@1`, settings: {}, blocks: held, blockOrder: Object.keys(held), ...extra })
const crumb = (extra: Partial<BuilderNode> = {}) => node(TRAIL_TYPE, {}, extra)
const page = (sections: Record<string, BuilderNode>): BuilderDocument => ({ sections, order: Object.keys(sections) })
/** The ids of the trails marked, at any depth. */
const placed = (document: BuilderDocument): string[] => {
  const walk = ([id, { settings, blocks = {} }]: [string, BuilderNode]): string[] => [...(settings.placed ? [id] : []), ...Object.entries(blocks).flatMap(walk)]
  return Object.entries(withPlacedTrail(document).sections).flatMap(walk)
}

describe('withPlacedTrail', () => {
  it('marks the one trail of a page, and only the first of two', () => {
    expect(placed(page({ a: node('free_section', { one: crumb() }) }))).toEqual(['one'])
    expect(placed(page({ a: node('free_section', { one: crumb(), two: crumb() }), b: node('free_section', { three: crumb() }) }))).toEqual(['one'])
    expect(placed(page({ a: node('free_section', { box: node('card', { foot: node('element_slot', { one: crumb() }) }) }) }))).toEqual(['one'])
  })

  it('leaves a page without one as it is', () => {
    const plain = page({ a: node('free_section', { t: node('text') }) })
    expect(withPlacedTrail(plain)).toBe(plain)
  })

  it('passes over a hidden one, and what is in something hidden', () => {
    expect(placed(page({ a: node('free_section', { one: crumb({ disabled: true }), two: crumb() }) }))).toEqual(['two'])
    expect(placed(page({ a: node('free_section', { one: crumb() }, { disabled: true }) }))).toEqual([])
    expect(placed(page({ a: node('free_section', { box: node('card', { one: crumb() }, { disabled: true }) }) }))).toEqual([])
  })

  /** Every block of the build that may hold the trail, and does not always show it. */
  const KEEPS_BACK = ['accordion_item', 'carousel', 'chat_message', 'collapsible', 'modal', 'popover', 'slideover', 'stepper_item', 'tabs_item']
  it.each(KEEPS_BACK)('passes over one in a %s, which not everyone sees, for the next that shows', (type) => {
    const list = type.endsWith('_item') ? type.slice(0, -'_item'.length) : undefined
    const holder = node(type, { hidden: crumb() })
    const section = node('free_section', { box: list ? node(list, { item: holder }) : holder })

    expect(placed(page({ a: section }))).toEqual([])
    expect(placed(page({ a: section, b: node('free_section', { shown: crumb() }) }))).toEqual(['shown'])
  })

  it('knows every block that may hold it: a new one is decided here', () => {
    const holders = realBlocks.filter(({ children }) => children.allowed.includes(TRAIL_TYPE)).map(({ type }) => type)
    const lists = realBlocks.filter(({ children }) => children.allowed.some(child => holders.includes(child) && child.endsWith('_item'))).map(({ type }) => type)

    expect([...SHOWS_WHAT_IT_HOLDS, ...KEEPS_BACK].sort()).toEqual([...holders, ...lists.filter(type => SHOWS_WHAT_IT_HOLDS.has(type))].sort())
  })
})

describe('a second trail', () => {
  const copy = { draft: page({ a: node('free_section', { one: crumb() }) }), i18n: {} }

  it('is refused by the editor\'s library, and by a copy of what holds the first', () => {
    const offer = builderLibraryOffers(copy, 'template:contact', { parentId: 'a' }, registry, () => true).find(({ definition }) => definition.type === TRAIL_TYPE)
    expect(offer?.refusal).toBe('perTemplate')
    expect([canDuplicateNode(copy, 'one', registry), canDuplicateNode(copy, 'a', registry)]).toEqual([false, false])
  })
})

describe('pageTakesTrail', () => {
  it.each([
    ['contact', 'default', true], ['offers', 'default', true], ['offers', 'webside', false], ['search', 'webside', true],
    ['home', 'default', false], ['blog-post', 'default', true], ['blog-post-middle', 'default', false], ['summer-sale', 'default', true], ['summer-sale', 'webside', true], [undefined, 'default', false],
  ])('%s in the design %s: %s', (name, design, takes) => {
    expect(pageTakesTrail(name, design)).toBe(takes)
  })
})
