import { describe, expect, it } from 'vitest'
import { builderPageDesigns } from '~/utils/builderPageDesigns'
import { builderDocumentNodes, settingAtKeys } from '~/utils/builderWorkingCopy'
import { builderPlacementAllowed } from '~~/shared/builder/placement'
import { parsePointer } from '~~/shared/builder/pointers'
import { staticSlotOf } from '~~/shared/builder/staticParts'
import type { BuilderNode } from '~~/shared/types/builder'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * What a design a new page can start from says and leaves to the store: a
 * whole page of sections, in both languages, that names nothing of any store.
 * That each is valid against the blocks of every design of store is held
 * beside the seeds (`test/unit/server/utils/builderSeeds.spec.ts`), and that
 * each has its name by `labels.spec.ts`.
 */
describe.each([...builderPageDesigns])('the design %s of a new page', (_name, { document, i18n, notes }) => {
  const blocks = new Map(realBlocks.map(block => [block.type, block]))
  const nodes = builderDocumentNodes(document)
  const definitionOf = (node: BuilderNode) => blocks.get(node.type.split('@')[0]!)!
  /** Every text a node holds in the language of the draft, by its pointer. */
  const textsOf = (node: BuilderNode) => definitionOf(node).translatable.filter(pointer => settingAtKeys(node.settings, parsePointer(pointer)) !== undefined)

  it('holds only sections a page takes, no more of one than it may, each with all its parts', () => {
    const types = document.order.map(id => definitionOf(document.sections[id]!))
    const missing = nodes.flatMap(({ id, node }) => Object.keys(definitionOf(node).static)
      .filter(slot => !node.blockOrder?.some(childId => staticSlotOf(definitionOf(node), id, childId) === slot))
      .map(slot => `${id} ${slot}`))

    expect(types.filter(definition => !builderPlacementAllowed(definition, 'page:new')).map(({ type }) => type)).toEqual([])
    expect(types.filter(({ type, limits }) => types.filter(other => other.type === type).length > (limits.maxPerTemplate ?? Infinity)).map(({ type }) => type)).toEqual([])
    expect(missing).toEqual([])
  })

  it('says every text in English too, within the length its setting takes', () => {
    const english = i18n.en!

    expect(Object.keys(i18n)).toEqual(['en'])
    expect(Object.entries(english).flatMap(([id, texts]) => Object.keys(texts).map(pointer => `${id} ${pointer}`)).sort())
      .toEqual(nodes.flatMap(({ id, node }) => textsOf(node).map(pointer => `${id} ${pointer}`)).sort())
    for (const { id, node } of nodes) {
      const translated = structuredClone(node.settings) as Record<string, unknown>
      for (const [pointer, text] of Object.entries(english[id] ?? {})) {
        const keys = parsePointer(pointer)
        const last = keys.pop()!
        Object.assign(settingAtKeys(translated, keys) as object, { [last]: text })
      }
      expect(definitionOf(node).schema.safeParse(translated).success, `${id} in English`).toBe(true)
    }
  })

  it('says which of its texts are notes to the merchant, each one it has', () => {
    const unknown = Object.entries(notes).flatMap(([id, pointers]) => {
      const node = nodes.find(entry => entry.id === id)?.node
      return pointers.filter(pointer => !node || !textsOf(node).includes(pointer)).map(pointer => `${id} ${pointer}`)
    })

    expect(Object.keys(notes).length).toBeGreaterThan(0)
    expect(unknown).toEqual([])
  })

  it('names no record, picture or colour of any store', () => {
    // An id is a number in a data setting or a link; a colour is a hex.
    const own = nodes.flatMap(({ id, node }) => [
      ...Object.entries(definitionOf(node).data).filter(([pointer, { field }]) => field === 'ref' && settingAtKeys(node.settings, parsePointer(pointer)) !== undefined).map(([pointer]) => `${id} ${pointer}`),
      ...(/"(?:ref|ids|parent|category|categories)":|"#[0-9a-f]{6}"/i.test(JSON.stringify(node.settings)) ? [id] : []),
    ])

    expect(own).toEqual([])
  })
})
