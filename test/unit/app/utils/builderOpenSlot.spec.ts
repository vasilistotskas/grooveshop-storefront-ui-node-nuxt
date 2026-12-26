import { describe, expect, it } from 'vitest'
import { ELEMENT_GROUP_LOOKS } from '~/utils/elementTypes'
import { elementRegistry } from '~/utils/componentRegistry'
import { UI_BINDINGS } from '~/utils/uiComponents'
import { builderPresetNode } from '~/utils/builderLibrary'
import { builderOutline } from '~/utils/builderOutline'
import { builderLibraryOffers, builderStaticSlot, canDuplicateNode, canMoveNode, insertNode, moveNode, removeNode } from '~/utils/builderWorkingCopy'
import { parseDocument } from '~~/shared/builder/document'
import { staticChildId } from '~~/shared/builder/staticParts'
import { BUILDER_DEFAULT_PRESET } from '~~/shared/constants/builderEditor'
import type { BuilderNodeSkip } from '~~/shared/types/builder'
import type { BuilderWorkingCopy } from '~~/shared/types/builderEditor'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * An open slot is the static `element_group` part of a section: a node the
 * editor's own machinery already handles. A merchant adds, orders and removes
 * the elements in it, the library offers what it allows and stops at its
 * limit, and the part itself is the section's, to hide and never to move,
 * copy or remove.
 */
const blocks = new Map(realBlocks.map(block => [block.type, block]))
const hero = blocks.get('hero_showcase')!
const SLOT_ID = staticChildId('hero', 'extras')

const fresh = (): BuilderWorkingCopy => {
  let counter = 0
  const node = builderPresetNode(hero, BUILDER_DEFAULT_PRESET, blocks, () => undefined, 'hero', () => `n${++counter}`)
  return { draft: { sections: { hero: node }, order: ['hero'] }, i18n: {} }
}
const badge = { type: 'badge@1', settings: { label: 'New' } }
const withBadges = (count: number) => Array.from({ length: count }, (_, index) => index).reduce(
  (copy, index) => insertNode(copy, { parentId: SLOT_ID, index }, `b${index}`, badge),
  fresh(),
)
const offers = (copy: BuilderWorkingCopy) => builderLibraryOffers(copy, 'page:any', { parentId: SLOT_ID }, blocks, () => true, 'default')
const slotChildren = (copy: BuilderWorkingCopy) => copy.draft.sections.hero!.blocks![SLOT_ID]!.blockOrder

describe('an open slot of a section', () => {
  it('allows elements the renderer can draw, each but the picture with a look', () => {
    const allowed = [...blocks.get('element_group')!.children.allowed].sort()

    expect(allowed.filter(type => !(type in elementRegistry) && !(type in UI_BINDINGS))).toEqual([])
    expect([...Object.keys(ELEMENT_GROUP_LOOKS), 'image'].sort()).toEqual(allowed)
  })

  it('arrives empty with its section', () => {
    expect(fresh().draft.sections.hero!.blocks![SLOT_ID]).toEqual({ type: 'element_group@1', settings: {} })
  })

  it('is offered the elements it allows, and no section or other block', () => {
    expect(offers(fresh()).map(({ definition }) => definition.type).sort()).toEqual(['alert', 'avatar', 'badge', 'button', 'image', 'separator'])
    expect(offers(fresh()).filter(({ refusal }) => refusal)).toEqual([])
  })

  it('takes an element added, moved and removed, in the order it is given', () => {
    const copy = withBadges(3)
    expect(slotChildren(copy)).toEqual(['b0', 'b1', 'b2'])

    expect(canMoveNode(copy, 'b2', 0)).toBe(true)
    expect(slotChildren(moveNode(copy, 'b2', 0))).toEqual(['b2', 'b0', 'b1'])
    expect(slotChildren(removeNode(copy, 'b1'))).toEqual(['b0', 'b2'])
  })

  it('stops offering at six elements, with why', () => {
    expect(offers(withBadges(5)).filter(({ refusal }) => refusal)).toEqual([])
    expect(offers(withBadges(6)).map(({ refusal }) => refusal)).toEqual(Array.from({ length: 6 }, () => 'full'))
  })

  it('is the section\'s: it may be hidden but never copied, and an element in it may be copied', () => {
    const copy = withBadges(1)

    expect(builderStaticSlot(copy, SLOT_ID, blocks)).toBe('extras')
    expect(builderStaticSlot(copy, 'b0', blocks)).toBeUndefined()
    expect(canDuplicateNode(copy, SLOT_ID, blocks)).toBe(false)
    expect(canDuplicateNode(copy, 'b0', blocks)).toBe(true)
  })

  it('lists its elements under it in the outline', () => {
    const [section] = builderOutline('page:home', withBadges(2).draft, blocks, 'default')
    const slot = section!.children.find(child => child.nodeId === SLOT_ID)

    expect(slot).toMatchObject({ blockType: 'element_group', slot: 'extras' })
    expect(slot!.children.map(({ nodeId, blockType }) => [nodeId, blockType])).toEqual([['b0', 'badge'], ['b1', 'badge']])
  })

  it('is read by a page with its elements, and refuses a type it does not allow', () => {
    const copy = insertNode(withBadges(1), { parentId: SLOT_ID, index: 1 }, 'sp', { type: 'bullet@1', settings: { text: 'A point' } })
    const skipped: BuilderNodeSkip[] = []

    const parsed = parseDocument(copy.draft, 'page', blocks, { featureOn: () => true, onSkip: skip => skipped.push(skip) })

    expect(parsed.sections.hero!.blocks![SLOT_ID]!.blockOrder).toEqual(['b0'])
    expect(skipped.map(({ reason }) => reason)).toEqual(['not_allowed'])
  })
})
